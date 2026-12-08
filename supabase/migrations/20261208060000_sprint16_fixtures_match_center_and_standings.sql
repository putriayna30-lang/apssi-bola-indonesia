-- Migration: Sprint 16 - Fixtures, Match Center, Dynamic DSP, and Standings
-- Description: Match formats, fixtures, lineups, events, public match center, and standings.

alter table public.competitions
	add column if not exists match_player_count integer not null default 11 check (match_player_count in (5,7,9,11)),
	add column if not exists match_duration_minutes integer not null default 90 check (match_duration_minutes between 20 and 120),
	add column if not exists allow_rolling_substitutions boolean not null default false,
	add column if not exists max_substitutes integer not null default 7 check (max_substitutes between 0 and 12);

do $$ begin
	if not exists (select 1 from pg_type where typname = 'match_status') then create type public.match_status as enum ('scheduled','in_progress','completed','postponed','cancelled'); end if;
	if not exists (select 1 from pg_type where typname = 'match_event_type') then create type public.match_event_type as enum ('goal','penalty_goal','own_goal','yellow_card','red_card','substitution_in','substitution_out'); end if;
end $$;

create table if not exists public.matches (
	id uuid primary key default gen_random_uuid(),
	competition_id uuid not null references public.competitions(id) on delete cascade,
	match_number integer not null,
	round_name text not null default 'Penyisihan',
	home_team_id uuid not null references public.competition_teams(id) on delete restrict,
	away_team_id uuid not null references public.competition_teams(id) on delete restrict,
	home_score integer check (home_score is null or home_score >= 0),
	away_score integer check (away_score is null or away_score >= 0),
	penalty_home_score integer check (penalty_home_score is null or penalty_home_score >= 0),
	penalty_away_score integer check (penalty_away_score is null or penalty_away_score >= 0),
	status public.match_status not null default 'scheduled',
	match_date timestamptz not null,
	venue text,
	referee_user_id uuid references public.profiles(id) on delete set null,
	notes text,
	created_by uuid references public.profiles(id) on delete set null,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	constraint chk_matches_distinct_teams check (home_team_id <> away_team_id),
	constraint uq_competition_match_number unique (competition_id, match_number)
);
create index if not exists idx_matches_competition on public.matches(competition_id);
create index if not exists idx_matches_home on public.matches(home_team_id);
create index if not exists idx_matches_away on public.matches(away_team_id);
create index if not exists idx_matches_date on public.matches(match_date);
create index if not exists idx_matches_status on public.matches(status);
alter table public.matches enable row level security;
revoke all on public.matches from anon, public;
grant select on public.matches to anon, authenticated;
grant insert, update on public.matches to authenticated;

do $$ begin
	if not exists (select 1 from pg_policies where schemaname='public' and tablename='matches' and policyname='public read matches') then
		create policy "public read matches" on public.matches for select to anon, authenticated using (true);
	end if;
	if not exists (select 1 from pg_policies where schemaname='public' and tablename='matches' and policyname='organizers and super admins manage matches') then
		create policy "organizers and super admins manage matches" on public.matches for all to authenticated
		using (exists (select 1 from public.competitions c join public.organization_memberships om on om.organization_id=c.organization_id where c.id=matches.competition_id and om.user_id=(select auth.uid()) and om.status='active')
		or exists (select 1 from public.user_roles ur where ur.user_id=(select auth.uid()) and ur.role::text in ('platform_super_admin','pssi_provincial_admin','apssi_provincial_admin')))
		with check (exists (select 1 from public.competitions c join public.organization_memberships om on om.organization_id=c.organization_id where c.id=matches.competition_id and om.user_id=(select auth.uid()) and om.status='active')
		or exists (select 1 from public.user_roles ur where ur.user_id=(select auth.uid()) and ur.role::text in ('platform_super_admin','pssi_provincial_admin','apssi_provincial_admin')));
	end if;
end $$;

