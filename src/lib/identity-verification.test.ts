import { webcrypto } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  MAX_IDENTITY_FILE_SIZE,
  hashDocumentNumber,
  isOwnedIdentityPath,
  isValidBirthDate,
  localDateInputValue,
  maskDocumentNumber,
  toIdentitySubmissionArgs,
  validateIdentityFile,
} from "./identity-verification";

describe("identity verification rules", () => {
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

  it("rejects a future birth date", () => {
    expect(isValidBirthDate("2026-12-08", new Date("2026-12-07T12:00:00"))).toBe(false);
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
