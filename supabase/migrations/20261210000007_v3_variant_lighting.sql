alter table public.variants add column lighting jsonb null;
alter table public.variants add constraint variants_lighting_shape check (
 lighting is null or (
 jsonb_typeof(lighting) = 'object'
 and lighting ?& array['ambientIntensity','directionalIntensity','azimuthDeg','elevationDeg']
 and jsonb_typeof(lighting->'ambientIntensity') = 'number'
 and jsonb_typeof(lighting->'directionalIntensity') = 'number'
 and jsonb_typeof(lighting->'azimuthDeg') = 'number'
 and jsonb_typeof(lighting->'elevationDeg') = 'number'
 and (lighting->>'ambientIntensity')::numeric between 0 and 3
 and (lighting->>'directionalIntensity')::numeric between 0 and 5
 and (lighting->>'azimuthDeg')::numeric between -180 and 180
 and (lighting->>'elevationDeg')::numeric between 0 and 90
 ));
create function public.save_spatial_lighting(p_variant_id uuid,p_room_id uuid,p_lighting jsonb,p_note text,p_placements jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  update public.variants set lighting = p_lighting where id = p_variant_id;
  if not found then raise exception 'Variante introuvable ou accès non autorisé' using errcode = '42501'; end if;
  perform public.save_spatial_room(p_variant_id,p_room_id,p_note,p_placements);
end $$;
revoke all on function public.save_spatial_lighting(uuid,uuid,jsonb,text,jsonb) from public,anon;
grant execute on function public.save_spatial_lighting(uuid,uuid,jsonb,text,jsonb) to authenticated;