create table if not exists public.match_lineups (
	id uuid primary key default gen_random_uuid(),
	match_id uuid not null references public.matches(id) on delete cascade,
	competition_team_id uuid not null references public.competition_teams(id) on delete cascade,
	roster_id uuid not null references public.competition_rosters(id) on delete restrict,
	jersey_number integer not null check (jersey_number between 1 and 99),
	position text not null check (position in ('GK','DF','MF','FW')),
	is_starter boolean not null default false,
	is_captain boolean not null default false,
	submitted_by uuid references public.profiles(id) on delete set null,
	submitted_at timestamptz not null default now(),
	constraint uq_match_team_roster unique (match_id,competition_team_id,roster_id),
	constraint uq_match_team_jersey unique (match_id,competition_team_id,jersey_number)
);
create index if not exists idx_match_lineups_match on public.match_lineups(match_id);
create index if not exists idx_match_lineups_team on public.match_lineups(competition_team_id);
create index if not exists idx_match_lineups_roster on public.match_lineups(roster_id);
alter table public.match_lineups enable row level security;
revoke all on public.match_lineups from anon, public;
grant select on public.match_lineups to anon, authenticated;
grant insert, update, delete on public.match_lineups to authenticated;

do $$ begin
	if not exists (select 1 from pg_policies where schemaname='public' and tablename='match_lineups' and policyname='public read lineups') then create policy "public read lineups" on public.match_lineups for select to anon, authenticated using (true); end if;
	if not exists (select 1 from pg_policies where schemaname='public' and tablename='match_lineups' and policyname='team managers manage their own lineups') then
		create policy "team managers manage their own lineups" on public.match_lineups for all to authenticated
		using (exists (select 1 from public.competition_teams ct join public.teams t on t.id=ct.team_id join public.organization_memberships om on om.organization_id=t.organization_id where ct.id=match_lineups.competition_team_id and om.user_id=(select auth.uid()) and om.status='active')
		or exists (select 1 from public.matches m join public.competitions c on c.id=m.competition_id join public.organization_memberships om on om.organization_id=c.organization_id where m.id=match_lineups.match_id and om.user_id=(select auth.uid()) and om.status='active')
		or exists (select 1 from public.user_roles ur where ur.user_id=(select auth.uid()) and ur.role::text in ('platform_super_admin','pssi_provincial_admin','apssi_provincial_admin')))
		with check (exists (select 1 from public.competition_teams ct join public.teams t on t.id=ct.team_id join public.organization_memberships om on om.organization_id=t.organization_id where ct.id=match_lineups.competition_team_id and om.user_id=(select auth.uid()) and om.status='active')
		or exists (select 1 from public.user_roles ur where ur.user_id=(select auth.uid()) and ur.role::text in ('platform_super_admin','pssi_provincial_admin','apssi_provincial_admin')));
	end if;
end $$;

create table if not exists public.match_events (
	id uuid primary key default gen_random_uuid(),
	match_id uuid not null references public.matches(id) on delete cascade,
	competition_team_id uuid not null references public.competition_teams(id) on delete cascade,
	roster_id uuid not null references public.competition_rosters(id) on delete restrict,
	event_type public.match_event_type not null,
	minute integer not null check (minute between 1 and 150),
	notes text,
	recorded_by uuid references public.profiles(id) on delete set null,
	recorded_at timestamptz not null default now()
);
create index if not exists idx_match_events_match on public.match_events(match_id);
create index if not exists idx_match_events_team on public.match_events(competition_team_id);
create index if not exists idx_match_events_roster on public.match_events(roster_id);
create index if not exists idx_match_events_type on public.match_events(event_type);
alter table public.match_events enable row level security;
revoke all on public.match_events from anon, public;
grant select on public.match_events to anon, authenticated;
grant insert, update, delete on public.match_events to authenticated;

