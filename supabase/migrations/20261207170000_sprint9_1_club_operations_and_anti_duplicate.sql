create unique index if not exists uq_player_active_registration_per_team
	on public.player_registrations (team_id, player_id)
	where status in ('pending', 'approved');

create or replace function public.register_player_to_team(
	_team_id uuid,
	_user_id uuid,
	_jersey_number integer default null,
	_position text default null,
	_guardian_consent_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_team public.teams%rowtype;
	v_category public.age_categories%rowtype;
	v_fid public.football_ids%rowtype;
	v_player public.players%rowtype;
	v_birth_date date;
	v_age integer;
	v_consent public.consents%rowtype;
	v_registration_id uuid;
	v_is_manager boolean;
	v_is_guardian boolean;
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	if _jersey_number is not null and (_jersey_number < 1 or _jersey_number > 99) then
		raise exception 'Nomor punggung harus antara 1 sampai 99.' using errcode = '22023';
	end if;
	if _position is not null and _position not in ('GK', 'DF', 'MF', 'FW') then
		raise exception 'Posisi pemain tidak valid.' using errcode = '22023';
	end if;

	select * into v_team from public.teams where id = _team_id and is_active for update;
	if not found then
		raise exception 'Tim tidak ditemukan atau tidak aktif.' using errcode = '22023';
	end if;
	select * into v_category from public.age_categories where id = v_team.age_category_id and is_active;
	if not found then
		raise exception 'Kategori umur tidak tersedia.' using errcode = '22023';
	end if;

	v_is_manager := exists (
		select 1 from public.organization_memberships om
		where om.organization_id = v_team.organization_id
			and om.user_id = v_actor
			and om.status = 'active'
			and om.position in ('Ketua', 'Pengurus', 'Manager', 'Sekretaris', 'Kepala Sekolah', 'Pelatih Kepala')
	) or exists (
		select 1 from public.user_roles ur
		where ur.user_id = v_actor
			and ur.role in ('club_manager', 'academy_manager', 'organization_admin', 'platform_super_admin')
	);
	v_is_guardian := exists (
		select 1 from public.player_guardians pg
		where pg.player_id = _user_id
			and pg.guardian_user_id = v_actor
			and pg.verification_status = 'verified'
	);
	if not (v_actor = _user_id or v_is_guardian or v_is_manager) then
		raise exception 'Tidak berwenang mendaftarkan pemain ini.' using errcode = '42501';
	end if;

	select fi.* into v_fid
	from public.football_ids fi
	where fi.user_id = _user_id and fi.status = 'active';
	if not found then
		raise exception 'Pendaftaran ditolak: Football ID pemain belum aktif.' using errcode = '42501';
	end if;

	select iv.birth_date into v_birth_date
	from public.identity_verifications iv
	where iv.user_id = _user_id and iv.status = 'verified'
	order by iv.verified_at desc nulls last
	limit 1;
	if v_birth_date is null then
		raise exception 'Tanggal lahir terverifikasi pemain tidak tersedia.' using errcode = '22023';
	end if;
	v_age := extract(year from age(current_date, v_birth_date))::integer;
	if v_category.min_age is not null and v_age < v_category.min_age then
		raise exception 'Ineligible age category: usia pemain di bawah kategori.' using errcode = '22023';
	end if;
	if v_category.max_age is not null and v_age > v_category.max_age then
		raise exception 'Ineligible age category: usia pemain melebihi batas kategori.' using errcode = '22023';
	end if;

	if v_age < 18 then
		if not exists (
			select 1 from public.player_guardians pg
			where pg.player_id = _user_id
				and pg.verification_status = 'verified'
		) then
			raise exception 'Pemain anak wajib memiliki wali terverifikasi.' using errcode = '42501';
		end if;
		if _guardian_consent_id is not null then
			select * into v_consent
			from public.consents c
			where c.id = _guardian_consent_id
				and c.user_id = _user_id
				and c.status = 'granted'
				and c.consent_type = 'child_safeguarding_guardian_consent';
			if not found then
				raise exception 'Persetujuan wali tidak valid untuk pemain ini.' using errcode = '42501';
			end if;
		end if;
	end if;

	select * into v_player from public.players where user_id = _user_id;
	if not found then
		insert into public.players (user_id, football_id, primary_position)
		values (_user_id, v_fid.id, coalesce(_position, 'MF'))
		returning * into v_player;
	end if;
	if v_player.football_id <> v_fid.id then
		raise exception 'Profil pemain tidak terikat dengan Football ID aktif yang sah.' using errcode = '42501';
	end if;

	if exists (
		select 1 from public.player_registrations
		where team_id = _team_id
			and player_id = v_player.id
			and status in ('pending', 'approved')
	) then
		raise exception 'Pemain sudah memiliki pendaftaran aktif atau menunggu pada tim ini.' using errcode = '23505';
	end if;

	insert into public.player_registrations (
		team_id, player_id, jersey_number, position, status, guardian_consent_id
	)
	values (
		_team_id, v_player.id, _jersey_number, coalesce(_position, v_player.primary_position), 'pending', _guardian_consent_id
	)
	returning id into v_registration_id;

	insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
	values (
		'player_registrations', v_registration_id, 'PLAYER_REGISTERED',
		null,
		jsonb_build_object('team_id', _team_id, 'player_id', v_player.id, 'jersey_number', _jersey_number, 'position', coalesce(_position, v_player.primary_position)),
		v_actor
	);
	return v_registration_id;
end;
$$;
revoke all on function public.register_player_to_team(uuid, uuid, integer, text, uuid) from public, anon;
grant execute on function public.register_player_to_team(uuid, uuid, integer, text, uuid) to authenticated;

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
	v_reason text := nullif(btrim(coalesce(_rejection_reason, '')), '');
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	if _action is null or _action not in ('approved', 'rejected', 'released', 'update_jersey') then
		raise exception 'Tindakan registrasi tidak valid.' using errcode = '22023';
	end if;
	if _action in ('approved', 'update_jersey') and (_jersey_number is null or _jersey_number < 1 or _jersey_number > 99) then
		raise exception 'Nomor punggung harus antara 1 sampai 99.' using errcode = '22023';
	end if;
	if _action = 'rejected' and char_length(coalesce(v_reason, '')) < 10 then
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

	if _action = 'released' then
		update public.player_registrations
		set status = 'released',
			jersey_number = null,
			notes = coalesce(v_reason, 'Dilepas oleh pengurus klub'),
			updated_at = now()
		where id = _registration_id;

		insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
		values (
			'player_registrations', _registration_id, 'PLAYER_REGISTRATION_RELEASED',
			jsonb_build_object('status', v_registration.status, 'jersey_number', v_registration.jersey_number),
			jsonb_build_object('status', 'released', 'jersey_number', null, 'reason', v_reason),
			v_actor
		);
		return;
	end if;

	if _action = 'update_jersey' then
		begin
			update public.player_registrations
			set jersey_number = _jersey_number,
				updated_at = now()
			where id = _registration_id;
		exception when unique_violation then
			raise exception 'Nomor punggung % sudah dipakai di tim ini.', _jersey_number using errcode = '23505';
		end;

		insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
		values (
			'player_registrations', _registration_id, 'PLAYER_JERSEY_UPDATED',
			jsonb_build_object('jersey_number', v_registration.jersey_number),
			jsonb_build_object('jersey_number', _jersey_number),
			v_actor
		);
		return;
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

create or replace function public.create_club_team(
	_organization_id uuid,
	_age_category_id uuid,
	_name text,
	_gender text default 'male'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_team_id uuid;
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
		raise exception 'Tidak berwenang membuat tim pada organisasi ini.' using errcode = '42501';
	end if;
	if char_length(btrim(coalesce(_name, ''))) < 3 then
		raise exception 'Nama tim minimal 3 karakter.' using errcode = '22023';
	end if;
	if _gender is null or _gender not in ('male', 'female', 'mixed') then
		raise exception 'Gender tim tidak valid.' using errcode = '22023';
	end if;
	if not exists (
		select 1 from public.age_categories
		where id = _age_category_id and is_active
	) then
		raise exception 'Kategori umur tidak tersedia.' using errcode = '22023';
	end if;

	insert into public.teams (organization_id, age_category_id, name, gender)
	values (_organization_id, _age_category_id, btrim(_name), _gender)
	returning id into v_team_id;
	return v_team_id;
end;
$$;
revoke all on function public.create_club_team(uuid, uuid, text, text) from public, anon;
grant execute on function public.create_club_team(uuid, uuid, text, text) to authenticated;