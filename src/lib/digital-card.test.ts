import { createElement } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DigitalFootballCard } from "@/components/card/DigitalFootballCard";
import {
  buildVerificationUrl,
  cardStatusPresentation,
  getDynamicQrWindow,
  isDynamicQrWindowValid,
} from "./digital-card";

describe("dynamic Football ID card rules", () => {
  it("includes the code, token, and time window in a live verification URL", () => {
    const url = new URL(
      buildVerificationUrl("https://apssi-bola.example", " bid-2026-abcd1234 ", {
        token: "a1b2c3d4e5f6a7b8c9d0e1f2",
        window: 12,
      }),
    );

    expect(url.pathname).toBe("/verifikasi");
    expect(url.searchParams.get("id")).toBe("BID-2026-ABCD1234");
    expect(url.searchParams.get("token")).toBe("a1b2c3d4e5f6a7b8c9d0e1f2");
    expect(url.searchParams.get("w")).toBe("12");
  });

  it("maps timestamps in the same 30-second window deterministically", () => {
    const first = getDynamicQrWindow(90_100);
    const second = getDynamicQrWindow(119_900);

    expect(first).toBe(3);
    expect(second).toBe(first);
  });

  it("accepts only current or adjacent windows within the configured tolerance", () => {
    expect(isDynamicQrWindowValid(10, 9)).toBe(true);
    expect(isDynamicQrWindowValid(10, 10)).toBe(true);
    expect(isDynamicQrWindowValid(10, 8)).toBe(false);
    expect(isDynamicQrWindowValid(10, 11)).toBe(true);
  });

  it("enables live QR only for active IDs and labels every other status", () => {
    expect(cardStatusPresentation("active")).toMatchObject({ label: "AKTIF", dynamicQrEnabled: true });
    expect(cardStatusPresentation("pending")).toMatchObject({ label: "MENUNGGU VERIFIKASI", dynamicQrEnabled: false });
    expect(cardStatusPresentation("suspended")).toMatchObject({ label: "DITANGGUHKAN", dynamicQrEnabled: false });
    expect(cardStatusPresentation("revoked")).toMatchObject({ label: "DICABUT", dynamicQrEnabled: false });
  });

  it("renders an active card with a live QR and countdown", () => {
    render(createElement(DigitalFootballCard, {
      fullName: "Atlet Uji",
      avatarUrl: null,
      code: "BID-2026-ABCD1234",
      status: "active",
      issuedAt: "2026-12-07T00:00:00Z",
      verifiedAt: "2026-12-07T00:00:00Z",
      organizationNames: ["Klub Uji"],
      dynamicVerificationUrl: "https://example.invalid/verifikasi?id=BID-2026-ABCD1234&token=a1b2c3d4e5f6a7b8c9d0e1f2&w=12",
      staticVerificationUrl: "https://example.invalid/verifikasi?id=BID-2026-ABCD1234",
      expiresIn: 30,
    }));

    expect(screen.getByRole("img", { name: "QR verifikasi live aktif" })).toBeInTheDocument();
    expect(screen.getByText("QR LIVE")).toBeInTheDocument();
    expect(screen.getByText("30s")).toBeInTheDocument();
    expect(screen.getByText("Tunjukkan QR bergerak ini kepada Pengawas Pertandingan / Match Commissioner.")).toBeInTheDocument();
  });

  it("does not render a QR for a suspended ID", () => {
    render(createElement(DigitalFootballCard, {
      fullName: "Atlet Uji",
      avatarUrl: null,
      code: "BID-2026-ABCD1234",
      status: "suspended",
      issuedAt: null,
      verifiedAt: null,
      organizationNames: [],
      dynamicVerificationUrl: "https://example.invalid/verifikasi?id=BID-2026-ABCD1234&token=a1b2c3d4e5f6a7b8c9d0e1f2&w=12",
      staticVerificationUrl: "https://example.invalid/verifikasi?id=BID-2026-ABCD1234",
      expiresIn: 30,
    }));

    expect(screen.queryByRole("img", { name: "QR verifikasi live aktif" })).not.toBeInTheDocument();
    expect(screen.getAllByText("DITANGGUHKAN").length).toBeGreaterThan(0);
  });
});