do $$ begin
	if not exists (select 1 from pg_policies where schemaname='public' and tablename='match_events' and policyname='public read match events') then create policy "public read match events" on public.match_events for select to anon, authenticated using (true); end if;
	if not exists (select 1 from pg_policies where schemaname='public' and tablename='match_events' and policyname='organizers manage match events') then
		create policy "organizers manage match events" on public.match_events for all to authenticated
		using (exists (select 1 from public.matches m join public.competitions c on c.id=m.competition_id join public.organization_memberships om on om.organization_id=c.organization_id where m.id=match_events.match_id and om.user_id=(select auth.uid()) and om.status='active')
		or exists (select 1 from public.user_roles ur where ur.user_id=(select auth.uid()) and ur.role::text in ('platform_super_admin','pssi_provincial_admin','apssi_provincial_admin')))
		with check (exists (select 1 from public.matches m join public.competitions c on c.id=m.competition_id join public.organization_memberships om on om.organization_id=c.organization_id where m.id=match_events.match_id and om.user_id=(select auth.uid()) and om.status='active')
		or exists (select 1 from public.user_roles ur where ur.user_id=(select auth.uid()) and ur.role::text in ('platform_super_admin','pssi_provincial_admin','apssi_provincial_admin')));
	end if;
end $$;

create or replace function public.submit_match_dsp(_match_id uuid,_competition_team_id uuid,_lineup jsonb)
returns jsonb language plpgsql security definer set search_path=public
as $$
declare
	v_caller uuid:=auth.uid(); v_competition_id uuid; v_status public.match_status; v_home uuid; v_away uuid; v_starters integer; v_max_sub integer;
	v_authorized boolean:=false; v_item jsonb; v_starter_count integer:=0; v_sub_count integer:=0; v_gk_count integer:=0; v_captain_count integer:=0;
	v_roster uuid; v_jersey integer; v_pos text; v_starter boolean; v_captain boolean; v_screening public.roster_screening_status;
begin
	if v_caller is null then raise exception 'Tidak terautentikasi' using errcode='42501'; end if;
	select m.competition_id,m.status,m.home_team_id,m.away_team_id,c.match_player_count,c.max_substitutes
	into v_competition_id,v_status,v_home,v_away,v_starters,v_max_sub
	from public.matches m join public.competitions c on c.id=m.competition_id where m.id=_match_id;
	if not found then raise exception 'Pertandingan tidak ditemukan.' using errcode='P0002'; end if;
	if _competition_team_id<>v_home and _competition_team_id<>v_away then raise exception 'Tim ini tidak terdaftar pada pertandingan ini.' using errcode='42501'; end if;
	if v_status in ('completed','cancelled') then raise exception 'DSP tidak dapat diubah karena pertandingan sudah selesai atau dibatalkan.' using errcode='42501'; end if;

	select exists (select 1 from public.competition_teams ct join public.teams t on t.id=ct.team_id join public.organization_memberships om on om.organization_id=t.organization_id where ct.id=_competition_team_id and om.user_id=v_caller and om.status='active') into v_authorized;
	if not v_authorized then select exists (select 1 from public.competitions c join public.organization_memberships om on om.organization_id=c.organization_id where c.id=v_competition_id and om.user_id=v_caller and om.status='active') into v_authorized; end if;
	if not v_authorized then select exists (select 1 from public.user_roles ur where ur.user_id=v_caller and ur.role::text in ('platform_super_admin','pssi_provincial_admin','apssi_provincial_admin')) into v_authorized; end if;
	if not v_authorized then raise exception 'Anda tidak memiliki wewenang untuk mengatur DSP tim ini.' using errcode='42501'; end if;
	if jsonb_typeof(_lineup) is distinct from 'array' or jsonb_array_length(_lineup)=0 then raise exception 'Daftar susunan pemain tidak boleh kosong.' using errcode='22023'; end if;

	delete from public.match_lineups where match_id=_match_id and competition_team_id=_competition_team_id;
	for v_item in select * from jsonb_array_elements(_lineup) loop
		v_roster:=nullif(v_item->>'roster_id','')::uuid;
		v_jersey:=(v_item->>'jersey_number')::integer;
		v_pos:=v_item->>'position';
		v_starter:=coalesce((v_item->>'is_starter')::boolean,false);
		v_captain:=coalesce((v_item->>'is_captain')::boolean,false);
		if v_pos not in ('GK','DF','MF','FW') then raise exception 'Posisi bermain tidak valid.' using errcode='22023'; end if;
		select screening_status into v_screening from public.competition_rosters where id=v_roster and competition_team_id=_competition_team_id;
		if not found then raise exception 'Pemain dengan ID roster % tidak terdaftar pada tim turnamen ini.',v_roster using errcode='22023'; end if;
		if v_screening<> 'verified' then raise exception 'Pemain dengan ID roster % belum lolos screening verifikasi panitia.',v_roster using errcode='42501'; end if;
		if v_starter then
			v_starter_count:=v_starter_count+1;
			if v_pos='GK' then v_gk_count:=v_gk_count+1; end if;
			if v_captain then v_captain_count:=v_captain_count+1; end if;
		else
			v_sub_count:=v_sub_count+1;
			if v_captain then raise exception 'Kapten tim harus dipilih dari pemain inti (starter).' using errcode='22023'; end if;
		end if;
		insert into public.match_lineups(match_id,competition_team_id,roster_id,jersey_number,position,is_starter,is_captain,submitted_by)
		values(_match_id,_competition_team_id,v_roster,v_jersey,v_pos,v_starter,v_captain,v_caller);
	end loop;
	if v_starter_count<>v_starters then raise exception 'Jumlah pemain inti (starter) harus tepat % orang untuk format turnamen ini (terpilih: %).',v_starters,v_starter_count using errcode='22023'; end if;
	if v_gk_count<>1 then raise exception 'Harus ada tepat 1 penjaga gawang (GK) di barisan pemain inti.' using errcode='22023'; end if;
	if v_captain_count<>1 then raise exception 'Harus ada tepat 1 kapten tim di barisan pemain inti.' using errcode='22023'; end if;
	if v_sub_count>v_max_sub then raise exception 'Jumlah pemain cadangan (%) melebihi kuota maksimal (%) untuk kompetisi ini.',v_sub_count,v_max_sub using errcode='22023'; end if;
	return jsonb_build_object('success',true,'match_id',_match_id,'competition_team_id',_competition_team_id,'starters_count',v_starter_count,'substitutes_count',v_sub_count);
