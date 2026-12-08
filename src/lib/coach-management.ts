export type CoachLicenseLevel =
  | "d_national"
  | "c_afc_pssi"
  | "b_afc_pssi"
  | "a_afc_pssi"
  | "pro_afc"
  | "gk_level_1"
  | "gk_level_2"
  | "fitness_level_1";

export type CoachLicenseStatus = "pending" | "verified" | "rejected" | "expired";

export const COACH_LICENSE_LABELS: Record<CoachLicenseLevel, string> = {
  d_national: "Lisensi D Nasional (Grassroots)",
  c_afc_pssi: "Lisensi C AFC / PSSI",
  b_afc_pssi: "Lisensi B AFC / PSSI",
  a_afc_pssi: "Lisensi A AFC / PSSI",
  pro_afc: "AFC Pro Diploma",
  gk_level_1: "Pelatih Kiper Level 1",
  gk_level_2: "Pelatih Kiper Level 2",
  fitness_level_1: "Pelatih Fisik Level 1",
};

export const COACH_SPECIALIZATIONS = [
  "Head Coach",
  "Youth Development",
  "Goalkeeping",
  "Fitness",
  "Assistant Coach",
] as const;

export function formatCoachLicenseLabel(level?: string | null): string {
  if (!level) return "Belum Ada Lisensi";
  return COACH_LICENSE_LABELS[level as CoachLicenseLevel] ?? level;
}

export function validateCertificateNumber(certNum: string): string | null {
  const trimmed = certNum.trim();
  if (!trimmed) return "Nomor sertifikat lisensi wajib diisi.";
  if (trimmed.length < 4) return "Nomor sertifikat minimal 4 karakter.";
  if (trimmed.length > 50) return "Nomor sertifikat maksimal 50 karakter.";
  return null;
}

export function validateCoachingExperience(years: number): string | null {
  if (!Number.isInteger(years) || years < 0) return "Pengalaman melatih tidak valid.";
  if (years > 60) return "Pengalaman melatih maksimal 60 tahun.";
  return null;
}

export function validateLicenseDates(issuedDate: string, expiryDate?: string | null): string | null {
  if (!issuedDate) return "Tanggal penerbitan lisensi wajib diisi.";
  const issued = new Date(`${issuedDate}T00:00:00`);
  if (Number.isNaN(issued.getTime())) return "Format tanggal penerbitan tidak valid.";

  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (issued > todayStart) return "Tanggal penerbitan tidak boleh di masa depan.";

  if (expiryDate) {
    const expiry = new Date(`${expiryDate}T00:00:00`);
    if (Number.isNaN(expiry.getTime())) return "Format tanggal kadaluarsa tidak valid.";
    if (expiry <= issued) return "Tanggal kadaluarsa harus setelah tanggal penerbitan.";
  }
  return null;
}

export function validateCareerYear(startYear: number, endYear?: number | null): string | null {
  const currentYear = new Date().getFullYear();
  if (!Number.isInteger(startYear) || startYear < 1970 || startYear > currentYear + 1) {
    return "Tahun mulai karir tidak valid.";
  }
  if (endYear !== undefined && endYear !== null) {
    if (!Number.isInteger(endYear) || endYear < startYear) {
      return "Tahun selesai harus sama atau setelah tahun mulai.";
    }
  }
  return null;
}

export function canAssignHeadCoach(coachHighestLicense: string, teamAgeCategoryCode: string): boolean {
  const normalizedCategory = teamAgeCategoryCode.toUpperCase().trim();
  const normalizedLicense = coachHighestLicense.toLowerCase().trim();

  if (["U10", "U12", "U13"].includes(normalizedCategory)) {
    return ["d_national", "c_afc_pssi", "b_afc_pssi", "a_afc_pssi", "pro_afc"].includes(normalizedLicense);
  }

  if (["U15", "U17", "U20", "SENIOR"].includes(normalizedCategory)) {
    return ["c_afc_pssi", "b_afc_pssi", "a_afc_pssi", "pro_afc"].includes(normalizedLicense);
  }

  return false;
}
