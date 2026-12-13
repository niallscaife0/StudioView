-- StudioView V3 recette only. No user or session is rewritten.
create schema v3_admission;
revoke all on schema v3_admission from public, anon, authenticated;
create table v3_admission.allowed_emails (
 email text primary key check (email = lower(btrim(email)) and email <> '')
);
revoke all on v3_admission.allowed_emails from public, anon, authenticated;
insert into v3_admission.allowed_emails(email)
 select distinct lower(btrim(email)) from auth.users
 where email_confirmed_at is not null and deleted_at is null and email is not null;
create function v3_admission.check_email() returns trigger
 language plpgsql security definer set search_path = '' as $$
begin
 if new.deleted_at is not null then return new; end if;
 if tg_op = 'UPDATE' and new.email is not distinct from old.email then return new; end if;
 if not exists(select 1 from v3_admission.allowed_emails a where a.email=lower(btrim(new.email))) then
   raise exception 'Registration unavailable' using errcode='42501';
 end if;
 return new;
end;
$$;
revoke all on function v3_admission.check_email() from public, anon, authenticated;
create trigger v3_admit_email before insert or update of email on auth.users
 for each row execute function v3_admission.check_email();
