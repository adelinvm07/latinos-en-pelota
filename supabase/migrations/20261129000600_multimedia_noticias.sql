begin;

alter table public.noticias add column portada_video_url text;

-- Preserve an unrestricted bucket or extend its existing allowlist.
update storage.buckets b
set allowed_mime_types = array(
  select distinct formato
  from unnest(b.allowed_mime_types || array[
    'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif',
    'video/mp4', 'video/webm', 'video/ogg'
  ]) as tipos(formato)
)
where b.id = 'imagenes' and b.allowed_mime_types is not null;

commit;
