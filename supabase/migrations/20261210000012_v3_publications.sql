-- Métadonnées privées des publications. Aucun accès anonyme aux tables.
create table public.spatial_publications (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 archive_id uuid not null,
 token_hash text not null unique check(token_hash ~ '^[0-9a-f]{64}$'),
 created_at timestamptz not null default now(),
 expires_at timestamptz,
 revoked_at timestamptz,
 foreign key(archive_id,owner_id) references public.spatial_archives(id,owner_id) on delete cascade,
 check(expires_at is null or expires_at>created_at)
);
create index spatial_publications_archive_idx on public.spatial_publications(archive_id,owner_id);
alter table public.spatial_publications enable row level security;
alter table public.spatial_publications force row level security;
revoke all on public.spatial_publications from public,anon,authenticated;
grant select,insert,delete on public.spatial_publications to authenticated;
grant update(revoked_at) on public.spatial_publications to authenticated;
create policy publication_select on public.spatial_publications for select to authenticated using(owner_id=(select auth.uid()));
create policy publication_insert on public.spatial_publications for insert to authenticated with check(owner_id=(select auth.uid()) and revoked_at is null);
create policy publication_revoke on public.spatial_publications for update to authenticated using(owner_id=(select auth.uid()) and revoked_at is null) with check(owner_id=(select auth.uid()) and revoked_at is not null);
create policy publication_delete on public.spatial_publications for delete to authenticated using(owner_id=(select auth.uid()));
-- Aucun RPC anonyme. Un endpoint dédié vérifiera le hash et l'archive avant accès.
