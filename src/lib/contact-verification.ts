export function normalizeIndonesianPhone(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/[^0-9]/g, "");
  if (!digits) return "";
  if (trimmed.startsWith("+62") || trimmed.startsWith("62")) {
    const nationalDigits = digits.startsWith("62") ? digits.slice(2) : digits;
    if (nationalDigits.startsWith("0")) return "";
    return `+62${nationalDigits}`;
  }
  if (trimmed.startsWith("08") || digits.startsWith("08")) {
    return `+62${digits.slice(1)}`;
  }
  return trimmed;
}

export function validateIndonesianPhone(phone: string): string | null {
  const normalized = normalizeIndonesianPhone(phone);
  if (!/^\+62[0-9]{8,12}$/.test(normalized)) {
    return "Gunakan nomor telepon Indonesia yang valid, misalnya 081234567890.";
  }
  return null;
}

export function validateOtpCode(code: string): string | null {
  return /^\d{6}$/.test(code.trim()) ? null : "Kode OTP harus tepat 6 digit angka.";
}