end;
$$;
revoke all on function public.submit_match_dsp(uuid,uuid,jsonb) from public,anon;
grant execute on function public.submit_match_dsp(uuid,uuid,jsonb) to authenticated;

create or replace function public.record_match_result(_match_id uuid,_home_score integer,_away_score integer,_penalty_home integer default null,_penalty_away integer default null,_status public.match_status default 'completed',_notes text default null)
returns jsonb language plpgsql security definer set search_path=public
as $$
declare v_caller uuid:=auth.uid(); v_comp uuid; v_authorized boolean:=false;
begin
	if v_caller is null then raise exception 'Tidak terautentikasi' using errcode='42501'; end if;
	if _home_score<0 or _away_score<0 or (_penalty_home is not null and _penalty_home<0) or (_penalty_away is not null and _penalty_away<0) then raise exception 'Skor tidak boleh bernilai negatif.' using errcode='22023'; end if;
	select competition_id into v_comp from public.matches where id=_match_id;
	if not found then raise exception 'Pertandingan tidak ditemukan.' using errcode='P0002'; end if;
	select exists (select 1 from public.competitions c join public.organization_memberships om on om.organization_id=c.organization_id where c.id=v_comp and om.user_id=v_caller and om.status='active') into v_authorized;
	if not v_authorized then select exists (select 1 from public.user_roles ur where ur.user_id=v_caller and ur.role::text in ('platform_super_admin','pssi_provincial_admin','apssi_provincial_admin')) into v_authorized; end if;
	if not v_authorized then raise exception 'Hanya panitia penyelenggara kompetisi yang berhak menginput hasil laga.' using errcode='42501'; end if;
	update public.matches set home_score=_home_score,away_score=_away_score,penalty_home_score=_penalty_home,penalty_away_score=_penalty_away,status=_status,notes=coalesce(_notes,notes),updated_at=now() where id=_match_id;
	insert into public.audit_logs(table_name,record_id,action,new_data,changed_by) values ('matches',_match_id,'STATUS_CHANGE',jsonb_build_object('competition_id',v_comp,'home_score',_home_score,'away_score',_away_score,'penalty_home',_penalty_home,'penalty_away',_penalty_away,'status',_status),v_caller);
	return jsonb_build_object('success',true,'match_id',_match_id,'status',_status,'home_score',_home_score,'away_score',_away_score);
