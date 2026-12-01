begin;

create table if not exists public.agenda_date_labels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default public.giba_current_account_user_id()
    references auth.users(id) on delete cascade,
  label_date date not null,
  title text not null check (char_length(btrim(title)) between 1 and 60),
  kind text not null check (kind in ('holiday', 'important')),
  created_at timestamptz not null default now()
);

create index if not exists agenda_date_labels_account_date_idx
  on public.agenda_date_labels (user_id, label_date, created_at, id);

alter table public.agenda_date_labels enable row level security;
revoke all on public.agenda_date_labels from public, anon, authenticated;
grant select, delete on public.agenda_date_labels to authenticated;
grant insert (label_date, title, kind), update (title, kind)
  on public.agenda_date_labels to authenticated;

drop policy if exists agenda_date_labels_account_access on public.agenda_date_labels;
create policy agenda_date_labels_account_access
  on public.agenda_date_labels
  for all to authenticated
  using (
    user_id = (select public.giba_current_account_user_id())
    and (select public.giba_has_module_access('agenda'))
  )
  with check (
    user_id = (select public.giba_current_account_user_id())
    and (select public.giba_has_module_access('agenda'))
  );

notify pgrst, 'reload schema';
commit;
