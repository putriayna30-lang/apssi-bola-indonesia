export const MAX_LEGAL_CORRECTION_FILE_SIZE = 5 * 1024 * 1024;

export function nameCorrectionNameError(requestedName: string, currentName: string): string | null {
  const nextName = requestedName.trim();
  if (nextName.length < 2) return "Nama lengkap baru minimal 2 karakter.";
  if (nextName.length > 100) return "Nama lengkap baru maksimal 100 karakter.";
  if (nextName === currentName.trim()) return "Nama baru tidak boleh sama persis dengan nama saat ini.";
  return null;
}

export function nameCorrectionReasonError(reason: string): string | null {
  return reason.trim().length >= 10 ? null : "Alasan hukum perubahan nama minimal 10 karakter.";
}

export function validateLegalCorrectionFile(file: File | null): string | null {
  if (!file) return "Berkas bukti hukum wajib diunggah.";
  if (file.size > MAX_LEGAL_CORRECTION_FILE_SIZE) return "Ukuran file maksimal 5 MB.";
  if (!["application/pdf", "image/jpeg", "image/png"].includes(file.type)) {
    return "Gunakan berkas PDF, JPG, atau PNG.";
  }
  return null;
}

export function legalCorrectionExtension(file: File): string {
  if (file.type === "application/pdf") return "pdf";
  if (file.type === "image/png") return "png";
  return "jpg";
}
