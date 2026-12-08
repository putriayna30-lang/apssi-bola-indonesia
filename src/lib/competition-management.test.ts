import { describe, expect, it } from "vitest";
import { formatCompetitionFormat, formatCompetitionStatus, formatCompetitionTeamStatus, formatRosterScreeningStatus, isCoachLicenseEligible, validateCompetitionDates, validatePlayerAgeEligibility, validateRejectionReason, validateRosterJerseyNumber, validateSquadSize } from "./competition-management";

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

  it("formats roster screening status", () => {
    expect(formatRosterScreeningStatus("verified")).toBe("Lolos Screening (Sah)");
    expect(formatRosterScreeningStatus("pending")).toBe("Menunggu Screening Panitia");
  });

  it("validates roster jersey numbers strictly", () => {
    expect(validateRosterJerseyNumber(10, [1, 7, 9])).toBeNull();
    expect(validateRosterJerseyNumber(7, [1, 7, 9])).toContain("sudah digunakan");
    expect(validateRosterJerseyNumber(0, [])).toContain("antara 1 dan 99");
    expect(validateRosterJerseyNumber(100, [])).toContain("antara 1 dan 99");
  });

  it("validates squad size limits properly", () => {
    expect(validateSquadSize(12, 14, 22).isReady).toBe(false);
    expect(validateSquadSize(12, 14, 22).message).toContain("belum memenuhi syarat minimum");
    expect(validateSquadSize(18, 14, 22).isReady).toBe(true);
    expect(validateSquadSize(18, 14, 22).message).toContain("Siap screening final");
    expect(validateSquadSize(25, 14, 22).isReady).toBe(false);
    expect(validateSquadSize(25, 14, 22).message).toContain("melebihi kuota maksimal");
  });

  it("validates age eligibility against competition start date", () => {
    const resU13 = validatePlayerAgeEligibility("2013-05-10", "2026-08-01", 12, 13);
    expect(resU13.eligible).toBe(true);
    expect(resU13.age).toBe(13);
    const resOver = validatePlayerAgeEligibility("2012-01-10", "2026-08-01", 12, 13);
    expect(resOver.eligible).toBe(false);
    expect(resOver.message).toContain("melampaui batas maksimum");
    const resUnder = validatePlayerAgeEligibility("2016-01-10", "2026-08-01", 12, 13);
    expect(resUnder.eligible).toBe(false);
    expect(resUnder.message).toContain("di bawah batas minimum");
  });

  it("validates rejection reasons", () => {
    expect(validateRejectionReason("")).toContain("wajib diisi");
    expect(validateRejectionReason("abc")).toContain("minimal 5 karakter");
    expect(validateRejectionReason("Dokumen keabsahan usia SSB belum lengkap")).toBeNull();
  });
});
