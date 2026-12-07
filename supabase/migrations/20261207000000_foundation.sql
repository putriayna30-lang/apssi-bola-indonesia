create type public.app_role as enum ('platform_super_admin','platform_security_admin','platform_support_operator','pssi_provincial_admin','pssi_regional_admin','apssi_provincial_admin','apssi_regional_admin','organization_admin','club_manager','academy_manager','eo_manager','coach','referee','parent_guardian','player','scout','finance_officer','auditor_readonly');
create type public.football_id_status as enum ('pending','active','suspended','revoked');
create type public.organization_kind as enum ('pssi','apssi','ssb','club','academy','eo','venue','partner');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  regency text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "own profile read" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own profile insert" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "own profile update" on public.profiles for update to authenticated using (id = (select auth.uid()));

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "own roles read" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind public.organization_kind not null,
  regency text,
  description text,
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);
grant select on public.organizations to anon, authenticated;
grant all on public.organizations to service_role;
alter table public.organizations enable row level security;
create policy "public orgs read" on public.organizations for select to anon, authenticated using (is_public);

create table public.organization_memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  position text,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  unique (organization_id, user_id)
);
create index on public.organization_memberships (user_id, organization_id);
grant select, insert, delete on public.organization_memberships to authenticated;
grant all on public.organization_memberships to service_role;
alter table public.organization_memberships enable row level security;
create policy "own memberships read" on public.organization_memberships for select to authenticated using (user_id = (select auth.uid()));
create policy "request membership" on public.organization_memberships for insert to authenticated with check (user_id = (select auth.uid()) and status = 'pending');
create policy "cancel pending" on public.organization_memberships for delete to authenticated using (user_id = (select auth.uid()) and status = 'pending');

create table public.football_ids (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  code text not null unique,
  status public.football_id_status not null default 'pending',
  issued_at timestamptz,
  created_at timestamptz not null default now()
);
grant select on public.football_ids to authenticated;
grant all on public.football_ids to service_role;
alter table public.football_ids enable row level security;
create policy "own id read" on public.football_ids for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare c text;
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''), new.raw_user_meta_data->>'avatar_url');
  loop
    c := 'BID-' || to_char(now(),'YYYY') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
    exit when not exists (select 1 from public.football_ids where code = c);
  end loop;
  insert into public.football_ids (user_id, code) values (new.id, c);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Public verification: minimum info only
create or replace function public.verify_football_id(_code text)
returns table (code text, status public.football_id_status, display_name text, issued_at timestamptz)
language sql stable security definer set search_path = public as $$
  select f.code, f.status,
    case when f.status = 'active' then split_part(p.full_name,' ',1) || coalesce(' ' || left(nullif(split_part(p.full_name,' ',2),''),1) || '.', '') else null end,
    f.issued_at
  from public.football_ids f join public.profiles p on p.id = f.user_id
  where f.code = upper(trim(_code))
$$;
grant execute on function public.verify_football_id(text) to anon, authenticated;

insert into public.organizations (name, kind, regency, description) values
('Asprov PSSI Sulawesi Selatan','pssi','Kota Makassar','Asosiasi Provinsi PSSI Sulawesi Selatan.'),
('APSSI Sulawesi Selatan','apssi','Kota Makassar','Asosiasi Pengelola Sekolah Sepakbola Indonesia wilayah Sulawesi Selatan.');