end;
$$;
revoke all on function public.record_match_result(uuid,integer,integer,integer,integer,public.match_status,text) from public,anon;
grant execute on function public.record_match_result(uuid,integer,integer,integer,integer,public.match_status,text) to authenticated;

create or replace function public.add_match_event(_match_id uuid,_competition_team_id uuid,_roster_id uuid,_event_type public.match_event_type,_minute integer,_notes text default null)
returns jsonb language plpgsql security definer set search_path=public
as $$
declare v_caller uuid:=auth.uid(); v_comp uuid; v_authorized boolean:=false; v_event uuid;
begin
	if v_caller is null then raise exception 'Tidak terautentikasi' using errcode='42501'; end if;
	if _minute<1 or _minute>150 then raise exception 'Menit kejadian harus antara 1 dan 150.' using errcode='22023'; end if;
	select competition_id into v_comp from public.matches where id=_match_id;
	if not found then raise exception 'Pertandingan tidak ditemukan.' using errcode='P0002'; end if;
	if not exists (select 1 from public.matches m where m.id=_match_id and (m.home_team_id=_competition_team_id or m.away_team_id=_competition_team_id)) then raise exception 'Tim tidak terdaftar pada pertandingan ini.' using errcode='22023'; end if;
	if not exists (select 1 from public.competition_rosters cr where cr.id=_roster_id and cr.competition_team_id=_competition_team_id) then raise exception 'Roster tidak sesuai dengan tim pertandingan.' using errcode='22023'; end if;
	select exists (select 1 from public.competitions c join public.organization_memberships om on om.organization_id=c.organization_id where c.id=v_comp and om.user_id=v_caller and om.status='active') into v_authorized;
	if not v_authorized then select exists (select 1 from public.user_roles ur where ur.user_id=v_caller and ur.role::text in ('platform_super_admin','pssi_provincial_admin','apssi_provincial_admin')) into v_authorized; end if;
	if not v_authorized then raise exception 'Hanya panitia penyelenggara yang berhak mencatat kejadian pertandingan.' using errcode='42501'; end if;
	insert into public.match_events(match_id,competition_team_id,roster_id,event_type,minute,notes,recorded_by) values(_match_id,_competition_team_id,_roster_id,_event_type,_minute,_notes,v_caller) returning id into v_event;
	insert into public.audit_logs(table_name,record_id,action,new_data,changed_by) values ('match_events',v_event,'INSERT',jsonb_build_object('match_id',_match_id,'competition_team_id',_competition_team_id,'roster_id',_roster_id,'event_type',_event_type,'minute',_minute),v_caller);
	return jsonb_build_object('success',true,'event_id',v_event);
end;
$$;
revoke all on function public.add_match_event(uuid,uuid,uuid,public.match_event_type,integer,text) from public,anon;
grant execute on function public.add_match_event(uuid,uuid,uuid,public.match_event_type,integer,text) to authenticated;

