-- Migration: Sprint 10.4 - Allow Players and Verified Guardians to Read Their Own Transfers
-- Description: Menambahkan kebijakan RLS SELECT pada player_transfers untuk atlet pemilik data dan wali sah terverifikasi.

do $$
begin
	if not exists (
		select 1
		from pg_policies
		where schemaname = 'public'
			and tablename = 'player_transfers'
			and policyname = 'players and guardians read their own transfers'
	) then
		create policy "players and guardians read their own transfers" on public.player_transfers
		for select to authenticated
		using (
			exists (
				select 1 from public.players p
				where p.id = player_transfers.player_id
					and (
						p.user_id = (select auth.uid())
						or exists (
							select 1 from public.player_guardians pg
							where pg.player_id = p.id
								and pg.guardian_user_id = (select auth.uid())
								and pg.verification_status = 'verified'
						)
					)
			)
		);
	end if;
end;
$$;
