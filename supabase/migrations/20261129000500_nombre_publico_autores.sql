begin;

create function public.nombre_publico_perfil(perfil jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when char_length(nombre) between 2 and 40 then nombre end
  from (select coalesce(
    nullif(btrim(perfil ->> 'nombre'), ''),
    nullif(btrim(perfil ->> 'full_name'), '')
  ) as nombre) p;
$$;

create function public.nombre_publico_actual()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select public.nombre_publico_perfil(u.raw_user_meta_data)
  from auth.users u
  where u.id = auth.uid();
$$;

revoke all on function public.nombre_publico_actual() from public, anon;
grant execute on function public.nombre_publico_actual() to authenticated;

create or replace function public.asignar_autor_noticia()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  rol text := auth.jwt() -> 'app_metadata' ->> 'role';
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.autor_id := auth.uid();
      new.autor := public.nombre_publico_actual();
      if new.autor is null and rol in ('editor', 'admin') then
        raise exception 'Guarda tu nombre publico en Mi perfil antes de crear una noticia'
          using errcode = '23514';
      end if;
      new.autor := coalesce(new.autor, 'Redacción');
    end if;

    if rol = 'editor' and new.es_destacada is true then
      raise exception 'Solo un administrador puede destacar noticias' using errcode = '42501';
    end if;
  elsif rol = 'editor' then
    if new.autor_id is distinct from old.autor_id
      or new.es_destacada is distinct from old.es_destacada
      or (current_user in ('anon', 'authenticated') and new.autor is distinct from old.autor) then
      raise exception 'El editor no puede cambiar la autoria ni el destaque' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create function public.actualizar_firmas_de_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  firma text := public.nombre_publico_perfil(new.raw_user_meta_data);
begin
  if firma is not null
    and firma is distinct from public.nombre_publico_perfil(old.raw_user_meta_data) then
    update public.noticias
    set autor = firma
    where autor_id = new.id and autor is distinct from firma;
  end if;
  return new;
end;
$$;

revoke all on function public.actualizar_firmas_de_perfil() from public, anon, authenticated;

create trigger actualizar_firmas_de_perfil
after update of raw_user_meta_data on auth.users
for each row execute function public.actualizar_firmas_de_perfil();

update public.noticias n
set autor = public.nombre_publico_perfil(u.raw_user_meta_data)
from auth.users u
where n.autor_id = u.id
  and public.nombre_publico_perfil(u.raw_user_meta_data) is not null
  and n.autor is distinct from public.nombre_publico_perfil(u.raw_user_meta_data);

commit;
