-- Evidencias de aceite dos documentos legais da Plataforma GIBA.
create table if not exists public.legal_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  terms_version text not null,
  privacy_version text not null,
  accepted_at timestamptz not null default now(),
  ip_hash text,
  user_agent text,
  source text not null default 'cadastro',
  evidence jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, terms_version, privacy_version)
);

create index if not exists legal_acceptances_user_date_idx
  on public.legal_acceptances(user_id, accepted_at desc);

alter table public.legal_acceptances enable row level security;

drop policy if exists "legal acceptances owner read" on public.legal_acceptances;
create policy "legal acceptances owner read"
  on public.legal_acceptances
  for select to authenticated
  using (auth.uid() = user_id);

-- A gravacao ocorre exclusivamente no servidor com a service role.
revoke insert, update, delete on public.legal_acceptances from anon, authenticated;
grant select on public.legal_acceptances to authenticated;

notify pgrst, 'reload schema';
