create or replace function public.get_club_registration_queue(_organization_id uuid)
returns table (
	registration_id uuid,
	team_id uuid,
	team_name text,
	age_category_code text,
	player_full_name text,
	player_age integer,
	is_minor boolean,
	"position" text,
	requested_jersey integer,
	status text,
	registered_at timestamptz,
	guardian_verified boolean,
	football_id_code text
)
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_minor record;
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	if not exists (
		select 1
		from public.organization_memberships om
		join public.user_roles ur on ur.user_id = om.user_id
		where om.organization_id = _organization_id
			and om.user_id = v_actor
			and om.status = 'active'
			and ur.role in ('club_manager', 'academy_manager', 'organization_admin')
	) then
		raise exception 'Tidak berwenang mengakses antrean organisasi ini.' using errcode = '42501';
	end if;

	for v_minor in
		select distinct p.user_id
		from public.player_registrations pr
		join public.teams t on t.id = pr.team_id
		join public.players p on p.id = pr.player_id
		join lateral (
			select iv.birth_date from public.identity_verifications iv
			where iv.user_id = p.user_id and iv.status = 'verified'
			order by iv.verified_at desc nulls last limit 1
		) verified_identity on true
		where t.organization_id = _organization_id
			and extract(year from age(current_date, verified_identity.birth_date)) < 18
	loop
		perform public.log_sensitive_data_access(
			v_minor.user_id, 'club_registration_review', null,
			'Tinjauan registrasi pemain anak oleh pengurus klub',
			jsonb_build_object('organization_id', _organization_id)
		);
	end loop;

	return query
	select pr.id, t.id, t.name, ac.code, prof.full_name as player_full_name,
		extract(year from age(current_date, identity_row.birth_date))::integer,
		extract(year from age(current_date, identity_row.birth_date)) < 18,
		pr.position, pr.jersey_number, pr.status, pr.registered_at,
		exists (
			select 1 from public.player_guardians pg
			where pg.player_id = p.user_id and pg.verification_status = 'verified'
		), fi.code
	from public.player_registrations pr
	join public.teams t on t.id = pr.team_id
	join public.age_categories ac on ac.id = t.age_category_id
	join public.players p on p.id = pr.player_id
	join public.profiles prof on prof.id = p.user_id
	join public.football_ids fi on fi.id = p.football_id
	join lateral (
		select iv.birth_date from public.identity_verifications iv
		where iv.user_id = p.user_id and iv.status = 'verified'
		order by iv.verified_at desc nulls last limit 1
	) identity_row on true
	where t.organization_id = _organization_id
	order by pr.registered_at desc;
end;
$$;
revoke all on function public.get_club_registration_queue(uuid) from public, anon;
grant execute on function public.get_club_registration_queue(uuid) to authenticated;

create or replace function public.get_club_registration_counts(_organization_id uuid)
returns table (pending_count bigint, approved_count bigint, rejected_count bigint)
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	if not exists (
		select 1 from public.organization_memberships om
		join public.user_roles ur on ur.user_id = om.user_id
		where om.organization_id = _organization_id
			and om.user_id = v_actor
			and om.status = 'active'
			and ur.role in ('club_manager', 'academy_manager', 'organization_admin')
	) then
		raise exception 'Tidak berwenang mengakses data organisasi ini.' using errcode = '42501';
	end if;

	return query
	select
		count(*) filter (where pr.status = 'pending') as pending_count,
		count(*) filter (where pr.status = 'approved') as approved_count,
		count(*) filter (where pr.status = 'rejected') as rejected_count
	from public.player_registrations pr
	join public.teams t on t.id = pr.team_id
	where t.organization_id = _organization_id;
end;
$$;
revoke all on function public.get_club_registration_counts(uuid) from public, anon;
grant execute on function public.get_club_registration_counts(uuid) to authenticated;