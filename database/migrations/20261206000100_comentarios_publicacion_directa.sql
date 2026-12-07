begin;

alter table public.comentarios
  add column if not exists avatar_url text;

alter table public.comentarios
  alter column estado set default 'aprobado';

update public.comentarios
set estado = 'aprobado'
where coalesce(rechazado, false) = false
  and (estado is null or estado::text = 'pendiente');

drop policy if exists comentarios_validar_estado_inicial on public.comentarios;

create policy comentarios_validar_estado_inicial on public.comentarios
  as restrictive for insert to anon, authenticated
  with check (estado::text = 'aprobado' and coalesce(rechazado, false) = false);

commit;
