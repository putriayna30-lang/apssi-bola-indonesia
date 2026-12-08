import { webcrypto } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  MAX_IDENTITY_FILE_SIZE,
  buildGuardianConsentMetadata,
  calculateAge,
  CHILD_SAFEGUARDING_TERMS_VERSION,
  isMinorAge,
  hashDocumentNumber,
  isIdentityProfileLocked,
  isOwnedIdentityPath,
  isValidBirthDate,
  localDateInputValue,
  maskDocumentNumber,
  profileNameChangeError,
  PROFILE_NAME_LOCK_ERROR,
  toIdentitySubmissionArgs,
  validateGuardianDetails,
  validateIdentityFile,
} from "./identity-verification";

describe("identity verification rules", () => {
  it("classifies a person one day under 18 as a minor and an 18-year-old as an adult", () => {
    const today = new Date(2026, 11, 7);
    expect(calculateAge("2008-12-08", today)).toBe(17);
    expect(isMinorAge("2008-12-08", today)).toBe(true);
    expect(calculateAge("2008-12-07", today)).toBe(18);
    expect(isMinorAge("2008-12-07", today)).toBe(false);
  });

  it("rejects a minor submission when guardian details or consent are missing", () => {
    expect(validateGuardianDetails({ name: "", relationship: "", phone: "08", consentGranted: false })).toEqual({
      name: "Nama wali wajib diisi minimal 2 karakter.",
      relationship: "Pilih hubungan keluarga yang valid.",
      phone: "Masukkan nomor telepon wali yang valid, termasuk kode negara bila diperlukan.",
      consentGranted: "Persetujuan wali wajib diberikan untuk pemohon di bawah 18 tahun.",
    });
  });

  it("accepts a complete guardian payload and records consent terms and relationship", () => {
    const guardian = { name: "  Nama   Wali ", relationship: "mother" as const, phone: "+628123456789", consentGranted: true };
    expect(validateGuardianDetails(guardian)).toEqual({});
    expect(
      toIdentitySubmissionArgs({
        documentType: "kia",
        documentNumberHash: "a".repeat(64),
        documentFilePath: "user-a/child-document.pdf",
        selfieFilePath: null,
        fullName: "Atlet Anak",
        birthDate: "2012-01-01",
        cityId: "Kota Makassar",
        guardianName: guardian.name,
        guardianRelationship: guardian.relationship,
        guardianPhone: guardian.phone,
        guardianDocumentFilePath: "user-a/guardian-document.pdf",
        guardianConsentGranted: guardian.consentGranted,
      }),
    ).toMatchObject({
      _guardian_name: "Nama Wali",
      _guardian_relationship: "mother",
      _guardian_phone: "+628123456789",
      _guardian_document_file_path: "user-a/guardian-document.pdf",
      _guardian_consent_granted: true,
    });
    expect(
      buildGuardianConsentMetadata({ ...guardian, relationship: "mother" }),
    ).toMatchObject({ relationship: "mother", terms_version: CHILD_SAFEGUARDING_TERMS_VERSION });
  });

  it("requires a family relationship document and rejects guardian files over 5 MB", () => {
    expect(validateIdentityFile(null, "guardian_document")).toBe("Dokumen bukti perwalian wajib diunggah.");
    const oversized = new File([new Uint8Array(MAX_IDENTITY_FILE_SIZE + 1)], "family-card.pdf", {
      type: "application/pdf",
    });
    expect(validateIdentityFile(oversized, "guardian_document")).toBe("Ukuran file maksimal 5 MB.");
  });

  it("locks legal profile names after verification or Football ID activation", () => {
    expect(isIdentityProfileLocked({ verificationStatus: "verified", footballIdStatus: "pending" })).toBe(true);
    expect(isIdentityProfileLocked({ verificationStatus: "under_review", footballIdStatus: "active" })).toBe(true);
    expect(isIdentityProfileLocked({ verificationStatus: "under_review", footballIdStatus: "pending" })).toBe(false);
  });

  it("rejects a name change for an identity-locked profile", () => {
    expect(profileNameChangeError({ currentName: "Nama Resmi", nextName: "Nama Baru", locked: true })).toBe(
      PROFILE_NAME_LOCK_ERROR,
    );
    expect(profileNameChangeError({ currentName: "Nama Resmi", nextName: "Nama Resmi", locked: true })).toBeNull();
  });

  it("rejects files larger than 5 MB", () => {
    const oversized = new File([new Uint8Array(MAX_IDENTITY_FILE_SIZE + 1)], "identity.jpg", {
      type: "image/jpeg",
    });
    expect(validateIdentityFile(oversized, "document")).toBe("Ukuran file maksimal 5 MB.");
  });

  it("rejects document MIME types outside JPEG, PNG, and PDF", () => {
    const file = new File(["data"], "identity.gif", { type: "image/gif" });
    expect(validateIdentityFile(file, "document")).toBe("Gunakan dokumen JPEG, PNG, atau PDF.");
  });

  it("rejects PDF files for selfies", () => {
    const file = new File(["data"], "selfie.pdf", { type: "application/pdf" });
    expect(validateIdentityFile(file, "selfie")).toBe("Swafoto harus berupa gambar JPEG atau PNG.");
  });

  it("accepts past birth dates regardless of local time and timezone offsets", () => {
    expect(isValidBirthDate("2010-05-15", new Date("2026-12-08T12:00:00"))).toBe(true);
    expect(isValidBirthDate("2000-01-01", new Date("2026-12-08T00:00:00"))).toBe(true);
    expect(isValidBirthDate("2016-02-29", new Date("2026-12-08T12:00:00"))).toBe(true);
  });

  it("rejects invalid calendar dates or future dates", () => {
    expect(isValidBirthDate("2021-02-29", new Date("2026-12-08T12:00:00"))).toBe(false);
    expect(isValidBirthDate("2029-01-01", new Date("2026-12-08T12:00:00"))).toBe(false);
  });

  it("formats the date input limit using the local calendar date", () => {
    expect(localDateInputValue(new Date(2026, 11, 7))).toBe("2026-12-07");
  });

  it("hashes normalized document numbers consistently without returning plaintext", async () => {
    const first = await hashDocumentNumber("  1234-5678 ", webcrypto as unknown as Crypto);
    const second = await hashDocumentNumber("12345678", webcrypto as unknown as Crypto);

    expect(first).toBe(second);
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(first).not.toContain("12345678");
    expect(maskDocumentNumber("1234-5678")).toBe("•••• 5678");
  });

  it("rejects paths belonging to a different user", () => {
    expect(isOwnedIdentityPath("user-a/document.pdf", "user-a")).toBe(true);
    expect(isOwnedIdentityPath("user-b/document.pdf", "user-a")).toBe(false);
    expect(isOwnedIdentityPath("user-a", "user-a")).toBe(false);
  });

  it("does not allow clients to pass status or owner-controlled fields to the RPC", () => {
    const args = toIdentitySubmissionArgs({
      documentType: "ktp",
      documentNumberHash: "a".repeat(64),
      documentFilePath: "user-a/document.pdf",
      selfieFilePath: null,
      fullName: "  Nama   Lengkap ",
      birthDate: "2000-01-01",
      cityId: "Kota Makassar",
    });

    expect(args).not.toHaveProperty("status");
    expect(args).not.toHaveProperty("_status");
    expect(args).not.toHaveProperty("user_id");
    expect(args).not.toHaveProperty("verified_by");
    expect(args).not.toHaveProperty("verified_at");
    expect(args).not.toHaveProperty("_document_number");
    expect(args._full_name).toBe("Nama Lengkap");
  });
});
