-- Nova grade comercial da Plataforma GIBA.
-- O plano Essencial passa a ser gratuito, com todos os modulos e limites de uso.
-- Profissional e Expertise permanecem ilimitados.

create table if not exists public.plan_limits (
  plano text not null,
  recurso text not null,
  limite_quantidade integer,
  limite_valor numeric(14, 2),
  periodo text not null default 'total' check (periodo in ('total', 'mes', 'ano')),
  politica_excedente text not null default 'bloquear' check (politica_excedente in ('bloquear', 'rotacionar')),
  retencao_dias integer check (retencao_dias is null or retencao_dias > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (plano, recurso),
  check (limite_quantidade is not null or limite_valor is not null)
);

alter table public.plan_limits enable row level security;

drop policy if exists "plan limits authenticated read" on public.plan_limits;
create policy "plan limits authenticated read"
  on public.plan_limits for select to authenticated using (true);

insert into public.plan_limits
  (plano, recurso, limite_quantidade, limite_valor, periodo, politica_excedente, retencao_dias)
values
  ('essencial', 'events', 10, null, 'mes', 'bloquear', null),
  ('essencial', 'collaborators', 1, null, 'total', 'bloquear', null),
  ('essencial', 'show_formats', 2, null, 'total', 'bloquear', null),
  ('essencial', 'clients', 30, null, 'total', 'rotacionar', 30),
  ('essencial', 'finance_revenue', null, 30000, 'mes', 'bloquear', null),
  ('essencial', 'contracts', 10, null, 'mes', 'bloquear', null),
  ('essencial', 'productions', 1, null, 'total', 'rotacionar', 30),
  ('essencial', 'crm', 10, null, 'total', 'bloquear', null),
  ('essencial', 'proposals', 10, null, 'total', 'rotacionar', 30),
  ('essencial', 'show_calculations', 1, null, 'total', 'rotacionar', 30),
  ('essencial', 'reports', 1, null, 'ano', 'bloquear', null)
on conflict (plano, recurso) do update set
  limite_quantidade = excluded.limite_quantidade,
  limite_valor = excluded.limite_valor,
  periodo = excluded.periodo,
  politica_excedente = excluded.politica_excedente,
  retencao_dias = excluded.retencao_dias,
  updated_at = now();

-- Todos os modulos ficam disponiveis nos tres planos comerciais.
insert into public.plan_features (plano, modulo, ativo)
select plano, modulo, true
from (values ('essencial'), ('profissional'), ('expertise')) as planos(plano)
cross join (values
  ('dashboard'), ('agenda'), ('producao'), ('clientes'), ('crm'),
  ('propostas'), ('contratos'), ('formatos'), ('calculadora-show'),
  ('financeiro'), ('relatorios'), ('colaboradores'), ('configuracoes')
) as modulos(modulo)
where not exists (
  select 1 from public.plan_features atual
  where atual.plano = planos.plano and atual.modulo = modulos.modulo
);

update public.plan_features
set ativo = true
where plano in ('essencial', 'profissional', 'expertise');

-- Contas de teste existentes sao convertidas sem perda de acesso.
update public.subscriptions
set
  plano = 'essencial',
  status = 'ativo',
  data_fim = null,
  trial_dias = 0,
  trial_finalizado = true
where plano = 'teste';

create or replace function public.giba_account_plan(account_user_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select s.plano
      from public.subscriptions s
      where s.user_id = account_user_id
        and s.status = 'ativo'
        and (s.data_fim is null or s.data_fim >= now())
      order by s.created_at desc
      limit 1
    ),
    'essencial'
  );
$$;

grant execute on function public.giba_account_plan(uuid) to authenticated;

-- Campos usados pela lixeira com retencao de 30 dias.
alter table public.clients add column if not exists archived_at timestamptz;
alter table public.clients add column if not exists archive_expires_at timestamptz;
alter table public.proposals add column if not exists archived_at timestamptz;
alter table public.proposals add column if not exists archive_expires_at timestamptz;
alter table public.productions add column if not exists archived_at timestamptz;
alter table public.productions add column if not exists archive_expires_at timestamptz;
alter table public.show_calculations add column if not exists archived_at timestamptz;
alter table public.show_calculations add column if not exists archive_expires_at timestamptz;

