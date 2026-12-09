import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Award, CalendarDays, FileDown, LoaderCircle, MoreHorizontal, RefreshCw, ShieldAlert, Trophy, UserCheck, Users, UserX } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PageHeader } from "@/components/AppShell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { canApproveRegistration, canReleaseRegistration, validateJerseyNumber, validateRejectionReason, validateTeamName } from "@/lib/player-management";
import { canApproveTransfer, canCancelTransfer, formatMovementBadge, validateTransferDates } from "@/lib/player-transfer";
import { exportTransferRecommendationPdf } from "@/lib/transfer-pdf-export";
import { canAssignHeadCoach, formatCoachLicenseLabel } from "@/lib/coach-management";
import { buildMatchDspPrintPayload, formatCompetitionTeamStatus, formatRosterScreeningStatus, isCoachLicenseEligible, validateMatchLineupDynamic, validateRosterJerseyNumber, validateSquadSize, type LineupSubmissionItem } from "@/lib/competition-management";
import { exportMatchDspOfficialPdf } from "@/lib/dsp-pdf-export";

const rpcClient = supabase as unknown as SupabaseClient;

type ClubSearch = {
  status: "pending" | "approved" | "rejected" | "released";
  team?: string | undefined;
  category?: string | undefined;
};

function validateClubSearch(raw: Record<string, unknown>): ClubSearch {
  const validStatuses = ["pending", "approved", "rejected", "released"] as const;
  const rawStatus = typeof raw["status"] === "string" ? raw["status"] : "pending";
  const status = validStatuses.includes(rawStatus as (typeof validStatuses)[number])
    ? (rawStatus as (typeof validStatuses)[number])
    : "pending";

  return {
    status,
    team: typeof raw["team"] === "string" && raw["team"].trim() ? raw["team"].trim() : undefined,
    category: typeof raw["category"] === "string" && raw["category"].trim() ? raw["category"].trim() : undefined,
  };
}
type QueueRow = {
  registration_id: string;
  team_id: string;
  team_name: string;
  age_category_code: string;
  player_full_name: string;
  player_age: number;
  is_minor: boolean;
  position: string | null;
  requested_jersey: number | null;
  status: string;
  notes: string | null;
  registered_at: string;
  guardian_verified: boolean;
  football_id_code: string;
  registration_type: "permanent" | "loan";
  loan_end_date: string | null;
};

type TransferQueueRow = {
  transfer_id: string;
  player_id: string;
  player_full_name: string;
  player_age: number;
  is_minor: boolean;
  football_id_code: string;
  movement_type: "permanent" | "loan";
  from_team_id: string;
  from_team_name: string;
  from_org_name: string;
  to_team_id: string;
  to_team_name: string;
  to_org_name: string;
  target_jersey_number: number | null;
  target_position: string;
  tournament_name: string | null;
  loan_start_date: string | null;
  loan_end_date: string | null;
  status: string;
  applicant_notes: string | null;
  origin_notes: string | null;
  created_at: string;
};

type OpenCompetitionRow = {
  competition_id: string;
  competition_name: string;
  season: string;
  organizer_name: string;
  organizer_kind: string;
  age_category_code: string;
  age_category_name: string;
  format: string;
  min_coach_license: string | null;
  max_squad_size: number;
  min_squad_size: number;
  registration_start_date: string;
  registration_end_date: string;
  start_date: string;
  end_date: string | null;
  venue: string | null;
  city_regency: string | null;
  status: string;
  eligible_teams_count: number;
  registered_teams_count: number;
};

type RegisteredCompetitionRow = {
  id: string;
  competition_id: string;
  status: "pending" | "approved" | "rejected" | "withdrawn";
  rejection_reason: string | null;
  group_name: string | null;
  notes: string | null;
  created_at: string;
  competition: { name: string; registration_end_date: string; start_date: string; end_date: string | null; venue: string | null; max_squad_size: number; min_squad_size: number; match_player_count: number; max_substitutes: number } | null;
  team: { id: string; name: string; age_categories: { code: string; name: string } | null } | null;
};

type AvailableRosterPlayer = {
  player_id: string;
  full_name: string;
  football_id_code: string;
  birth_date: string;
  player_age: number;
  primary_position: string;
  current_jersey: number | null;
  roster_source: "permanent" | "loan";
  transfer_id: string | null;
};

type CompetitionRosterRow = {
  roster_id: string;
  player_id: string;
  full_name: string;
  jersey_number: number;
  position: "GK" | "DF" | "MF" | "FW";
  position_name?: string;
  roster_source: "permanent" | "loan";
  birth_date: string;
  player_age: number;
  football_id_code: string;
  screening_status: "pending" | "verified" | "rejected";
  screening_notes: string | null;
  screened_at: string | null;
};

type TransferLookupRow = {
  player_id: string;
  player_full_name: string;
  player_age: number;
  is_minor: boolean;
  football_id_code: string;
  from_team_id: string;
  from_team_name: string;
  from_organization_id: string;
  guardian_consent_id: string | null;
  guardian_name: string | null;
  guardian_relationship: string | null;
  consent_granted_at: string | null;
};

function queueQuery(orgId: string) {
  return {
    queryKey: ["club-queue", orgId],
    queryFn: async (): Promise<QueueRow[]> => {
      const { data, error } = await rpcClient.rpc("get_club_registration_queue", { _organization_id: orgId });
      if (error) throw error;
      return (data ?? []) as QueueRow[];
    },
  };
}

function transferQueueQuery(orgId: string, scope: "incoming" | "outgoing") {
  return {
    queryKey: ["club-transfers", orgId, scope],
    queryFn: async (): Promise<TransferQueueRow[]> => {
      const { data, error } = await rpcClient.rpc("get_club_transfers_queue", {
        _organization_id: orgId,
        _scope: scope,
      });
      if (error) throw error;
      return (data ?? []) as TransferQueueRow[];
    },
  };
}

const teamsQuery = (orgId: string) => ({
  queryKey: ["club-teams", orgId],
  queryFn: async () => {
    const { data, error } = await rpcClient
      .from("teams")
        .select("id,name,organization_id,head_coach_user_id,age_categories(id,code,name),head_coach:profiles!head_coach_user_id(full_name,regency)")
      .eq("organization_id", orgId)
      .eq("is_active", true)
      .order("name");
    if (error) throw error;
    return data ?? [];
  },
});

const openCompetitionsQuery = (orgId: string) => ({
  queryKey: ["club-open-competitions", orgId],
  queryFn: async (): Promise<OpenCompetitionRow[]> => {
    const { data, error } = await rpcClient.rpc("get_open_competitions_for_club", { _organization_id: orgId });
    if (error) throw error;
    return (data ?? []) as OpenCompetitionRow[];
  },
});

const registeredCompetitionsQuery = (orgId: string, teamIds: string[]) => ({
  queryKey: ["club-registered-competitions", orgId, teamIds],
  enabled: teamIds.length > 0,
  queryFn: async (): Promise<RegisteredCompetitionRow[]> => {
    const { data, error } = await rpcClient
      .from("competition_teams")
      .select("id,competition_id,status,rejection_reason,group_name,notes,created_at,competition:competitions(name,registration_end_date,start_date,end_date,venue,max_squad_size,min_squad_size,match_player_count,max_substitutes),team:teams(id,name,age_categories(code,name))")
      .in("team_id", teamIds)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((row: any) => ({
      id: row.id,
      competition_id: row.competition_id,
      status: row.status,
      rejection_reason: row.rejection_reason,
      group_name: row.group_name,
      notes: row.notes,
      created_at: row.created_at,
      competition: Array.isArray(row.competition) ? row.competition[0] ?? null : row.competition,
      team: Array.isArray(row.team)
        ? (row.team[0] ? { id: row.team[0].id, name: row.team[0].name, age_categories: Array.isArray(row.team[0].age_categories) ? row.team[0].age_categories[0] ?? null : row.team[0].age_categories } : null)
        : (row.team ? { id: row.team.id, name: row.team.name, age_categories: Array.isArray(row.team.age_categories) ? row.team.age_categories[0] ?? null : row.team.age_categories } : null),
    })) as RegisteredCompetitionRow[];
  },
});

const teamRosterQuery = (competitionTeamId: string) => ({
  queryKey: ["competition-team-roster", competitionTeamId],
  enabled: Boolean(competitionTeamId),
  queryFn: async (): Promise<CompetitionRosterRow[]> => {
    const { data, error } = await rpcClient.rpc("get_competition_team_roster", { _competition_team_id: competitionTeamId });
    if (error) throw error;
    return (data ?? []).map((row: any) => ({
      ...row,
      position: (row.position ?? row.position_name ?? "MF") as "GK" | "DF" | "MF" | "FW",
    })) as CompetitionRosterRow[];
  },
});

const availableRosterPlayersQuery = (competitionTeamId: string) => ({
  queryKey: ["available-competition-roster-players", competitionTeamId],
  enabled: Boolean(competitionTeamId),
  queryFn: async (): Promise<AvailableRosterPlayer[]> => {
    const { data, error } = await rpcClient.rpc("get_available_players_for_competition_roster", { _competition_team_id: competitionTeamId });
    if (error) throw error;
    return (data ?? []) as AvailableRosterPlayer[];
  },
});

const competitionMatchesQuery = (competitionId: string) => ({
  queryKey: ["club-dsp-matches", competitionId],
  enabled: Boolean(competitionId),
  queryFn: async () => {
    const { data, error } = await rpcClient.rpc("get_competition_matches", { _competition_id: competitionId });
    if (error) throw error;
    return (data ?? []) as any[];
  },
});

const matchDetailDspQuery = (matchId: string) => ({
  queryKey: ["match-detail-dsp-load", matchId],
  enabled: Boolean(matchId),
  queryFn: async () => {
    const { data, error } = await rpcClient.rpc("get_match_detail", { _match_id: matchId });
    if (error) throw error;
    return data as any;
  },
});

const competitionCoachLicensesQuery = (userIds: string[]) => ({
  queryKey: ["competition-coach-licenses", userIds],
  enabled: userIds.length > 0,
  queryFn: async () => {
    const { data, error } = await rpcClient
      .from("coaches")
      .select("user_id,status,highest_license")
      .in("user_id", userIds);
    if (error) throw error;
    return data ?? [];
  },
});

