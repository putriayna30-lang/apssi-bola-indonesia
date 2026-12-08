export type MovementBadge = {
  label: string;
  variant: "default" | "secondary" | "outline";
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

export function formatMovementBadge(type: string): MovementBadge {
  if (type === "permanent") return { label: "Transfer Permanen", variant: "default" };
  if (type === "loan") return { label: "Pinjaman", variant: "secondary" };
  return { label: "Perpindahan", variant: "outline" };
}