import type { CoachLicenseLevel } from "./coach-management";

export type CompetitionFormat = "group_and_knockout" | "full_league" | "knockout";
export type CompetitionStatus = "draft" | "registration_open" | "ongoing" | "completed" | "cancelled";
export type CompetitionTeamStatus = "pending" | "approved" | "rejected" | "withdrawn";

export const COMPETITION_FORMAT_LABELS: Record<CompetitionFormat, string> = {
  group_and_knockout: "Fase Grup & Gugur",
  full_league: "Kompetisi Penuh (Liga)",
  knockout: "Sistem Gugur Murni",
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

export function validateRejectionReason(reason?: string | null): string | null {
  const trimmed = reason?.trim();
  if (!trimmed) return "Alasan penolakan pendaftaran tim wajib diisi.";
  if (trimmed.length < 5) return "Alasan penolakan minimal 5 karakter.";
  if (trimmed.length > 500) return "Alasan penolakan maksimal 500 karakter.";
  return null;
}
