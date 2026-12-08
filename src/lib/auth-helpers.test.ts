import { describe, expect, it } from "vitest";
import {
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
});
