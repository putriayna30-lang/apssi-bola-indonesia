export type PlayerPosition = "GK" | "DF" | "MF" | "FW";

export interface AgeCategory {
  code: string;
  min_age: number | null;
  max_age: number | null;
  gender: "male" | "female" | "all";
}

export function calculateAge(birthDate: string, onDate = new Date()): number {
  const birth = new Date(`${birthDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return -1;
  let age = onDate.getFullYear() - birth.getFullYear();
  const beforeBirthday = onDate.getMonth() < birth.getMonth()
    || (onDate.getMonth() === birth.getMonth() && onDate.getDate() < birth.getDate());
  if (beforeBirthday) age -= 1;
  return age;
}

export function isPlayerEligibleForCategory(birthDate: string, category: AgeCategory, onDate = new Date()): boolean {
  const age = calculateAge(birthDate, onDate);
  if (age < 0) return false;
  if (category.min_age !== null && age < category.min_age) return false;
  if (category.max_age !== null && age > category.max_age) return false;
  return true;
}

export function validateJerseyNumber(num: number | null): string | null {
  if (num === null) return null;
  if (!Number.isInteger(num) || num < 1 || num > 99) {
    return "Nomor punggung harus berupa angka bulat antara 1 sampai 99.";
  }
  return null;
}

export function validateTeamName(name: string): string | null {
  return name.trim().length >= 3 ? null : "Nama tim minimal 3 karakter.";
}

export function canReleaseRegistration(status: string): boolean {
  return status === "approved";
}

export function maskMinorName(fullName: string): string {
  return fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => `${part[0]?.toLocaleUpperCase("id-ID") ?? ""}.`)
    .join(" ");
}

export function canApproveRegistration({ isMinor, guardianVerified }: { isMinor: boolean; guardianVerified: boolean }): boolean {
  return !isMinor || guardianVerified;
}

export function validateRejectionReason(text: string): string | null {
  return text.trim().length >= 10 ? null : "Alasan penolakan wajib minimal 10 karakter.";
}

export function validatePlayerPosition(position: string): string | null {
  return (["GK", "DF", "MF", "FW"] as readonly string[]).includes(position)
    ? null
    : "Posisi pemain harus salah satu dari GK, DF, MF, atau FW.";
}
