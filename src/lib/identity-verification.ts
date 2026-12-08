export const MAX_IDENTITY_FILE_SIZE = 5 * 1024 * 1024;

export const IDENTITY_DOCUMENT_TYPES = [
  "ktp",
  "kia",
  "kartu_keluarga",
  "akte_kelahiran",
  "paspor",
] as const;

export type IdentityDocumentType = (typeof IDENTITY_DOCUMENT_TYPES)[number];
export const GUARDIAN_RELATIONSHIPS = ["father", "mother", "legal_guardian"] as const;
export type GuardianRelationship = (typeof GUARDIAN_RELATIONSHIPS)[number];
export type IdentityFileKind = "document" | "selfie" | "guardian_document";

export const CHILD_SAFEGUARDING_TERMS_VERSION = "v1.0";
export const CHILD_SAFEGUARDING_TERMS = "APSSI-BolaID Child Protection & Privacy Policy v1.0";
export const CHILD_SAFEGUARDING_CONSENT_CLAUSE =
  "Saya selaku Orang Tua / Wali Sah dari atlet menyatakan bahwa data yang diunggah adalah benar, dan memberikan persetujuan kepada PSSI / APSSI untuk memproses data identitas demi kepentingan penerbitan Football ID, verifikasi kompetisi resmi, serta perlindungan hak atlet sesuai ketentuan UU Perlindungan Anak dan regulasi olahraga yang berlaku.";

export const PROFILE_NAME_LOCK_ERROR =
  "Nama profil telah diverifikasi dan dikunci sesuai dokumen resmi. Perubahan nama hanya dapat diajukan melalui prosedur koreksi administrasi.";

export function isIdentityProfileLocked(input: {
  verificationStatus: string | null | undefined;
  footballIdStatus: string | null | undefined;
}): boolean {
  return input.verificationStatus === "verified" || input.footballIdStatus === "active";
}

export function profileNameChangeError(input: {
  currentName: string;
  nextName: string;
  locked: boolean;
}): string | null {
  return input.locked && input.currentName !== input.nextName ? PROFILE_NAME_LOCK_ERROR : null;
}

export function calculateAge(birthDate: string, today = new Date()): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return Number.NaN;
  const year = Number(birthDate.slice(0, 4));
  const month = Number(birthDate.slice(5, 7));
  const day = Number(birthDate.slice(8, 10));
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return Number.NaN;
  let age = today.getFullYear() - date.getFullYear();
  if (
    today.getMonth() < date.getMonth() ||
    (today.getMonth() === date.getMonth() && today.getDate() < date.getDate())
  ) {
    age -= 1;
  }
  return age;
}

export function isMinorAge(birthDate: string, today = new Date()): boolean {
  return calculateAge(birthDate, today) < 18;
}

export interface GuardianDetailsInput {
  name: string;
  relationship: string;
  phone: string;
  consentGranted: boolean;
}

export function validateGuardianDetails(input: GuardianDetailsInput): Partial<Record<keyof GuardianDetailsInput, string>> {
  const errors: Partial<Record<keyof GuardianDetailsInput, string>> = {};
  const normalizedName = input.name.trim().replace(/\s+/g, " ");
  if (normalizedName.length < 2 || normalizedName.length > 100) {
    errors.name = "Nama wali wajib diisi minimal 2 karakter.";
  }
  if (!GUARDIAN_RELATIONSHIPS.includes(input.relationship as GuardianRelationship)) {
    errors.relationship = "Pilih hubungan keluarga yang valid.";
  }
  if (!/^\+?[0-9]{9,15}$/.test(input.phone.trim())) {
    errors.phone = "Masukkan nomor telepon wali yang valid, termasuk kode negara bila diperlukan.";
  }
  if (!input.consentGranted) {
    errors.consentGranted = "Persetujuan wali wajib diberikan untuk pemohon di bawah 18 tahun.";
  }
  return errors;
}

export function buildGuardianConsentMetadata(input: {
  name: string;
  phone: string;
  relationship: GuardianRelationship;
}) {
  return {
    guardian_name: input.name.trim().replace(/\s+/g, " "),
    guardian_phone: input.phone.trim(),
    relationship: input.relationship,
    terms: CHILD_SAFEGUARDING_TERMS,
    terms_version: CHILD_SAFEGUARDING_TERMS_VERSION,
    data_access_summary: "Data identitas anak hanya diakses untuk verifikasi, penerbitan Football ID, kompetisi resmi, dan perlindungan atlet oleh petugas berwenang.",
  };
}

const DOCUMENT_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "application/pdf": "pdf",
};

export function validateIdentityFile(file: File | null, kind: IdentityFileKind): string | null {
  if (!file) {
    if (kind === "selfie") return null;
    return kind === "guardian_document"
      ? "Dokumen bukti perwalian wajib diunggah."
      : "Dokumen identitas wajib diunggah.";
  }
  if (file.size > MAX_IDENTITY_FILE_SIZE) return "Ukuran file maksimal 5 MB.";

  const allowedTypes = kind === "selfie" ? ["image/jpeg", "image/png"] : Object.keys(DOCUMENT_EXTENSIONS);

  if (!allowedTypes.includes(file.type)) {
    if (kind === "selfie") return "Swafoto harus berupa gambar JPEG atau PNG.";
    return kind === "guardian_document"
      ? "Gunakan bukti perwalian JPEG, PNG, atau PDF."
      : "Gunakan dokumen JPEG, PNG, atau PDF.";
  }

  return null;
}

export function getIdentityFileExtension(mimeType: string): string | null {
  return DOCUMENT_EXTENSIONS[mimeType] ?? null;
}

export function isValidBirthDate(value: string, now = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const date = new Date(year, month - 1, day);

  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return false;
  }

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
  guardianName?: string | null;
  guardianRelationship?: GuardianRelationship | null;
  guardianPhone?: string | null;
  guardianDocumentFilePath?: string | null;
  guardianConsentGranted?: boolean;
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
    _guardian_name: input.guardianName?.trim().replace(/\s+/g, " ") || null,
    _guardian_relationship: input.guardianRelationship || null,
    _guardian_phone: input.guardianPhone?.trim() || null,
    _guardian_document_file_path: input.guardianDocumentFilePath || null,
    _guardian_consent_granted: input.guardianConsentGranted ?? false,
  };
}
