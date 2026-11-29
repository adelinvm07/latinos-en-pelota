begin;

alter table public.comentarios
  add column if not exists estado text,
  add column rechazado boolean not null default false;

alter table public.comentarios alter column estado set default 'pendiente';
alter table public.comentarios enable row level security;

create policy comentarios_limitar_lectura_moderacion on public.comentarios
  as restrictive for select to anon, authenticated
  using (
    (not rechazado and coalesce(estado::text, 'aprobado') = 'aprobado')
    or auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'
  );

create policy comentarios_admin_leer_moderacion on public.comentarios
  for select to authenticated
  using (auth.jwt() -> 'app_metadata' ->> 'role' = 'admin');

create policy comentarios_validar_estado_inicial on public.comentarios
  as restrictive for insert to anon, authenticated
  with check (estado::text = 'pendiente' and not rechazado);

create function public.proteger_estado_comentario()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated')
    and (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin'
    and (new.estado is distinct from old.estado
      or new.rechazado is distinct from old.rechazado) then
    raise exception 'Se requieren permisos de moderacion' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger comentarios_proteger_estado
before update on public.comentarios
for each row execute function public.proteger_estado_comentario();

create function public.listar_comentarios_editor()
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id,
    'noticia_id', c.noticia_id,
    'autor', c.autor,
    'contenido', c.contenido,
    'created_at', c.created_at,
    'estado', c.estado,
    'rechazado', c.rechazado,
    'articulo', n.titulo
  ) order by c.created_at desc, c.id desc), '[]'::jsonb)
  from public.comentarios c
  join public.noticias n on n.id = c.noticia_id
  join auth.users u on u.id = n.autor_id
  where u.id = auth.uid()
    and u.raw_app_meta_data ->> 'role' = 'editor'
    and auth.jwt() -> 'app_metadata' ->> 'role' = 'editor';
$$;

create function public.moderar_comentario_editor(p_id bigint, p_aprobar boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_aprobar is null then
    raise exception 'Estado de moderacion no valido' using errcode = '22023';
  end if;

  if (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'editor'
    or not exists (
      select 1 from auth.users
      where id = auth.uid() and raw_app_meta_data ->> 'role' = 'editor'
    ) then
    raise exception 'Se requiere el rol de editor' using errcode = '42501';
  end if;

  if p_aprobar then
    update public.comentarios c
    set estado = 'aprobado', rechazado = false
    from public.noticias n
    where c.id = p_id and n.id = c.noticia_id and n.autor_id = auth.uid();
  else
    update public.comentarios c
    set rechazado = true
    from public.noticias n
    where c.id = p_id and n.id = c.noticia_id and n.autor_id = auth.uid();
  end if;

  if not found then
    raise exception 'Solo puedes moderar comentarios en tus noticias' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.listar_comentarios_editor() from public, anon;
grant execute on function public.listar_comentarios_editor() to authenticated;
revoke all on function public.moderar_comentario_editor(bigint, boolean) from public, anon;
grant execute on function public.moderar_comentario_editor(bigint, boolean) to authenticated;

commit;