create or replace function public.get_competition_matches(_competition_id uuid)
returns table(match_id uuid,competition_id uuid,match_number integer,round_name text,match_date timestamptz,venue text,status public.match_status,home_score integer,away_score integer,penalty_home_score integer,penalty_away_score integer,home_competition_team_id uuid,home_team_name text,home_org_name text,home_group_name text,away_competition_team_id uuid,away_team_name text,away_org_name text,away_group_name text,match_player_count integer,match_duration_minutes integer)
language sql security definer set search_path=public
as $$
select m.id,m.competition_id,m.match_number,m.round_name,m.match_date,m.venue,m.status,m.home_score,m.away_score,m.penalty_home_score,m.penalty_away_score,m.home_team_id,th.name,oh.name,cth.group_name,m.away_team_id,ta.name,oa.name,cta.group_name,c.match_player_count,c.match_duration_minutes
from public.matches m join public.competitions c on c.id=m.competition_id
join public.competition_teams cth on cth.id=m.home_team_id join public.teams th on th.id=cth.team_id join public.organizations oh on oh.id=th.organization_id
join public.competition_teams cta on cta.id=m.away_team_id join public.teams ta on ta.id=cta.team_id join public.organizations oa on oa.id=ta.organization_id
where m.competition_id=_competition_id order by m.match_date,m.match_number;
$$;
revoke all on function public.get_competition_matches(uuid) from public,anon;
grant execute on function public.get_competition_matches(uuid) to anon,authenticated;

create or replace function public.get_match_detail(_match_id uuid)
returns jsonb language plpgsql security definer set search_path=public
as $$
declare v_match jsonb; v_home jsonb; v_away jsonb; v_events jsonb;
begin
select jsonb_build_object('id',m.id,'competition_id',m.competition_id,'competition_name',c.name,'format',c.format,'match_player_count',c.match_player_count,'match_duration_minutes',c.match_duration_minutes,'match_number',m.match_number,'round_name',m.round_name,'match_date',m.match_date,'venue',m.venue,'status',m.status,'home_score',m.home_score,'away_score',m.away_score,'penalty_home_score',m.penalty_home_score,'penalty_away_score',m.penalty_away_score,'home_team_id',m.home_team_id,'home_team_name',th.name,'home_org_name',oh.name,'away_team_id',m.away_team_id,'away_team_name',ta.name,'away_org_name',oa.name,'notes',m.notes)
into v_match from public.matches m join public.competitions c on c.id=m.competition_id join public.competition_teams cth on cth.id=m.home_team_id join public.teams th on th.id=cth.team_id join public.organizations oh on oh.id=th.organization_id join public.competition_teams cta on cta.id=m.away_team_id join public.teams ta on ta.id=cta.team_id join public.organizations oa on oa.id=ta.organization_id where m.id=_match_id;
if v_match is null then return null; end if;
select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'roster_id',l.roster_id,'jersey_number',l.jersey_number,'position',l.position,'is_starter',l.is_starter,'is_captain',l.is_captain,'player_name',pr.full_name,'football_id_code',fi.code) order by l.is_starter desc,l.jersey_number), '[]'::jsonb) into v_home
from public.match_lineups l join public.competition_rosters cr on cr.id=l.roster_id join public.players pl on pl.id=cr.player_id join public.profiles pr on pr.id=pl.user_id join public.football_ids fi on fi.id=pl.football_id
where l.match_id=_match_id and l.competition_team_id=(v_match->>'home_team_id')::uuid;
select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'roster_id',l.roster_id,'jersey_number',l.jersey_number,'position',l.position,'is_starter',l.is_starter,'is_captain',l.is_captain,'player_name',pr.full_name,'football_id_code',fi.code) order by l.is_starter desc,l.jersey_number), '[]'::jsonb) into v_away
from public.match_lineups l join public.competition_rosters cr on cr.id=l.roster_id join public.players pl on pl.id=cr.player_id join public.profiles pr on pr.id=pl.user_id join public.football_ids fi on fi.id=pl.football_id
where l.match_id=_match_id and l.competition_team_id=(v_match->>'away_team_id')::uuid;
select coalesce(jsonb_agg(jsonb_build_object('id',me.id,'competition_team_id',me.competition_team_id,'event_type',me.event_type,'minute',me.minute,'notes',me.notes,'jersey_number',cr.jersey_number,'player_name',pr.full_name) order by me.minute), '[]'::jsonb) into v_events
from public.match_events me join public.competition_rosters cr on cr.id=me.roster_id join public.players pl on pl.id=cr.player_id join public.profiles pr on pr.id=pl.user_id where me.match_id=_match_id;
return jsonb_build_object('match',v_match,'home_lineup',v_home,'away_lineup',v_away,'events',v_events);
end;
$$;
revoke all on function public.get_match_detail(uuid) from public,anon;
grant execute on function public.get_match_detail(uuid) to anon,authenticated;

