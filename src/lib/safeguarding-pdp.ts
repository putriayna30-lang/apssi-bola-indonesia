export type SafeguardingCategory =
  | "physical_abuse"
  | "emotional_abuse"
  | "sexual_harassment"
  | "bullying"
  | "age_fraud"
  | "neglect"
  | "exploitation"
  | "other";

export type SafeguardingUrgency = "low" | "medium" | "high" | "critical";

export type ReportedPersonRole = "coach" | "official" | "player" | "parent" | "referee" | "organizer" | "other";

export const SAFEGUARDING_CATEGORIES: Record<SafeguardingCategory, string> = {
  physical_abuse: "Kekerasan Fisik",
  emotional_abuse: "Kekerasan Emosional / Verbal",
  sexual_harassment: "Pelecehan Seksual",
  bullying: "Perundungan (Bullying)",
  age_fraud: "Manipulasi Usia / Pencurian Umur Atlet",
  neglect: "Penelantaran Atlet Anak",
  exploitation: "Eksploitasi Anak",
  other: "Pelanggaran Lainnya",
};

export const SAFEGUARDING_URGENCIES: Record<SafeguardingUrgency, { label: string; colorClass: string }> = {
  low: { label: "Rendah", colorClass: "text-muted-foreground bg-muted" },
  medium: { label: "Sedang", colorClass: "text-primary bg-primary/10" },
  high: { label: "Tinggi", colorClass: "text-destructive bg-destructive/10" },
  critical: { label: "Kritis / Darurat", colorClass: "text-destructive bg-destructive/10" },
};

export const SAFEGUARDING_STATUS_LABELS: Record<string, string> = {
  submitted: "Laporan Diterima",
  under_investigation: "Sedang Diinvestigasi",
  action_taken: "Tindakan Disiplin Diberikan",
  resolved: "Selesai",
  dismissed: "Ditolak / Tidak Terbukti",
};

export function formatConsentType(type: string): string {
  switch (type) {
    case "data_processing": return "Pemrosesan Identitas & Dokumen (UU PDP)";
    case "child_safeguarding_guardian_consent": return "Persetujuan Wali Atlet Anak";
    case "media_release": return "Penayangan Media & Publikasi";
    case "medical_consent": return "Pemeriksaan Medis & Darurat Laga";
    default: return type;
  }
}

export function validateSafeguardingInput(input: {
  reported_person_name: string;
  description: string;
  incident_category: string;
  urgency: string;
  victim_approx_age?: number | null;
}): { valid: boolean; error?: string } {
  if (!input.reported_person_name || input.reported_person_name.trim().length === 0) {
    return { valid: false, error: "Nama pihak yang dilaporkan wajib diisi." };
  }
  if (!input.description || input.description.trim().length < 20) {
    return { valid: false, error: "Kronologi atau deskripsi kejadian wajib minimal 20 karakter." };
  }
  if (!Object.prototype.hasOwnProperty.call(SAFEGUARDING_CATEGORIES, input.incident_category)) {
    return { valid: false, error: "Kategori insiden tidak sah." };
  }
  if (!Object.prototype.hasOwnProperty.call(SAFEGUARDING_URGENCIES, input.urgency)) {
    return { valid: false, error: "Tingkat urgensi aduan tidak sah." };
  }
  if (input.victim_approx_age !== undefined && input.victim_approx_age !== null) {
    if (!Number.isInteger(input.victim_approx_age) || input.victim_approx_age < 4 || input.victim_approx_age > 25) {
      return { valid: false, error: "Perkiraan usia atlet korban harus antara 4 hingga 25 tahun." };
    }
  }
  return { valid: true };
}

export function validateRevocationReason(reason: string): { valid: boolean; error?: string } {
  if (!reason || reason.trim().length < 8) {
    return { valid: false, error: "Alasan pencabutan persetujuan wajib diisi minimal 8 karakter." };
  }
  return { valid: true };
}