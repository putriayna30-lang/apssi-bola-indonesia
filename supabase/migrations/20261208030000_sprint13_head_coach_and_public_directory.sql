-- Migration: Sprint 13 - Head Coach Assignment, Coaching Careers, and Public Directory
-- Description: Tabel coaching_careers, RPC assign_team_head_coach dengan validasi lisensi, dan RPC direktori publik pelatih.

create table if not exists public.coaching_careers (
	id uuid primary key default gen_random_uuid(),
	coach_id uuid not null references public.coaches(id) on delete cascade,
	club_name text not null,
	role_title text not null default 'Head Coach',
	start_year integer not null check (start_year >= 1970 and start_year <= 2100),
	end_year integer check (end_year is null or end_year >= start_year),
	achievements text,
	created_at timestamptz not null default now()
);

create index if not exists idx_coaching_careers_coach on public.coaching_careers(coach_id);

alter table public.coaching_careers enable row level security;
revoke all on public.coaching_careers from anon, public;
grant select on public.coaching_careers to anon;
grant select, insert, update, delete on public.coaching_careers to authenticated;

DO $$
BEGIN
	if not exists (select 1 from pg_policies where schemaname='public' and tablename='coaching_careers' and policyname='public read verified coach careers') then
		create policy "public read verified coach careers" on public.coaching_careers
		for select to anon, authenticated
		using (
			exists (
				select 1 from public.coaches c
				where c.id = coaching_careers.coach_id and c.status = 'verified'
			)
		);
	end if;
	if not exists (select 1 from pg_policies where schemaname='public' and tablename='coaching_careers' and policyname='coaches manage own careers') then
		create policy "coaches manage own careers" on public.coaching_careers
		for all to authenticated
		using (
			exists (
				select 1 from public.coaches c
				where c.id = coaching_careers.coach_id and c.user_id = (select auth.uid())
			)
		)
		with check (
			exists (
				select 1 from public.coaches c
				where c.id = coaching_careers.coach_id and c.user_id = (select auth.uid())
			)
		);
	end if;
END;
$$;

