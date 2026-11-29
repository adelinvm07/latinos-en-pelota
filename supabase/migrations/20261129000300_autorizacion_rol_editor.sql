begin;

create or replace function public.cambiar_rol_editor(p_usuario_id uuid, p_rol text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  usuarios jsonb;
begin
  -- Reutiliza la misma autorizacion que abre Usuarios en el panel.
  usuarios := public.listar_usuarios();

  if p_rol is null or p_rol not in ('editor', 'user') then
    raise exception 'Rol no permitido' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from jsonb_to_recordset(usuarios) as u(id uuid, rol text)
    where u.id = p_usuario_id and u.rol in ('user', 'editor')
  ) then
    raise exception 'Esta cuenta no admite un cambio al rol de editor' using errcode = '42501';
  end if;

  update auth.users as destino
  set raw_app_meta_data = coalesce(destino.raw_app_meta_data, '{}'::jsonb)
    || jsonb_build_object('role', p_rol)
  where destino.id = p_usuario_id
    and coalesce(destino.raw_app_meta_data ->> 'role', 'user') in ('user', 'editor');

  if not found then
    raise exception 'Esta cuenta no admite un cambio al rol de editor' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.cambiar_rol_editor(uuid, text) from public, anon;
grant execute on function public.cambiar_rol_editor(uuid, text) to authenticated;

commit;
