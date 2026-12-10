-- V3 : échelle indépendante par placement, rétrocompatible avec V2.
alter table public.placements add column scale numeric not null default 1 check (scale between 0.1 and 10);

create or replace function public.save_placements(p_variant_id uuid, p_note text, p_placements jsonb)
returns void
language plpgsql security invoker set search_path = '' as $$
declare
  n integer;
begin
  if jsonb_typeof(p_placements) is distinct from 'array' then
    raise exception 'p_placements doit être un tableau JSON';
  end if;
  if jsonb_array_length(p_placements) > 40 then
    raise exception 'trop d''œuvres placées (40 au maximum)';
  end if;

  update public.variants set note = nullif(btrim(coalesce(p_note, '')), '') where id = p_variant_id;
  get diagnostics n = row_count;
  if n = 0 then
    raise exception 'variante introuvable ou accès non autorisé' using errcode = '42501';
  end if;

  delete from public.placements where variant_id = p_variant_id;

  insert into public.placements (id, variant_id, artwork_id, asset_id, ordinal, x_cm, z_cm, rotation_deg, elevation_cm, scale)
  select coalesce((e.item ->> 'id')::uuid, gen_random_uuid()),
         p_variant_id,
         (e.item ->> 'artworkId')::uuid,
         nullif(e.item ->> 'assetId', '')::uuid,
         (e.ord - 1)::integer,
         (e.item ->> 'xCm')::numeric,
         (e.item ->> 'zCm')::numeric,
         coalesce((e.item ->> 'rotationDeg')::numeric, 0),
         coalesce((e.item ->> 'elevationCm')::numeric, 0),
         coalesce((e.item ->> 'scale')::numeric, 1)
  from jsonb_array_elements(p_placements) with ordinality as e(item, ord);
end $$;

revoke all on function public.save_placements(uuid, text, jsonb) from public, anon;
grant execute on function public.save_placements(uuid, text, jsonb) to authenticated;
