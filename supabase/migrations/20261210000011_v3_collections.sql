create table public.artwork_collections (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 title text not null check(length(btrim(title)) between 1 and 200), created_at timestamptz not null default now(), unique(id,owner_id)
);
create table public.collection_artworks (
 collection_id uuid not null, artwork_id uuid not null, owner_id uuid not null default auth.uid(), ordinal integer not null check(ordinal>=0),
 primary key(collection_id,artwork_id), foreign key(collection_id,owner_id) references public.artwork_collections(id,owner_id) on delete cascade,
 foreign key(artwork_id,owner_id) references public.artworks(id,owner_id) on delete cascade
);
create index collection_artwork_idx on public.collection_artworks(artwork_id,owner_id);
do $policy$ declare t text; begin foreach t in array array['artwork_collections','collection_artworks'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('alter table public.%I force row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 execute format('create policy own_select on public.%I for select to authenticated using(owner_id=(select auth.uid()))',t);
 execute format('create policy own_insert on public.%I for insert to authenticated with check(owner_id=(select auth.uid()))',t);
 execute format('create policy own_update on public.%I for update to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()))',t);
 execute format('create policy own_delete on public.%I for delete to authenticated using(owner_id=(select auth.uid()))',t);
 end loop; end $policy$;
create function public.save_artwork_collection(p_id uuid,p_title text,p_artwork_ids uuid[]) returns void language plpgsql security invoker set search_path='' as $fn$
begin
 update public.artwork_collections set title=p_title where id=p_id;
 if not found then raise exception 'Collection introuvable' using errcode='42501';end if;
 delete from public.collection_artworks where collection_id=p_id;
 insert into public.collection_artworks(collection_id,artwork_id,ordinal) select p_id,a,(n-1)::integer from unnest(p_artwork_ids) with ordinality as x(a,n);
end $fn$;
revoke all on function public.save_artwork_collection(uuid,text,uuid[]) from public,anon;
grant execute on function public.save_artwork_collection(uuid,text,uuid[]) to authenticated;
