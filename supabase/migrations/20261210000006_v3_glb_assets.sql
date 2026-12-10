-- V3 : médias GLB dans le bucket privé existant.
alter table public.assets drop constraint assets_mime_type_check;
alter table public.assets add constraint assets_mime_type_check check (
  mime_type in ('image/jpeg','image/png','image/webp','model/gltf-binary')
  and (mime_type <> 'model/gltf-binary' or kind = 'model3d')
);
update storage.buckets set allowed_mime_types = array['image/jpeg','image/png','image/webp','model/gltf-binary'] where id = 'media';
