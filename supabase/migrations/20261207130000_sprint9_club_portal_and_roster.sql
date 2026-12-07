do $$
begin
	if exists (
		select 1
		from public.player_registrations
		where status = 'approved' and jersey_number is not null
		group by team_id, jersey_number
		having count(*) > 1
	) then
		raise exception 'Migrasi Sprint 9 dibatalkan: ditemukan nomor punggung ganda pada registrasi approved. Selesaikan duplikat secara manual sebelum mencoba kembali.';
	end if;
end;
$$;

create unique index if not exists uq_team_jersey_approved
	on public.player_registrations (team_id, jersey_number)
	where status = 'approved' and jersey_number is not null;

alter table public.data_access_logs drop constraint if exists data_access_logs_access_type_check;
alter table public.data_access_logs add constraint data_access_logs_access_type_check
	check (access_type in (
		'view_identity_document', 'view_guardian_document', 'export_card_pdf',
		'investigate_duplicate', 'audit_review', 'club_registration_review'
	));

create or replace function public.log_sensitive_data_access(
	_target_user_id uuid,
	_access_type text,
	_resource_path text,
	_access_reason text,
	_metadata jsonb default '{}'::jsonb
)
returns void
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
	if _target_user_id is null then
		raise exception 'Target user wajib diisi.' using errcode = '22023';
	end if;
	if _access_type not in (
		'view_identity_document', 'view_guardian_document', 'export_card_pdf',
		'investigate_duplicate', 'audit_review', 'club_registration_review'
	) then
		raise exception 'Jenis akses data tidak valid.' using errcode = '22023';
	end if;
	if char_length(btrim(coalesce(_access_reason, ''))) < 3 then
		raise exception 'Alasan akses wajib diisi minimal 3 karakter.' using errcode = '22023';
	end if;

	insert into public.data_access_logs (
		accessor_user_id, target_user_id, access_type, resource_path,
		access_reason, ip_address, user_agent, metadata
	)
	values (
		v_actor, _target_user_id, _access_type, _resource_path,
		btrim(_access_reason), null, null, coalesce(_metadata, '{}'::jsonb)
	);
end;
$$;
revoke all on function public.log_sensitive_data_access(uuid, text, text, text, jsonb) from public, anon;
grant execute on function public.log_sensitive_data_access(uuid, text, text, text, jsonb) to authenticated;

drop policy if exists "teams manage by club manager" on public.teams;
create policy "teams manage by active organization manager" on public.teams
for all to authenticated
using (
	exists (
		select 1
		from public.organization_memberships om
		join public.user_roles ur on ur.user_id = om.user_id
		where om.organization_id = teams.organization_id
			and om.user_id = (select auth.uid())
			and om.status = 'active'
			and ur.role in ('club_manager', 'academy_manager', 'organization_admin')
	)
)
with check (
	exists (
		select 1
		from public.organization_memberships om
		join public.user_roles ur on ur.user_id = om.user_id
		where om.organization_id = teams.organization_id
			and om.user_id = (select auth.uid())
			and om.status = 'active'
			and ur.role in ('club_manager', 'academy_manager', 'organization_admin')
	)
);

