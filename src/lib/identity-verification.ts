export const MAX_IDENTITY_FILE_SIZE = 5 * 1024 * 1024;

export const IDENTITY_DOCUMENT_TYPES = [
  "ktp",
  "kia",
  "kartu_keluarga",
  "akte_kelahiran",
  "paspor",
] as const;

export type IdentityDocumentType = (typeof IDENTITY_DOCUMENT_TYPES)[number];
export type IdentityFileKind = "document" | "selfie";

const DOCUMENT_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "application/pdf": "pdf",
};

export function validateIdentityFile(file: File | null, kind: IdentityFileKind): string | null {
  if (!file) return kind === "document" ? "Dokumen identitas wajib diunggah." : null;
  if (file.size > MAX_IDENTITY_FILE_SIZE) return "Ukuran file maksimal 5 MB.";

  const allowedTypes =
    kind === "document" ? Object.keys(DOCUMENT_EXTENSIONS) : ["image/jpeg", "image/png"];

  if (!allowedTypes.includes(file.type)) {
    return kind === "document"
      ? "Gunakan dokumen JPEG, PNG, atau PDF."
      : "Swafoto harus berupa gambar JPEG atau PNG.";
  }

  return null;
}

export function getIdentityFileExtension(mimeType: string): string | null {
  return DOCUMENT_EXTENSIONS[mimeType] ?? null;
}

export function isValidBirthDate(value: string, now = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return false;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return date <= today;
}

export function localDateInputValue(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function validateIdentityDetails(input: {
  fullName: string;
  birthDate: string;
  cityId: string;
}): Partial<Record<"fullName" | "birthDate" | "cityId", string>> {
  const errors: Partial<Record<"fullName" | "birthDate" | "cityId", string>> = {};
  const normalizedName = input.fullName.trim().replace(/\s+/g, " ");
  const letters = normalizedName.replace(/[^\p{L}\p{M}]/gu, "");

  if (
    normalizedName.length < 2 ||
    normalizedName.length > 100 ||
    letters.length < 2 ||
    !/^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u.test(normalizedName)
  ) {
    errors.fullName = "Masukkan nama lengkap yang valid.";
  }
  if (!input.birthDate) errors.birthDate = "Tanggal lahir wajib diisi.";
  else if (!isValidBirthDate(input.birthDate))
    errors.birthDate = "Tanggal lahir tidak boleh di masa depan.";
  if (!input.cityId) errors.cityId = "Pilih kabupaten/kota.";

  return errors;
}

export function normalizeDocumentNumber(value: string): string {
  return value
    .normalize("NFKC")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

export async function hashDocumentNumber(
  value: string,
  cryptoApi: Crypto = globalThis.crypto,
): Promise<string | null> {
  const normalized = normalizeDocumentNumber(value);
  if (!normalized) return null;

  const digest = await cryptoApi.subtle.digest("SHA-256", new TextEncoder().encode(normalized));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function maskDocumentNumber(value: string): string {
  const normalized = normalizeDocumentNumber(value);
  if (!normalized) return "Tidak diisi";
  return `•••• ${normalized.slice(-4)}`;
}

export function isOwnedIdentityPath(path: string, userId: string): boolean {
  return path.startsWith(`${userId}/`) && path.length > userId.length + 1;
}

export interface IdentitySubmissionInput {
  documentType: IdentityDocumentType;
  documentNumberHash: string | null;
  documentFilePath: string;
  selfieFilePath: string | null;
  fullName: string;
  birthDate: string;
  cityId: string;
}

export function toIdentitySubmissionArgs(input: IdentitySubmissionInput) {
  return {
    _document_type: input.documentType,
    _document_number_hash: input.documentNumberHash,
    _document_file_path: input.documentFilePath,
    _selfie_file_path: input.selfieFilePath,
    _full_name: input.fullName.trim().replace(/\s+/g, " "),
    _birth_date: input.birthDate,
    _city_id: input.cityId,
  };
}