create or replace function public.get_competition_standings(_competition_id uuid)
returns table(competition_team_id uuid,team_name text,org_name text,group_name text,played integer,won integer,drawn integer,lost integer,goals_for integer,goals_against integer,goal_difference integer,points integer)
language sql security definer set search_path=public
as $$
with approved_teams as (select ct.id as competition_team_id,t.name as team_name,o.name as org_name,coalesce(ct.group_name,'Semua') as group_name from public.competition_teams ct join public.teams t on t.id=ct.team_id join public.organizations o on o.id=t.organization_id where ct.competition_id=_competition_id and ct.status='approved'),
tm as (
select m.home_team_id cid,m.home_score gf,m.away_score ga,case when m.home_score>m.away_score then 3 when m.home_score=m.away_score then 1 else 0 end pts,case when m.home_score>m.away_score then 1 else 0 end w,case when m.home_score=m.away_score then 1 else 0 end d,case when m.home_score<m.away_score then 1 else 0 end l from public.matches m where m.competition_id=_competition_id and m.status='completed' and m.home_score is not null and m.away_score is not null
union all
select m.away_team_id,m.away_score,m.home_score,case when m.away_score>m.home_score then 3 when m.away_score=m.home_score then 1 else 0 end,case when m.away_score>m.home_score then 1 else 0 end,case when m.away_score=m.home_score then 1 else 0 end,case when m.away_score<m.home_score then 1 else 0 end from public.matches m where m.competition_id=_competition_id and m.status='completed' and m.home_score is not null and m.away_score is not null),
a as (select cid,count(*)::integer p,sum(w)::integer w,sum(d)::integer d,sum(l)::integer l,sum(gf)::integer gf,sum(ga)::integer ga,(sum(gf)-sum(ga))::integer gd,sum(pts)::integer pts from tm group by cid)
select at.competition_team_id,at.team_name,at.org_name,at.group_name,
	coalesce(a.p,0),coalesce(a.w,0),coalesce(a.d,0),coalesce(a.l,0),coalesce(a.gf,0),coalesce(a.ga,0),coalesce(a.gd,0),coalesce(a.pts,0)
from approved_teams at left join a on a.cid=at.competition_team_id
order by at.group_name,coalesce(a.pts,0) desc,coalesce(a.gd,0) desc,coalesce(a.gf,0) desc,at.team_name;
$$;
revoke all on function public.get_competition_standings(uuid) from public,anon;
grant execute on function public.get_competition_standings(uuid) to anon,authenticated;

create or replace function public.get_competition_top_scorers(_competition_id uuid,_limit integer default 10)
returns table(roster_id uuid,player_name text,jersey_number integer,team_name text,org_name text,goals_count integer)
language sql security definer set search_path=public
as $$
select me.roster_id,pr.full_name,cr.jersey_number,t.name,o.name,count(*)::integer
from public.match_events me join public.matches m on m.id=me.match_id join public.competition_rosters cr on cr.id=me.roster_id join public.players pl on pl.id=cr.player_id join public.profiles pr on pr.id=pl.user_id join public.competition_teams ct on ct.id=me.competition_team_id join public.teams t on t.id=ct.team_id join public.organizations o on o.id=t.organization_id
where m.competition_id=_competition_id and me.event_type in ('goal','penalty_goal')
group by me.roster_id,pr.full_name,cr.jersey_number,t.name,o.name
order by count(*) desc,pr.full_name asc limit greatest(1,least(coalesce(_limit,10),100));
$$;
revoke all on function public.get_competition_top_scorers(uuid,integer) from public,anon;
grant execute on function public.get_competition_top_scorers(uuid,integer) to anon,authenticated;
