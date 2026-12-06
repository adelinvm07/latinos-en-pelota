begin;

create table if not exists public.sobre_nosotros (
  id integer primary key default 1 check (id = 1),
  titulo text not null default '',
  subtitulo text not null default '',
  contenido text not null default '',
  mision text not null default '',
  vision text not null default '',
  actualizado_en timestamptz not null default now(),
  actualizado_por uuid references auth.users(id) on delete set null
);

create or replace function public.actualizar_auditoria_sobre_nosotros()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.id := 1;
  new.actualizado_en := now();
  if auth.uid() is not null then
    new.actualizado_por := auth.uid();
  end if;
  return new;
end;
$$;

drop trigger if exists sobre_nosotros_auditoria on public.sobre_nosotros;
create trigger sobre_nosotros_auditoria
before insert or update on public.sobre_nosotros
for each row execute function public.actualizar_auditoria_sobre_nosotros();

alter table public.sobre_nosotros enable row level security;

drop policy if exists sobre_nosotros_lectura_publica on public.sobre_nosotros;
create policy sobre_nosotros_lectura_publica on public.sobre_nosotros
  for select to anon, authenticated
  using (true);

drop policy if exists sobre_nosotros_admin_insertar on public.sobre_nosotros;
create policy sobre_nosotros_admin_insertar on public.sobre_nosotros
  for insert to authenticated
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists sobre_nosotros_admin_actualizar on public.sobre_nosotros;
create policy sobre_nosotros_admin_actualizar on public.sobre_nosotros
  for update to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists sobre_nosotros_admin_eliminar on public.sobre_nosotros;
create policy sobre_nosotros_admin_eliminar on public.sobre_nosotros
  for delete to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

revoke all on public.sobre_nosotros from public;
grant select on public.sobre_nosotros to anon, authenticated;
grant insert, update, delete on public.sobre_nosotros to authenticated;

insert into public.sobre_nosotros (id, titulo, subtitulo, contenido, mision, vision)
values (
  1,
  '',
  '',
  '',
  '',
  ''
)
on conflict (id) do nothing;

commit;