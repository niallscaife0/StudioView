-- Snapshots privés, références FK aux médias, aucune modification du snapshot.
create table public.spatial_archives (
 id uuid primary key, owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(), snapshot jsonb not null,
 unique(id,owner_id),
 check(jsonb_typeof(snapshot)='object' and snapshot->>'id'=id::text and snapshot->>'schemaVersion'='1')
);
create table public.archive_assets (
 archive_id uuid not null, asset_id uuid not null,
 owner_id uuid not null default auth.uid(),
 primary key(archive_id,asset_id),
 foreign key(archive_id,owner_id) references public.spatial_archives(id,owner_id) on delete cascade,
 foreign key(asset_id,owner_id) references public.assets(id,owner_id) on delete restrict
);
create index archive_assets_asset_idx on public.archive_assets(asset_id,owner_id);
alter table public.spatial_archives enable row level security;
alter table public.spatial_archives force row level security;
alter table public.archive_assets enable row level security;
alter table public.archive_assets force row level security;
revoke all on public.spatial_archives,public.archive_assets from public,anon,authenticated;
grant select,insert,delete on public.spatial_archives to authenticated;
grant select,insert on public.archive_assets to authenticated;
create policy archive_read on public.spatial_archives for select to authenticated using(owner_id=(select auth.uid()));
create policy archive_insert on public.spatial_archives for insert to authenticated with check(owner_id=(select auth.uid()));
create policy archive_delete on public.spatial_archives for delete to authenticated using(owner_id=(select auth.uid()));
create policy archive_asset_read on public.archive_assets for select to authenticated using(owner_id=(select auth.uid()));
create policy archive_asset_insert on public.archive_assets for insert to authenticated with check(owner_id=(select auth.uid()));
create function public.bind_archive_assets() returns trigger language plpgsql security invoker set search_path='' as $fn$
begin
 if jsonb_typeof(new.snapshot->'assets') is distinct from 'array' or jsonb_array_length(new.snapshot->'assets')>40 then raise exception 'Médias invalides'; end if;
 insert into public.archive_assets(archive_id,asset_id) select new.id,(a->>'id')::uuid from jsonb_array_elements(new.snapshot->'assets') a;
 return new;
end $fn$;
revoke all on function public.bind_archive_assets() from public,anon;
grant execute on function public.bind_archive_assets() to authenticated;
create trigger archive_bind_assets after insert on public.spatial_archives for each row execute function public.bind_archive_assets();
create function public.create_spatial_archive(p_id uuid,p_snapshot jsonb) returns void language plpgsql security invoker set search_path='' as $fn$
begin
 insert into public.spatial_archives(id,snapshot) values(p_id,p_snapshot);
end $fn$;
revoke all on function public.create_spatial_archive(uuid,jsonb) from public,anon;
grant execute on function public.create_spatial_archive(uuid,jsonb) to authenticated;
-- Les fichiers référencés ne peuvent plus être remplacés ni supprimés via Storage API.
create policy archive_media_no_delete on storage.objects as restrictive for delete to authenticated
using(bucket_id<>'media' or not exists(select 1 from public.archive_assets aa join public.assets a on a.id=aa.asset_id and a.owner_id=aa.owner_id where a.storage_path=storage.objects.name or a.thumb_path=storage.objects.name));
create policy archive_media_no_update on storage.objects as restrictive for update to authenticated
using(bucket_id<>'media' or not exists(select 1 from public.archive_assets aa join public.assets a on a.id=aa.asset_id and a.owner_id=aa.owner_id where a.storage_path=storage.objects.name or a.thumb_path=storage.objects.name))
with check(bucket_id<>'media' or not exists(select 1 from public.archive_assets aa join public.assets a on a.id=aa.asset_id and a.owner_id=aa.owner_id where a.storage_path=storage.objects.name or a.thumb_path=storage.objects.name));
