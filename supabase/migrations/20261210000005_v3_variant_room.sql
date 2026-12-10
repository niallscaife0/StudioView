-- V3 : salle indépendante, maintien de la salle historique comme repli.
alter table public.variants add column room_id uuid null,
  add constraint variants_room_owner_fk foreign key (room_id, owner_id)
  references public.rooms (id, owner_id) on delete restrict;
create index variants_room_id_idx on public.variants(room_id);
update public.variants v set room_id = p.room_id
from public.presentations p where p.id = v.presentation_id and p.owner_id = v.owner_id and p.mode = 'room';

create or replace function public.validate_variant_room() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.room_id is not null and not exists (
    select 1 from public.presentations p where p.id = new.presentation_id and p.owner_id = new.owner_id and p.mode = 'room'
  ) then raise exception 'Salle autorisée uniquement pour un accrochage'; end if;
  return new;
end $$;
create trigger variants_validate_room before insert or update of room_id, presentation_id on public.variants
for each row execute function public.validate_variant_room();
revoke all on function public.validate_variant_room() from public, anon;
grant execute on function public.validate_variant_room() to authenticated;

create or replace function public.save_spatial_room(p_variant_id uuid, p_room_id uuid, p_note text, p_placements jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  update public.variants set room_id = p_room_id where id = p_variant_id;
  if not found then raise exception 'Variante introuvable ou accès non autorisé' using errcode = '42501'; end if;
  perform public.save_placements(p_variant_id, p_note, p_placements);
end $$;
revoke all on function public.save_spatial_room(uuid,uuid,text,jsonb) from public, anon;
grant execute on function public.save_spatial_room(uuid,uuid,text,jsonb) to authenticated;