const ageCategoriesQuery = {
  queryKey: ["club-age-categories"],
  queryFn: async () => {
    const { data, error } = await rpcClient
      .from("age_categories")
      .select("id,code,name,gender")
      .eq("is_active", true)
      .order("min_age");
    if (error) throw error;
    return data ?? [];
  },
};

export const Route = createFileRoute("/_authenticated/klub/$orgId")({
  validateSearch: validateClubSearch,
  loader: ({ context, params }) => Promise.all([
    context.queryClient.ensureQueryData(queueQuery(params.orgId)),
    context.queryClient.ensureQueryData(teamsQuery(params.orgId)),
    context.queryClient.ensureQueryData(ageCategoriesQuery),
  ]),
  head: () => ({ meta: [{ title: "Antrean Registrasi Klub — APSSI-BolaID" }] }),
  component: ClubOrganizationPortal,
});

function ClubOrganizationPortal() {
  const { orgId } = Route.useParams();
  const { status, team, category } = Route.useSearch();
  const navigate = useNavigate({ from: "/klub/$orgId" });
  const queryClient = useQueryClient();
  const queue = useQuery(queueQuery(orgId));
  const teams = useQuery(teamsQuery(orgId));
  const ageCategories = useQuery(ageCategoriesQuery);
  const [portalTab, setPortalTab] = useState<"roster" | "transfers" | "competitions">("roster");
  const openCompetitions = useQuery({ ...openCompetitionsQuery(orgId), enabled: portalTab === "competitions" });
  const clubTeamIds = (teams.data ?? []).map((team: any) => team.id);
  const registeredCompetitions = useQuery({ ...registeredCompetitionsQuery(orgId, clubTeamIds), enabled: portalTab === "competitions" });
  const [competitionDialogOpen, setCompetitionDialogOpen] = useState(false);
  const [selectedCompetitionId, setSelectedCompetitionId] = useState("");
  const [selectedCompetitionTeamId, setSelectedCompetitionTeamId] = useState("");
  const [competitionNotes, setCompetitionNotes] = useState("");
  const [rosterDialogOpen, setRosterDialogOpen] = useState(false);
  const [selectedCompetitionTeamRegistrationId, setSelectedCompetitionTeamRegistrationId] = useState("");
  const [selectedRosterRow, setSelectedRosterRow] = useState<RegisteredCompetitionRow | null>(null);
  const [selectedRosterPlayerId, setSelectedRosterPlayerId] = useState("");
  const [matchDspDialogOpen, setMatchDspDialogOpen] = useState(false);
  const [selectedMatchDspRow, setSelectedMatchDspRow] = useState<RegisteredCompetitionRow | null>(null);
  const [selectedMatchId, setSelectedMatchId] = useState("");
  const [lineupDraft, setLineupDraft] = useState<LineupSubmissionItem[]>([]);
  const [rosterJerseyNumber, setRosterJerseyNumber] = useState("");
  const [rosterPosition, setRosterPosition] = useState<"GK" | "DF" | "MF" | "FW">("MF");
  const teamRoster = useQuery(teamRosterQuery(selectedCompetitionTeamRegistrationId));
  const clubCompetitionMatches = useQuery(competitionMatchesQuery(selectedMatchDspRow?.competition_id ?? ""));
  const dspVerifiedRoster = useQuery(teamRosterQuery(selectedCompetitionTeamRegistrationId));
  const selectedMatchDetail = useQuery(matchDetailDspQuery(selectedMatchId));
  const teamDisciplinary = useQuery({
    queryKey: ["team-disciplinary-status", selectedMatchId, selectedCompetitionTeamRegistrationId],
    enabled: Boolean(selectedMatchId && selectedCompetitionTeamRegistrationId),
    queryFn: async () => {
      const { data, error } = await rpcClient.rpc("get_team_disciplinary_status", {
        _match_id: selectedMatchId,
        _competition_team_id: selectedCompetitionTeamRegistrationId,
      });
      if (error) throw error;
      return (data ?? []) as Array<{ roster_id: string; player_name: string; jersey_number: number; yellow_cards: number; red_cards: number; is_suspended: boolean; suspension_reason: string | null }>;
    },
  });

  useEffect(() => {
    if (!selectedMatchId || !selectedMatchDetail.data || !selectedCompetitionTeamRegistrationId) return;
    const matchInfo = selectedMatchDetail.data.match;
    if (!matchInfo) return;
    const isHome = matchInfo.home_team_id === selectedCompetitionTeamRegistrationId;
    const existingLineup = (isHome ? selectedMatchDetail.data.home_lineup : selectedMatchDetail.data.away_lineup) ?? [];
    setLineupDraft(existingLineup.length > 0 ? existingLineup.map((player: any) => ({
      roster_id: player.roster_id,
      jersey_number: player.jersey_number,
      position: (player.position ?? player.position_name ?? "MF") as "GK" | "DF" | "MF" | "FW",
      is_starter: Boolean(player.is_starter),
      is_captain: Boolean(player.is_captain),
    })) : []);
  }, [selectedMatchId, selectedMatchDetail.data, selectedCompetitionTeamRegistrationId]);

  useEffect(() => {
    if (!teamDisciplinary.data?.length) return;
    const suspendedIds = new Set(teamDisciplinary.data.filter((row) => row.is_suspended).map((row) => row.roster_id));
    if (suspendedIds.size === 0) return;
    setLineupDraft((current) => {
      const removed = current.filter((entry) => suspendedIds.has(entry.roster_id));
      if (removed.length > 0) toast.warning("Pemain diskors otomatis dikeluarkan dari draft DSP.");
      return current.filter((entry) => !suspendedIds.has(entry.roster_id));
    });
  }, [teamDisciplinary.data]);

  const availableRosterPlayers = useQuery(availableRosterPlayersQuery(selectedCompetitionTeamRegistrationId));
  const [transferScope, setTransferScope] = useState<"incoming" | "outgoing">("incoming");
  const transferQueue = useQuery({ ...transferQueueQuery(orgId, transferScope), enabled: portalTab === "transfers" });
  const [selected, setSelected] = useState<QueueRow | null>(null);
  const [decision, setDecision] = useState<"approved" | "rejected" | "released" | "update_jersey">("approved");
  const [jersey, setJersey] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [releaseReason, setReleaseReason] = useState("");
  const [createTeamOpen, setCreateTeamOpen] = useState(false);
  const [assignCoachDialogOpen, setAssignCoachDialogOpen] = useState(false);
  const [selectedTeamForCoach, setSelectedTeamForCoach] = useState<any>(null);
  const [coachSearchQuery, setCoachSearchQuery] = useState("");
  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamCategory, setNewTeamCategory] = useState("");
  const [newTeamGender, setNewTeamGender] = useState<"male" | "female" | "mixed">("male");
  const [transferDialogOpen, setTransferDialogOpen] = useState(false);
  const [footballIdCode, setFootballIdCode] = useState("");
  const [targetTeamId, setTargetTeamId] = useState("");
  const [movementType, setMovementType] = useState<"permanent" | "loan">("permanent");
  const [targetJersey, setTargetJersey] = useState("");
  const [targetPosition, setTargetPosition] = useState("MF");
  const [tournamentName, setTournamentName] = useState("");
  const [loanStartDate, setLoanStartDate] = useState("");
  const [loanEndDate, setLoanEndDate] = useState("");
  const [applicantNotes, setApplicantNotes] = useState("");
  const [lookupRows, setLookupRows] = useState<TransferLookupRow[]>([]);
  const [originTeamId, setOriginTeamId] = useState("");
  const [guardianConsentId, setGuardianConsentId] = useState("");
  const [selectedTransfer, setSelectedTransfer] = useState<TransferQueueRow | null>(null);
  const [transferAction, setTransferAction] = useState<"approved" | "rejected">("approved");
  const [originNotes, setOriginNotes] = useState("");
  const [selectedCancelTransfer, setSelectedCancelTransfer] = useState<TransferQueueRow | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const headCoachIds = [...new Set((teams.data ?? []).map((team: any) => team.head_coach_user_id).filter(Boolean))] as string[];
  const competitionCoachLicenses = useQuery(competitionCoachLicensesQuery(headCoachIds));

  function updateSearch(next: { status?: "pending" | "approved" | "rejected" | "released"; team?: string; category?: string }) {
    void navigate({
      search: (previous) => ({
        status: next.status ?? previous.status,
        team: next.team ?? previous.team,
        category: next.category ?? previous.category,
      }),
    });
  }

  const lookupPlayer = useMutation({
    mutationFn: async () => {
      if (!targetTeamId) throw new Error("Pilih tim tujuan terlebih dahulu.");
      if (!footballIdCode.trim()) throw new Error("Masukkan kode Football ID pemain.");
      const { data, error } = await rpcClient.rpc("lookup_player_for_transfer", {
        _to_team_id: targetTeamId,
        _football_id_code: footballIdCode.trim(),
      });
      if (error) throw error;
      const rows = (data ?? []) as TransferLookupRow[];
      if (rows.length === 0) throw new Error("Pemain dengan registrasi permanen aktif tidak ditemukan.");
      return rows;
    },
    onSuccess: (rows) => {
      setLookupRows(rows);
      const originTeams = [...new Map(rows.map((row) => [row.from_team_id, row])).values()];
      setOriginTeamId(originTeams[0]?.from_team_id ?? "");
      const consents = [...new Map(rows.filter((row) => row.guardian_consent_id).map((row) => [row.guardian_consent_id, row])).values()];
      const onlyConsent = consents.length === 1 ? consents[0] : undefined;
      setGuardianConsentId(onlyConsent?.guardian_consent_id ?? "");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Pemain tidak dapat ditemukan."),
  });

  const requestTransfer = useMutation({
    mutationFn: async () => {
      const player = lookupRows[0];
      if (!player) throw new Error("Cari pemain sebelum mengirim permohonan.");
      const source = lookupRows.find((row) => row.from_team_id === originTeamId);
      if (!source) throw new Error("Pilih klub asal yang valid.");
      if (!targetTeamId) throw new Error("Pilih tim tujuan.");
      if (movementType === "loan") {
        const dateError = validateTransferDates(loanStartDate, loanEndDate);
        if (dateError) throw new Error(dateError);
        if (!tournamentName.trim()) throw new Error("Nama turnamen wajib diisi untuk peminjaman.");
      }
      const jersey = targetJersey.trim() ? Number(targetJersey) : null;
      const jerseyError = validateJerseyNumber(jersey);
      if (jerseyError) throw new Error(jerseyError);
      if (player.is_minor && !lookupRows.some((row) => row.guardian_consent_id === guardianConsentId && guardianConsentId)) {
        throw new Error("Pilih persetujuan digital dari wali sah terverifikasi.");
      }
      const { error } = await rpcClient.rpc("request_player_transfer", {
        _player_id: player.player_id,
        _from_team_id: source.from_team_id,
        _to_team_id: targetTeamId,
        _movement_type: movementType,
        _target_jersey_number: jersey,
        _target_position: targetPosition,
        _tournament_name: movementType === "loan" ? tournamentName.trim() : null,
        _loan_start_date: movementType === "loan" ? loanStartDate : null,
        _loan_end_date: movementType === "loan" ? loanEndDate : null,
        _guardian_consent_id: player.is_minor ? guardianConsentId : null,
        _applicant_notes: applicantNotes.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Permohonan transfer/peminjaman dikirim ke klub asal.");
      setTransferDialogOpen(false);
      setFootballIdCode("");
      setTargetTeamId("");
      setMovementType("permanent");
      setTargetJersey("");
      setTargetPosition("MF");
      setTournamentName("");
      setLoanStartDate("");
      setLoanEndDate("");
      setApplicantNotes("");
      setLookupRows([]);
      setOriginTeamId("");
      setGuardianConsentId("");
      await queryClient.invalidateQueries({ queryKey: ["club-transfers", orgId] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Permohonan tidak dapat dikirim."),
  });

  const reviewTransfer = useMutation({
    mutationFn: async () => {
      if (!selectedTransfer || !canApproveTransfer(selectedTransfer.status)) {
        throw new Error("Permohonan ini tidak lagi menunggu keputusan klub asal.");
      }
      if (transferAction === "rejected" && originNotes.trim().length < 10) {
        throw new Error("Alasan penolakan wajib minimal 10 karakter.");
      }
      const { error } = await rpcClient.rpc("approve_player_transfer_origin", {
        _transfer_id: selectedTransfer.transfer_id,
        _action: transferAction,
        _origin_notes: originNotes.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success(transferAction === "approved" ? "Surat izin perpindahan disetujui." : "Permohonan perpindahan ditolak.");
      setSelectedTransfer(null);
      setOriginNotes("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["club-transfers", orgId] }),
        queryClient.invalidateQueries({ queryKey: ["club-queue", orgId] }),
      ]);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Keputusan transfer tidak dapat disimpan."),
  });

  const cancelTransfer = useMutation({
    mutationFn: async () => {
      if (!selectedCancelTransfer || !canCancelTransfer(selectedCancelTransfer.status)) {
        throw new Error("Permohonan ini tidak dapat dibatalkan.");
      }
      const { error } = await rpcClient.rpc("cancel_player_transfer", {
        _transfer_id: selectedCancelTransfer.transfer_id,
        _reason: cancelReason.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Permohonan transfer berhasil dibatalkan.");
      setSelectedCancelTransfer(null);
      setCancelReason("");
      await queryClient.invalidateQueries({ queryKey: ["club-transfers", orgId] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Gagal membatalkan permohonan."),
  });

  const expireLoansMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await rpcClient.rpc("expire_concluded_loans", {
        _organization_id: orgId,
      });
      if (error) throw error;
      return Number(data ?? 0);
    },
    onSuccess: (count) => {
      void queryClient.invalidateQueries({ queryKey: ["club-queue", orgId] });
      void queryClient.invalidateQueries({ queryKey: ["club-transfers", orgId] });
      void queryClient.invalidateQueries({ queryKey: ["club-registration-counts", orgId] });
      toast.success(count > 0 ? `${count} atlet pinjaman yang telah melewati masa berlaku berhasil diperbarui statusnya.` : "Seluruh masa pinjaman pemain masih berlaku.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Gagal memeriksa masa pinjaman."),
  });

  const review = useMutation({
    mutationFn: async () => {
      if (!selected) throw new Error("Pilih registrasi yang akan diproses.");
      const needsJersey = decision === "approved" || decision === "update_jersey";
      const number = needsJersey ? Number(jersey) : null;
      if (needsJersey) {
        const validation = validateJerseyNumber(number);
        if (validation) throw new Error(validation);
      }
      if (decision === "approved") {
        if (!canApproveRegistration({ isMinor: selected.is_minor, guardianVerified: selected.guardian_verified })) {
          throw new Error("Pemain anak belum memiliki wali terverifikasi.");
        }
      }
      if (decision === "rejected") {
        const validation = validateRejectionReason(rejectionReason);
        if (validation) throw new Error(validation);
      }
      const reasonText = decision === "rejected"
        ? rejectionReason.trim()
        : decision === "released"
          ? releaseReason.trim() || null
          : null;
      const { error } = await rpcClient.rpc("approve_player_registration", {
        _registration_id: selected.registration_id,
        _action: decision,
        _jersey_number: number,
        _rejection_reason: reasonText,
      });
      if (error) {
        const dbError = error as { code?: string; message?: string };
        if (dbError.code === "23505") throw new Error("Nomor sudah dipakai");
        throw new Error(dbError.message ?? "Keputusan registrasi gagal disimpan.");
      }
    },
    onSuccess: async () => {
      const messages = {
        approved: "Pendaftaran pemain disetujui.",
        rejected: "Pendaftaran pemain ditolak.",
        released: "Pemain dilepas dari tim.",
        update_jersey: "Nomor punggung pemain diperbarui.",
      };
      toast.success(messages[decision]);
      setSelected(null);
      setJersey("");
      setRejectionReason("");
      setReleaseReason("");
      await queryClient.invalidateQueries({ queryKey: ["club-queue", orgId] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Keputusan tidak dapat disimpan."),
  });

  const createTeam = useMutation({
    mutationFn: async () => {
      const nameError = validateTeamName(newTeamName);
      if (nameError) throw new Error(nameError);
      if (!newTeamCategory) throw new Error("Pilih kategori umur tim.");
      const { error } = await rpcClient.rpc("create_club_team", {
        _organization_id: orgId,
        _age_category_id: newTeamCategory,
        _name: newTeamName.trim(),
        _gender: newTeamGender,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Tim baru berhasil dibuat.");
      setCreateTeamOpen(false);
      setNewTeamName("");
      setNewTeamCategory("");
      setNewTeamGender("male");
      await queryClient.invalidateQueries({ queryKey: ["club-teams", orgId] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Tim tidak dapat dibuat."),
  });

  const verifiedCoaches = useQuery({
    queryKey: ["verified-coaches-assignment", coachSearchQuery],
    enabled: assignCoachDialogOpen,
    queryFn: async () => {
      const { data, error } = await rpcClient.rpc("lookup_verified_coaches_for_assignment", {
        _query: coachSearchQuery.trim() || null,
      });
      if (error) throw error;
      return data ?? [];
    },
  });

  const assignCoachMutation = useMutation({
    mutationFn: async ({ teamId, coachUserId }: { teamId: string; coachUserId: string | null }) => {
      const { error } = await rpcClient.rpc("assign_team_head_coach", {
        _team_id: teamId,
        _coach_user_id: coachUserId,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Penunjukan pelatih kepala tim berhasil diperbarui.");
      setAssignCoachDialogOpen(false);
      setSelectedTeamForCoach(null);
      setCoachSearchQuery("");
      await queryClient.invalidateQueries({ queryKey: ["club-teams", orgId] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Penunjukan pelatih kepala gagal."),
  });

  const openAssignCoach = (team: any) => {
    setSelectedTeamForCoach(team);
    setCoachSearchQuery("");
    setAssignCoachDialogOpen(true);
  };

  const handleRemoveCoach = (teamId: string) => {
    assignCoachMutation.mutate({ teamId, coachUserId: null });
  };

  const addRosterPlayer = useMutation({
    mutationFn: async () => {
      if (!selectedCompetitionTeamRegistrationId) throw new Error("Pilih pendaftaran tim terlebih dahulu.");
      if (!selectedRosterPlayerId) throw new Error("Pilih pemain untuk ditambahkan.");
      const jersey = Number(rosterJerseyNumber);
      const jerseyError = validateRosterJerseyNumber(jersey, (teamRoster.data ?? []).map((row) => row.jersey_number));
      if (jerseyError) throw new Error(jerseyError);
      const { error } = await rpcClient.rpc("add_player_to_competition_roster", {
        _competition_team_id: selectedCompetitionTeamRegistrationId,
        _player_id: selectedRosterPlayerId,
        _jersey_number: jersey,
        _position: rosterPosition,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Pemain berhasil didaftarkan ke skuad turnamen.");
      setSelectedRosterPlayerId("");
      setRosterJerseyNumber("");
      setRosterPosition("MF");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["competition-team-roster", selectedCompetitionTeamRegistrationId] }),
        queryClient.invalidateQueries({ queryKey: ["available-competition-roster-players", selectedCompetitionTeamRegistrationId] }),
      ]);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Pemain tidak dapat ditambahkan."),
  });

  const submitMatchDsp = useMutation({
    mutationFn: async () => {
      if (!selectedMatchId || !selectedCompetitionTeamRegistrationId) throw new Error("Pilih pertandingan terlebih dahulu.");
      const competition = selectedMatchDspRow ? (Array.isArray(selectedMatchDspRow.competition) ? selectedMatchDspRow.competition[0] : selectedMatchDspRow.competition) : null;
      const validation = validateMatchLineupDynamic(lineupDraft, competition?.match_player_count ?? 11, competition?.max_substitutes ?? 7);
      if (!validation.isValid) throw new Error(validation.message);
      const { error } = await rpcClient.rpc("submit_match_dsp", {
        _match_id: selectedMatchId,
        _competition_team_id: selectedCompetitionTeamRegistrationId,
        _lineup: lineupDraft,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("DSP resmi berhasil dikirimkan.");
      setMatchDspDialogOpen(false);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "DSP tidak dapat dikirim."),
  });

  const removeRosterPlayer = useMutation({
    mutationFn: async (rosterId: string) => {
      const { error } = await rpcClient.rpc("remove_player_from_competition_roster", { _roster_id: rosterId });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Pemain dihapus dari skuad turnamen.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["competition-team-roster", selectedCompetitionTeamRegistrationId] }),
        queryClient.invalidateQueries({ queryKey: ["available-competition-roster-players", selectedCompetitionTeamRegistrationId] }),
      ]);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Pemain tidak dapat dihapus."),
  });

  const registerCompetitionTeam = useMutation({
    mutationFn: async () => {
      if (!selectedCompetitionId) throw new Error("Pilih kompetisi terbuka.");
      if (!selectedCompetitionTeamId) throw new Error("Pilih tim SSB/Akademi.");
      const { error } = await rpcClient.rpc("register_team_to_competition", {
        _competition_id: selectedCompetitionId,
        _team_id: selectedCompetitionTeamId,
        _notes: competitionNotes.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Tim berhasil didaftarkan ke turnamen.");
      setCompetitionDialogOpen(false);
      setSelectedCompetitionId("");
      setSelectedCompetitionTeamId("");
      setCompetitionNotes("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["club-open-competitions", orgId] }),
        queryClient.invalidateQueries({ queryKey: ["club-registered-competitions", orgId] }),
      ]);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Pendaftaran tim gagal dikirim."),
  });

  const filteredRows = (queue.data ?? []).filter((row) =>
    row.status === status
    && (!team || row.team_id === team)
    && (!category || row.age_category_code === category),
  );
  const categories = [...new Map<string, { code: string; name: string }>((teams.data ?? []).map((item: any) => {
    const categoryInfo = Array.isArray(item.age_categories) ? item.age_categories[0] : item.age_categories;
    return categoryInfo ? [categoryInfo.code, { code: categoryInfo.code, name: categoryInfo.name }] as const : ["", { code: "", name: "" }] as const;
  })).values()].filter((item) => item.code);
  const transferOriginTeams = [...new Map(lookupRows.map((row) => [row.from_team_id, row])).values()];
  const transferConsentChoices = [...new Map(
    lookupRows.filter((row) => row.guardian_consent_id).map((row) => [row.guardian_consent_id, row]),
  ).values()];
  const transferPlayer = lookupRows[0];
  const destinationTeams = teams.data ?? [];
  const selectedSquadCompetition = Array.isArray(selectedRosterRow?.competition) ? selectedRosterRow.competition[0] : selectedRosterRow?.competition;
  const selectedSquadTeam = Array.isArray(selectedRosterRow?.team) ? selectedRosterRow.team[0] : selectedRosterRow?.team;
  const squadSize = validateSquadSize(teamRoster.data?.length ?? 0, selectedSquadCompetition?.min_squad_size ?? 14, selectedSquadCompetition?.max_squad_size ?? 22);
  const dspCompetition = selectedMatchDspRow ? (Array.isArray(selectedMatchDspRow.competition) ? selectedMatchDspRow.competition[0] : selectedMatchDspRow.competition) : null;
  const dspValidation = validateMatchLineupDynamic(lineupDraft, dspCompetition?.match_player_count ?? 11, dspCompetition?.max_substitutes ?? 7);
  const myTeamMatches = useMemo(() => {
    if (!selectedCompetitionTeamRegistrationId) return [];
    return (clubCompetitionMatches.data ?? []).filter((match: any) => {
      const isParticipant = match.home_competition_team_id === selectedCompetitionTeamRegistrationId || match.away_competition_team_id === selectedCompetitionTeamRegistrationId;
      return isParticipant && match.status !== "completed" && match.status !== "cancelled";
    });
  }, [clubCompetitionMatches.data, selectedCompetitionTeamRegistrationId]);
  const selectedCompetitionTeam = (teams.data ?? []).find((team: any) => team.id === selectedCompetitionTeamId);
  const selectedCompetition = (openCompetitions.data ?? []).find((competition) => competition.competition_id === selectedCompetitionId);
  const selectedTeamCoach = competitionCoachLicenses.data?.find((coach: any) => coach.user_id === selectedCompetitionTeam?.head_coach_user_id);
  const selectedTeamCategory = Array.isArray(selectedCompetitionTeam?.age_categories)
    ? selectedCompetitionTeam.age_categories[0]
    : selectedCompetitionTeam?.age_categories;
  const coachEligibility = isCoachLicenseEligible(
    selectedTeamCoach?.status === "verified" ? selectedTeamCoach.highest_license : null,
    selectedCompetition?.min_coach_license,
  );
  const categoryMismatch = Boolean(selectedCompetition && selectedTeamCategory && selectedTeamCategory.code !== selectedCompetition.age_category_code);
  const competitionBlocked = !selectedCompetitionTeam || !selectedCompetition
    || !selectedCompetitionTeam.head_coach_user_id
    || categoryMismatch
    || !coachEligibility.eligible;

  return (
    <div>
      <PageHeader title="Antrean Registrasi" subtitle="Portal pengelola klub dan SSB" />
      <div className="space-y-4 px-4 py-5 sm:px-6">
        <Link to="/klub" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-primary">
          <ArrowLeft className="size-4" aria-hidden /> Portal Klub
        </Link>

        <div className="grid grid-cols-3 rounded-lg bg-muted p-1" role="tablist" aria-label="Modul organisasi klub">
          {([{"value":"roster","label":"Registrasi & Skuad"},{"value":"transfers","label":"Transfer & Peminjaman"},{"value":"competitions","label":"Turnamen"}] as const).map((tab) => (
            <button key={tab.value} type="button" role="tab" aria-selected={portalTab === tab.value} onClick={() => setPortalTab(tab.value)} className={`min-h-11 rounded-md px-2 text-xs font-bold transition sm:text-sm ${portalTab === tab.value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>
              {tab.label}
            </button>
          ))}
        </div>

        {portalTab === "roster" ? (
          <div className="md:grid md:grid-cols-12 md:gap-6">
        <aside className="space-y-3 md:col-span-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar border-b" role="tablist" aria-label="Status registrasi">
          {(["pending", "approved", "rejected", "released"] as const).map((value) => (
            <Button key={value} type="button" size="sm" variant={status === value ? "default" : "outline"} role="tab" aria-selected={status === value} onClick={() => updateSearch({ status: value })}>
              {value === "pending" ? "Antrean" : value === "approved" ? "Disetujui" : value === "rejected" ? "Ditolak" : "Dilepas"}
            </Button>
          ))}
        </div>

        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <Select value={team ?? "all"} onValueChange={(value) => updateSearch({ team: value === "all" ? "" : value })}>
            <SelectTrigger className="h-11 bg-card"><SelectValue placeholder="Semua tim" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua tim</SelectItem>
              {teams.data?.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button type="button" variant="outline" className="h-11" onClick={() => setCreateTeamOpen(true)}>+ Tambah Tim</Button>
          <div className="sm:col-span-2">
            <Select value={category ?? "all"} onValueChange={(value) => updateSearch({ category: value === "all" ? "" : value })}>
              <SelectTrigger className="h-11 bg-card"><SelectValue placeholder="Semua kategori umur" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua kategori umur</SelectItem>
                {categories.map((item) => <SelectItem key={item.code} value={item.code}>{item.code} · {item.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {teams.data?.length ? (
          <section className="grid gap-2 sm:grid-cols-2" aria-label="Pelatih kepala tim">
            {teams.data.map((team: any) => {
              const ageCategory = Array.isArray(team.age_categories) ? team.age_categories[0] : team.age_categories;
              const headCoach = Array.isArray(team.head_coach) ? team.head_coach[0] : team.head_coach;
              return (
                <div key={team.id} className="rounded-lg border bg-card p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div><p className="text-sm font-semibold">{team.name}</p><p className="text-[11px] text-muted-foreground">{ageCategory?.code ?? "Kategori"} · {ageCategory?.name ?? ""}</p></div>
                    <Badge variant="outline" className="text-[10px]">{ageCategory?.code ?? "Tim"}</Badge>
                  </div>
                  {headCoach ? (
                    <div className="mt-2 flex items-center justify-between gap-2 rounded bg-muted/40 p-2 text-xs">
                      <p className="flex items-center gap-1.5 font-medium"><UserCheck className="size-3.5 text-emerald-600" aria-hidden />Pelatih Kepala: <span className="font-semibold text-foreground">{headCoach.full_name}</span></p>
                      <Button variant="ghost" size="sm" className="h-6 text-[11px] text-destructive" onClick={() => handleRemoveCoach(team.id)} disabled={assignCoachMutation.isPending}><UserX className="mr-1 size-3" aria-hidden /> Lepas</Button>
                    </div>
                  ) : (
                    <Button variant="outline" size="sm" className="mt-2 h-7 w-full gap-1 text-[11px]" onClick={() => openAssignCoach(team)}><Award className="size-3" aria-hidden /> Tunjuk Pelatih Kepala Berlisensi</Button>
                  )}
                </div>
              );
            })}
          </section>
        ) : null}
        </aside>

        <div className="mt-4 md:col-span-8 md:mt-0">
        {queue.isPending ? (
          <p className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" aria-hidden /> Memuat antrean...</p>
        ) : queue.isError ? (
          <Alert variant="destructive"><ShieldAlert className="size-4" aria-hidden /><AlertTitle>Antrean tidak tersedia</AlertTitle><AlertDescription>{queue.error.message}</AlertDescription></Alert>
        ) : filteredRows.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Tidak ada registrasi pada filter ini.</div>
        ) : (
          <ul className="space-y-3">
            {filteredRows.map((row) => (
              <li key={row.registration_id} className="space-y-3 rounded-lg border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{row.player_full_name}</p>
                    <p className="text-xs text-muted-foreground">{row.team_name} · {row.age_category_code} · Usia {row.player_age} tahun</p>
                    {row.registration_type === "loan" ? (
                      <Badge className="mt-1 border-orange-300 bg-orange-100 text-orange-900 hover:bg-orange-100">
                        Pinjaman s/d {row.loan_end_date ? new Date(`${row.loan_end_date}T00:00:00`).toLocaleDateString("id-ID") : "tanggal belum ditentukan"}
                      </Badge>
                    ) : null}
                  </div>
                  {row.is_minor ? <span className="rounded-sm bg-sky-100 px-2 py-1 text-xs font-semibold text-sky-900">🛡️ Atlet Anak</span> : null}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>Posisi: {row.position ?? "Belum ditentukan"}</span>
                  <span>Nomor diminta: {row.requested_jersey ?? "Belum dipilih"}</span>
                  {row.is_minor ? <span>Wali: {row.guardian_verified ? "Terverifikasi" : "Belum terverifikasi"}</span> : null}
                  <span>Status ID: aktif</span>
                </div>
                {row.notes && (status === "rejected" || status === "released") ? (
                  <div className={`rounded-md p-2.5 text-xs ${status === "rejected" ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground"}`}>
                    <span className="font-semibold">{status === "rejected" ? "Alasan Penolakan:" : "Alasan Pelepasan:"}</span> {row.notes}
                  </div>
                ) : null}
                {status === "pending" ? (
                  <div className="flex gap-2 border-t pt-3">
                    <Button type="button" size="sm" disabled={!canApproveRegistration({ isMinor: row.is_minor, guardianVerified: row.guardian_verified })} onClick={() => { setSelected(row); setDecision("approved"); setJersey(row.requested_jersey?.toString() ?? ""); }}>
                      Setujui
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => { setSelected(row); setDecision("rejected"); setRejectionReason(""); }}>
                      Tolak
                    </Button>
                  </div>
                ) : null}
                {status === "approved" ? (
                  <div className="flex gap-2 border-t pt-3">
                    <Button type="button" size="sm" variant="outline" onClick={() => { setSelected(row); setDecision("update_jersey"); setJersey(row.requested_jersey?.toString() ?? ""); }}>
                      Ganti Nomor
                    </Button>
                    {canReleaseRegistration(row.status) ? (
                      <Button type="button" size="sm" variant="destructive" onClick={() => { setSelected(row); setDecision("released"); setReleaseReason(""); }}>
                        Lepas Pemain
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        </div>
          </div>
        ) : portalTab === "transfers" ? (
          <section className="space-y-4" aria-label="Transfer dan peminjaman pemain">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2" role="tablist" aria-label="Arah permohonan transfer">
                <Button type="button" size="sm" variant={transferScope === "incoming" ? "default" : "outline"} role="tab" aria-selected={transferScope === "incoming"} onClick={() => setTransferScope("incoming")}>
                  Permohonan Masuk
                </Button>
                <Button type="button" size="sm" variant={transferScope === "outgoing" ? "default" : "outline"} role="tab" aria-selected={transferScope === "outgoing"} onClick={() => setTransferScope("outgoing")}>
                  Permohonan Keluar
                </Button>
              </div>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-8 text-xs text-muted-foreground"
                disabled={expireLoansMutation.isPending}
                onClick={() => expireLoansMutation.mutate()}
              >
                <RefreshCw className={`mr-1.5 size-3.5 ${expireLoansMutation.isPending ? "animate-spin" : ""}`} aria-hidden />
                Cek Masa Pinjaman
              </Button>
              <Button type="button" onClick={() => {
                setFootballIdCode("");
                setTargetTeamId("");
                setMovementType("permanent");
                setTargetJersey("");
                setTargetPosition("MF");
                setTournamentName("");
                setLoanStartDate("");
                setLoanEndDate("");
                setApplicantNotes("");
                setLookupRows([]);
                setOriginTeamId("");
                setGuardianConsentId("");
                setTransferDialogOpen(true);
              }}>
                + Ajukan Transfer / Pinjam Pemain
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {transferScope === "incoming" ? "Klub asal menerima permohonan dari klub lain." : "Permohonan yang diajukan ke klub asal lain."}
            </p>

            {transferQueue.isPending ? (
              <p className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" aria-hidden /> Memuat antrean transfer...</p>
            ) : transferQueue.isError ? (
              <Alert variant="destructive"><ShieldAlert className="size-4" aria-hidden /><AlertTitle>Antrean transfer tidak tersedia</AlertTitle><AlertDescription>{transferQueue.error.message}</AlertDescription></Alert>
            ) : !transferQueue.data?.length ? (
              <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Belum ada permohonan transfer atau peminjaman.</div>
            ) : (
              <ul className="space-y-3">
                {transferQueue.data.map((row) => {
                  const movementBadge = formatMovementBadge(row.movement_type);
                  const statusLabels: Record<string, string> = {
                    pending_origin: "Menunggu klub asal",
                    approved: "Disetujui",
                    rejected: "Ditolak",
                    cancelled: "Dibatalkan",
                    completed: "Selesai",
                  };
                  return (
                    <li key={row.transfer_id} className="space-y-3 rounded-lg border bg-card p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold">{row.player_full_name}</p>
                          <p className="text-xs text-muted-foreground">Football ID {row.football_id_code} · Usia {row.player_age} tahun</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Badge variant={movementBadge.variant} className={row.movement_type === "loan" ? "border-orange-300 bg-orange-100 text-orange-900 hover:bg-orange-100" : ""}>
                            {movementBadge.label}{row.movement_type === "loan" && row.loan_end_date ? ` s/d ${new Date(`${row.loan_end_date}T00:00:00`).toLocaleDateString("id-ID")}` : ""}
                          </Badge>
                          <Badge variant={row.status === "approved" ? "secondary" : "outline"}>{statusLabels[row.status] ?? row.status}</Badge>
                        </div>
                      </div>
                      {row.is_minor ? <p className="text-xs font-medium text-sky-800">Atlet anak · permohonan dicatat pada log akses data sensitif</p> : null}
                      <p className="text-sm">{row.from_team_name} ({row.from_org_name}) <span aria-hidden>→</span> {row.to_team_name} ({row.to_org_name})</p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>Nomor tujuan: {row.target_jersey_number ?? "Belum ditentukan"}</span>
                        <span>Posisi: {row.target_position}</span>
                        {row.movement_type === "loan" ? <span>Turnamen: {row.tournament_name ?? "Belum ditentukan"}</span> : null}
                        {row.movement_type === "loan" && row.loan_start_date ? <span>Periode: {new Date(`${row.loan_start_date}T00:00:00`).toLocaleDateString("id-ID")} – {row.loan_end_date ? new Date(`${row.loan_end_date}T00:00:00`).toLocaleDateString("id-ID") : "-"}</span> : null}
                      </div>
                      {row.applicant_notes ? <p className="rounded-md bg-muted p-2.5 text-xs"><span className="font-semibold">Catatan pengajuan:</span> {row.applicant_notes}</p> : null}
                      {row.origin_notes ? <p className="rounded-md bg-muted p-2.5 text-xs"><span className="font-semibold">Catatan klub asal:</span> {row.origin_notes}</p> : null}
                      {transferScope === "incoming" && canApproveTransfer(row.status) ? (
                        <div className="flex flex-wrap gap-2 border-t pt-3">
                          <Button type="button" size="sm" onClick={() => { setSelectedTransfer(row); setTransferAction("approved"); setOriginNotes(""); }}>
                            Setujui Surat Izin
                          </Button>
                          <Button type="button" size="sm" variant="destructive" onClick={() => { setSelectedTransfer(row); setTransferAction("rejected"); setOriginNotes(""); }}>
                            Tolak Permohonan
                          </Button>
                        </div>
                      ) : null}
                      {row.status === "approved" ? (
                        <div className="flex flex-wrap gap-2 border-t pt-3">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="text-xs"
                            onClick={async () => {
                              try {
                                await exportTransferRecommendationPdf({
                                  transferId: row.transfer_id,
                                  playerName: row.player_full_name,
                                  footballIdCode: row.football_id_code,
                                  playerAge: row.player_age,
                                  movementType: row.movement_type,
                                  fromTeamName: row.from_team_name,
                                  fromOrgName: row.from_org_name,
                                  toTeamName: row.to_team_name,
                                  toOrgName: row.to_org_name,
                                  targetJerseyNumber: row.target_jersey_number,
                                  targetPosition: row.target_position,
                                  tournamentName: row.tournament_name,
                                  loanStartDate: row.loan_start_date,
                                  loanEndDate: row.loan_end_date,
                                  applicantNotes: row.applicant_notes,
                                  originNotes: row.origin_notes,
                                });
                                toast.success("Surat rekomendasi mutasi/pinjaman berhasil diunduh.");
                              } catch (error) {
                                toast.error(error instanceof Error ? error.message : "Gagal mencetak surat.");
                              }
                            }}
                          >
                            <FileDown className="mr-1.5 size-3.5" aria-hidden />
                            Unduh Surat Mutasi (PDF)
                          </Button>
                        </div>
                      ) : null}
                      {transferScope === "outgoing" && canCancelTransfer(row.status) ? (
                        <div className="flex flex-wrap gap-2 border-t pt-3">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="border-destructive/30 text-destructive hover:bg-destructive/10"
                            onClick={() => {
                              setSelectedCancelTransfer(row);
                              setCancelReason("");
                            }}
                          >
                            Batalkan Permohonan
                          </Button>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ) : (
          <section className="space-y-4" aria-label="Turnamen dan kompetisi">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold">Pendaftaran Turnamen</p>
                <p className="text-xs text-muted-foreground">Daftarkan tim SSB/Akademi ke kompetisi terbuka.</p>
              </div>
              <Button type="button" onClick={() => { setSelectedCompetitionId(""); setSelectedCompetitionTeamId(""); setCompetitionNotes(""); setCompetitionDialogOpen(true); }}>
                <Trophy className="mr-1.5 size-4" aria-hidden /> + Daftarkan Tim ke Turnamen
              </Button>
            </div>

            {registeredCompetitions.isPending ? (
              <p className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" aria-hidden /> Memuat riwayat kompetisi...</p>
            ) : registeredCompetitions.isError ? (
              <Alert variant="destructive"><ShieldAlert className="size-4" /><AlertTitle>Riwayat tidak tersedia</AlertTitle><AlertDescription>{registeredCompetitions.error.message}</AlertDescription></Alert>
            ) : !registeredCompetitions.data?.length ? (
              <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Belum ada tim yang didaftarkan ke turnamen.</div>
            ) : (
              <ul className="space-y-3">
                {registeredCompetitions.data.map((row) => {
                  const competition = Array.isArray(row.competition) ? row.competition[0] : row.competition;
                  const team = Array.isArray(row.team) ? row.team[0] : row.team;
                  const teamCategory = Array.isArray(team?.age_categories) ? team.age_categories[0] : team?.age_categories;
                  const statusColor = row.status === "approved" ? "border-emerald-300 bg-emerald-100 text-emerald-900" : row.status === "rejected" ? "border-red-300 bg-red-100 text-red-900" : "border-orange-300 bg-orange-100 text-orange-900";
                  return (
                    <li key={row.id} className="space-y-2 rounded-lg border bg-card p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div><p className="font-semibold">{competition?.name ?? "Kompetisi"}</p><p className="text-xs text-muted-foreground">{team?.name ?? "Tim"}{teamCategory?.code ? ` · ${teamCategory.code}` : ""}</p></div>
                        <Badge variant="outline" className={statusColor}>{formatCompetitionTeamStatus(row.status)}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">Mulai {competition?.start_date ? new Date(`${competition.start_date}T00:00:00`).toLocaleDateString("id-ID") : "-"} · Pendaftaran s/d {competition?.registration_end_date ? new Date(`${competition.registration_end_date}T00:00:00`).toLocaleDateString("id-ID") : "-"}</p>
                      {row.group_name ? <p className="text-xs">Grup: <span className="font-semibold">{row.group_name}</span></p> : null}
                      {row.status === "approved" ? (
                        <div className="flex flex-wrap gap-2 border-t pt-3">
                          <Button type="button" size="sm" variant="outline" onClick={() => { setSelectedRosterRow(row); setSelectedCompetitionTeamRegistrationId(row.id); setSelectedRosterPlayerId(""); setRosterJerseyNumber(""); setRosterPosition("MF"); setRosterDialogOpen(true); }}>
                            <Users className="mr-1.5 size-4" aria-hidden /> Kelola Skuad &amp; Roster
                          </Button>
                          <Button type="button" size="sm" variant="outline" onClick={() => { setSelectedMatchDspRow(row); setSelectedCompetitionTeamRegistrationId(row.id); setSelectedMatchId(""); setLineupDraft([]); setMatchDspDialogOpen(true); }}>
                            <CalendarDays className="mr-1.5 size-4" aria-hidden /> Jadwal &amp; Atur DSP Laga
                          </Button>
                        </div>
                      ) : null}
                      {row.status === "rejected" && row.rejection_reason ? <div className="rounded-md bg-destructive/10 p-2.5 text-xs text-destructive"><span className="font-semibold">Alasan Penolakan:</span> {row.rejection_reason}</div> : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
      </div>

      <Dialog open={matchDspDialogOpen} onOpenChange={setMatchDspDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Atur DSP Pertandingan</DialogTitle>
            <DialogDescription>{dspCompetition?.name ?? "Kompetisi"} · Format {dspCompetition?.match_player_count ?? 11} vs {dspCompetition?.match_player_count ?? 11}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label>Pertandingan</Label><Select value={selectedMatchId} onValueChange={setSelectedMatchId}><SelectTrigger><SelectValue placeholder="Pilih laga mendatang" /></SelectTrigger><SelectContent>{myTeamMatches.length === 0 ? <div className="p-3 text-center text-xs text-muted-foreground">Belum ada jadwal pertandingan aktif untuk tim ini.</div> : myTeamMatches.map((match:any) => { const isHome = match.home_competition_team_id === selectedCompetitionTeamRegistrationId; const opponentName = isHome ? match.away_team_name : match.home_team_name; return <SelectItem key={match.match_id} value={match.match_id}>{match.round_name} · vs {opponentName} ({isHome ? "Kandang" : "Tandang"}) · {new Date(match.match_date).toLocaleString("id-ID", { dateStyle:"short", timeStyle:"short" })}</SelectItem>; })}</SelectContent></Select></div>
            {selectedMatchId && selectedMatchDetail.data ? <div className="flex items-center justify-between text-xs">{lineupDraft.length > 0 ? <Badge variant="secondary" className="border border-emerald-300 bg-emerald-100 text-emerald-800">✓ Memuat DSP Tersimpan ({lineupDraft.length} Pemain) · Mode Pembaruan</Badge> : <Badge variant="outline">DSP Baru (Belum Diserahkan)</Badge>}</div> : null}
            <Alert className={dspValidation.isValid ? "border-emerald-300 bg-emerald-50" : "border-orange-300 bg-orange-50"}><ShieldAlert className="size-4" /><AlertTitle>{dspValidation.isValid ? "DSP memenuhi syarat" : "Validasi DSP"}</AlertTitle><AlertDescription>{dspValidation.message}</AlertDescription></Alert>
            {dspVerifiedRoster.isPending ? <p className="text-sm text-muted-foreground">Memuat roster terverifikasi...</p> : (
              <div className="space-y-2">
                {(dspVerifiedRoster.data ?? []).filter((player:any) => player.screening_status === "verified").map((player:any) => {
                  const item = lineupDraft.find((entry) => entry.roster_id === player.roster_id);
                  const disciplinary = teamDisciplinary.data?.find((row) => row.roster_id === player.roster_id);
                  const captainCount = lineupDraft.filter((entry) => entry.is_captain).length;
                  return (
                    <div key={player.roster_id} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto] sm:items-center">
                      <div><p className="text-sm font-semibold">#{player.jersey_number} {player.full_name}</p><p className="text-xs text-muted-foreground">{player.position} · {player.football_id_code}</p>{disciplinary?.is_suspended ? <Badge variant="destructive" className="mt-1 text-[10px]">Sanksi Larangan Bertanding: {disciplinary.suspension_reason}</Badge> : null}</div>
                      <Button type="button" size="sm" variant={item ? "default" : "outline"} disabled={disciplinary?.is_suspended} onClick={() => setLineupDraft((current) => current.some((entry) => entry.roster_id === player.roster_id) ? current.filter((entry) => entry.roster_id !== player.roster_id) : [...current, { roster_id:player.roster_id, jersey_number:player.jersey_number, position:(player.position ?? player.position_name ?? "MF") as "GK" | "DF" | "MF" | "FW", is_starter:false, is_captain:false }])}>{disciplinary?.is_suspended ? "Diskors" : item ? "Dipilih" : "Pilih"}</Button>
                      {item ? <><Button type="button" size="sm" variant={item.is_starter ? "default" : "outline"} onClick={() => setLineupDraft((current) => current.map((entry) => entry.roster_id === player.roster_id ? { ...entry, is_starter:!entry.is_starter, is_captain:entry.is_captain && !entry.is_starter ? false : entry.is_captain } : entry))}>{item.is_starter ? "Starter" : "Cadangan"}</Button><Button type="button" size="sm" variant={item.is_captain ? "default" : "outline"} disabled={!item.is_starter || (captainCount > 0 && !item.is_captain)} onClick={() => setLineupDraft((current) => current.map((entry) => ({ ...entry, is_captain: entry.roster_id === player.roster_id })))}>Kapten</Button></> : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <DialogFooter><Button type="button" variant="outline" onClick={() => setMatchDspDialogOpen(false)}>Batal</Button><Button type="button" variant="outline" size="sm" disabled={!selectedMatchId} onClick={async () => { const { data, error } = await rpcClient.rpc("get_match_dsp_print_data", { _match_id:selectedMatchId, _competition_team_id:selectedCompetitionTeamRegistrationId }); if (error || !data) {
    toast.error("Data DSP belum lengkap untuk dicetak.");
    return;
} await exportMatchDspOfficialPdf(buildMatchDspPrintPayload(data, selectedCompetitionTeamRegistrationId) as any); }}><FileDown className="mr-1.5 size-4" />Cetak Form DSP Resmi (PDF)</Button><Button type="button" disabled={!dspValidation.isValid || !selectedMatchId || submitMatchDsp.isPending} onClick={() => submitMatchDsp.mutate()}>{submitMatchDsp.isPending ? "Mengirim..." : "Kirimkan DSP Resmi"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rosterDialogOpen} onOpenChange={setRosterDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Kelola Skuad Turnamen</DialogTitle>
            <DialogDescription>{selectedSquadCompetition?.name ?? "Kompetisi"} · {selectedSquadTeam?.name ?? "Tim"}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className={`rounded-lg border p-3 text-sm ${squadSize.isReady ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-orange-300 bg-orange-50 text-orange-900"}`}>
              <p className="font-semibold">{teamRoster.data?.length ?? 0} / {selectedSquadCompetition?.max_squad_size ?? 22} Pemain Terdaftar</p>
              <p className="text-xs">Minimal {selectedSquadCompetition?.min_squad_size ?? 14} · {squadSize.message}</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_120px_120px]">
              <div className="space-y-2">
                <Label>Pemain layak</Label>
                <Select value={selectedRosterPlayerId} onValueChange={setSelectedRosterPlayerId}>
                  <SelectTrigger><SelectValue placeholder="Pilih pemain" /></SelectTrigger>
                  <SelectContent>
                    {(availableRosterPlayers.data ?? []).map((player) => (
                      <SelectItem key={player.player_id} value={player.player_id}>{player.full_name} · {player.football_id_code} · {player.player_age} thn{player.roster_source === "loan" ? " · Pinjaman" : ""}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2"><Label htmlFor="roster-jersey">Nomor</Label><Input id="roster-jersey" inputMode="numeric" value={rosterJerseyNumber} onChange={(event) => setRosterJerseyNumber(event.target.value.replace(/[^0-9]/g, ""))} placeholder="1–99" /></div>
              <div className="space-y-2"><Label>Posisi</Label><Select value={rosterPosition} onValueChange={(value) => setRosterPosition(value as "GK" | "DF" | "MF" | "FW")}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="GK">GK</SelectItem><SelectItem value="DF">DF</SelectItem><SelectItem value="MF">MF</SelectItem><SelectItem value="FW">FW</SelectItem></SelectContent></Select></div>
            </div>
            <Button type="button" disabled={!selectedRosterPlayerId || !rosterJerseyNumber || addRosterPlayer.isPending} onClick={() => addRosterPlayer.mutate()}>
              {addRosterPlayer.isPending ? "Menyimpan..." : "+ Daftarkan ke Skuad"}
            </Button>

            {teamRoster.isPending ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" /> Memuat skuad...</p> : (teamRoster.data ?? []).length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Skuad turnamen belum memiliki pemain.</div>
            ) : (
              <>
                <div className="hidden sm:block">
                  <Table>
                    <TableHeader className="sticky top-0 bg-card"><TableRow><TableHead className="w-16">Jersey</TableHead><TableHead>Pemain</TableHead><TableHead>Usia</TableHead><TableHead>Status Registrasi</TableHead><TableHead>Keabsahan Dokumen</TableHead><TableHead className="text-right">Aksi</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {(teamRoster.data ?? []).map((player) => (
                        <TableRow key={player.roster_id} className="os-table-row cursor-pointer">
                          <TableCell><span className="inline-flex size-9 items-center justify-center rounded-md bg-muted font-black tabular-nums">{player.jersey_number}</span></TableCell>
                          <TableCell><Link to="/verifikasi" search={{ id: player.football_id_code }} className="font-bold text-foreground hover:text-primary hover:underline">{player.full_name}</Link><p className="text-xs text-muted-foreground">{player.position_name ?? player.position} · {player.football_id_code}</p></TableCell>
                          <TableCell className="tabular-nums">{player.player_age} tahun</TableCell>
                          <TableCell><Badge variant={player.roster_source === "loan" ? "outline" : "secondary"}>{player.roster_source === "loan" ? "Pinjaman" : "Permanen"}</Badge></TableCell>
                          <TableCell><Badge variant={player.screening_status === "verified" ? "default" : player.screening_status === "rejected" ? "destructive" : "outline"}>{formatRosterScreeningStatus(player.screening_status)}</Badge></TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu><DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon" className="size-11" aria-label={`Aksi ${player.full_name}`}><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem asChild><Link to="/verifikasi" search={{ id: player.football_id_code }}>Pratinjau Profil</Link></DropdownMenuItem><DropdownMenuItem className="text-destructive" disabled={player.screening_status === "verified" || removeRosterPlayer.isPending} onClick={() => removeRosterPlayer.mutate(player.roster_id)}>Hapus dari Skuad</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <div className="space-y-2 sm:hidden">
                  {(teamRoster.data ?? []).map((player) => (
                    <article key={player.roster_id} className="os-card-hover flex min-h-20 items-center gap-3 rounded-lg border bg-card p-3">
                      <div className="grid size-12 shrink-0 place-items-center rounded-lg bg-muted font-black text-lg tabular-nums">{player.jersey_number}</div>
                      <div className="min-w-0 flex-1"><p className="truncate font-bold">{player.full_name}</p><p className="mt-1 text-xs text-muted-foreground">{player.position_name ?? player.position} · {player.player_age} tahun</p><Badge variant={player.screening_status === "verified" ? "default" : "outline"} className="mt-2">{formatRosterScreeningStatus(player.screening_status)}</Badge></div>
                      <DropdownMenu><DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon" className="size-11 shrink-0" aria-label={`Aksi ${player.full_name}`}><MoreHorizontal className="size-5" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem asChild><Link to="/verifikasi" search={{ id: player.football_id_code }}>Pratinjau Profil</Link></DropdownMenuItem><DropdownMenuItem className="text-destructive" disabled={player.screening_status === "verified" || removeRosterPlayer.isPending} onClick={() => removeRosterPlayer.mutate(player.roster_id)}>Hapus dari Skuad</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
                    </article>
                  ))}
                </div>
              </>
            )}
          </div>
          <DialogFooter><Button type="button" variant="outline" onClick={() => setRosterDialogOpen(false)}>Tutup</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={competitionDialogOpen} onOpenChange={setCompetitionDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Daftarkan Tim ke Turnamen</DialogTitle>
            <DialogDescription>Pilih kompetisi terbuka dan tim yang memenuhi kategori serta standar pelatih.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Kompetisi terbuka</Label>
              <Select value={selectedCompetitionId} onValueChange={(value) => { setSelectedCompetitionId(value); setSelectedCompetitionTeamId(""); }}>
                <SelectTrigger><SelectValue placeholder="Pilih kompetisi" /></SelectTrigger>
                <SelectContent>
                  {(openCompetitions.data ?? []).map((competition) => (
                    <SelectItem key={competition.competition_id} value={competition.competition_id}>{competition.competition_name} · {competition.age_category_code}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Tim SSB/Akademi</Label>
              <Select value={selectedCompetitionTeamId} onValueChange={setSelectedCompetitionTeamId}>
                <SelectTrigger><SelectValue placeholder="Pilih tim" /></SelectTrigger>
                <SelectContent>
                  {(teams.data ?? [])
                    .filter((team: any) => {
                      const category = Array.isArray(team.age_categories) ? team.age_categories[0] : team.age_categories;
                      return !selectedCompetition || !category || category.code === selectedCompetition.age_category_code;
                    })
                    .map((team: any) => <SelectItem key={team.id} value={team.id}>{team.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {selectedCompetitionTeam && selectedCompetition ? (
              <div className="space-y-2">
                {categoryMismatch ? <Alert variant="destructive"><ShieldAlert className="size-4" /><AlertTitle>Kategori usia tidak cocok</AlertTitle><AlertDescription>Tim {selectedTeamCategory?.code} tidak dapat mendaftar ke kompetisi {selectedCompetition.age_category_code}.</AlertDescription></Alert> : null}
                {!selectedCompetitionTeam.head_coach_user_id ? <Alert className="border-orange-300 bg-orange-50"><ShieldAlert className="size-4 text-orange-700" /><AlertTitle className="text-orange-900">Pelatih kepala belum ditetapkan</AlertTitle><AlertDescription className="text-orange-800">Tunjuk pelatih kepala terverifikasi sebelum mendaftarkan tim.</AlertDescription></Alert> : null}
                {selectedCompetitionTeam.head_coach_user_id && selectedCompetition.min_coach_license && !coachEligibility.eligible ? <Alert className="border-orange-300 bg-orange-50"><ShieldAlert className="size-4 text-orange-700" /><AlertTitle className="text-orange-900">Lisensi pelatih belum memenuhi</AlertTitle><AlertDescription className="text-orange-800">{coachEligibility.message}</AlertDescription></Alert> : null}
                {!competitionBlocked ? <Alert className="border-emerald-300 bg-emerald-50"><UserCheck className="size-4 text-emerald-700" /><AlertTitle className="text-emerald-900">Tim memenuhi syarat</AlertTitle><AlertDescription className="text-emerald-800">Kategori usia dan integritas pelatih sesuai standar kompetisi.</AlertDescription></Alert> : null}
              </div>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="competition-notes">Catatan pendaftaran (opsional)</Label>
              <Textarea id="competition-notes" value={competitionNotes} onChange={(event) => setCompetitionNotes(event.target.value)} maxLength={500} placeholder="Informasi tambahan untuk panitia penyelenggara" />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCompetitionDialogOpen(false)}>Batal</Button>
            <Button type="button" disabled={competitionBlocked || registerCompetitionTeam.isPending} onClick={() => registerCompetitionTeam.mutate()}>
              {registerCompetitionTeam.isPending ? "Mengirim..." : "Daftarkan Tim"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{{
              approved: "Setujui Pendaftaran",
              rejected: "Tolak Pendaftaran",
              released: "Lepas Pemain",
              update_jersey: "Ganti Nomor Punggung",
            }[decision]}</DialogTitle>
            <DialogDescription>{selected?.player_full_name} · {selected?.team_name}</DialogDescription>
          </DialogHeader>
          {decision === "approved" || decision === "update_jersey" ? (
            <div className="space-y-2">
              <Label htmlFor="registration-jersey">Nomor punggung (1–99)</Label>
              <Input id="registration-jersey" inputMode="numeric" value={jersey} onChange={(event) => setJersey(event.target.value.replace(/[^0-9]/g, ""))} />
              {decision === "approved" && selected?.is_minor && !selected.guardian_verified ? <p className="text-sm text-destructive">Pemain anak belum memiliki wali terverifikasi.</p> : null}
            </div>
          ) : decision === "rejected" ? (
            <div className="space-y-2">
              <Label htmlFor="registration-rejection">Alasan penolakan (minimal 10 karakter)</Label>
              <Textarea id="registration-rejection" value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} maxLength={500} />
            </div>
          ) : decision === "released" ? (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Nomor punggung pemain akan dikosongkan dan status pendaftaran diubah menjadi dilepas.
              </p>
              <Label htmlFor="registration-release-reason">Alasan pelepasan (opsional)</Label>
              <Textarea
                id="registration-release-reason"
                value={releaseReason}
                onChange={(event) => setReleaseReason(event.target.value)}
                placeholder="Misal: Pindah domisili, evaluasi akhir musim, atau kesepakatan bersama"
                maxLength={500}
              />
            </div>
          ) : (
            null
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setSelected(null)}>Batal</Button>
            <Button type="button" variant={decision === "rejected" || decision === "released" ? "destructive" : "default"} disabled={review.isPending} onClick={() => review.mutate()}>
              {review.isPending ? "Menyimpan…" : {
                approved: "Konfirmasi Persetujuan",
                rejected: "Konfirmasi Penolakan",
                released: "Konfirmasi Pelepasan",
                update_jersey: "Simpan Nomor Baru",
              }[decision]}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={assignCoachDialogOpen} onOpenChange={(open) => { setAssignCoachDialogOpen(open); if (!open) setSelectedTeamForCoach(null); }}>
        <DialogContent className="max-h-[85dvh] max-w-md overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Tunjuk Pelatih Kepala</DialogTitle>
            <DialogDescription>{selectedTeamForCoach?.name ?? "Tim"} · Pilih pelatih terverifikasi APSSI dengan lisensi sesuai kategori umur.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5"><Label htmlFor="coach-search">Cari pelatih</Label><Input id="coach-search" value={coachSearchQuery} onChange={(event) => setCoachSearchQuery(event.target.value)} placeholder="Nama atau nomor KTA" /></div>
            {verifiedCoaches.isPending ? <p className="text-sm text-muted-foreground">Memuat pelatih terverifikasi...</p> : verifiedCoaches.data?.length ? (
              <div className="space-y-2">
                {verifiedCoaches.data.map((coach: any) => {
                  const ageCategory = Array.isArray(selectedTeamForCoach?.age_categories) ? selectedTeamForCoach.age_categories[0] : selectedTeamForCoach?.age_categories;
                  const eligible = canAssignHeadCoach(coach.highest_license, ageCategory?.code ?? "");
                  return (
                    <button key={coach.coach_id} type="button" disabled={!eligible || assignCoachMutation.isPending} onClick={() => selectedTeamForCoach && assignCoachMutation.mutate({ teamId: selectedTeamForCoach.id, coachUserId: coach.user_id })} className="flex w-full items-start justify-between gap-3 rounded-lg border p-3 text-left disabled:cursor-not-allowed disabled:opacity-60">
                      <div><p className="text-sm font-semibold">{coach.full_name}</p><p className="text-xs text-muted-foreground">{coach.regency ?? "Sulawesi Selatan"} · {coach.specialization}</p><p className="mt-1 text-[11px] text-primary">{formatCoachLicenseLabel(coach.highest_license)} · {coach.years_of_experience} tahun</p></div>
                      <Badge variant={eligible ? "default" : "destructive"} className="shrink-0 text-[10px]">{eligible ? "Memenuhi" : "Lisensi belum cukup"}</Badge>
                    </button>
                  );
                })}
              </div>
            ) : <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">Tidak ada pelatih terverifikasi.</p>}
          </div>
          <DialogFooter><Button type="button" variant="outline" onClick={() => setAssignCoachDialogOpen(false)}>Batal</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={createTeamOpen} onOpenChange={setCreateTeamOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tambah Tim</DialogTitle>
            <DialogDescription>Buat tim baru untuk organisasi ini.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-team-name">Nama tim</Label>
              <Input id="new-team-name" value={newTeamName} onChange={(event) => setNewTeamName(event.target.value)} maxLength={100} placeholder="SSB Bintang Muda U-13 A" />
            </div>
            <div className="space-y-2">
              <Label>Kategori umur</Label>
              <Select value={newTeamCategory} onValueChange={setNewTeamCategory}>
                <SelectTrigger><SelectValue placeholder="Pilih kategori umur" /></SelectTrigger>
                <SelectContent>
                  {ageCategories.data?.map((item) => <SelectItem key={item.id} value={item.id}>{item.code} · {item.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Gender tim</Label>
              <Select value={newTeamGender} onValueChange={(value) => setNewTeamGender(value as "male" | "female" | "mixed")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Putra</SelectItem>
                  <SelectItem value="female">Putri</SelectItem>
                  <SelectItem value="mixed">Campuran</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCreateTeamOpen(false)}>Batal</Button>
            <Button type="button" disabled={createTeam.isPending || ageCategories.isPending} onClick={() => createTeam.mutate()}>
              {createTeam.isPending ? "Menyimpan…" : "Buat Tim"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={transferDialogOpen} onOpenChange={setTransferDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Ajukan Transfer / Pinjaman</DialogTitle>
            <DialogDescription>Permohonan akan dikirim kepada pengurus klub asal untuk persetujuan.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Tim tujuan</Label>
              <Select value={targetTeamId} onValueChange={(value) => { setTargetTeamId(value); setLookupRows([]); setOriginTeamId(""); setGuardianConsentId(""); }}>
                <SelectTrigger><SelectValue placeholder="Pilih tim tujuan di organisasi ini" /></SelectTrigger>
                <SelectContent>
                  {destinationTeams.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="transfer-football-id">Kode Football ID pemain</Label>
              <div className="flex gap-2">
                <Input id="transfer-football-id" value={footballIdCode} onChange={(event) => { setFootballIdCode(event.target.value.toUpperCase()); setLookupRows([]); }} placeholder="BID-2026-XXXXXXXX" maxLength={17} />
                <Button type="button" variant="outline" disabled={lookupPlayer.isPending || !targetTeamId || !footballIdCode.trim()} onClick={() => lookupPlayer.mutate()}>
                  {lookupPlayer.isPending ? "Mencari…" : "Cari"}
                </Button>
              </div>
            </div>
            {transferPlayer ? (
              <div className="space-y-3 rounded-md border p-3">
                <div>
                  <p className="font-semibold">{transferPlayer.player_full_name}</p>
                  <p className="text-xs text-muted-foreground">{transferPlayer.football_id_code} · Usia {transferPlayer.player_age} tahun</p>
                </div>
                {transferOriginTeams.length > 1 ? (
                  <div className="space-y-2">
                    <Label>Tim asal permanen</Label>
                    <Select value={originTeamId} onValueChange={setOriginTeamId}>
                      <SelectTrigger><SelectValue placeholder="Pilih tim asal" /></SelectTrigger>
                      <SelectContent>
                        {transferOriginTeams.map((item) => <SelectItem key={item.from_team_id} value={item.from_team_id}>{item.from_team_name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                ) : <p className="text-xs text-muted-foreground">Klub asal: {transferOriginTeams[0]?.from_team_name}</p>}
              </div>
            ) : null}
            <div className="space-y-2">
              <Label>Tipe perpindahan</Label>
              <div className="flex gap-2" role="radiogroup" aria-label="Tipe perpindahan">
                <Button type="button" variant={movementType === "permanent" ? "default" : "outline"} role="radio" aria-checked={movementType === "permanent"} onClick={() => setMovementType("permanent")}>
                  Transfer Permanen
                </Button>
                <Button type="button" variant={movementType === "loan" ? "default" : "outline"} role="radio" aria-checked={movementType === "loan"} onClick={() => setMovementType("loan")}>
                  Peminjaman Turnamen
                </Button>
              </div>
            </div>
            {movementType === "loan" ? (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-2 sm:col-span-3">
                  <Label htmlFor="transfer-tournament">Nama turnamen</Label>
                  <Input id="transfer-tournament" value={tournamentName} onChange={(event) => setTournamentName(event.target.value)} maxLength={150} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="transfer-loan-start">Tanggal mulai</Label>
                  <Input id="transfer-loan-start" type="date" value={loanStartDate} onChange={(event) => setLoanStartDate(event.target.value)} />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="transfer-loan-end">Tanggal selesai</Label>
                  <Input id="transfer-loan-end" type="date" value={loanEndDate} onChange={(event) => setLoanEndDate(event.target.value)} />
                </div>
              </div>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="transfer-jersey">Nomor punggung target (1–99)</Label>
                <Input id="transfer-jersey" inputMode="numeric" value={targetJersey} onChange={(event) => setTargetJersey(event.target.value.replace(/[^0-9]/g, ""))} />
              </div>
              <div className="space-y-2">
                <Label>Posisi target</Label>
                <Select value={targetPosition} onValueChange={setTargetPosition}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GK">GK</SelectItem>
                    <SelectItem value="DF">DF</SelectItem>
                    <SelectItem value="MF">MF</SelectItem>
                    <SelectItem value="FW">FW</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {transferPlayer?.is_minor ? (
              <div className="space-y-2">
                <Label>Persetujuan wali sah terverifikasi</Label>
                {transferConsentChoices.length > 0 ? (
                  <Select value={guardianConsentId} onValueChange={setGuardianConsentId}>
                    <SelectTrigger><SelectValue placeholder="Pilih persetujuan wali" /></SelectTrigger>
                    <SelectContent>
                      {transferConsentChoices.map((item) => <SelectItem key={item.guardian_consent_id!} value={item.guardian_consent_id!}>
                        {item.guardian_name ?? "Wali terverifikasi"} · {item.guardian_relationship ?? "Wali"}
                      </SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : (
                  <Alert variant="destructive"><AlertTitle>Consent wali belum tersedia</AlertTitle><AlertDescription>Atlet anak harus memiliki persetujuan digital yang cocok dengan data wali terverifikasi.</AlertDescription></Alert>
                )}
              </div>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="transfer-applicant-notes">Catatan / surat pengantar</Label>
              <Textarea id="transfer-applicant-notes" value={applicantNotes} onChange={(event) => setApplicantNotes(event.target.value)} maxLength={1000} />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setTransferDialogOpen(false)}>Batal</Button>
            <Button type="button" disabled={requestTransfer.isPending || !transferPlayer || (transferPlayer.is_minor && !guardianConsentId)} onClick={() => requestTransfer.mutate()}>
              {requestTransfer.isPending ? "Mengirim…" : "Kirim Permohonan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(selectedCancelTransfer)} onOpenChange={(open) => { if (!open) setSelectedCancelTransfer(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Batalkan Permohonan Transfer</DialogTitle>
            <DialogDescription>{selectedCancelTransfer?.player_full_name} · {selectedCancelTransfer?.from_team_name} → {selectedCancelTransfer?.to_team_name}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="transfer-cancel-reason">Alasan pembatalan (opsional)</Label>
            <Textarea id="transfer-cancel-reason" value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} maxLength={500} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setSelectedCancelTransfer(null)}>Kembali</Button>
            <Button type="button" variant="destructive" disabled={cancelTransfer.isPending} onClick={() => cancelTransfer.mutate()}>
              {cancelTransfer.isPending ? "Membatalkan…" : "Konfirmasi Pembatalan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(selectedTransfer)} onOpenChange={(open) => { if (!open) setSelectedTransfer(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{transferAction === "approved" ? "Setujui Surat Izin" : "Tolak Permohonan"}</DialogTitle>
            <DialogDescription>{selectedTransfer?.player_full_name} · {selectedTransfer?.from_team_name} → {selectedTransfer?.to_team_name}</DialogDescription>
          </DialogHeader>
          {transferAction === "approved" ? (
            <p className="text-sm text-muted-foreground">
              {selectedTransfer?.movement_type === "permanent"
                ? "Registrasi permanen pemain akan berpindah ke tim tujuan dan registrasi asal ditandai transferred."
                : `Pemain akan dipinjamkan sampai ${selectedTransfer?.loan_end_date ?? "tanggal yang disepakati"}; registrasi klub asal tetap aktif.`}
            </p>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="transfer-origin-reason">Alasan penolakan (minimal 10 karakter)</Label>
              <Textarea id="transfer-origin-reason" value={originNotes} onChange={(event) => setOriginNotes(event.target.value)} maxLength={500} />
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setSelectedTransfer(null)}>Batal</Button>
            <Button type="button" variant={transferAction === "rejected" ? "destructive" : "default"} disabled={reviewTransfer.isPending} onClick={() => reviewTransfer.mutate()}>
              {reviewTransfer.isPending ? "Menyimpan…" : transferAction === "approved" ? "Konfirmasi Persetujuan" : "Konfirmasi Penolakan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
