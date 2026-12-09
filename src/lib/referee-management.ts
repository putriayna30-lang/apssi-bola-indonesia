export type RefereeLicenseLevel = "c3_regional" | "c2_provincial" | "c1_national" | "fifa";
export type RefereeStatus = "draft" | "pending" | "verified" | "suspended" | "rejected";

export const REFEREE_LICENSE_OPTIONS: { value: RefereeLicenseLevel; label: string; desc: string }[] = [
  { value: "c3_regional", label: "C3 Askab/Askot", desc: "Lisensi dasar tingkat Kabupaten/Kota" },
  { value: "c2_provincial", label: "C2 Asprov", desc: "Lisensi tingkat Provinsi / Liga Grassroots" },
  { value: "c1_national", label: "C1 Nasional PSSI", desc: "Lisensi tingkat Nasional" },
  { value: "fifa", label: "FIFA Official", desc: "Lisensi Perangkat Laga Internasional" },
];

export const REFEREE_LICENSE_LABELS: Record<RefereeLicenseLevel, string> = {
  c3_regional: "C3 Askab/Askot",
  c2_provincial: "C2 Asprov",
  c1_national: "C1 Nasional PSSI",
  fifa: "FIFA",
};

export function formatRefereeLicenseLabel(level?: string | null): string {
  if (!level) return "Belum memiliki lisensi";
  return REFEREE_LICENSE_LABELS[level as RefereeLicenseLevel] ?? level;
}

export function formatRefereeRegistrationNumber(regNum?: string | null): string {
  return regNum?.trim() || "Belum Diterbitkan";
}

export function validateRefereeCertificateNumber(certNum: string): string | null {
  const normalized = certNum.trim();
  if (!normalized) return "Nomor sertifikat lisensi wajib diisi.";
  if (normalized.length < 5) return "Nomor sertifikat minimal 5 karakter.";
  if (normalized.length > 80) return "Nomor sertifikat maksimal 80 karakter.";
  return null;
}

export function validateRefereeLicenseDates(issuedDate: string, expiryDate?: string | null): string | null {
  if (!issuedDate) return "Tanggal terbit lisensi wajib diisi.";
  const issued = new Date(`${issuedDate}T00:00:00`);
  if (Number.isNaN(issued.getTime())) return "Tanggal terbit tidak valid.";

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (issued > today) return "Tanggal terbit lisensi tidak boleh berada di masa depan.";

  if (expiryDate) {
    const expiry = new Date(`${expiryDate}T00:00:00`);
    if (Number.isNaN(expiry.getTime())) return "Tanggal kedaluwarsa tidak valid.";
    if (expiry < issued) return "Tanggal kedaluwarsa harus sesudah atau sama dengan tanggal terbit.";
  }
  return null;
}

export function canReviewRefereeLicense(userRoles: string[]): boolean {
  return userRoles.some((role) =>
    ["platform_super_admin", "pssi_provincial_admin", "pssi_regional_admin"].includes(role)
  );
}
