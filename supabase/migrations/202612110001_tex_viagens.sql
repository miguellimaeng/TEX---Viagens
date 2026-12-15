create table public.tex_viagens_trips (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null check (id ~ '^[a-zA-Z0-9-]{1,100}$'),
  trip jsonb not null check (jsonb_typeof(trip) = 'object' and trip ? 'id' and trip ->> 'id' = id and trip ? 'stops' and jsonb_typeof(trip -> 'stops') = 'array' and trip ? 'title' and jsonb_typeof(trip -> 'title') = 'string'),
  revision uuid not null default gen_random_uuid(),
  primary key (owner_id,id)
);
alter table public.tex_viagens_trips enable row level security;
revoke all on public.tex_viagens_trips from public, anon, authenticated;
grant select on public.tex_viagens_trips to authenticated;
grant insert (id,trip), update (trip) on public.tex_viagens_trips to authenticated;
create policy read_own on public.tex_viagens_trips for select to authenticated using (owner_id = (select auth.uid()));
create policy insert_own on public.tex_viagens_trips for insert to authenticated with check (owner_id = (select auth.uid()));
create policy update_own on public.tex_viagens_trips for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create function public.tex_viagens_revision() returns trigger language plpgsql set search_path = '' as $$
begin
  new.revision := gen_random_uuid();
  return new;
end;
$$;
create trigger tex_viagens_revision before update on public.tex_viagens_trips for each row execute function public.tex_viagens_revision();
