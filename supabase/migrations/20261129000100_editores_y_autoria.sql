begin;

alter table public.noticias
  add column autor_id uuid references auth.users(id) on delete set null,
  add column autor text;

create index noticias_autor_id_idx on public.noticias (autor_id);

create function public.asignar_autor_noticia()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  perfil jsonb := auth.jwt() -> 'user_metadata';
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.autor_id := auth.uid();
      new.autor := coalesce(
        nullif(btrim(perfil ->> 'nombre'), ''),
        nullif(btrim(perfil ->> 'full_name'), ''),
        'Redacción'
      );
    end if;

    if auth.jwt() -> 'app_metadata' ->> 'role' = 'editor'
      and new.es_destacada is true then
      raise exception 'Solo un administrador puede destacar noticias' using errcode = '42501';
    end if;
  elsif auth.jwt() -> 'app_metadata' ->> 'role' = 'editor' then
    if new.autor_id is distinct from old.autor_id
      or new.autor is distinct from old.autor
      or new.es_destacada is distinct from old.es_destacada then
      raise exception 'El editor no puede cambiar la autoria ni el destaque' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger asignar_autor_noticia
before insert or update on public.noticias
for each row execute function public.asignar_autor_noticia();

alter table public.noticias enable row level security;

-- Las reglas restrictivas también se aplican si ya existen otras políticas permisivas.
create policy noticias_editor_limitar_lectura on public.noticias
  as restrictive for select to authenticated
  using (
    (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'editor'
    or estado = 'publicado' or autor_id = (select auth.uid())
  );

create policy noticias_editor_limitar_insercion on public.noticias
  as restrictive for insert to authenticated
  with check (
    (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'editor'
    or autor_id = (select auth.uid())
  );

create policy noticias_editor_limitar_edicion on public.noticias
  as restrictive for update to authenticated
  using (
    (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'editor'
    or autor_id = (select auth.uid())
  )
  with check (
    (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'editor'
    or autor_id = (select auth.uid())
  );

create policy noticias_editor_limitar_eliminacion on public.noticias
  as restrictive for delete to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'editor');

create policy noticias_editor_leer on public.noticias
  for select to authenticated
  using (
    auth.jwt() -> 'app_metadata' ->> 'role' = 'editor'
    and (estado = 'publicado' or autor_id = (select auth.uid()))
  );

create policy noticias_editor_crear on public.noticias
  for insert to authenticated
  with check (
    auth.jwt() -> 'app_metadata' ->> 'role' = 'editor'
    and autor_id = (select auth.uid())
  );

create policy noticias_editor_editar on public.noticias
  for update to authenticated
  using (
    auth.jwt() -> 'app_metadata' ->> 'role' = 'editor'
    and autor_id = (select auth.uid())
  )
  with check (
    auth.jwt() -> 'app_metadata' ->> 'role' = 'editor'
    and autor_id = (select auth.uid())
  );

create policy imagenes_editor_subir on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'imagenes'
    and auth.jwt() -> 'app_metadata' ->> 'role' = 'editor'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create function public.listar_usuarios_con_editores()
returns table (id uuid, email text, rol text)
language sql
security definer
set search_path = ''
as $$
  select u.id, u.email,
    case
      when a.raw_app_meta_data ->> 'role' = 'owner' then 'owner'
      when a.raw_app_meta_data ->> 'role' = 'editor' then 'editor'
      else u.rol
    end
  from jsonb_to_recordset(public.listar_usuarios()) as u(id uuid, email text, rol text)
  join auth.users a on a.id = u.id
  order by u.email, u.id
$$;

create function public.cambiar_rol_editor(p_usuario_id uuid, p_rol text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin'
    or not exists (
      select 1 from auth.users
      where id = auth.uid() and raw_app_meta_data ->> 'role' = 'admin'
    ) then
    raise exception 'Se requiere el rol de administrador' using errcode = '42501';
  end if;

  if p_rol is null or p_rol not in ('editor', 'user') then
    raise exception 'Rol no permitido' using errcode = '22023';
  end if;

  update auth.users
  set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
    || jsonb_build_object('role', p_rol)
  where id = p_usuario_id
    and exists (
      select 1 from public.listar_usuarios_con_editores() u
      where u.id = p_usuario_id and u.rol in ('user', 'editor')
    )
    and coalesce(raw_app_meta_data ->> 'role', 'user') in ('user', 'editor');

  if not found then
    raise exception 'No se pudo cambiar el rol de esta cuenta' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.listar_usuarios_con_editores() from public, anon;
grant execute on function public.listar_usuarios_con_editores() to authenticated;
revoke all on function public.cambiar_rol_editor(uuid, text) from public, anon;
grant execute on function public.cambiar_rol_editor(uuid, text) to authenticated;

commit;
