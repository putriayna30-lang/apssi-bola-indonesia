import { describe, expect, it } from "vitest";
import {
  canAssignHeadCoach,
  formatCoachLicenseLabel,
  validateCertificateNumber,
  validateCoachingExperience,
  validateLicenseDates,
  validateCareerYear,
} from "./coach-management";

describe("coach-management", () => {
  it("formatCoachLicenseLabel memformat label lisensi kepelatihan dengan benar", () => {
    expect(formatCoachLicenseLabel("d_national")).toBe("Lisensi D Nasional (Grassroots)");
    expect(formatCoachLicenseLabel("c_afc_pssi")).toBe("Lisensi C AFC / PSSI");
    expect(formatCoachLicenseLabel(null)).toBe("Belum Ada Lisensi");
  });

  it("validateCertificateNumber memvalidasi panjang nomor sertifikat", () => {
    expect(validateCertificateNumber("")).toBe("Nomor sertifikat lisensi wajib diisi.");
    expect(validateCertificateNumber("12")).toBe("Nomor sertifikat minimal 4 karakter.");
    expect(validateCertificateNumber("AFC-C-2024-9981")).toBeNull();
  });

  it("validateCoachingExperience menolak angka negatif dan batas ekstrem", () => {
    expect(validateCoachingExperience(-1)).toBe("Pengalaman melatih tidak valid.");
    expect(validateCoachingExperience(65)).toBe("Pengalaman melatih maksimal 60 tahun.");
    expect(validateCoachingExperience(8)).toBeNull();
  });

  it("validateLicenseDates menolak tanggal masa depan atau tanggal kadaluarsa sebelum terbit", () => {
    expect(validateLicenseDates("")).toBe("Tanggal penerbitan lisensi wajib diisi.");
    expect(validateLicenseDates("2099-01-01")).toBe("Tanggal penerbitan tidak boleh di masa depan.");
    expect(validateLicenseDates("2024-01-01", "2023-01-01")).toBe("Tanggal kadaluarsa harus setelah tanggal penerbitan.");
    expect(validateLicenseDates("2024-01-01", "2027-01-01")).toBeNull();
  });

  it("validateCareerYear memvalidasi rentang tahun karir melatih", () => {
    expect(validateCareerYear(1960)).toBe("Tahun mulai karir tidak valid.");
    expect(validateCareerYear(2020, 2018)).toBe("Tahun selesai harus sama atau setelah tahun mulai.");
    expect(validateCareerYear(2021, 2024)).toBeNull();
    expect(validateCareerYear(2023, null)).toBeNull();
  });

  it("canAssignHeadCoach memverifikasi standar lisensi minimal per kategori umur", () => {
    expect(canAssignHeadCoach("d_national", "U12")).toBe(true);
    expect(canAssignHeadCoach("d_national", "U17")).toBe(false);
    expect(canAssignHeadCoach("c_afc_pssi", "U17")).toBe(true);
    expect(canAssignHeadCoach("b_afc_pssi", "SENIOR")).toBe(true);
  });
});
