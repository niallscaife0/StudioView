alter table public.variants add column viewpoints jsonb not null default '[]'::jsonb;
alter table public.variants add constraint variants_viewpoints_shape check (case when jsonb_typeof(viewpoints)='array' then jsonb_array_length(viewpoints)<=30 else false end);
create function public.save_spatial_viewpoints(p_variant_id uuid,p_room_id uuid,p_lighting jsonb,p_note text,p_placements jsonb,p_viewpoints jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  update public.variants set viewpoints=p_viewpoints where id=p_variant_id;
  if not found then raise exception 'Variante introuvable ou accès non autorisé' using errcode='42501'; end if;
  perform public.save_spatial_lighting(p_variant_id,p_room_id,p_lighting,p_note,p_placements);
end $$;
revoke all on function public.save_spatial_viewpoints(uuid,uuid,jsonb,text,jsonb,jsonb) from public,anon;
grant execute on function public.save_spatial_viewpoints(uuid,uuid,jsonb,text,jsonb,jsonb) to authenticated;
