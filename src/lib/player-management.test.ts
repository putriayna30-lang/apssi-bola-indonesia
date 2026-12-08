import { describe, expect, it } from "vitest";
import {
  canApproveRegistration,
  canReleaseRegistration,
  isPlayerEligibleForCategory,
  maskMinorName,
  validateJerseyNumber,
  validatePlayerPosition,
  validateRejectionReason,
  validateTeamName,
} from "./player-management";

const today = new Date("2026-12-07T12:00:00");

describe("player management rules", () => {
  it("evaluates U-10 eligibility by exact birth-date age", () => {
    expect(isPlayerEligibleForCategory("2016-12-07", { code: "U10", min_age: 7, max_age: 10, gender: "all" }, today)).toBe(true);
    expect(isPlayerEligibleForCategory("2016-12-08", { code: "U10", min_age: 7, max_age: 10, gender: "all" }, today)).toBe(true);
    expect(isPlayerEligibleForCategory("2015-12-06", { code: "U10", min_age: 7, max_age: 10, gender: "all" }, today)).toBe(false);
  });

  it("evaluates U-12 and U-15 category boundaries", () => {
    expect(isPlayerEligibleForCategory("2014-06-01", { code: "U12", min_age: 10, max_age: 12, gender: "all" }, today)).toBe(true);
    expect(isPlayerEligibleForCategory("2013-12-07", { code: "U12", min_age: 10, max_age: 12, gender: "all" }, today)).toBe(false);
    expect(isPlayerEligibleForCategory("2011-12-07", { code: "U15", min_age: 13, max_age: 15, gender: "male" }, today)).toBe(true);
  });

  it("validates jersey numbers 1 through 99", () => {
    expect(validateJerseyNumber(null)).toBeNull();
    expect(validateJerseyNumber(1)).toBeNull();
    expect(validateJerseyNumber(99)).toBeNull();
    expect(validateJerseyNumber(0)).not.toBeNull();
    expect(validateJerseyNumber(100)).not.toBeNull();
  });

  it("accepts only official player positions", () => {
    expect(validatePlayerPosition("GK")).toBeNull();
    expect(validatePlayerPosition("DF")).toBeNull();
    expect(validatePlayerPosition("MF")).toBeNull();
    expect(validatePlayerPosition("FW")).toBeNull();
    expect(validatePlayerPosition("CB")).not.toBeNull();
  });

  it("masks minor names to initials", () => {
    expect(maskMinorName("Andi Rahman")).toBe("A. R.");
    expect(maskMinorName("  Siti   Nur Aisyah ")).toBe("S. N. A.");
  });

  it("prevents approving a minor without verified guardian", () => {
    expect(canApproveRegistration({ isMinor: true, guardianVerified: false })).toBe(false);
    expect(canApproveRegistration({ isMinor: true, guardianVerified: true })).toBe(true);
    expect(canApproveRegistration({ isMinor: false, guardianVerified: false })).toBe(true);
  });

  it("requires a rejection reason of at least ten trimmed characters", () => {
    expect(validateRejectionReason(" terlalu ")).not.toBeNull();
    expect(validateRejectionReason("Dokumen kurang jelas")).toBeNull();
  });

  it("validates new team names after trimming whitespace", () => {
    expect(validateTeamName(" U13 ")).toBeNull();
    expect(validateTeamName("  ")).not.toBeNull();
    expect(validateTeamName("AB")).not.toBeNull();
  });

  it("allows releasing approved registrations only", () => {
    expect(canReleaseRegistration("approved")).toBe(true);
    expect(canReleaseRegistration("pending")).toBe(false);
    expect(canReleaseRegistration("released")).toBe(false);
  });
});
