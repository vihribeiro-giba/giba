begin;

alter table public.agenda_date_labels
  add column if not exists color text
  check (color in ('purple', 'blue', 'green', 'orange', 'red', 'gray'));

grant insert (color), update (color) on public.agenda_date_labels to authenticated;

notify pgrst, 'reload schema';
commit;