create or replace function public.approve_player_registration(
	_registration_id uuid,
	_action text,
	_jersey_number integer,
	_rejection_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_registration public.player_registrations%rowtype;
	v_team public.teams%rowtype;
	v_authorized boolean;
	v_reason text := btrim(coalesce(_rejection_reason, ''));
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	if _action not in ('approved', 'rejected') then
		raise exception 'Tindakan registrasi tidak valid.' using errcode = '22023';
	end if;
	if _action = 'approved' and (_jersey_number is null or _jersey_number < 1 or _jersey_number > 99) then
		raise exception 'Nomor punggung harus antara 1 sampai 99.' using errcode = '22023';
	end if;
	if _action = 'rejected' and char_length(v_reason) < 10 then
		raise exception 'Alasan penolakan wajib minimal 10 karakter.' using errcode = '22023';
	end if;

	select * into v_registration
	from public.player_registrations
	where id = _registration_id
	for update;
	if not found then
		raise exception 'Registrasi pemain tidak ditemukan.' using errcode = '22023';
	end if;
	select * into v_team from public.teams where id = v_registration.team_id;

	v_authorized := exists (
		select 1
		from public.organization_memberships om
		join public.user_roles ur on ur.user_id = om.user_id
		where om.organization_id = v_team.organization_id
			and om.user_id = v_actor
			and om.status = 'active'
			and ur.role in ('club_manager', 'academy_manager', 'organization_admin')
	);
	if not v_authorized then
		raise exception 'Tidak berwenang menyetujui registrasi tim ini.' using errcode = '42501';
	end if;

	if _action = 'approved' then
		begin
			update public.player_registrations
			set status = 'approved', approved_by = v_actor, approved_at = now(),
				jersey_number = _jersey_number, updated_at = now()
			where id = _registration_id;
		exception when unique_violation then
			raise exception 'Nomor punggung % sudah dipakai di tim ini.', _jersey_number using errcode = '23505';
		end;
	else
		update public.player_registrations
		set status = 'rejected', approved_by = v_actor, approved_at = now(),
			notes = v_reason, updated_at = now()
		where id = _registration_id;
	end if;

	insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
	values (
		'player_registrations', _registration_id,
		case when _action = 'approved' then 'PLAYER_REGISTRATION_APPROVED' else 'PLAYER_REGISTRATION_REJECTED' end,
		jsonb_build_object('status', v_registration.status, 'jersey_number', v_registration.jersey_number),
		jsonb_build_object('status', _action, 'jersey_number', case when _action = 'approved' then _jersey_number else v_registration.jersey_number end,
			'rejection_reason', case when _action = 'rejected' then v_reason else null end),
		v_actor
	);
end;
$$;
revoke all on function public.approve_player_registration(uuid, text, integer, text) from public, anon;
grant execute on function public.approve_player_registration(uuid, text, integer, text) to authenticated;

create or replace function public.approve_player_registration(
	_registration_id uuid,
	_action text,
	_jersey_number integer default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
	perform public.approve_player_registration(_registration_id, _action, _jersey_number, null);
end;
$$;
revoke all on function public.approve_player_registration(uuid, text, integer) from public, anon;
grant execute on function public.approve_player_registration(uuid, text, integer) to authenticated;

create or replace function public.get_my_managed_organizations()
returns table (id uuid, name text, kind public.organization_kind, "position" text)
language sql
security definer
set search_path = public
stable
as $$
	select o.id, o.name, o.kind, om.position
	from public.organization_memberships om
	join public.organizations o on o.id = om.organization_id
	join public.user_roles ur on ur.user_id = om.user_id
	where om.user_id = (select auth.uid())
		and om.status = 'active'
		and ur.role in ('club_manager', 'academy_manager', 'organization_admin')
	order by o.name;
$$;
revoke all on function public.get_my_managed_organizations() from public, anon;
grant execute on function public.get_my_managed_organizations() to authenticated;

create or replace function public.get_my_guardian_consents_for_player()
returns table (
	consent_id uuid,
	guardian_name text,
	relationship text,
	granted_at timestamptz,
	guardian_verified boolean
)
language sql
security definer
set search_path = public
stable
as $$
	select c.id,
		coalesce(c.consent_metadata ->> 'guardian_name', 'Wali terdaftar'),
		coalesce(c.consent_metadata ->> 'relationship', c.relationship),
		c.granted_at,
		exists (
			select 1 from public.player_guardians pg
			where pg.player_id = c.user_id
				and pg.verification_status = 'verified'
				and lower(btrim(pg.full_name)) = lower(btrim(coalesce(c.consent_metadata ->> 'guardian_name', '')))
		)
	from public.consents c
	where c.user_id = (select auth.uid())
		and c.consent_type = 'child_safeguarding_guardian_consent'
		and c.status = 'granted'
		and c.revoked_at is null
	order by c.granted_at desc;
$$;
revoke all on function public.get_my_guardian_consents_for_player() from public, anon;
grant execute on function public.get_my_guardian_consents_for_player() to authenticated;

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
	select pr.id, t.id, t.name, ac.code, p.full_name,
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

create or replace function public.get_public_team_roster(_team_id uuid)
returns table (jersey_number integer, "position" text, display_name text)
language sql
security definer
set search_path = public
stable
as $$
	select pr.jersey_number, pr.position,
		case
			when extract(year from age(current_date, identity_row.birth_date)) < 18 then (
				select string_agg(left(name_part, 1) || '.', ' ' order by part_order)
				from unnest(regexp_split_to_array(btrim(p.full_name), '\s+')) with ordinality as name_parts(name_part, part_order)
			)
			else p.full_name
		end
	from public.player_registrations pr
	join public.teams t on t.id = pr.team_id
	join public.players pl on pl.id = pr.player_id
	join public.profiles p on p.id = pl.user_id
	join lateral (
		select iv.birth_date from public.identity_verifications iv
		where iv.user_id = pl.user_id and iv.status = 'verified'
		order by iv.verified_at desc nulls last limit 1
	) identity_row on true
	where pr.team_id = _team_id and pr.status = 'approved' and t.is_active
	order by pr.jersey_number nulls last, p.full_name;
$$;
revoke all on function public.get_public_team_roster(uuid) from public;
grant execute on function public.get_public_team_roster(uuid) to anon, authenticated;
