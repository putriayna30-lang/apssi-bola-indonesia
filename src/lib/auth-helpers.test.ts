import { describe, expect, it } from "vitest";
import {
  determinePostLoginRoute,
  sanitizeRedirectPath,
  validateEmail,
  validateFullName,
  validatePassword,
  validatePasswordConfirmation,
} from "./auth-helpers";

describe("auth-helpers unit test suite", () => {
  it("validates email correctly", () => {
    expect(validateEmail("")).toBe("Email wajib diisi.");
    expect(validateEmail("invalid-email")).toContain("Format email tidak valid");
    expect(validateEmail("user@pssi-sulsel.id")).toBeNull();
  });

  it("validates password length", () => {
    expect(validatePassword("123")).toContain("minimal terdiri dari 8");
    expect(validatePassword("SecretPass123")).toBeNull();
  });

  it("checks password confirmation", () => {
    expect(validatePasswordConfirmation("Pass1234", "Pass5678")).toBe("Konfirmasi kata sandi tidak cocok.");
    expect(validatePasswordConfirmation("Pass1234", "Pass1234")).toBeNull();
  });

  it("validates full name format", () => {
    expect(validateFullName("A")).toContain("minimal 3 karakter");
    expect(validateFullName("Budi123")).toContain("hanya boleh memuat huruf");
    expect(validateFullName("Andi M. Syahrul")).toBeNull();
  });

  it("sanitizes redirect paths against open redirect vulnerabilities", () => {
    expect(sanitizeRedirectPath("")).toBe("/football-id");
    expect(sanitizeRedirectPath(null)).toBe("/football-id");
    expect(sanitizeRedirectPath("https://malicious.com")).toBe("/football-id");
    expect(sanitizeRedirectPath("//malicious.com")).toBe("/football-id");
    expect(sanitizeRedirectPath("/klub/ssb-makassar")).toBe("/klub/ssb-makassar");
    expect(sanitizeRedirectPath("/kompetisi?matchId=abc")).toBe("/kompetisi?matchId=abc");
  });

  it("prioritizes explicit valid redirect over default roles", () => {
    expect(
      determinePostLoginRoute({
        roles: ["player"],
        explicitRedirect: "/kompetisi?id=turnamen-u15",
      }),
    ).toBe("/kompetisi?id=turnamen-u15");
  });

  it("routes administrators to /admin", () => {
    for (const role of [
      "platform_super_admin",
      "platform_security_admin",
      "auditor_readonly",
      "pssi_provincial_admin",
      "pssi_regional_admin",
      "apssi_provincial_admin",
      "apssi_regional_admin",
    ]) {
      expect(determinePostLoginRoute({ roles: [role] })).toBe("/admin");
    }
  });

  it("routes club managers and active club members to /klub", () => {
    expect(determinePostLoginRoute({ roles: ["club_manager"] })).toBe("/klub");
    expect(
      determinePostLoginRoute({
        roles: ["player"],
        memberships: [{ status: "active", organizations: { kind: "club" } }],
      }),
    ).toBe("/klub");
  });

  it("routes tournament EO managers to /admin/kompetisi", () => {
    expect(determinePostLoginRoute({ roles: ["eo_manager"] })).toBe("/admin/kompetisi");
    expect(determinePostLoginRoute({
      roles: ["player"],
      memberships: [{ status: "active", organizations: { kind: "eo" } }],
    })).toBe("/admin/kompetisi");
  });

  it("routes referees to /profil", () => {
    expect(determinePostLoginRoute({ roles: ["referee"] })).toBe("/profil");
  });

  it("routes coaches and parents to /profil", () => {
    expect(determinePostLoginRoute({ roles: ["coach"] })).toBe("/profil");
    expect(determinePostLoginRoute({ roles: ["parent"] })).toBe("/profil");
  });

  it("routes users without roles to persona onboarding", () => {
    expect(determinePostLoginRoute({ roles: [] })).toBe("/football-id");
    expect(determinePostLoginRoute({ roles: null })).toBe("/football-id");
    expect(determinePostLoginRoute({ roles: ["player"], explicitRedirect: "/football-id" })).toBe(
      "/football-id",
    );
  });
});
