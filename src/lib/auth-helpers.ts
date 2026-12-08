export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return "Email wajib diisi.";
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(trimmed)) {
    return "Format email tidak valid (contoh: nama@domain.com).";
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password || password.length < 8) {
    return "Kata sandi minimal terdiri dari 8 karakter.";
  }
  return null;
}

export function validatePasswordConfirmation(password: string, confirmation: string): string | null {
  if (password !== confirmation) {
    return "Konfirmasi kata sandi tidak cocok.";
  }
  return null;
}

export function validateFullName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length < 3) {
    return "Nama lengkap minimal 3 karakter.";
  }
  if (!/^[a-zA-Z\s'’.-]+$/.test(trimmed)) {
    return "Nama lengkap hanya boleh memuat huruf dan tanda baca standar.";
  }
  return null;
}

export function sanitizeRedirectPath(rawPath?: string | null): string {
  if (!rawPath || typeof rawPath !== "string") return "/football-id";
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return "/football-id";
  return trimmed;
}