create index if not exists clients_active_limit_idx
  on public.clients(user_id, created_at) where archived_at is null;
create index if not exists proposals_active_limit_idx
  on public.proposals(user_id, created_at) where archived_at is null;
create index if not exists productions_active_limit_idx
  on public.productions(user_id, created_at) where archived_at is null;
create index if not exists show_calculations_active_limit_idx
  on public.show_calculations(user_id, created_at) where archived_at is null;

create or replace function public.giba_rotate_essential_record()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  configured_limit integer;
  retention_days integer;
  active_count integer;
  oldest_id uuid;
begin
  if public.giba_account_plan(new.user_id) <> 'essencial' then
    return new;
  end if;

  select limite_quantidade, retencao_dias
  into configured_limit, retention_days
  from public.plan_limits
  where plano = 'essencial'
    and recurso = tg_table_name
    and politica_excedente = 'rotacionar';

  if configured_limit is null then
    return new;
  end if;

  -- Remove itens cujo prazo de recuperacao terminou antes de aplicar nova rotacao.
  execute format(
    'delete from public.%I where user_id = $1 and archived_at is not null and archive_expires_at <= now()',
    tg_table_name
  ) using new.user_id;

  execute format(
    'select count(*) from public.%I where user_id = $1 and archived_at is null',
    tg_table_name
  ) into active_count using new.user_id;

  while active_count > configured_limit loop
    execute format(
      'select id from public.%I where user_id = $1 and archived_at is null order by created_at asc, id asc limit 1',
      tg_table_name
    ) into oldest_id using new.user_id;

    exit when oldest_id is null;

    execute format(
      'update public.%I set archived_at = now(), archive_expires_at = now() + make_interval(days => $1) where id = $2',
      tg_table_name
    ) using coalesce(retention_days, 30), oldest_id;

    active_count := active_count - 1;
  end loop;

  return new;
end;
$$;

drop trigger if exists clients_rotate_essential on public.clients;
create trigger clients_rotate_essential after insert on public.clients
for each row execute function public.giba_rotate_essential_record();
drop trigger if exists proposals_rotate_essential on public.proposals;
create trigger proposals_rotate_essential after insert on public.proposals
for each row execute function public.giba_rotate_essential_record();
drop trigger if exists productions_rotate_essential on public.productions;
create trigger productions_rotate_essential after insert on public.productions
for each row execute function public.giba_rotate_essential_record();
drop trigger if exists show_calculations_rotate_essential on public.show_calculations;
create trigger show_calculations_rotate_essential after insert on public.show_calculations
for each row execute function public.giba_rotate_essential_record();

