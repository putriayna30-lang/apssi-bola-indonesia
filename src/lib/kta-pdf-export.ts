import { jsPDF } from "jspdf";
import QRCode from "qrcode";

export interface KtaPdfCardData {
  fullName: string;
  code: string;
  status: string;
  issuedAt: string | null;
  verifiedAt: string | null;
  organizationNames: string[];
  staticVerificationUrl: string;
  avatarUrl: string | null;
}

const CARD_WIDTH = 1011;
const CARD_HEIGHT = 638;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Foto kartu tidak dapat dimuat."));
    image.src = url;
  });
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawBase(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#153247";
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  const gradient = ctx.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT);
  gradient.addColorStop(0, "rgba(15, 76, 92, 0.8)");
  gradient.addColorStop(0.55, "rgba(20, 50, 71, 0.95)");
  gradient.addColorStop(1, "rgba(5, 28, 44, 1)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  ctx.strokeStyle = "rgba(245, 180, 60, 0.22)";
  ctx.lineWidth = 2;
  for (let x = -CARD_HEIGHT; x < CARD_WIDTH + CARD_HEIGHT; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, CARD_HEIGHT);
    ctx.lineTo(x + CARD_HEIGHT, 0);
    ctx.stroke();
  }
}

function drawFront(ctx: CanvasRenderingContext2D, data: KtaPdfCardData) {
  drawBase(ctx);
  ctx.fillStyle = "#f5c76a";
  ctx.font = "700 25px sans-serif";
  ctx.fillText("ASOSIASI PSSI / APSSI SULAWESI SELATAN", 48, 64);
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.font = "600 18px sans-serif";
  ctx.fillText("KARTU IDENTITAS DIGITAL SEPAKBOLA", 48, 96);

  roundedRect(ctx, 48, 126, 240, 300, 18);
  ctx.fillStyle = "rgba(255,255,255,0.10)";
  ctx.fill();
  ctx.strokeStyle = "#f5c76a";
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 54px sans-serif";
  const nameLines = data.fullName.length > 25 ? [data.fullName.slice(0, 25), data.fullName.slice(25, 50)] : [data.fullName];
  nameLines.forEach((line, index) => ctx.fillText(line, 330, 238 + index * 62));
  ctx.fillStyle = "#f5c76a";
  ctx.font = "800 36px monospace";
  ctx.fillText(data.code, 330, 390);

  const statusLabel = data.status === "active" ? "TERVERIFIKASI" : data.status === "suspended" ? "DITANGGUHKAN" : data.status === "revoked" ? "DICABUT" : "PENDING";
  roundedRect(ctx, 330, 430, 250, 58, 8);
  ctx.fillStyle = data.status === "active" ? "#80d8a1" : data.status === "pending" ? "#f5c76a" : "#ef8d8d";
  ctx.fill();
  ctx.fillStyle = "#102b3d";
  ctx.font = "900 24px sans-serif";
  ctx.fillText(statusLabel, 356, 470);

  ctx.fillStyle = "rgba(255,255,255,0.78)";
  ctx.font = "600 20px sans-serif";
  ctx.fillText(data.organizationNames.length ? data.organizationNames.join(" · ") : "Sepak Bola Sulawesi Selatan", 48, 578);
  ctx.fillText(`${data.verifiedAt ? "Terverifikasi" : "Diterbitkan"} · ${new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(data.verifiedAt ?? data.issuedAt ?? Date.now()))}`, 48, 608);
  ctx.textAlign = "right";
  ctx.fillText("APSSI-BID · ID-1", CARD_WIDTH - 48, 608);
  ctx.textAlign = "left";
}

async function drawAvatar(ctx: CanvasRenderingContext2D, data: KtaPdfCardData) {
  if (!data.avatarUrl) {
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = "800 80px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(data.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase(), 168, 324);
    ctx.textAlign = "left";
    return;
  }
  try {
    const image = await loadImage(data.avatarUrl);
    ctx.save();
    roundedRect(ctx, 52, 130, 232, 292, 14);
    ctx.clip();
    ctx.drawImage(image, 52, 130, 232, 292);
    ctx.restore();
  } catch {
    // The card remains valid if an avatar cannot be downloaded.
  }
}

async function drawBack(ctx: CanvasRenderingContext2D, data: KtaPdfCardData) {
  drawBase(ctx);
  ctx.fillStyle = "#f5c76a";
  ctx.font = "700 24px sans-serif";
  ctx.fillText("APSSI-BolaID · SULAWESI SELATAN", 48, 62);
  ctx.textAlign = "right";
  ctx.fillText("STATUS ONLINE", CARD_WIDTH - 48, 62);
  ctx.textAlign = "left";

  const qrSize = 390;
  const qrDataUrl = await QRCode.toDataURL(data.staticVerificationUrl, {
    width: qrSize,
    margin: 2,
    errorCorrectionLevel: "H",
  });
  const qrImage = await loadImage(qrDataUrl);
  ctx.fillStyle = "#ffffff";
  roundedRect(ctx, (CARD_WIDTH - qrSize) / 2 - 12, 108, qrSize + 24, qrSize + 24, 18);
  ctx.fill();
  ctx.drawImage(qrImage, (CARD_WIDTH - qrSize) / 2, 120, qrSize, qrSize);

  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ctx.textAlign = "center";
  ctx.font = "600 20px sans-serif";
  ctx.fillText("Pindai untuk membuka verifikasi status publik", CARD_WIDTH / 2, 588);
  ctx.textAlign = "left";
}

async function renderCard(data: KtaPdfCardData, side: "front" | "back"): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas PDF tidak tersedia pada browser ini.");
  if (side === "front") {
    drawFront(ctx, data);
    await drawAvatar(ctx, data);
  } else {
    await drawBack(ctx, data);
  }
  return canvas.toDataURL("image/png", 1);
}

export async function downloadKtaPdf(data: KtaPdfCardData): Promise<void> {
  const front = await renderCard(data, "front");
  const back = await renderCard(data, "back");
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: [85.6, 53.98], compress: true });
  pdf.addImage(front, "PNG", 0, 0, 85.6, 53.98, undefined, "FAST");
  pdf.addPage([85.6, 53.98], "landscape");
  pdf.addImage(back, "PNG", 0, 0, 85.6, 53.98, undefined, "FAST");
  pdf.save(`KTA-${data.code}.pdf`);
}