create or replace function public.assign_team_head_coach(
	_team_id uuid,
	_coach_user_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
	v_caller_id uuid := auth.uid();
	v_team record;
	v_age_category record;
	v_coach record;
	v_is_authorized boolean := false;
begin
	if v_caller_id is null then
		raise exception 'Akses ditolak: pengguna belum masuk.' using errcode = '42501';
	end if;

	select * into v_team from public.teams where id = _team_id;
	if not found then
		raise exception 'Tim tidak ditemukan.' using errcode = 'P0002';
	end if;

	select exists (
		select 1 from public.organization_memberships om
		where om.user_id = v_caller_id
			and om.organization_id = v_team.organization_id
			and om.status = 'active'
			and om.position in ('Ketua', 'Pengurus', 'Manager', 'Sekretaris', 'Kepala Sekolah')
	) into v_is_authorized;

	if not v_is_authorized and not public.has_role(v_caller_id, 'platform_super_admin'::public.app_role) then
		raise exception 'Akses ditolak: Anda bukan pengurus yang berwenang atas tim ini.' using errcode = '42501';
	end if;

	if _coach_user_id is null then
		update public.teams set head_coach_user_id = null, updated_at = now() where id = _team_id;
		insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
		values ('teams', _team_id, 'UPDATE', jsonb_build_object('head_coach_user_id', null, 'reason', 'Pelepasan pelatih kepala tim'), v_caller_id);
		return jsonb_build_object('success', true, 'action', 'removed', 'team_id', _team_id);
	end if;

	select * into v_age_category from public.age_categories where id = v_team.age_category_id;
	select * into v_coach from public.coaches where user_id = _coach_user_id and status = 'verified';
	if not found then
		raise exception 'Pelatih tidak ditemukan atau belum berstatus Terverifikasi APSSI.' using errcode = '22023';
	end if;

	if v_age_category.code in ('U10', 'U12', 'U13') then
		if v_coach.highest_license not in ('d_national', 'c_afc_pssi', 'b_afc_pssi', 'a_afc_pssi', 'pro_afc') then
			raise exception 'Kategori usia % mensyaratkan pelatih kepala memiliki minimal Lisensi D Nasional.', v_age_category.name using errcode = '22023';
		end if;
	end if;

	if v_age_category.code in ('U15', 'U17', 'U20', 'SENIOR') then
		if v_coach.highest_license not in ('c_afc_pssi', 'b_afc_pssi', 'a_afc_pssi', 'pro_afc') then
			raise exception 'Kategori usia % mensyaratkan pelatih kepala memiliki minimal Lisensi C AFC / PSSI.', v_age_category.name using errcode = '22023';
		end if;
	end if;

	update public.teams set head_coach_user_id = _coach_user_id, updated_at = now() where id = _team_id;
	insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
	values ('teams', _team_id, 'UPDATE', jsonb_build_object('head_coach_user_id', _coach_user_id, 'coach_highest_license', v_coach.highest_license, 'reason', 'Penunjukan pelatih kepala tim terverifikasi APSSI'), v_caller_id);

	return jsonb_build_object('success', true, 'action', 'assigned', 'team_id', _team_id,
		'head_coach_user_id', _coach_user_id, 'highest_license', v_coach.highest_license);
end;
$$;
revoke all on function public.assign_team_head_coach(uuid, uuid) from public, anon;
grant execute on function public.assign_team_head_coach(uuid, uuid) to authenticated;

create or replace function public.get_public_coaches_directory(
	_regency text default null,
	_license_level text default null,
	_search text default null,
	_limit integer default 50
)
returns table (
	coach_id uuid,
	user_id uuid,
	full_name text,
	regency text,
	highest_license public.coach_license_level,
	specialization text,
	years_of_experience integer,
	apssi_kta_number text,
	coaching_philosophy text,
	verified_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
	return query
	select c.id, c.user_id, p.full_name, p.regency, c.highest_license, c.specialization,
		c.years_of_experience, c.apssi_kta_number, c.coaching_philosophy, c.verified_at
	from public.coaches c
	join public.profiles p on p.id = c.user_id
	where c.status = 'verified'
		and (_regency is null or trim(_regency) = '' or p.regency = _regency)
		and (_license_level is null or trim(_license_level) = '' or c.highest_license::text = _license_level)
		and (_search is null or trim(_search) = '' or p.full_name ilike '%' || trim(_search) || '%' or c.apssi_kta_number ilike '%' || trim(_search) || '%')
	order by
		case c.highest_license
			when 'pro_afc' then 10 when 'a_afc_pssi' then 9 when 'b_afc_pssi' then 8
			when 'c_afc_pssi' then 7 when 'd_national' then 6 else 1
		end desc,
		c.years_of_experience desc,
		p.full_name asc
	limit greatest(1, least(coalesce(_limit, 50), 50));
end;
$$;
revoke all on function public.get_public_coaches_directory(text, text, text, integer) from public;
grant execute on function public.get_public_coaches_directory(text, text, text, integer) to anon, authenticated;

create or replace function public.lookup_verified_coaches_for_assignment(
	_query text default null
)
returns table (
	coach_id uuid,
	user_id uuid,
	full_name text,
	regency text,
	highest_license public.coach_license_level,
	specialization text,
	years_of_experience integer,
	apssi_kta_number text
)
language plpgsql
security definer
set search_path = public
as $$
begin
	return query
	select c.id, c.user_id, p.full_name, p.regency, c.highest_license, c.specialization,
		c.years_of_experience, c.apssi_kta_number
	from public.coaches c
	join public.profiles p on p.id = c.user_id
	where c.status = 'verified'
		and (_query is null or trim(_query) = '' or p.full_name ilike '%' || trim(_query) || '%' or c.apssi_kta_number ilike '%' || trim(_query) || '%')
	order by p.full_name asc
	limit 30;
end;
$$;
revoke all on function public.lookup_verified_coaches_for_assignment(text) from public, anon;
grant execute on function public.lookup_verified_coaches_for_assignment(text) to authenticated;
