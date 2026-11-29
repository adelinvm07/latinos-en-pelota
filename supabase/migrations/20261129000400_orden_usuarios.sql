begin;

create function public.listar_usuarios_con_fecha()
returns table (id uuid, email text, rol text, creado_en timestamptz)
language sql
security definer
set search_path = ''
as $$
  select u.id, u.email, u.rol, a.created_at
  from public.listar_usuarios_con_editores() u
  join auth.users a on a.id = u.id;
$$;

revoke all on function public.listar_usuarios_con_fecha() from public, anon;
grant execute on function public.listar_usuarios_con_fecha() to authenticated;

commit;
