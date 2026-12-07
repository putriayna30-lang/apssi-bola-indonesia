export const DYNAMIC_QR_WINDOW_SECONDS = 30;
export const DYNAMIC_QR_WINDOW_MS = DYNAMIC_QR_WINDOW_SECONDS * 1000;

export type DigitalCardStatus = "pending" | "active" | "suspended" | "revoked";

export interface DynamicQrPayload {
  code: string;
  status: DigitalCardStatus;
  token: string | null;
  window: number | null;
  expires_in: number;
  timestamp: string;
}

export function getDynamicQrWindow(timestampMs: number): number {
  return Math.floor(timestampMs / DYNAMIC_QR_WINDOW_MS);
}

export function isDynamicQrWindowValid(
  currentWindow: number,
  tokenWindow: number,
  tolerance = 1,
): boolean {
  return (
    Number.isSafeInteger(currentWindow) &&
    Number.isSafeInteger(tokenWindow) &&
    Number.isSafeInteger(tolerance) &&
    tolerance >= 0 &&
    Math.abs(currentWindow - tokenWindow) <= tolerance
  );
}

export function buildVerificationUrl(
  origin: string,
  code: string,
  payload?: Pick<DynamicQrPayload, "token" | "window"> | null,
): string {
  const url = new URL("/verifikasi", origin);
  url.searchParams.set("id", code.trim().toUpperCase());
  if (payload?.token && payload.window !== null) {
    url.searchParams.set("token", payload.token);
    url.searchParams.set("w", String(payload.window));
  }
  return url.toString();
}

export function cardStatusPresentation(status: DigitalCardStatus) {
  if (status === "active") {
    return {
      label: "AKTIF",
      tone: "active" as const,
      dynamicQrEnabled: true,
    };
  }
  if (status === "pending") {
    return {
      label: "MENUNGGU VERIFIKASI",
      tone: "pending" as const,
      dynamicQrEnabled: false,
    };
  }
  return {
    label: status === "suspended" ? "DITANGGUHKAN" : "DICABUT",
    tone: "inactive" as const,
    dynamicQrEnabled: false,
  };
}