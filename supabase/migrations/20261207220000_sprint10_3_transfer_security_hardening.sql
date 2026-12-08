-- ==========================================================================
-- SPRINT 10.3: TRANSFER SECURITY HARDENING, ROLE BUG FIX, & CRON AUTOMATION
-- ============================================================================

-- 1. Perbaiki RPC request_player_transfer:
--    - Perbaiki pengecekan peran (ganti asprov_admin/askab_admin dengan enum sah).
--    - Cegah tanggal peminjaman di masa lalu.
--    - Perkuat deteksi overlap terhadap player_transfers (pending & approved)
--      serta player_registrations aktif bertipe loan.
--    - Cegah transfer permanen jika pemain masih memiliki pinjaman aktif atau pending.
create or replace function public.request_player_transfer(
	_player_id uuid,
	_from_team_id uuid,
	_to_team_id uuid,
	_movement_type text,
	_target_jersey_number integer default null,
	_target_position text default 'MF',
	_tournament_name text default null,
	_loan_start_date date default null,
	_loan_end_date date default null,
	_guardian_consent_id uuid default null,
	_applicant_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := auth.uid();
	v_player record;
	v_from_team record;
	v_to_team record;
	v_category record;
	v_birth_date date;
	v_age integer;
	v_transfer_id uuid;
	v_origin_registration record;
begin
	if v_actor is null then
		raise exception 'Tidak terautentikasi.' using errcode = '42501';
	end if;
	if _movement_type not in ('permanent', 'loan') then
		raise exception 'Tipe perpindahan tidak valid.' using errcode = '22023';
	end if;
	if _target_jersey_number is not null and (_target_jersey_number < 1 or _target_jersey_number > 99) then
		raise exception 'Nomor punggung harus di antara 1 dan 99.' using errcode = '22023';
	end if;
	if _from_team_id = _to_team_id then
		raise exception 'Tim asal dan tujuan tidak boleh sama.' using errcode = '22023';
	end if;

	-- Validasi Tanggal Peminjaman
	if _movement_type = 'loan' then
		if _loan_start_date is null or _loan_end_date is null then
			raise exception 'Tanggal mulai dan selesai peminjaman wajib diisi.' using errcode = '22023';
		end if;
		if _loan_end_date <= _loan_start_date then
			raise exception 'Tanggal selesai peminjaman harus setelah tanggal mulai.' using errcode = '22023';
		end if;
		if _loan_end_date < current_date then
			raise exception 'Masa peminjaman tidak boleh berakhir di masa lampau.' using errcode = '22023';
		end if;
	end if;

	select * into v_player from public.players where id = _player_id;
	if not found then
		raise exception 'Profil atlet tidak ditemukan.' using errcode = '22023';
	end if;
	if not exists (
		select 1 from public.football_ids fi
		where fi.user_id = v_player.user_id and fi.status = 'active'
	) then
		raise exception 'Football ID atlet belum aktif.' using errcode = '42501';
	end if;

	select * into v_from_team from public.teams where id = _from_team_id and is_active;
	select * into v_to_team from public.teams where id = _to_team_id and is_active;
	if v_from_team.id is null or v_to_team.id is null then
		raise exception 'Tim asal atau tujuan tidak aktif/ditemukan.' using errcode = '22023';
	end if;

	-- PERBAIKAN BUG ENUM PERAN: Menggunakan enum valid app_role
	if not (
		public.has_role(v_actor, 'platform_super_admin'::public.app_role) or
		public.has_role(v_actor, 'pssi_provincial_admin'::public.app_role) or
		public.has_role(v_actor, 'pssi_regional_admin'::public.app_role) or
		public.has_role(v_actor, 'apssi_provincial_admin'::public.app_role) or
		public.has_role(v_actor, 'apssi_regional_admin'::public.app_role) or
		exists (
			select 1 from public.organization_memberships om
			where om.organization_id = v_to_team.organization_id
				and om.user_id = v_actor
				and om.status = 'active'
				and om.position in ('Ketua', 'Pengurus', 'Manager', 'Sekretaris', 'Kepala Sekolah', 'Pelatih Kepala')
		)
	) then
		raise exception 'Hanya pengurus klub/SSB tujuan yang dapat mengajukan transfer/pinjaman.' using errcode = '42501';
	end if;

	-- Pastikan pemain memiliki registrasi permanen aktif pada klub asal
	select * into v_origin_registration
	from public.player_registrations pr
	where pr.player_id = _player_id
		and pr.team_id = _from_team_id
		and pr.status = 'approved'
		and pr.registration_type = 'permanent'
	order by pr.registered_at desc
	limit 1;
	if not found then
		raise exception 'Atlet tidak memiliki registrasi permanen aktif pada tim asal yang dipilih.' using errcode = '22023';
	end if;

	-- Cegah registrasi ganda aktif/pending di tim tujuan
	if exists (
		select 1 from public.player_registrations pr
		where pr.player_id = _player_id
			and pr.team_id = _to_team_id
			and pr.status in ('pending', 'approved')
	) then
		raise exception 'Pemain sudah memiliki registrasi aktif atau menunggu pada tim tujuan.' using errcode = '23505';
	end if;

	-- Cegah permohonan transfer/pinjaman ganda yang masih menunggu persetujuan
	if exists (
		select 1 from public.player_transfers pt
		where pt.player_id = _player_id and pt.status = 'pending_origin'
	) then
		raise exception 'Pemain sudah memiliki permohonan transfer/peminjaman yang sedang menunggu persetujuan.' using errcode = '23505';
	end if;

	-- PENYEMPURNAAN ATURAN TUBRUKAN LOAN
	if _movement_type = 'loan' then
		if exists (
			select 1 from public.player_transfers pt
			where pt.player_id = _player_id
				and pt.movement_type = 'loan'
				and pt.status in ('pending_origin', 'approved')
				and pt.loan_start_date is not null
				and pt.loan_end_date is not null
				and pt.loan_start_date <= _loan_end_date
				and pt.loan_end_date >= _loan_start_date
		) then
			raise exception 'Pemain memiliki peminjaman aktif atau permohonan pinjaman lain pada periode yang bertubrukan.' using errcode = '23505';
		end if;

		if exists (
			select 1 from public.player_registrations pr
			where pr.player_id = _player_id
				and pr.status = 'approved'
				and pr.registration_type = 'loan'
				and (pr.loan_end_date is null or pr.loan_end_date >= _loan_start_date)
		) then
			raise exception 'Pemain sedang menjalani registrasi peminjaman aktif pada periode tersebut.' using errcode = '23505';
		end if;
	end if;

	-- PENYEMPURNAAN TRANSFER PERMANEN
	if _movement_type = 'permanent' then
		if exists (
			select 1 from public.player_registrations pr
			where pr.player_id = _player_id
				and pr.status = 'approved'
				and pr.registration_type = 'loan'
				and (pr.loan_end_date is null or pr.loan_end_date >= current_date)
		) then
			raise exception 'Pemain sedang menjalani masa peminjaman aktif di klub lain. Harap selesaikan masa pinjaman terlebih dahulu.' using errcode = '23505';
		end if;
	end if;

	-- Validasi keunikan nomor punggung tim tujuan
	if _target_jersey_number is not null and exists (
		select 1 from public.player_registrations pr
		where pr.team_id = _to_team_id
			and pr.jersey_number = _target_jersey_number
			and pr.status = 'approved'
	) then
		raise exception 'Nomor punggung % sudah digunakan di tim tujuan.', _target_jersey_number using errcode = '23505';
	end if;

	-- Validasi kesesuaian kategori usia
	select * into v_category
	from public.age_categories ac
	where ac.id = v_to_team.age_category_id and ac.is_active;
	if not found then
		raise exception 'Kategori umur tim tujuan tidak tersedia.' using errcode = '22023';
	end if;

	select iv.birth_date into v_birth_date
	from public.identity_verifications iv
	where iv.user_id = v_player.user_id and iv.status = 'verified'
	order by iv.verified_at desc nulls last limit 1;
	if v_birth_date is null then
		raise exception 'Tanggal lahir terverifikasi pemain tidak tersedia.' using errcode = '22023';
	end if;

	v_age := extract(year from age(current_date, v_birth_date))::integer;
	if v_category.min_age is not null and v_age < v_category.min_age then
		raise exception 'Usia pemain di bawah batas minimum kategori tim tujuan.' using errcode = '22023';
	end if;
	if v_category.max_age is not null and v_age > v_category.max_age then
		raise exception 'Usia pemain melebihi batas maksimum kategori tim tujuan.' using errcode = '22023';
	end if;

	-- Safeguarding anak (< 18 tahun)
	if v_age < 18 then
		if not exists (
			select 1 from public.player_guardians pg
			where pg.player_id = v_player.user_id and pg.verification_status = 'verified'
		) then
			raise exception 'Atlet anak wajib memiliki wali terverifikasi.' using errcode = '42501';
		end if;
		if _guardian_consent_id is null or not exists (
			select 1
			from public.consents c
			where c.id = _guardian_consent_id
				and c.user_id = v_player.user_id
				and c.given_by = v_player.user_id
				and c.consent_type = 'child_safeguarding_guardian_consent'
				and c.status = 'granted'
				and c.revoked_at is null
				and exists (
					select 1 from public.player_guardians pg
					where pg.player_id = v_player.user_id
						and pg.verification_status = 'verified'
						and lower(btrim(pg.full_name)) = lower(btrim(coalesce(c.consent_metadata ->> 'guardian_name', '')))
				)
		) then
			raise exception 'Persetujuan digital wali sah yang terverifikasi wajib disertakan.' using errcode = '42501';
		end if;
		perform public.log_sensitive_data_access(
			v_player.user_id, 'club_registration_review', null,
			'Permohonan transfer/peminjaman atlet anak oleh klub tujuan',
			jsonb_build_object('from_team_id', _from_team_id, 'to_team_id', _to_team_id)
		);
	end if;

	insert into public.player_transfers (
		player_id, movement_type, from_team_id, from_organization_id,
		to_team_id, to_organization_id, target_jersey_number, target_position,
		tournament_name, loan_start_date, loan_end_date, guardian_consent_id,
		applicant_notes, created_by, status
	) values (
		_player_id, _movement_type, _from_team_id, v_from_team.organization_id,
		_to_team_id, v_to_team.organization_id, _target_jersey_number, coalesce(_target_position, 'MF'),
		_tournament_name, _loan_start_date, _loan_end_date,
		case when v_age < 18 then _guardian_consent_id else null end,
		nullif(btrim(coalesce(_applicant_notes, '')), ''), v_actor, 'pending_origin'
	) returning id into v_transfer_id;

	insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
	values (
		'player_transfers', v_transfer_id, 'INSERT', null,
		jsonb_build_object(
			'event', 'PLAYER_TRANSFER_REQUESTED', 'player_id', _player_id,
			'movement_type', _movement_type, 'from_team_id', _from_team_id,
			'to_team_id', _to_team_id, 'status', 'pending_origin'
		), v_actor
	);
	return v_transfer_id;
end;
$$;
revoke all on function public.request_player_transfer(uuid, uuid, uuid, text, integer, text, text, date, date, uuid, text) from public, anon;
grant execute on function public.request_player_transfer(uuid, uuid, uuid, text, integer, text, text, date, date, uuid, text) to authenticated;

-- 2. Perbaiki RPC expire_concluded_loans
create or replace function public.expire_concluded_loans(
	_organization_id uuid default null
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := auth.uid();
	v_is_system boolean := false;
	v_count integer := 0;
	v_reg record;
begin
	if current_user = 'postgres' or session_user = 'postgres' or (current_setting('request.jwt.claim.role', true) = 'service_role') then
		v_is_system := true;
	end if;

	if not v_is_system and v_actor is null then
		raise exception 'Tidak terautentikasi.' using errcode = '42501';
	end if;

	if _organization_id is null then
		if not (
			v_is_system or
			public.has_role(v_actor, 'platform_super_admin'::public.app_role) or
			public.has_role(v_actor, 'pssi_provincial_admin'::public.app_role) or
			public.has_role(v_actor, 'apssi_provincial_admin'::public.app_role)
		) then
			raise exception 'Hanya administrator provinsi atau sistem yang berwenang menjalankan kedaluwarsa untuk seluruh organisasi.' using errcode = '42501';
		end if;
	else
		if not (
			v_is_system or
			public.has_role(v_actor, 'platform_super_admin'::public.app_role) or
			public.has_role(v_actor, 'pssi_provincial_admin'::public.app_role) or
			public.has_role(v_actor, 'pssi_regional_admin'::public.app_role) or
			public.has_role(v_actor, 'apssi_provincial_admin'::public.app_role) or
			public.has_role(v_actor, 'apssi_regional_admin'::public.app_role) or
			exists (
				select 1 from public.organization_memberships om
				where om.organization_id = _organization_id
					and om.user_id = v_actor
					and om.status = 'active'
					and om.position in ('Ketua', 'Pengurus', 'Manager', 'Sekretaris', 'Kepala Sekolah', 'Pelatih Kepala')
			)
		) then
			raise exception 'Tidak memiliki wewenang mengelola organisasi ini.' using errcode = '42501';
		end if;
	end if;

	for v_reg in
		select pr.id as reg_id, pr.team_id, pr.player_id, pr.jersey_number, pr.loan_end_date, pr.transfer_id, t.organization_id
		from public.player_registrations pr
		join public.teams t on t.id = pr.team_id
		where pr.status = 'approved'
			and pr.registration_type = 'loan'
			and pr.loan_end_date is not null
			and pr.loan_end_date < current_date
			and (_organization_id is null or t.organization_id = _organization_id)
	loop
		update public.player_registrations
		set status = 'released',
			jersey_number = null,
			notes = concat_ws(' | ', nullif(btrim(notes), ''), 'Masa peminjaman otomatis berakhir pada ' || v_reg.loan_end_date::text),
			updated_at = now()
		where id = v_reg.reg_id;

		insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
		values (
			'player_registrations', v_reg.reg_id, 'STATUS_CHANGE',
			jsonb_build_object('status', 'approved', 'jersey_number', v_reg.jersey_number, 'registration_type', 'loan'),
			jsonb_build_object('status', 'released', 'jersey_number', null, 'reason', 'LOAN_AUTO_EXPIRED', 'loan_end_date', v_reg.loan_end_date),
			v_actor
		);

		if v_reg.transfer_id is not null then
			update public.player_transfers
			set status = 'completed', resolved_at = coalesce(resolved_at, now())
			where id = v_reg.transfer_id and status = 'approved';

			insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
			values (
				'player_transfers', v_reg.transfer_id, 'STATUS_CHANGE',
				jsonb_build_object('status', 'approved'),
				jsonb_build_object('status', 'completed', 'reason', 'LOAN_AUTO_EXPIRED'),
				v_actor
			);
		end if;

		v_count := v_count + 1;
	end loop;

	return v_count;
end;
$$;
revoke all on function public.expire_concluded_loans(uuid) from public, anon;
grant execute on function public.expire_concluded_loans(uuid) to authenticated, service_role;

-- 3. JADWAL KEDALUWARSA HARIAN OTOMATIS (pg_cron)
do $cron_block$
begin
	if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
		create extension if not exists pg_cron with schema extensions;
		grant usage on schema extensions to postgres, service_role;

		perform cron.unschedule('daily_expire_concluded_loans')
		where exists (select 1 from cron.job where jobname = 'daily_expire_concluded_loans');

		perform cron.schedule(
			'daily_expire_concluded_loans',
			'5 0 * * *',
			$$ select public.expire_concluded_loans(null); $$
		);
	end if;
exception when others then
	raise notice 'pg_cron diabaikan atau membutuhkan konfigurasi dashboard Supabase: %', sqlerrm;
end;
$cron_block$;
