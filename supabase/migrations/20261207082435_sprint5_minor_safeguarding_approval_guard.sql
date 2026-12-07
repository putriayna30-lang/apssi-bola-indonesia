create or replace function public.enforce_minor_safeguarding_on_verification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
	v_guardian public.player_guardians%rowtype;
	v_safeguarding_review_id text;
	v_age integer;
begin
	if new.status <> 'verified' or old.status = 'verified' then
		return new;
	end if;

	v_age := extract(year from age(current_date, new.birth_date))::integer;
	if v_age >= 18 then
		return new;
	end if;

	v_safeguarding_review_id := current_setting('app.child_safeguarding_review_id', true);
	if v_safeguarding_review_id is distinct from new.id::text then
		raise exception 'Persetujuan atlet anak wajib melalui pemeriksaan safeguarding.' using errcode = '42501';
	end if;

	select pg.* into v_guardian
	from public.player_guardians pg
	where pg.player_id = new.user_id and pg.is_primary
	for update;
	if not found or v_guardian.family_card_file_path is null then
		raise exception 'Data wali dan bukti hubungan keluarga wajib tersedia.' using errcode = '22023';
	end if;
	if not exists (
		select 1 from public.consents c
		where c.user_id = new.user_id
			and c.given_by = new.user_id
			and c.consent_type = 'child_safeguarding_guardian_consent'
			and c.status = 'granted'
	) then
		raise exception 'Persetujuan wali sah belum tercatat.' using errcode = '22023';
	end if;

	update public.player_guardians
	set verification_status = 'verified', verified_at = now(), verified_by = (select auth.uid())
	where id = v_guardian.id;
	insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
	values (
		'player_guardians', v_guardian.id, 'STATUS_CHANGE',
		jsonb_build_object('verification_status', v_guardian.verification_status),
		jsonb_build_object('verification_status', 'verified', 'identity_verification_id', new.id),
		(select auth.uid())
	);
	return new;
end;
$$;
revoke all on function public.enforce_minor_safeguarding_on_verification() from public, anon, authenticated;

create trigger identity_verifications_enforce_minor_safeguarding
after update of status on public.identity_verifications
for each row
when (old.status is distinct from new.status and new.status = 'verified')
execute function public.enforce_minor_safeguarding_on_verification();

create or replace function public.review_minor_identity_verification(
	_approval_id uuid,
	_notes text,
	_child_identity_valid boolean,
	_name_matches_family_document boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
	v_verification_id uuid;
	v_birth_date date;
begin
	if (select auth.uid()) is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	if _child_identity_valid is distinct from true or _name_matches_family_document is distinct from true then
		raise exception 'Checklist safeguarding belum lengkap.' using errcode = '22023';
	end if;
	select iv.id, iv.birth_date into v_verification_id, v_birth_date
	from public.governance_approvals ga
	join public.identity_verifications iv on iv.id = ga.entity_id
	where ga.id = _approval_id
		and ga.entity_type = 'identity_verification'
		and ga.status in ('pending', 'more_info_needed');
	if not found then
		raise exception 'Tiket verifikasi yang menunggu review tidak ditemukan.' using errcode = '22023';
	end if;
	if extract(year from age(current_date, v_birth_date))::integer >= 18 then
		raise exception 'RPC safeguarding hanya berlaku untuk pemohon di bawah 18 tahun.' using errcode = '22023';
	end if;

	perform set_config('app.child_safeguarding_review_id', v_verification_id::text, true);
	perform public.review_identity_verification(
		_approval_id,
		'approved',
		concat_ws(E'\n', nullif(btrim(_notes), ''),
			'Checklist safeguarding: dokumen identitas anak valid; nama pada bukti keluarga sesuai.'),
		null
	);
	perform set_config('app.child_safeguarding_review_id', '', true);
end;
$$;
revoke all on function public.review_minor_identity_verification(uuid, text, boolean, boolean) from public, anon, service_role;
grant execute on function public.review_minor_identity_verification(uuid, text, boolean, boolean) to authenticated;
