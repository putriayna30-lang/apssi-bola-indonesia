export type MovementBadge = {
  label: string;
  variant: "default" | "secondary" | "outline";
};

export type RegistrationStatusBadge = {
  label: string;
  variant: "default" | "secondary" | "outline" | "destructive";
};

function parseIsoDate(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [yearPart, monthPart, dayPart] = value.split("-");
  if (!yearPart || !monthPart || !dayPart) return null;
  const year = Number(yearPart);
  const month = Number(monthPart);
  const day = Number(dayPart);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.getTime();
}

export function validateTransferDates(startDate?: string | null, endDate?: string | null): string | null {
  if (!startDate || !endDate) return "Tanggal mulai dan selesai peminjaman wajib diisi.";
  const start = parseIsoDate(startDate);
  const end = parseIsoDate(endDate);
  if (start === null || end === null) return "Format tanggal peminjaman tidak valid.";
  if (end <= start) return "Tanggal selesai peminjaman harus setelah tanggal mulai.";
  return null;
}

export function canApproveTransfer(status: string): boolean {
  return status === "pending_origin";
}

export function canCancelTransfer(status: string): boolean {
  return status === "pending_origin";
}

export function formatTransferStatusBadge(status: string): RegistrationStatusBadge {
  const labels: Record<string, string> = {
    submitted: "Diajukan",
    guardian_approved: "Disetujui Wali",
    origin_approved: "Disetujui Klub Asal",
    rejected: "Ditolak",
    cancelled: "Dibatalkan",
    concluded: "Selesai",
  };
  if (status === "submitted") return { label: labels[status]!, variant: "outline" };
  if (status === "guardian_approved" || status === "origin_approved" || status === "concluded") return { label: labels[status]!, variant: "default" };
  if (status === "rejected") return { label: labels[status]!, variant: "destructive" };
  return { label: labels[status] ?? status, variant: "outline" };
}

export function formatTransferTypeBadge(type: string): MovementBadge {
  if (type === "loan") return { label: "Peminjaman", variant: "secondary" };
  if (type === "permanent") return { label: "Permanen", variant: "default" };
  return { label: "Perpindahan", variant: "outline" };
}

export function formatMovementBadge(type: string): MovementBadge {
  if (type === "permanent") return { label: "Transfer Permanen", variant: "default" };
  if (type === "loan") return { label: "Pinjaman", variant: "secondary" };
  return { label: "Perpindahan", variant: "outline" };
}

export function formatRegistrationStatus(status: string): RegistrationStatusBadge {
  switch (status) {
    case "approved":
      return { label: "Disetujui", variant: "secondary" };
    case "pending":
      return { label: "Menunggu Persetujuan", variant: "outline" };
    case "rejected":
      return { label: "Ditolak", variant: "destructive" };
    case "released":
      return { label: "Dilepas", variant: "outline" };
    case "transferred":
      return { label: "Ditransfer", variant: "outline" };
    case "draft":
      return { label: "Draf", variant: "outline" };
    default:
      return { label: status, variant: "outline" };
  }
}

export function checkDateOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  const sA = parseIsoDate(startA);
  const eA = parseIsoDate(endA);
  const sB = parseIsoDate(startB);
  const eB = parseIsoDate(endB);
  if (sA === null || eA === null || sB === null || eB === null) return false;
  return sA <= eB && eA >= sB;
}