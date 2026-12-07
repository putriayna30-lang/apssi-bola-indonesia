import { describe, expect, it } from "vitest";
import {
  calculateAge,
  canApproveDuplicate,
  canEscalateApproval,
  canInvestigateDuplicate,
  canManageFootballIdStatus,
  canReviewApproval,
  isReviewAdmin,
  officialReasonError,
  rejectionReasonError,
} from "./admin-review";

describe("admin identity review authorization", () => {
  it("restricts a regional reviewer to the exact assigned city", () => {
    const roles = ["pssi_regional_admin"];

    expect(canReviewApproval(roles, "Kab. Gowa", "pssi_regional", "Kab. Gowa")).toBe(true);
    expect(canReviewApproval(roles, "Kab. Gowa", "pssi_regional", "Kab. Bone")).toBe(false);
  });

  it("lets a provincial reviewer cover every city for its institution", () => {
    const roles = ["pssi_provincial_admin"];

    expect(canReviewApproval(roles, null, "pssi_regional", "Kab. Wajo")).toBe(true);
    expect(canReviewApproval(roles, null, "apssi_regional", "Kab. Wajo")).toBe(false);
  });

  it("keeps APSSI reviewers out of PSSI approvals", () => {
    expect(
      canReviewApproval(["apssi_regional_admin"], "Kota Makassar", "pssi_regional", "Kota Makassar"),
    ).toBe(false);
    expect(isReviewAdmin(["apssi_regional_admin"])).toBe(true);
  });

  it("reserves duplicate approvals for provincial reviewers", () => {
    expect(canApproveDuplicate(["pssi_regional_admin"], "pssi_regional")).toBe(false);
    expect(canApproveDuplicate(["pssi_provincial_admin"], "pssi_regional")).toBe(true);
  });

  it("only allows regional escalation within the matching institution", () => {
    expect(canEscalateApproval(["pssi_regional_admin"], "pssi_regional")).toBe(true);
    expect(canEscalateApproval(["apssi_regional_admin"], "pssi_regional")).toBe(false);
    expect(canEscalateApproval(["pssi_provincial_admin"], "pssi_regional")).toBe(false);
  });

  it("scopes regional sanctions by institution and regency, reserving revocation for provincial admins", () => {
    const regional = ["pssi_regional_admin"];
    expect(canManageFootballIdStatus(regional, "Kab. Gowa", "suspended", "Kab. Gowa", "pssi")).toBe(true);
    expect(canManageFootballIdStatus(regional, "Kab. Gowa", "suspended", "Kab. Bone", "pssi")).toBe(false);
    expect(canManageFootballIdStatus(regional, "Kab. Gowa", "revoked", "Kab. Gowa", "pssi")).toBe(false);
    expect(canManageFootballIdStatus(regional, "Kab. Gowa", "suspended", "Kab. Gowa", "apssi")).toBe(false);
  });

  it("allows matching provincial admins to sanction any regency and revoke", () => {
    expect(canManageFootballIdStatus(["pssi_provincial_admin"], null, "revoked", "Kab. Bone", "pssi")).toBe(true);
    expect(canManageFootballIdStatus(["apssi_provincial_admin"], null, "suspended", "Kab. Bone", "apssi")).toBe(true);
    expect(canManageFootballIdStatus(["pssi_provincial_admin"], null, "suspended", "Kab. Bone", "apssi")).toBe(false);
  });

  it("reserves duplicate investigation for provincial admins of the assigned institution", () => {
    expect(canInvestigateDuplicate(["pssi_regional_admin"], "pssi_regional")).toBe(false);
    expect(canInvestigateDuplicate(["pssi_provincial_admin"], "pssi_regional")).toBe(true);
    expect(canInvestigateDuplicate(["apssi_provincial_admin"], "pssi_regional")).toBe(false);
  });

  it("requires official reasons to contain ten non-whitespace characters", () => {
    expect(officialReasonError("  Alasan resmi  ")).toBeNull();
    expect(officialReasonError(" alasan ")).toBe("Alasan resmi wajib diisi minimal 10 karakter.");
  });

  it("requires a rejection reason of at least five trimmed characters", () => {
    expect(rejectionReasonError("  kabur ")).toBeNull();
    expect(rejectionReasonError(" no ")).toBe("Alasan penolakan wajib diisi minimal 5 karakter.");
  });

  it("calculates age against the local calendar date", () => {
    expect(calculateAge("2008-12-08", new Date(2026, 11, 7))).toBe(17);
    expect(calculateAge("2008-12-07", new Date(2026, 11, 7))).toBe(18);
  });
});