import { describe, expect, it } from "vitest";
import { formatCompetitionFormat, formatCompetitionStatus, formatCompetitionTeamStatus, isCoachLicenseEligible, validateCompetitionDates, validateRejectionReason } from "./competition-management";

describe("competition-management helper unit tests", () => {
  it("formats labels correctly", () => {
    expect(formatCompetitionFormat("group_and_knockout")).toBe("Fase Grup & Gugur");
    expect(formatCompetitionStatus("registration_open")).toBe("Pendaftaran Dibuka");
    expect(formatCompetitionTeamStatus("approved")).toBe("Diterima / Lolos Screening");
  });

  it("validates competition dates properly", () => {
    expect(validateCompetitionDates("2026-08-01", "2026-08-15", "2026-08-20", "2026-08-30")).toBeNull();
    expect(validateCompetitionDates("2026-08-15", "2026-08-01", "2026-08-20")).toContain("tidak boleh sebelum");
    expect(validateCompetitionDates("2026-08-01", "2026-08-15", "2026-08-10")).toContain("setelah batas akhir pendaftaran");
    expect(validateCompetitionDates("2026-08-01", "2026-08-15", "2026-08-20", "2026-08-18")).toContain("tidak boleh sebelum tanggal mulai");
  });

  it("checks coach license eligibility", () => {
    expect(isCoachLicenseEligible("d_national", null).eligible).toBe(true);
    expect(isCoachLicenseEligible("d_national", "d_national").eligible).toBe(true);
    expect(isCoachLicenseEligible("c_afc_pssi", "d_national").eligible).toBe(true);
    const result = isCoachLicenseEligible("d_national", "c_afc_pssi");
    expect(result.eligible).toBe(false);
    expect(result.message).toContain("di bawah syarat minimum");
    expect(isCoachLicenseEligible(null, "d_national").eligible).toBe(false);
  });

  it("validates rejection reasons", () => {
    expect(validateRejectionReason("")).toContain("wajib diisi");
    expect(validateRejectionReason("abc")).toContain("minimal 5 karakter");
    expect(validateRejectionReason("Dokumen keabsahan usia SSB belum lengkap")).toBeNull();
  });
});
