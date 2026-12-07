import { describe, expect, it } from "vitest";
import {
  MAX_LEGAL_CORRECTION_FILE_SIZE,
  legalCorrectionExtension,
  nameCorrectionNameError,
  nameCorrectionReasonError,
  validateLegalCorrectionFile,
} from "./name-correction";

describe("name correction rules", () => {
  it("validates requested name is not empty or identical", () => {
    expect(nameCorrectionNameError("  ", "Nama Lama")).toBe("Nama lengkap baru minimal 2 karakter.");
    expect(nameCorrectionNameError("Nama Lama", "Nama Lama")).toBe("Nama baru tidak boleh sama persis dengan nama saat ini.");
    expect(nameCorrectionNameError("Nama Baru", "Nama Lama")).toBeNull();
  });

  it("requires a legal reason of at least 10 characters", () => {
    expect(nameCorrectionReasonError("Akta baru")).toBe("Alasan hukum perubahan nama minimal 10 karakter.");
    expect(nameCorrectionReasonError("Perubahan nama berdasarkan Akta Pengadilan")).toBeNull();
  });

  it("allows only PDF, JPEG, and PNG legal documents up to 5 MB", () => {
    expect(validateLegalCorrectionFile(null)).toBe("Berkas bukti hukum wajib diunggah.");
    expect(validateLegalCorrectionFile(new File(["x"], "akta.gif", { type: "image/gif" }))).toBe("Gunakan berkas PDF, JPG, atau PNG.");
    expect(validateLegalCorrectionFile(new File([new Uint8Array(MAX_LEGAL_CORRECTION_FILE_SIZE + 1)], "akta.pdf", { type: "application/pdf" }))).toBe("Ukuran file maksimal 5 MB.");
    expect(validateLegalCorrectionFile(new File(["x"], "akta.pdf", { type: "application/pdf" }))).toBeNull();
  });

  it("maps legal document MIME types to safe extensions", () => {
    expect(legalCorrectionExtension(new File(["x"], "a.pdf", { type: "application/pdf" }))).toBe("pdf");
    expect(legalCorrectionExtension(new File(["x"], "a.png", { type: "image/png" }))).toBe("png");
    expect(legalCorrectionExtension(new File(["x"], "a.jpg", { type: "image/jpeg" }))).toBe("jpg");
  });
});