create or replace function public.giba_list_archived_records()
returns table (
  recurso text,
  record_id uuid,
  titulo text,
  archived_at timestamptz,
  archive_expires_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select 'clients', c.id, coalesce(c.nome, 'Cliente sem nome'), c.archived_at, c.archive_expires_at
  from public.clients c
  where c.user_id = public.giba_current_account_user_id() and c.archived_at is not null
  union all
  select 'proposals', p.id, coalesce(p.title, p.proposal_number), p.archived_at, p.archive_expires_at
  from public.proposals p
  where p.user_id = public.giba_current_account_user_id() and p.archived_at is not null
  union all
  select 'productions', p.id, coalesce(p.name, 'Producao sem nome'), p.archived_at, p.archive_expires_at
  from public.productions p
  where p.user_id = public.giba_current_account_user_id() and p.archived_at is not null
  union all
  select 'show_calculations', s.id, coalesce(s.nome, 'Calculo sem nome'), s.archived_at, s.archive_expires_at
  from public.show_calculations s
  where s.user_id = public.giba_current_account_user_id() and s.archived_at is not null
  order by archived_at desc;
$$;

grant execute on function public.giba_list_archived_records() to authenticated;

create or replace function public.giba_purge_expired_archives()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  account_id uuid := public.giba_current_account_user_id();
  resource_name text;
  deleted_rows integer;
  total_deleted integer := 0;
begin
  foreach resource_name in array array['clients', 'proposals', 'productions', 'show_calculations'] loop
    begin
      execute format(
        'delete from public.%I where user_id = $1 and archived_at is not null and archive_expires_at <= now()',
        resource_name
      ) using account_id;
      get diagnostics deleted_rows = row_count;
      total_deleted := total_deleted + deleted_rows;
    exception when foreign_key_violation then
      -- Um historico vinculado nunca e quebrado para concluir a limpeza.
      null;
    end;
  end loop;
  return total_deleted;
end;
$$;

grant execute on function public.giba_purge_expired_archives() to authenticated;

create or replace function public.giba_restore_archived_record(resource_name text, resource_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  account_id uuid := public.giba_current_account_user_id();
  configured_limit integer;
  active_count integer;
  oldest_id uuid;
  restored_rows integer;
begin
  if resource_name not in ('clients', 'proposals', 'productions', 'show_calculations') then
    raise exception 'Recurso de lixeira invalido.';
  end if;

  if public.giba_account_plan(account_id) = 'essencial' then
    select limite_quantidade into configured_limit
    from public.plan_limits
    where plano = 'essencial' and recurso = resource_name;

    execute format(
      'select count(*) from public.%I where user_id = $1 and archived_at is null',
      resource_name
    ) into active_count using account_id;

    if active_count >= configured_limit then
      execute format(
        'select id from public.%I where user_id = $1 and archived_at is null order by created_at asc, id asc limit 1',
        resource_name
      ) into oldest_id using account_id;

      execute format(
        'update public.%I set archived_at = now(), archive_expires_at = now() + interval ''30 days'' where id = $1 and user_id = $2',
        resource_name
      ) using oldest_id, account_id;
    end if;
  end if;

  execute format(
    'update public.%I set archived_at = null, archive_expires_at = null where id = $1 and user_id = $2 and archived_at is not null',
    resource_name
  ) using resource_id, account_id;
  get diagnostics restored_rows = row_count;

  return restored_rows = 1;
end;
$$;

grant execute on function public.giba_restore_archived_record(text, uuid) to authenticated;

create or replace function public.giba_enforce_essential_quota()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  account_id uuid := new.user_id;
  used_count integer;
  used_amount numeric(14, 2);
  reference_date date;
begin
  if public.giba_account_plan(account_id) <> 'essencial' then
    return new;
  end if;

  case tg_table_name
    when 'events' then
      reference_date := coalesce(new.event_date, current_date);
      select count(*) into used_count from public.events e
      where e.user_id = account_id
        and e.id is distinct from new.id
        and date_trunc('month', coalesce(e.event_date, e.created_at::date)) = date_trunc('month', reference_date);
      if used_count >= 10 then
        raise exception using message = 'GIBA_QUOTA:events:10', hint = 'O plano Essencial permite 10 eventos por mes.';
      end if;

    when 'collaborators' then
      select count(*) into used_count from public.collaborators c
      where c.user_id = account_id and c.id is distinct from new.id;
      if used_count >= 1 then
        raise exception using message = 'GIBA_QUOTA:collaborators:1', hint = 'O plano Essencial permite 1 colaborador.';
      end if;

    when 'show_formats' then
      select count(*) into used_count from public.show_formats f
      where f.user_id = account_id and f.id is distinct from new.id;
      if used_count >= 2 then
        raise exception using message = 'GIBA_QUOTA:show_formats:2', hint = 'O plano Essencial permite 2 formatos de show.';
      end if;

    when 'finance' then
      if lower(coalesce(new.type, '')) in ('entrada', 'receita') then
        reference_date := coalesce(new.payment_date, current_date);
        select coalesce(sum(f.amount), 0) into used_amount from public.finance f
        where f.user_id = account_id
          and f.id is distinct from new.id
          and lower(coalesce(f.type, '')) in ('entrada', 'receita')
          and date_trunc('month', coalesce(f.payment_date, f.created_at::date)) = date_trunc('month', reference_date);
        if used_amount + coalesce(new.amount, 0) > 30000 then
          raise exception using message = 'GIBA_QUOTA:finance_revenue:30000', hint = 'O plano Essencial permite ate R$ 30.000,00 em entradas por mes.';
        end if;
      end if;

    when 'contracts' then
      reference_date := coalesce(new.created_at::date, current_date);
      select count(*) into used_count from public.contracts c
      where c.user_id = account_id
        and c.id is distinct from new.id
        and date_trunc('month', c.created_at) = date_trunc('month', reference_date);
      if used_count >= 10 then
        raise exception using message = 'GIBA_QUOTA:contracts:10', hint = 'O plano Essencial permite 10 contratos por mes.';
      end if;

    when 'municipios' then
      select count(*) into used_count from public.municipios m
      where m.user_id = account_id and m.id is distinct from new.id;
      if used_count >= 10 then
        raise exception using message = 'GIBA_QUOTA:crm:10', hint = 'O plano Essencial permite 10 cadastros no CRM.';
      end if;
  end case;

  return new;
end;
$$;

drop trigger if exists events_essential_quota on public.events;
create trigger events_essential_quota before insert or update of event_date on public.events
for each row execute function public.giba_enforce_essential_quota();
drop trigger if exists collaborators_essential_quota on public.collaborators;
create trigger collaborators_essential_quota before insert on public.collaborators
for each row execute function public.giba_enforce_essential_quota();
drop trigger if exists show_formats_essential_quota on public.show_formats;
create trigger show_formats_essential_quota before insert on public.show_formats
for each row execute function public.giba_enforce_essential_quota();
drop trigger if exists finance_essential_quota on public.finance;
create trigger finance_essential_quota before insert or update of amount, type, payment_date on public.finance
for each row execute function public.giba_enforce_essential_quota();
drop trigger if exists contracts_essential_quota on public.contracts;
create trigger contracts_essential_quota before insert on public.contracts
for each row execute function public.giba_enforce_essential_quota();
drop trigger if exists municipios_essential_quota on public.municipios;
create trigger municipios_essential_quota before insert on public.municipios
for each row execute function public.giba_enforce_essential_quota();

create table if not exists public.report_exports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  report_year integer not null,
  export_format text not null check (export_format in ('pdf', 'excel')),
  created_at timestamptz not null default now()
);

create index if not exists report_exports_user_year_idx
  on public.report_exports(user_id, report_year);
alter table public.report_exports enable row level security;
drop policy if exists "report exports owner read" on public.report_exports;
create policy "report exports owner read" on public.report_exports
for select to authenticated using (user_id = public.giba_current_account_user_id());

create or replace function public.giba_register_report_export(export_format text, report_year integer default extract(year from current_date)::integer)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  account_id uuid := public.giba_current_account_user_id();
  export_id uuid;
  used_count integer;
begin
  if account_id is null then
    raise exception 'Usuario nao autenticado.';
  end if;
  if lower(export_format) not in ('pdf', 'excel') then
    raise exception 'Formato de relatorio invalido.';
  end if;

  if public.giba_account_plan(account_id) = 'essencial' then
    select count(*) into used_count
    from public.report_exports r
    where r.user_id = account_id and r.report_year = giba_register_report_export.report_year;
    if used_count >= 1 then
      raise exception using message = 'GIBA_QUOTA:reports:1', hint = 'O plano Essencial permite 1 relatorio por ano.';
    end if;
  end if;

  insert into public.report_exports(user_id, report_year, export_format)
  values (account_id, report_year, lower(export_format))
  returning id into export_id;
  return export_id;
end;
$$;

grant execute on function public.giba_register_report_export(text, integer) to authenticated;

-- Acesso do gestor GIBA no Expertise: conta propria, atribuicao explicita e auditavel.
create table if not exists public.giba_manager_assignments (
  id uuid primary key default gen_random_uuid(),
  account_user_id uuid not null references auth.users(id) on delete cascade,
  manager_user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'ativo' check (status in ('ativo', 'suspenso', 'encerrado')),
  permissions text[] not null default array[]::text[],
  contracted_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (account_user_id, manager_user_id)
);

alter table public.giba_manager_assignments enable row level security;
drop policy if exists "manager assignments account read" on public.giba_manager_assignments;
create policy "manager assignments account read" on public.giba_manager_assignments
for select to authenticated
using (auth.uid() = account_user_id or auth.uid() = manager_user_id);

notify pgrst, 'reload schema';
