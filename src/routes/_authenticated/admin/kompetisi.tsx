import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarPlus, Check, FileDown, Lock, ShieldAlert, Trash2, Unlock, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PageHeader } from "@/components/AppShell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { supabase } from "@/integrations/supabase/client";
import { myIdentityQuery } from "@/lib/me";
import { formatMatchFormat, formatRosterScreeningStatus, validateRejectionReason } from "@/lib/competition-management";
import { exportMatchDspOfficialPdf, type MatchDspExportData } from "@/lib/dsp-pdf-export";
import { exportBapToPdf } from "@/lib/bap-pdf-export";
import type { MatchBapData, PitchCondition, WeatherCondition } from "@/lib/match-report-management";

const rpcClient = supabase as unknown as SupabaseClient;

export const Route = createFileRoute("/_authenticated/admin/kompetisi")({
  loader: ({ context }) => context.queryClient.ensureQueryData(myIdentityQuery),
  component: TournamentOrganizerPortal,
  head: () => ({ meta: [{ title: "Portal Panitia Turnamen - APSSI-BolaID" }] }),
});

function TournamentOrganizerPortal() {
  const data = Route.useLoaderData();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("competitions");
  const [selectedCompetitionId, setSelectedCompetitionId] = useState("");
  const [selectedTeamId, setSelectedTeamId] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [rejectionOpen, setRejectionOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scoreOpen, setScoreOpen] = useState(false);
  const [eventOpen, setEventOpen] = useState(false);
  const [selectedTeamRegistration, setSelectedTeamRegistration] = useState<any>(null);
  const [selectedMatch, setSelectedMatch] = useState<any>(null);
  const [groupName, setGroupName] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [matchNumber, setMatchNumber] = useState("1");
  const [roundName, setRoundName] = useState("Penyisihan");
  const [homeTeamId, setHomeTeamId] = useState("");
  const [awayTeamId, setAwayTeamId] = useState("");
  const [matchDate, setMatchDate] = useState("");
  const [matchVenue, setMatchVenue] = useState("");
  const [knockoutRound, setKnockoutRound] = useState<string>("");
  const [bracketOrder, setBracketOrder] = useState("1");
  const [refereeId, setRefereeId] = useState("");
  const [ar1Id, setAr1Id] = useState("");
  const [ar2Id, setAr2Id] = useState("");
  const [fourthOfficialId, setFourthOfficialId] = useState("");
  const [commissionerId, setCommissionerId] = useState("");
  const [homeScore, setHomeScore] = useState("0");
  const [awayScore, setAwayScore] = useState("0");
  const [eventTeamId, setEventTeamId] = useState("");
  const [eventRosterId, setEventRosterId] = useState("");
  const [eventType, setEventType] = useState("goal");
  const [eventMinute, setEventMinute] = useState("1");
  const [eventNotes, setEventNotes] = useState("");
  const [bapOpen, setBapOpen] = useState(false);
  const [bapWeather, setBapWeather] = useState<WeatherCondition>("Cerah");
  const [bapPitch, setBapPitch] = useState<PitchCondition>("Baik");
  const [bapHomeFairPlay, setBapHomeFairPlay] = useState(10);
  const [bapAwayFairPlay, setBapAwayFairPlay] = useState(10);
  const [bapIncidents, setBapIncidents] = useState("");
  const [bapRefereeNotes, setBapRefereeNotes] = useState("");
  const [bapCommissionerNotes, setBapCommissionerNotes] = useState("");
  const [bapBestPlayerRosterId, setBapBestPlayerRosterId] = useState("");
  const [competitionName, setCompetitionName] = useState("");
  const [season, setSeason] = useState("2026");
  const [ageCategoryId, setAgeCategoryId] = useState("");
  const [competitionFormat, setCompetitionFormat] = useState("5");
  const [createOrganizationId, setCreateOrganizationId] = useState("");
  const [minLicense, setMinLicense] = useState("d_national");
  const [maxSquad, setMaxSquad] = useState("22");
  const [regStart, setRegStart] = useState("");
  const [regEnd, setRegEnd] = useState("");
  const [compStart, setCompStart] = useState("");
  const [compEnd, setCompEnd] = useState("");

  const isAdmin = data.roles.some((role: string) => ["platform_super_admin", "pssi_provincial_admin", "pssi_regional_admin", "apssi_provincial_admin", "apssi_regional_admin"].includes(role));
  const organizerMemberships = data.memberships.filter((membership: any) =>
    membership.status === "active" &&
    ["pssi", "apssi", "eo"].includes(String(membership.organizations?.kind ?? "").toLowerCase())
  );
  const organizerOrgIds = organizerMemberships.map((membership: any) => membership.organizations?.id).filter(Boolean);
  const hasOrganizerScope = isAdmin || organizerOrgIds.length > 0;

  const competitions = useQuery({
    queryKey: ["tournament-organizer-competitions", data.userId],
    enabled: hasOrganizerScope,
    queryFn: async () => {
      let query = rpcClient.from("competitions").select("id,name,season,status,organization_id,match_player_count,match_duration_minutes,registration_start_date,registration_end_date,start_date,end_date,age_categories(code,name)").order("start_date", { ascending: false });
      if (!isAdmin) query = query.in("organization_id", organizerOrgIds);
      const { data: rows, error } = await query;
      if (error) throw error;
      return rows ?? [];
    },
  });

  const activeCompetitionId = selectedCompetitionId || (competitions.data?.[0]?.id as string | undefined) || "";
  const activeCompetition = competitions.data?.find((row: any) => row.id === activeCompetitionId);

  const organizerOrganizations = useQuery({
    queryKey: ["organizer-organization-options", data.userId],
    enabled: hasOrganizerScope,
    queryFn: async () => {
      if (!isAdmin) return organizerMemberships.map((membership: any) => membership.organizations).filter(Boolean);
      const { data: rows, error } = await rpcClient.from("organizations").select("id,name,kind").order("name");
      if (error) throw error;
      return rows ?? [];
    },
  });

  const ageCategories = useQuery({
    queryKey: ["age-categories-organizer"],
    queryFn: async () => {
      const { data: rows, error } = await rpcClient.from("age_categories").select("id,code,name").order("sort_order");
      if (error) throw error;
      return rows ?? [];
    },
  });

  const teamRegistrations = useQuery({
    queryKey: ["organizer-team-registrations", activeCompetitionId],
    enabled: Boolean(activeCompetitionId),
    queryFn: async () => {
      const { data: rows, error } = await rpcClient.from("competition_teams").select("id,status,group_name,notes,rejection_reason,is_roster_locked,team_id,teams(name,organization_id,organizations(name))").eq("competition_id", activeCompetitionId).order("created_at", { ascending: false });
      if (error) throw error;
      return rows ?? [];
    },
  });

  const selectedTeamRegistrationId = selectedTeamId || teamRegistrations.data?.find((row: any) => row.status === "approved")?.id || "";
  const roster = useQuery({
    queryKey: ["organizer-team-roster", selectedTeamRegistrationId],
    enabled: Boolean(selectedTeamRegistrationId),
    queryFn: async () => {
      const { data: rows, error } = await rpcClient.rpc("get_competition_team_roster", { _competition_team_id: selectedTeamRegistrationId });
      if (error) throw error;
      return rows ?? [] as any[];
    },
  });

  const verifiedReferees = useQuery({
    queryKey: ["verified-referees-for-match-officials"],
    queryFn: async () => {
      const { data, error } = await rpcClient
        .from("referees")
        .select("id,user_id,registration_number,profiles(full_name)")
        .eq("status", "verified")
        .order("registration_number", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const matches = useQuery({
    queryKey: ["organizer-matches", activeCompetitionId],
    enabled: Boolean(activeCompetitionId),
    queryFn: async () => {
      const { data: rows, error } = await rpcClient.rpc("get_competition_matches", { _competition_id: activeCompetitionId });
      if (error) throw error;
      return rows ?? [] as any[];
    },
  });

  const eventTeamRoster = useQuery({
    queryKey: ["organizer-event-team-roster", eventTeamId],
    enabled: Boolean(eventTeamId),
    queryFn: async () => {
      const { data: rows, error } = await rpcClient.rpc("get_competition_team_roster", { _competition_team_id: eventTeamId });
      if (error) throw error;
      return rows ?? [] as any[];
    },
  });

  const bapData = useQuery({
    queryKey: ["match-bap-data", selectedMatch?.match_id],
    enabled: Boolean(selectedMatch?.match_id && bapOpen),
    queryFn: async () => {
      const { data: detail, error } = await rpcClient.rpc("get_match_bap_data", { _match_id: selectedMatch.match_id });
      if (error) throw error;
      return detail as MatchBapData | null;
    },
  });

  const selectedMatchEvents = useQuery({
    queryKey: ["organizer-match-events", selectedMatch?.match_id],
    enabled: Boolean(selectedMatch?.match_id),
    queryFn: async () => {
      const { data: detail, error } = await rpcClient.rpc("get_match_detail", { _match_id: selectedMatch.match_id });
      if (error) throw error;
      return (detail as any)?.events ?? [] as any[];
    },
  });

  const invalidateCompetition = () => {
    void queryClient.invalidateQueries({ queryKey: ["organizer-team-registrations", activeCompetitionId] });
    void queryClient.invalidateQueries({ queryKey: ["organizer-team-roster"] });
    void queryClient.invalidateQueries({ queryKey: ["organizer-matches", activeCompetitionId] });
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!competitionName.trim() || !ageCategoryId || !regStart || !regEnd || !compStart) throw new Error("Lengkapi nama, kategori, dan rentang tanggal kompetisi.");
      const organizationId = createOrganizationId || organizerMemberships[0]?.organizations?.id;
      if (!organizationId) throw new Error("Organisasi penyelenggara belum dapat ditentukan.");
      const { data: competitionId, error } = await rpcClient.rpc("create_competition", {
        _organization_id: organizationId,
        _name: competitionName.trim(),
        _season: season,
        _age_category_id: ageCategoryId,
        _format: "group_and_knockout",
        _min_coach_license: minLicense,
        _max_squad_size: Number(maxSquad),
        _min_squad_size: 14,
        _registration_start_date: regStart,
        _registration_end_date: regEnd,
        _start_date: compStart,
        _end_date: compEnd || compStart,
        _venue: matchVenue || null,
        _city_regency: null,
        _description: null,
        _status: "registration_open",
      });
      if (error) throw error;
      const matchCount = Number(competitionFormat);
      if (typeof competitionId === "string") {
        const { error: updateError } = await rpcClient.from("competitions").update({ match_player_count: matchCount, max_substitutes: matchCount === 11 ? 7 : 5 }).eq("id", competitionId);
        if (updateError) throw updateError;
      }
    },
    onSuccess: () => { toast.success("Kompetisi baru berhasil dibuat."); setCreateOpen(false); void queryClient.invalidateQueries({ queryKey: ["tournament-organizer-competitions"] }); },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Kompetisi gagal dibuat."),
  });

  const reviewMutation = useMutation({
    mutationFn: async (action: "approved" | "rejected") => {
      if (!selectedTeamRegistration) throw new Error("Pilih tim peserta terlebih dahulu.");
      if (action === "approved" && !groupName.trim()) throw new Error("Nama grup wajib diisi.");
      if (action === "rejected") {
        const error = validateRejectionReason(rejectionReason);
        if (error) throw new Error(error);
      }
      const { error } = await rpcClient.rpc("review_competition_team", { _competition_team_id: selectedTeamRegistration.id, _action: action, _rejection_reason: action === "rejected" ? rejectionReason.trim() : null, _group_name: action === "approved" ? groupName.trim() : null });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Keputusan pendaftaran tim tersimpan."); setReviewOpen(false); setRejectionOpen(false); invalidateCompetition(); },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Keputusan tim gagal disimpan."),
  });

  const lockMutation = useMutation({
    mutationFn: async (row: any) => {
      const { error } = await rpcClient.rpc("toggle_competition_team_roster_lock", { _competition_team_id: row.id, _locked: !row.is_roster_locked, _notes: row.is_roster_locked ? "Roster dibuka kembali" : "Final roster turnamen" });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Status kunci roster diperbarui."); invalidateCompetition(); },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Penguncian roster gagal."),
  });

  const screeningMutation = useMutation({
    mutationFn: async ({ rosterId, action }: { rosterId: string; action: "verified" | "rejected" }) => {
      if (action === "rejected") {
        const reason = window.prompt("Alasan penolakan atlet:");
        if (!reason || reason.trim().length < 5) throw new Error("Alasan penolakan minimal 5 karakter.");
        const { error } = await rpcClient.rpc("screen_competition_roster_player", { _roster_id: rosterId, _action: action, _notes: reason.trim() });
        if (error) throw error;
      } else {
        const { error } = await rpcClient.rpc("screen_competition_roster_player", { _roster_id: rosterId, _action: action, _notes: null });
        if (error) throw error;
      }
    },
    onSuccess: () => { toast.success("Screening atlet tersimpan."); invalidateCompetition(); },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Screening atlet gagal."),
  });

  const scheduleMutation = useMutation({
    mutationFn: async () => {
      if (!matchDate || !homeTeamId || !awayTeamId) throw new Error("Lengkapi tim dan jadwal laga.");
      if (!refereeId) throw new Error("Pilih Wasit Utama.");
      const { data: matchId, error } = await rpcClient.rpc("schedule_competition_match", { _competition_id: activeCompetitionId, _match_number: Number(matchNumber), _round_name: roundName, _home_team_id: homeTeamId, _away_team_id: awayTeamId, _match_date: new Date(matchDate).toISOString(), _venue: matchVenue || null, _notes: null });
      if (error) throw error;
      const createdMatchId = typeof matchId === "string" ? matchId : (matchId as any)?.match_id;
      if (!createdMatchId) throw new Error("ID pertandingan tidak diterima setelah jadwal dibuat.");
      if (knockoutRound) {
        const order = Number(bracketOrder);
        if (!Number.isInteger(order) || order < 1 || order > 32) throw new Error("Urutan bagan harus bernilai 1 sampai 32.");
        const { error: bracketError } = await rpcClient.from("matches").update({
          knockout_round: knockoutRound,
          bracket_order: order,
        }).eq("id", createdMatchId);
        if (bracketError) throw bracketError;
      }
      const { error: officialsError } = await rpcClient.rpc("assign_match_officials", {
        _match_id: createdMatchId,
        _referee_id: refereeId,
        _ar1_id: ar1Id || null,
        _ar2_id: ar2Id || null,
        _fourth_official_id: fourthOfficialId || null,
        _match_commissioner_id: commissionerId || null,
      });
      if (officialsError) throw officialsError;
    },
    onSuccess: () => { toast.success("Pertandingan berhasil dijadwalkan."); setScheduleOpen(false); invalidateCompetition(); },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Penjadwalan gagal."),
  });

  const scoreMutation = useMutation({
    mutationFn: async () => {
      const { error } = await rpcClient.rpc("record_match_result", { _match_id: selectedMatch.match_id, _home_score: Number(homeScore), _away_score: Number(awayScore), _penalty_home: null, _penalty_away: null, _status: "completed", _notes: null });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Skor laga tersimpan."); setScoreOpen(false); invalidateCompetition(); },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Skor gagal disimpan."),
  });

  const eventMutation = useMutation({
    mutationFn: async () => {
      const { error } = await rpcClient.rpc("add_match_event", { _match_id: selectedMatch.match_id, _competition_team_id: eventTeamId, _roster_id: eventRosterId, _event_type: eventType, _minute: Number(eventMinute), _notes: eventNotes.trim() || null });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Peristiwa laga tercatat."); void queryClient.invalidateQueries({ queryKey: ["organizer-match-events", selectedMatch?.match_id] }); invalidateCompetition(); },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Peristiwa laga gagal dicatat."),
  });

  useEffect(() => {
    const report = bapData.data?.report;
    if (!report) return;
    if (report.weather_condition) setBapWeather(report.weather_condition);
    if (report.pitch_condition) setBapPitch(report.pitch_condition);
    if (typeof report.home_fair_play_score === "number") setBapHomeFairPlay(report.home_fair_play_score);
    if (typeof report.away_fair_play_score === "number") setBapAwayFairPlay(report.away_fair_play_score);
    setBapIncidents(report.special_incidents ?? "");
    setBapRefereeNotes(report.referee_notes ?? "");
    setBapCommissionerNotes(report.commissioner_notes ?? "");
  }, [bapData.data]);

  const saveBapMutation = useMutation({
    mutationFn: async () => {
      if (!selectedMatch?.match_id) throw new Error("Pertandingan belum dipilih.");
      const { error } = await rpcClient.rpc("save_match_report", {
        _match_id: selectedMatch.match_id,
        _pitch_condition: bapPitch,
        _weather_condition: bapWeather,
        _home_fair_play_score: bapHomeFairPlay,
        _away_fair_play_score: bapAwayFairPlay,
        _special_incidents: bapIncidents.trim() || null,
        _referee_notes: bapRefereeNotes.trim() || null,
        _commissioner_notes: bapCommissionerNotes.trim() || null,
        _best_player_roster_id: bapBestPlayerRosterId || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Draf laporan pertandingan tersimpan.");
      void queryClient.invalidateQueries({ queryKey: ["match-bap-data", selectedMatch?.match_id] });
      invalidateCompetition();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Laporan gagal disimpan."),
  });

  const finalizeBapMutation = useMutation({
    mutationFn: async () => {
      if (!selectedMatch?.match_id) throw new Error("Pertandingan belum dipilih.");
      await saveBapMutation.mutateAsync();
      const { error } = await rpcClient.rpc("lock_and_finalize_match_report", {
        _match_id: selectedMatch.match_id,
        _home_score: Number(homeScore),
        _away_score: Number(awayScore),
        _penalty_home: null,
        _penalty_away: null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("BAP dikunci dan pertandingan difinalisasi.");
      void queryClient.invalidateQueries({ queryKey: ["match-bap-data", selectedMatch?.match_id] });
      invalidateCompetition();
      setBapOpen(false);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Finalisasi BAP gagal."),
  });

  const downloadBap = async () => {
    if (!bapData.data) throw new Error("Data BAP belum tersedia.");
    await exportBapToPdf(bapData.data);
  };

  const removeEventMutation = useMutation({
    mutationFn: async (eventId: string) => {
      const { error } = await rpcClient.rpc("remove_match_event", { _event_id: eventId });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Peristiwa pertandingan berhasil dihapus.");
      void queryClient.invalidateQueries({ queryKey: ["organizer-match-events", selectedMatch?.match_id] });
      invalidateCompetition();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Peristiwa gagal dihapus."),
  });

  const approvedTeams = useMemo(() => (teamRegistrations.data ?? []).filter((row: any) => row.status === "approved"), [teamRegistrations.data]);

  const downloadDsp = async (matchId: string, competitionTeamId: string) => {
    if (!matchId) return;
    try {
      const { data: printData, error } = await rpcClient.rpc("get_match_dsp_print_data", { _match_id: matchId, _competition_team_id: competitionTeamId });
      if (error || !printData) throw new Error("Data DSP belum lengkap untuk dicetak.");
      const payload = printData as any;
      const isHome = payload.header.home_team_name === payload.team.team_name;
      const { data: officialRow } = await rpcClient
        .from("matches")
        .select("referee_user_id,match_commissioner_user_id")
        .eq("id", matchId)
        .maybeSingle();
      const officialUserIds = [officialRow?.referee_user_id, officialRow?.match_commissioner_user_id].filter((id): id is string => Boolean(id));
      const { data: officialProfiles } = officialUserIds.length
        ? await rpcClient.from("profiles").select("id,full_name").in("id", officialUserIds)
        : { data: [] as Array<{ id: string; full_name: string }> };
      const profileNames = new Map((officialProfiles ?? []).map((profile: any) => [profile.id, profile.full_name]));
      const exportData: MatchDspExportData = {
        matchId: payload.header.match_id,
        competitionId: payload.header.competition_id,
        matchNumber: payload.header.match_number,
        roundName: payload.header.round_name,
        matchDate: payload.header.match_date,
        venue: payload.header.venue,
        competitionName: payload.header.competition_name,
        season: payload.header.season,
        ageCategory: payload.header.age_category,
        formatName: formatMatchFormat(payload.header.match_player_count),
        teamName: payload.team.team_name,
        orgName: payload.team.org_name,
        opponentName: isHome ? payload.header.away_team_name : payload.header.home_team_name,
        isHome,
        headCoachName: payload.head_coach?.coach_name,
        headCoachLicense: payload.head_coach?.apssi_license,
        headCoachKta: payload.head_coach?.kta_number,
        refereeName: officialRow?.referee_user_id ? profileNames.get(officialRow.referee_user_id) : null,
        matchCommissionerName: officialRow?.match_commissioner_user_id ? profileNames.get(officialRow.match_commissioner_user_id) : null,
        starters: payload.starters ?? [],
        substitutes: payload.substitutes ?? [],
      };
      await exportMatchDspOfficialPdf(exportData);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Data DSP belum lengkap untuk dicetak.");
    }
  };

  if (!hasOrganizerScope) return (
    <div className="p-4"><PageHeader title="Akses Ditolak" /><Alert className="mt-6 border-destructive/20"><ShieldAlert className="size-4" /><AlertTitle>Wewenang Panitia Turnamen</AlertTitle><AlertDescription>Hanya Super Admin, Admin Provinsi, atau pengurus organisasi penyelenggara yang dapat membuka portal ini.</AlertDescription></Alert><Button asChild variant="outline" className="mt-4"><Link to="/profil">Kembali ke Profil</Link></Button></div>
  );

  return (
    <div className="p-4 pb-8">
      <PageHeader title="Portal Panitia Turnamen" subtitle="Manajemen kompetisi, screening, jadwal, skor, dan DSP resmi" />
      <div className="mt-4 flex flex-wrap gap-2 text-xs">
        <Button asChild variant="outline" size="sm" className="h-7 gap-1">
          <Link to="/admin/verifikasi">← Portal Verifikasi Identitas</Link>
        </Button>
        <Button asChild variant="outline" size="sm" className="h-7 gap-1">
          <Link to="/admin/pelatih">← Portal Lisensi APSSI</Link>
        </Button>
      </div>
      <Alert className="mt-4 border-primary/20 bg-primary/5"><ShieldAlert className="size-4" /><AlertTitle>Wewenang Aktif</AlertTitle><AlertDescription>{isAdmin ? "Administrator provinsi / super admin" : `${organizerMemberships.length} organisasi penyelenggara aktif`} dapat mengelola kompetisi dalam scope yang sah.</AlertDescription></Alert>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-4">
        <TabsList className="grid w-full grid-cols-4"><TabsTrigger value="competitions">Turnamen</TabsTrigger><TabsTrigger value="teams">Tim Peserta</TabsTrigger><TabsTrigger value="screening">Screening</TabsTrigger><TabsTrigger value="matches">Laga</TabsTrigger></TabsList>

        <TabsContent value="competitions" className="mt-4 space-y-3">
          <div className="flex justify-end"><Button onClick={() => setCreateOpen(true)}><CalendarPlus className="mr-2 size-4" />Buat Kompetisi Baru</Button></div>
          {competitions.isPending ? <p className="text-sm text-muted-foreground">Memuat turnamen...</p> : competitions.data?.length ? competitions.data.map((competition: any) => (
            <button key={competition.id} type="button" onClick={() => { setSelectedCompetitionId(competition.id); setActiveTab("teams"); }} className="w-full rounded-lg border bg-card p-4 text-left"><div className="flex justify-between gap-2"><div><p className="font-bold">{competition.name}</p><p className="text-xs text-muted-foreground">Musim {competition.season} · {competition.age_categories?.name ?? "Kategori"}</p></div><Badge>{competition.status}</Badge></div><p className="mt-2 text-xs text-muted-foreground">{formatMatchFormat(competition.match_player_count)} · {new Date(competition.start_date).toLocaleDateString("id-ID")}</p></button>
          )) : <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Belum ada turnamen yang dikelola.</p>}
        </TabsContent>

        <TabsContent value="teams" className="mt-4 space-y-3">
          <Select value={activeCompetitionId} onValueChange={setSelectedCompetitionId}><SelectTrigger><SelectValue placeholder="Pilih turnamen" /></SelectTrigger><SelectContent>{competitions.data?.map((row: any) => <SelectItem key={row.id} value={row.id}>{row.name} · {row.season}</SelectItem>)}</SelectContent></Select>
          {teamRegistrations.data?.length ? teamRegistrations.data.map((row: any) => (
            <article key={row.id} className="rounded-lg border bg-card p-3"><div className="flex items-start justify-between gap-2"><div><p className="font-bold">{row.teams?.name}</p><p className="text-xs text-muted-foreground">{row.teams?.organizations?.name ?? "Organisasi"} · {row.group_name || "Belum ada grup"}</p></div><Badge variant={row.status === "approved" ? "default" : row.status === "rejected" ? "destructive" : "secondary"}>{row.status}</Badge></div>{row.rejection_reason ? <p className="mt-2 text-xs text-destructive">Alasan: {row.rejection_reason}</p> : null}<div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => { setSelectedTeamRegistration(row); setGroupName(row.group_name || ""); setReviewOpen(true); }}><Check className="mr-1 size-3.5" />Setujui & Grup</Button><Button size="sm" variant="destructive" onClick={() => { setSelectedTeamRegistration(row); setRejectionReason(""); setRejectionOpen(true); }}><X className="mr-1 size-3.5" />Tolak</Button>{row.status === "approved" ? <Button size="sm" variant="outline" onClick={() => lockMutation.mutate(row)}>{row.is_roster_locked ? <Unlock className="mr-1 size-3.5" /> : <Lock className="mr-1 size-3.5" />}{row.is_roster_locked ? "Buka Roster" : "Kunci Skuad"}</Button> : null}</div></article>
          )) : <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Belum ada pendaftar tim.</p>}
        </TabsContent>

        <TabsContent value="screening" className="mt-4 space-y-3">
          <Select value={selectedTeamRegistrationId} onValueChange={setSelectedTeamId}><SelectTrigger><SelectValue placeholder="Pilih tim peserta" /></SelectTrigger><SelectContent>{approvedTeams.map((row: any) => <SelectItem key={row.id} value={row.id}>{row.teams?.name}</SelectItem>)}</SelectContent></Select>
          {roster.isPending ? <p className="text-sm text-muted-foreground">Memuat roster...</p> : roster.data?.length ? roster.data.map((row: any) => (
            <article key={row.roster_id} className="rounded-lg border bg-card p-3"><div className="flex items-start justify-between gap-2"><div><p className="font-bold">#{row.jersey_number} {row.full_name}</p><p className="text-xs text-muted-foreground">FID: {row.football_id_code} · {row.position} · Usia {row.player_age} thn · {row.roster_source === "loan" ? "Pinjaman" : "Permanen"}</p></div><Badge variant={row.screening_status === "verified" ? "default" : row.screening_status === "rejected" ? "destructive" : "secondary"}>{formatRosterScreeningStatus(row.screening_status)}</Badge></div><div className="mt-3 flex gap-2"><Button size="sm" onClick={() => screeningMutation.mutate({ rosterId: row.roster_id, action: "verified" })}>Loloskan Verifikasi</Button><Button size="sm" variant="destructive" onClick={() => screeningMutation.mutate({ rosterId: row.roster_id, action: "rejected" })}>Tolak Atlet</Button></div></article>
          )) : <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Roster belum tersedia.</p>}
        </TabsContent>

        <TabsContent value="matches" className="mt-4 space-y-3">
          <div className="flex justify-end"><Button onClick={() => setScheduleOpen(true)}><CalendarPlus className="mr-2 size-4" />Jadwalkan Pertandingan Baru</Button></div>
          {matches.data?.length ? matches.data.map((row: any) => (
            <article key={row.match_id} className="rounded-lg border bg-card p-3"><div className="flex justify-between gap-2"><Badge variant="outline">#{row.match_number} · {row.round_name}</Badge><Badge>{row.status}</Badge></div><p className="mt-3 text-center font-bold">{row.home_team_name} {row.status === "completed" ? `${row.home_score ?? 0}-${row.away_score ?? 0}` : "vs"} {row.away_team_name}</p><p className="mt-1 text-center text-xs text-muted-foreground">{new Date(row.match_date).toLocaleString("id-ID")}</p><div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => { setSelectedMatch(row); setHomeScore(String(row.home_score ?? 0)); setAwayScore(String(row.away_score ?? 0)); setScoreOpen(true); }}>Input Skor &amp; Selesai</Button><Button size="sm" variant="outline" onClick={() => { setSelectedMatch(row); setEventOpen(true); }}>Catat Peristiwa</Button><Button size="sm" variant="outline" onClick={() => { setSelectedMatch(row); setHomeScore(String(row.home_score ?? 0)); setAwayScore(String(row.away_score ?? 0)); setBapOpen(true); }}><FileDown className="mr-1 size-3.5" />Laporan Wasit / BAP</Button><Button size="sm" variant="outline" onClick={() => { setSelectedMatch(row); void downloadDsp(row.match_id, row.home_competition_team_id); }}><FileDown className="mr-1 size-3.5" />DSP Tuan Rumah</Button><Button size="sm" variant="outline" onClick={() => { setSelectedMatch(row); void downloadDsp(row.match_id, row.away_competition_team_id); }}><FileDown className="mr-1 size-3.5" />DSP Tamu</Button></div></article>
          )) : <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Belum ada jadwal pertandingan.</p>}
        </TabsContent>
      </Tabs>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>Buat Kompetisi Baru</DialogTitle></DialogHeader><div className="grid gap-3"><Label>Organisasi Penyelenggara</Label><Select value={createOrganizationId} onValueChange={setCreateOrganizationId}><SelectTrigger><SelectValue placeholder="Pilih organisasi" /></SelectTrigger><SelectContent>{organizerOrganizations.data?.map((row:any) => <SelectItem key={row.id} value={row.id}>{row.name}</SelectItem>)}</SelectContent></Select><Label>Nama Kompetisi</Label><Input value={competitionName} onChange={(event) => setCompetitionName(event.target.value)} /><Label>Musim</Label><Input value={season} onChange={(event) => setSeason(event.target.value)} /><Label>Kategori Usia</Label><Select value={ageCategoryId} onValueChange={setAgeCategoryId}><SelectTrigger><SelectValue placeholder="Pilih kategori" /></SelectTrigger><SelectContent>{ageCategories.data?.map((row: any) => <SelectItem key={row.id} value={row.id}>{row.name}</SelectItem>)}</SelectContent></Select><Label>Format Pertandingan</Label><Select value={competitionFormat} onValueChange={setCompetitionFormat}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="5">5 vs 5</SelectItem><SelectItem value="7">7 vs 7</SelectItem><SelectItem value="9">9 vs 9</SelectItem><SelectItem value="11">11 vs 11</SelectItem></SelectContent></Select><Label>Lisensi Pelatih Minimum</Label><Select value={minLicense} onValueChange={setMinLicense}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="d_national">Lisensi D</SelectItem><SelectItem value="c_afc_pssi">Lisensi C</SelectItem></SelectContent></Select><Label>Maksimal Kuota Roster (14–22)</Label><Input type="number" min={14} max={22} value={maxSquad} onChange={(event) => setMaxSquad(event.target.value)} /><Label>Tanggal Mulai Pendaftaran</Label><Input type="date" value={regStart} onChange={(event) => setRegStart(event.target.value)} /><Label>Tanggal Akhir Pendaftaran</Label><Input type="date" value={regEnd} onChange={(event) => setRegEnd(event.target.value)} /><Label>Tanggal Mulai Turnamen</Label><Input type="date" value={compStart} onChange={(event) => setCompStart(event.target.value)} /><Label>Tanggal Selesai Turnamen</Label><Input type="date" value={compEnd} onChange={(event) => setCompEnd(event.target.value)} /></div><DialogFooter><Button variant="outline" onClick={() => setCreateOpen(false)}>Batal</Button><Button disabled={createMutation.isPending} onClick={() => createMutation.mutate()}>Simpan Kompetisi</Button></DialogFooter></DialogContent></Dialog>

      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}><DialogContent><DialogHeader><DialogTitle>Setujui Tim &amp; Tempatkan Grup</DialogTitle></DialogHeader><Label>Nama Grup</Label><Input value={groupName} onChange={(event) => setGroupName(event.target.value)} placeholder="Contoh: Grup A" /><DialogFooter><Button variant="outline" onClick={() => setReviewOpen(false)}>Batal</Button><Button onClick={() => reviewMutation.mutate("approved")}>Setujui Tim</Button></DialogFooter></DialogContent></Dialog>
      <Dialog open={rejectionOpen} onOpenChange={setRejectionOpen}><DialogContent><DialogHeader><DialogTitle>Tolak Pendaftaran Tim</DialogTitle></DialogHeader><Label>Alasan Penolakan</Label><Textarea value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} /><DialogFooter><Button variant="outline" onClick={() => setRejectionOpen(false)}>Batal</Button><Button variant="destructive" onClick={() => reviewMutation.mutate("rejected")}>Tolak Pendaftaran</Button></DialogFooter></DialogContent></Dialog>

      <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>Jadwalkan Pertandingan Baru</DialogTitle></DialogHeader><div className="grid gap-3"><Label>Nomor Pertandingan</Label><Input type="number" min={1} value={matchNumber} onChange={(event) => setMatchNumber(event.target.value)} /><Label>Babak</Label><Input value={roundName} onChange={(event) => setRoundName(event.target.value)} /><Label>Tuan Rumah</Label><Select value={homeTeamId} onValueChange={setHomeTeamId}><SelectTrigger><SelectValue placeholder="Pilih tim" /></SelectTrigger><SelectContent>{approvedTeams.map((row:any) => <SelectItem key={row.id} value={row.id}>{row.teams?.name}</SelectItem>)}</SelectContent></Select><Label>Tamu</Label><Select value={awayTeamId} onValueChange={setAwayTeamId}><SelectTrigger><SelectValue placeholder="Pilih tim" /></SelectTrigger><SelectContent>{approvedTeams.map((row:any) => <SelectItem key={row.id} value={row.id}>{row.teams?.name}</SelectItem>)}</SelectContent></Select><Label>Tanggal &amp; Jam</Label><Input type="datetime-local" value={matchDate} onChange={(event) => setMatchDate(event.target.value)} /><Label>Venue</Label><Input value={matchVenue} onChange={(event) => setMatchVenue(event.target.value)} /><Label>Babak Fase Gugur</Label><Select value={knockoutRound || "none"} onValueChange={(value) => setKnockoutRound(value === "none" ? "" : value)}><SelectTrigger><SelectValue placeholder="Bukan fase gugur" /></SelectTrigger><SelectContent><SelectItem value="none">Bukan Fase Gugur</SelectItem><SelectItem value="round_of_16">Babak 16 Besar</SelectItem><SelectItem value="quarterfinal">Perempat Final</SelectItem><SelectItem value="semifinal">Semifinal</SelectItem><SelectItem value="third_place">Perebutan Juara 3</SelectItem><SelectItem value="final">Final</SelectItem></SelectContent></Select>{knockoutRound ? <><Label>Urutan Bagan</Label><Input type="number" min={1} max={32} value={bracketOrder} onChange={(event) => setBracketOrder(event.target.value)} /></> : null}<Label>Wasit Utama</Label><Select value={refereeId} onValueChange={setRefereeId}><SelectTrigger><SelectValue placeholder="Pilih wasit terverifikasi" /></SelectTrigger><SelectContent>{verifiedReferees.data?.map((row:any) => <SelectItem key={row.id} value={row.id}>{row.profiles?.full_name} · {row.registration_number}</SelectItem>)}</SelectContent></Select><Label>Asisten Wasit 1 (Opsional)</Label><Select value={ar1Id} onValueChange={setAr1Id}><SelectTrigger><SelectValue placeholder="Pilih asisten wasit" /></SelectTrigger><SelectContent>{verifiedReferees.data?.map((row:any) => <SelectItem key={row.id} value={row.id}>{row.profiles?.full_name} · {row.registration_number}</SelectItem>)}</SelectContent></Select><Label>Asisten Wasit 2 (Opsional)</Label><Select value={ar2Id} onValueChange={setAr2Id}><SelectTrigger><SelectValue placeholder="Pilih asisten wasit" /></SelectTrigger><SelectContent>{verifiedReferees.data?.map((row:any) => <SelectItem key={row.id} value={row.id}>{row.profiles?.full_name} · {row.registration_number}</SelectItem>)}</SelectContent></Select><Label>Official Keempat (Opsional)</Label><Select value={fourthOfficialId} onValueChange={setFourthOfficialId}><SelectTrigger><SelectValue placeholder="Pilih official keempat" /></SelectTrigger><SelectContent>{verifiedReferees.data?.map((row:any) => <SelectItem key={row.id} value={row.id}>{row.profiles?.full_name} · {row.registration_number}</SelectItem>)}</SelectContent></Select><Label>Pengawas Pertandingan (Match Commissioner)</Label><Select value={commissionerId} onValueChange={setCommissionerId}><SelectTrigger><SelectValue placeholder="Pilih pengawas pertandingan" /></SelectTrigger><SelectContent>{verifiedReferees.data?.map((row:any) => <SelectItem key={row.id} value={row.id}>{row.profiles?.full_name} · {row.registration_number}</SelectItem>)}</SelectContent></Select></div><DialogFooter><Button variant="outline" onClick={() => setScheduleOpen(false)}>Batal</Button><Button onClick={() => scheduleMutation.mutate()} disabled={scheduleMutation.isPending}>Jadwalkan</Button></DialogFooter></DialogContent></Dialog>

      <Dialog open={scoreOpen} onOpenChange={setScoreOpen}><DialogContent><DialogHeader><DialogTitle>Input Skor &amp; Selesai</DialogTitle></DialogHeader><div className="grid grid-cols-2 gap-3"><div><Label>Skor Tuan Rumah</Label><Input type="number" min={0} value={homeScore} onChange={(event) => setHomeScore(event.target.value)} /></div><div><Label>Skor Tamu</Label><Input type="number" min={0} value={awayScore} onChange={(event) => setAwayScore(event.target.value)} /></div></div><DialogFooter><Button variant="outline" onClick={() => setScoreOpen(false)}>Batal</Button><Button onClick={() => scoreMutation.mutate()}>Simpan Hasil</Button></DialogFooter></DialogContent></Dialog>

      <Dialog open={bapOpen} onOpenChange={setBapOpen}><DialogContent className="max-h-[92vh] overflow-y-auto"><DialogHeader><DialogTitle>Laporan Pertandingan &amp; Berita Acara (BAP)</DialogTitle></DialogHeader><div className="grid gap-3"><div className="grid grid-cols-2 gap-3"><div><Label>Skor Tuan Rumah</Label><Input type="number" min={0} value={homeScore} onChange={(event) => setHomeScore(event.target.value)} /></div><div><Label>Skor Tamu</Label><Input type="number" min={0} value={awayScore} onChange={(event) => setAwayScore(event.target.value)} /></div></div><Label>Cuaca</Label><Select value={bapWeather} onValueChange={(value) => setBapWeather(value as WeatherCondition)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{(["Cerah","Mendung","Hujan Ringan","Hujan Lebat"] as const).map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select><Label>Kondisi Lapangan</Label><Select value={bapPitch} onValueChange={(value) => setBapPitch(value as PitchCondition)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{(["Sangat Baik","Baik","Cukup","Buruk / Becek"] as const).map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select><div><Label>Fair Play Tim Tuan Rumah: {bapHomeFairPlay}/10</Label><Slider className="mt-3" min={1} max={10} step={1} value={[bapHomeFairPlay]} onValueChange={(values) => setBapHomeFairPlay(values[0] ?? 1)} /></div><div><Label>Fair Play Tim Tamu: {bapAwayFairPlay}/10</Label><Slider className="mt-3" min={1} max={10} step={1} value={[bapAwayFairPlay]} onValueChange={(values) => setBapAwayFairPlay(values[0] ?? 1)} /></div><Label>Catatan Insiden Khusus</Label><Textarea value={bapIncidents} onChange={(event) => setBapIncidents(event.target.value)} /><Label>Catatan Wasit</Label><Textarea value={bapRefereeNotes} onChange={(event) => setBapRefereeNotes(event.target.value)} /><Label>Catatan Pengawas Pertandingan</Label><Textarea value={bapCommissionerNotes} onChange={(event) => setBapCommissionerNotes(event.target.value)} /></div><DialogFooter className="grid grid-cols-1 gap-2 sm:grid-cols-3"><Button variant="outline" onClick={() => void downloadBap().catch((error) => toast.error(error instanceof Error ? error.message : "PDF gagal dibuat."))}><FileDown className="mr-1 size-4" />Unduh PDF</Button><Button variant="outline" disabled={saveBapMutation.isPending} onClick={() => saveBapMutation.mutate()}>{saveBapMutation.isPending ? "Menyimpan..." : "Simpan Draf Laporan"}</Button><Button disabled={finalizeBapMutation.isPending} onClick={() => finalizeBapMutation.mutate()}>{finalizeBapMutation.isPending ? "Mengunci..." : "Sahkan &amp; Kunci Pertandingan"}</Button></DialogFooter></DialogContent></Dialog>

      <Dialog open={eventOpen} onOpenChange={setEventOpen}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>Catat Peristiwa Laga</DialogTitle></DialogHeader><div className="grid gap-3"><Label>Tim</Label><Select value={eventTeamId} onValueChange={(value) => { setEventTeamId(value); setEventRosterId(""); }}><SelectTrigger><SelectValue placeholder="Pilih tim" /></SelectTrigger><SelectContent>{selectedMatch ? <><SelectItem value={selectedMatch.home_competition_team_id}>{selectedMatch.home_team_name}</SelectItem><SelectItem value={selectedMatch.away_competition_team_id}>{selectedMatch.away_team_name}</SelectItem></> : null}</SelectContent></Select><Label>Pemain Terlibat</Label><Select value={eventRosterId} onValueChange={setEventRosterId}><SelectTrigger><SelectValue placeholder="Pilih pemain (Nomor & Nama)" /></SelectTrigger><SelectContent>{eventTeamRoster.data?.map((player: any) => <SelectItem key={player.roster_id} value={player.roster_id}>#{player.jersey_number} {player.full_name} ({player.position})</SelectItem>)}</SelectContent></Select><Label>Jenis Peristiwa</Label><Select value={eventType} onValueChange={setEventType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="goal">Gol</SelectItem><SelectItem value="yellow_card">Kartu Kuning</SelectItem><SelectItem value="red_card">Kartu Merah</SelectItem><SelectItem value="substitution_in">Pergantian Masuk</SelectItem><SelectItem value="substitution_out">Pergantian Keluar</SelectItem></SelectContent></Select><Label>Menit</Label><Input type="number" min={1} max={150} value={eventMinute} onChange={(event) => setEventMinute(event.target.value)} /><Label>Catatan</Label><Textarea value={eventNotes} onChange={(event) => setEventNotes(event.target.value)} /><section className="space-y-2 border-t pt-3"><p className="text-sm font-semibold">Keputusan Kejadian Tercatat</p>{selectedMatchEvents.isPending ? <p className="text-xs text-muted-foreground">Memuat kejadian...</p> : selectedMatchEvents.data?.length ? selectedMatchEvents.data.map((matchEvent: any) => <div key={matchEvent.id} className="flex items-center justify-between rounded-lg border p-2 text-xs"><div><strong>{matchEvent.minute}'</strong> · #{matchEvent.jersey_number} {matchEvent.player_name} · {matchEvent.event_type}{matchEvent.notes ? ` (${matchEvent.notes})` : ""}</div><Button type="button" size="icon"
          className="h-7 w-7" variant="ghost" aria-label="Hapus kejadian" disabled={removeEventMutation.isPending} onClick={() => removeEventMutation.mutate(matchEvent.id)}><Trash2 className="size-4 text-destructive" /></Button></div>) : <p className="text-xs text-muted-foreground">Belum ada kejadian tercatat.</p>}</section></div><DialogFooter><Button variant="outline" onClick={() => setEventOpen(false)}>Batal</Button><Button onClick={() => eventMutation.mutate()} disabled={!eventTeamId || !eventRosterId}>Catat Peristiwa</Button></DialogFooter></DialogContent></Dialog>
    </div>
  );
}
