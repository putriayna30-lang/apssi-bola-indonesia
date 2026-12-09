import type { CoachLicenseLevel } from "./coach-management";

export type CompetitionFormat = "group_and_knockout" | "full_league" | "knockout";
export type CompetitionStatus = "draft" | "registration_open" | "ongoing" | "completed" | "cancelled";
export type CompetitionTeamStatus = "pending" | "approved" | "rejected" | "withdrawn";

export const COMPETITION_FORMAT_LABELS: Record<CompetitionFormat, string> = {
  group_and_knockout: "Grup & Gugur",
  full_league: "Liga Penuh",
  knockout: "Sistem Gugur",
};

export const COMPETITION_STATUS_LABELS: Record<CompetitionStatus, string> = {
  draft: "Draf Panitia",
  registration_open: "Pendaftaran Dibuka",
  ongoing: "Sedang Berlangsung",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

export const COMPETITION_TEAM_STATUS_LABELS: Record<CompetitionTeamStatus, string> = {
  pending: "Menunggu Seleksi Panitia",
  approved: "Diterima / Lolos Screening",
  rejected: "Berkas Ditolak",
  withdrawn: "Mundur",
};

export function formatScreeningStatus(status?: string | null): { label: string; variant: "outline" | "default" | "destructive" } {
  if (status === "pending") return { label: "Menunggu", variant: "outline" };
  if (status === "verified") return { label: "Lolos", variant: "default" };
  if (status === "rejected") return { label: "Ditolak", variant: "destructive" };
  return { label: status ?? "Status Belum Ada", variant: "outline" };
}

export function formatCompetitionFormat(format?: string | null): string {
  if (!format) return "Format Belum Ditentukan";
  return COMPETITION_FORMAT_LABELS[format as CompetitionFormat] ?? format;
}

export function formatCompetitionStatus(status?: string | null): string {
  if (!status) return "Status Tidak Diketahui";
  return COMPETITION_STATUS_LABELS[status as CompetitionStatus] ?? status;
}

export function formatCompetitionTeamStatus(status?: string | null): string {
  if (!status) return "Belum Terdaftar";
  return COMPETITION_TEAM_STATUS_LABELS[status as CompetitionTeamStatus] ?? status;
}

export function validateCompetitionDates(regStart: string, regEnd: string, compStart: string, compEnd?: string | null): string | null {
  if (!regStart || !regEnd || !compStart) return "Tanggal pendaftaran dan tanggal mulai kompetisi wajib diisi.";
  const dRegStart = new Date(`${regStart}T00:00:00`);
  const dRegEnd = new Date(`${regEnd}T00:00:00`);
  const dCompStart = new Date(`${compStart}T00:00:00`);
  if (Number.isNaN(dRegStart.getTime()) || Number.isNaN(dRegEnd.getTime()) || Number.isNaN(dCompStart.getTime())) return "Format tanggal tidak valid.";
  if (dRegEnd < dRegStart) return "Batas akhir pendaftaran tidak boleh sebelum tanggal mulai pendaftaran.";
  if (dCompStart < dRegEnd) return "Kompetisi harus dimulai setelah batas akhir pendaftaran selesai.";
  if (compEnd) {
    const dCompEnd = new Date(`${compEnd}T00:00:00`);
    if (Number.isNaN(dCompEnd.getTime())) return "Format tanggal selesai tidak valid.";
    if (dCompEnd < dCompStart) return "Tanggal selesai kompetisi tidak boleh sebelum tanggal mulai kompetisi.";
  }
  return null;
}

export const LICENSE_RANK: Record<CoachLicenseLevel | string, number> = {
  pro_afc: 10,
  a_afc_pssi: 9,
  b_afc_pssi: 8,
  c_afc_pssi: 7,
  d_national: 6,
  gk_level_2: 4,
  gk_level_1: 3,
  fitness_level_1: 3,
};

export function isCoachLicenseEligible(coachLicense?: string | null, minRequiredLicense?: string | null): { eligible: boolean; message: string } {
  if (!minRequiredLicense) return { eligible: true, message: "Kompetisi tidak mensyaratkan lisensi minimum khusus." };
  if (!coachLicense) return { eligible: false, message: "Pelatih kepala belum memiliki lisensi terverifikasi." };
  const coachWeight = LICENSE_RANK[coachLicense.toLowerCase()] ?? 0;
  const reqWeight = LICENSE_RANK[minRequiredLicense.toLowerCase()] ?? 0;
  if (coachWeight >= reqWeight) return { eligible: true, message: "Lisensi pelatih kepala memenuhi syarat kompetisi." };
  return { eligible: false, message: `Lisensi pelatih (${coachLicense}) di bawah syarat minimum (${minRequiredLicense}).` };
}

export type RosterScreeningStatus = "pending" | "verified" | "rejected";
export type RosterSourceType = "permanent" | "loan";

export const ROSTER_SCREENING_LABELS: Record<RosterScreeningStatus, string> = {
  pending: "Menunggu Screening Panitia",
  verified: "Lolos Screening (Sah)",
  rejected: "Tidak Lolos Screening",
};

export function formatRosterScreeningStatus(status?: string | null): string {
  if (!status) return "Status Belum Ada";
  return ROSTER_SCREENING_LABELS[status as RosterScreeningStatus] ?? status;
}

export function validateRosterJerseyNumber(jersey: number, existingJerseys: number[]): string | null {
  if (!Number.isInteger(jersey) || jersey < 1 || jersey > 99) {
    return "Nomor punggung harus bilangan bulat antara 1 dan 99.";
  }
  if (existingJerseys.includes(jersey)) {
    return `Nomor punggung ${jersey} sudah digunakan pemain lain di skuad ini.`;
  }
  return null;
}

export function validateSquadSize(currentCount: number, minSize = 14, maxSize = 22): { isReady: boolean; message: string } {
  if (currentCount > maxSize) return { isReady: false, message: `Jumlah pemain (${currentCount}) melebihi kuota maksimal (${maxSize} pemain).` };
  if (currentCount < minSize) return { isReady: false, message: `Skuad belum memenuhi syarat minimum (${currentCount}/${minSize} pemain).` };
  return { isReady: true, message: `Skuad lengkap (${currentCount}/${maxSize} pemain). Siap screening final.` };
}

export function validatePlayerAgeEligibility(birthDateStr: string, compStartDateStr: string, minAge?: number | null, maxAge?: number | null): { eligible: boolean; age: number; message: string } {
  const birth = new Date(`${birthDateStr}T00:00:00`);
  const compStart = new Date(`${compStartDateStr}T00:00:00`);
  if (Number.isNaN(birth.getTime()) || Number.isNaN(compStart.getTime())) return { eligible: false, age: 0, message: "Format tanggal tidak valid." };

  let age = compStart.getFullYear() - birth.getFullYear();
  const monthDifference = compStart.getMonth() - birth.getMonth();
  if (monthDifference < 0 || (monthDifference === 0 && compStart.getDate() < birth.getDate())) age--;

  if (minAge !== undefined && minAge !== null && age < minAge) {
    return { eligible: false, age, message: `Usia pemain (${age} thn) di bawah batas minimum kategori (${minAge} thn).` };
  }
  if (maxAge !== undefined && maxAge !== null && age > maxAge) {
    return { eligible: false, age, message: `Usia pemain (${age} thn) melampaui batas maksimum kategori (${maxAge} thn).` };
  }
  return { eligible: true, age, message: `Usia memenuhi syarat (${age} thn).` };
}

export type MatchStatus = "scheduled" | "in_progress" | "completed" | "postponed" | "cancelled";
export type MatchEventType = "goal" | "penalty_goal" | "own_goal" | "yellow_card" | "red_card" | "substitution_in" | "substitution_out";
export type MatchPlayerCount = 5 | 7 | 9 | 11;

export const MATCH_STATUS_LABELS: Record<MatchStatus, string> = {
  scheduled: "Dijadwalkan", in_progress: "Sedang Berlangsung", completed: "Selesai", postponed: "Ditunda", cancelled: "Dibatalkan",
};
export const MATCH_EVENT_LABELS: Record<MatchEventType, string> = {
  goal: "Gol Lapangan", penalty_goal: "Gol Penalti", own_goal: "Gol Bunuh Diri", yellow_card: "Kartu Kuning", red_card: "Kartu Merah", substitution_in: "Pemain Masuk", substitution_out: "Pemain Keluar",
};
export const MATCH_FORMAT_LABELS: Record<MatchPlayerCount, string> = {
  5: "5 vs 5 (Mini / U-8 s/d U-10)", 7: "7 vs 7 (Festival / U-10 s/d U-12)", 9: "9 vs 9 (Transisi / U-11 s/d U-13)", 11: "11 vs 11 (Penuh / U-13 s/d Senior)",
};
export function formatMatchStatus(status?: string | null): string { if (!status) return "Status Tidak Diketahui"; return MATCH_STATUS_LABELS[status as MatchStatus] ?? status; }
export function formatMatchEvent(event?: string | null): string { if (!event) return "Peristiwa"; return MATCH_EVENT_LABELS[event as MatchEventType] ?? event; }
export function formatMatchFormat(count?: number | null): string { if (!count) return "11 vs 11"; return MATCH_FORMAT_LABELS[count as MatchPlayerCount] ?? `${count} vs ${count}`; }

export interface LineupSubmissionItem { roster_id: string; jersey_number: number; position: "GK" | "DF" | "MF" | "FW"; is_starter: boolean; is_captain: boolean; }
export function validateMatchLineupDynamic(lineup: LineupSubmissionItem[], requiredStarters: number, maxSubstitutes: number): { isValid: boolean; message: string } {
  if (!lineup?.length) return { isValid: false, message: "Daftar susunan pemain tidak boleh kosong." };
  const starters = lineup.filter((p) => p.is_starter);
  const substitutes = lineup.filter((p) => !p.is_starter);
  if (starters.length !== requiredStarters) return { isValid: false, message: `Jumlah starter harus tepat ${requiredStarters} pemain untuk format ini (saat ini: ${starters.length}).` };
  const gkStarters = starters.filter((p) => p.position === "GK");
  if (gkStarters.length !== 1) return { isValid: false, message: `Harus ada tepat 1 penjaga gawang (GK) di barisan starter (saat ini: ${gkStarters.length}).` };
  if (substitutes.some((p) => p.is_captain)) return { isValid: false, message: "Kapten tidak boleh berasal dari bangku cadangan." };
  const captains = starters.filter((p) => p.is_captain);
  if (captains.length !== 1) return { isValid: false, message: `Harus ada tepat 1 kapten yang dipilih dari pemain starter (saat ini: ${captains.length}).` };
  if (substitutes.length > maxSubstitutes) return { isValid: false, message: `Pemain cadangan (${substitutes.length}) melebihi kuota maksimal (${maxSubstitutes} pemain).` };
  const jerseys = new Set<number>();
  for (const item of lineup) { if (jerseys.has(item.jersey_number)) return { isValid: false, message: `Nomor punggung ${item.jersey_number} ganda di susunan pemain.` }; jerseys.add(item.jersey_number); }
  return { isValid: true, message: `DSP valid (${starters.length} Starter + ${substitutes.length} Cadangan).` };
}
export function groupStandingsByGroup<T extends { group_name?: string | null }>(standings: T[]): Record<string, T[]> {
  if (!standings || standings.length === 0) return {};
  return standings.reduce<Record<string, T[]>>((acc, item) => {
    const rawGroup = item.group_name?.trim();
    const groupKey = !rawGroup || rawGroup.toLowerCase() === "semua" ? "Klasemen Umum" : `Grup ${rawGroup.replace(/^grup\s+/i, "")}`;
    if (!acc[groupKey]) acc[groupKey] = [];
    acc[groupKey].push(item);
    return acc;
  }, {});
}

export interface MatchScoreCalculation { home_score: number; away_score: number; }
export function calculateMatchPoints(homeScore: number, awayScore: number): { homePoints: number; awayPoints: number } {
  if (homeScore > awayScore) return { homePoints: 3, awayPoints: 0 }; if (homeScore < awayScore) return { homePoints: 0, awayPoints: 3 }; return { homePoints: 1, awayPoints: 1 };
}

export interface MatchDspPrintPayload {
  matchId: string;
  competitionId?: string;
  matchNumber: number;
  roundName: string;
  matchDate: string;
  venue?: string | null;
  competitionName: string;
  season: string;
  ageCategory: string;
  formatName: string;
  teamName: string;
  orgName: string;
  opponentName: string;
  isHome: boolean;
  headCoachName?: string | null;
  headCoachLicense?: string | null;
  headCoachKta?: string | null;
  starters: Array<Record<string, unknown>>;
  substitutes: Array<Record<string, unknown>>;
}

export function buildMatchDspPrintPayload(payload: any, competitionTeamId: string): MatchDspPrintPayload {
  const header = payload?.header ?? {};
  const team = payload?.team ?? {};
  const headCoach = payload?.head_coach ?? {};
  const isHome = header.home_team_name === team.team_name;
  return {
    matchId: header.match_id,
    competitionId: header.competition_id,
    matchNumber: header.match_number,
    roundName: header.round_name,
    matchDate: header.match_date,
    venue: header.venue,
    competitionName: header.competition_name,
    season: header.season,
    ageCategory: header.age_category,
    formatName: formatMatchFormat(header.match_player_count),
    teamName: team.team_name,
    orgName: team.org_name,
    opponentName: isHome ? header.away_team_name : header.home_team_name,
    isHome,
    headCoachName: headCoach.coach_name,
    headCoachLicense: headCoach.apssi_license,
    headCoachKta: headCoach.kta_number,
    starters: payload?.starters ?? [],
    substitutes: payload?.substitutes ?? [],
  };
}

export function validateRejectionReason(reason?: string | null): string | null {
  const trimmed = reason?.trim();
  if (!trimmed) return "Alasan penolakan pendaftaran tim wajib diisi.";
  if (trimmed.length < 5) return "Alasan penolakan minimal 5 karakter.";
  if (trimmed.length > 500) return "Alasan penolakan maksimal 500 karakter.";
  return null;
}
