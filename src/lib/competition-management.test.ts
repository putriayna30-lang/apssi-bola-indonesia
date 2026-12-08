import { describe, expect, it } from "vitest";
import { buildMatchDspPrintPayload, calculateMatchPoints, formatCompetitionFormat, formatCompetitionStatus, formatCompetitionTeamStatus, formatMatchEvent, formatMatchFormat, formatMatchStatus, formatRosterScreeningStatus, groupStandingsByGroup, isCoachLicenseEligible, validateCompetitionDates, validateMatchLineupDynamic, validatePlayerAgeEligibility, validateRejectionReason, validateRosterJerseyNumber, validateSquadSize, type LineupSubmissionItem } from "./competition-management";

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

  const createMockPlayer = (id: string, num: number, pos: "GK" | "DF" | "MF" | "FW", starter: boolean, captain = false): LineupSubmissionItem => ({ roster_id: id, jersey_number: num, position: pos, is_starter: starter, is_captain: captain });

  it("validates dynamic match lineups", () => {
    const valid5 = [createMockPlayer("p1",1,"GK",true),createMockPlayer("p2",4,"DF",true,true),createMockPlayer("p3",8,"MF",true),createMockPlayer("p4",9,"FW",true),createMockPlayer("p5",10,"FW",true),createMockPlayer("p6",12,"MF",false)];
    expect(validateMatchLineupDynamic(valid5,5,5).isValid).toBe(true);
    const invalid7 = [createMockPlayer("p1",1,"GK",true),createMockPlayer("p2",2,"DF",true,true),createMockPlayer("p3",3,"DF",true),createMockPlayer("p4",4,"MF",true),createMockPlayer("p5",5,"MF",true),createMockPlayer("p6",6,"FW",true),createMockPlayer("p7",7,"FW",false)];
    expect(validateMatchLineupDynamic(invalid7,7,5).message).toContain("Jumlah starter harus tepat 7 pemain");
  });

  it("rejects missing goalkeeper and substitute captain", () => {
    const noGk = Array.from({ length: 11 }, (_, i) => createMockPlayer(`p${i}`, i + 2, "MF", true, i === 0));
    expect(validateMatchLineupDynamic(noGk,11,7).message).toContain("tepat 1 penjaga gawang");
    const subCaptain = [createMockPlayer("p1",1,"GK",true),createMockPlayer("p2",2,"DF",true),createMockPlayer("p3",3,"MF",true),createMockPlayer("p4",4,"FW",true),createMockPlayer("p5",5,"FW",true),createMockPlayer("p6",6,"MF",false,true)];
    expect(validateMatchLineupDynamic(subCaptain,5,3).message).toContain("Kapten tidak boleh berasal");
  });

  it("maps DSP RPC payload into official print data", () => {
    const payload = {
      header: { match_id: "match-1", competition_id: "competition-1", match_number: 3, round_name: "Penyisihan", match_date: "2026-09-10T13:00:00Z", venue: "Stadion", competition_name: "Liga Pelajar", season: "2026", age_category: "U-15", match_player_count: 11, home_team_name: "Makassar FC", away_team_name: "Gowa United" },
      team: { competition_team_id: "team-1", team_name: "Makassar FC", org_name: "Makassar FA" },
      head_coach: { coach_name: "Andi Pelatih", apssi_license: "c_afc_pssi", kta_number: "KTA-001" },
      starters: [{ jersey_number: 1, player_name: "Atlet A" }],
      substitutes: [],
    };
    const result = buildMatchDspPrintPayload(payload, "team-1");
    expect(result.matchId).toBe("match-1");
    expect(result.teamName).toBe("Makassar FC");
    expect(result.competitionId).toBe("competition-1");
    expect(result.opponentName).toBe("Gowa United");
    expect(result.isHome).toBe(true);
    expect(result.formatName).toContain("11 vs 11");
    expect(result.starters).toHaveLength(1);
  });

  it("calculates match points and formats match labels", () => {
    expect(calculateMatchPoints(3,1)).toEqual({homePoints:3,awayPoints:0});
    expect(calculateMatchPoints(0,2)).toEqual({homePoints:0,awayPoints:3});
    expect(calculateMatchPoints(2,2)).toEqual({homePoints:1,awayPoints:1});
    expect(formatMatchStatus("completed")).toBe("Selesai");
    expect(formatMatchStatus("in_progress")).toBe("Sedang Berlangsung");
    expect(formatMatchFormat(7)).toContain("7 vs 7");
    expect(formatMatchFormat(11)).toContain("11 vs 11");
  });

  it("translates match event types and groups standings", () => {
    expect(formatMatchEvent("goal")).toBe("Gol Lapangan");
    expect(formatMatchEvent("penalty_goal")).toBe("Gol Penalti");
    expect(formatMatchEvent("yellow_card")).toBe("Kartu Kuning");
    expect(formatMatchEvent("red_card")).toBe("Kartu Merah");
    expect(formatMatchEvent(null)).toBe("Peristiwa");

    const grouped = groupStandingsByGroup([
      { team_name: "SSB Hasanuddin", group_name: "A", points: 6 },
      { team_name: "SSB Syekh Yusuf", group_name: "A", points: 3 },
      { team_name: "Akademi PSM", group_name: "B", points: 6 },
      { team_name: "SSB Bintang Muda", group_name: null, points: 1 },
    ]);
    expect(grouped["Grup A"]).toHaveLength(2);
    expect(grouped["Grup B"]).toHaveLength(1);
    expect(grouped["Klasemen Umum"]).toHaveLength(1);
  });

  it("validates rejection reasons", () => {
    expect(validateRejectionReason("")).toContain("wajib diisi");
    expect(validateRejectionReason("abc")).toContain("minimal 5 karakter");
    expect(validateRejectionReason("Dokumen keabsahan usia SSB belum lengkap")).toBeNull();
  });
});
