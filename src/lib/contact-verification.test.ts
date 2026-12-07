import { describe, expect, it } from "vitest";
import { normalizeIndonesianPhone, validateIndonesianPhone, validateOtpCode } from "./contact-verification";

describe("contact verification", () => {
  it("normalizes Indonesian phone variations", () => {
    expect(normalizeIndonesianPhone("081234567890")).toBe("+6281234567890");
    expect(normalizeIndonesianPhone("6281234567890")).toBe("+6281234567890");
    expect(normalizeIndonesianPhone("+6281234567890")).toBe("+6281234567890");
  });

  it("rejects invalid Indonesian phone formats", () => {
    expect(validateIndonesianPhone("0812abc")).not.toBeNull();
    expect(validateIndonesianPhone("0812")).not.toBeNull();
    expect(validateIndonesianPhone("+62081234567890")).not.toBeNull();
  });

  it("accepts valid Indonesian phone formats", () => {
    expect(validateIndonesianPhone("081234567890")).toBeNull();
    expect(validateIndonesianPhone("6281234567890")).toBeNull();
  });

  it("requires exactly six numeric OTP digits", () => {
    expect(validateOtpCode("12345")).not.toBeNull();
    expect(validateOtpCode("12345a")).not.toBeNull();
    expect(validateOtpCode("123456")).toBeNull();
  });
});
