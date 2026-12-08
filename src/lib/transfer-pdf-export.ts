import { jsPDF } from "jspdf";
import QRCode from "qrcode";

export interface TransferPdfData {
  transferId: string;
  playerName: string;
  footballIdCode: string;
  playerAge: number;
  movementType: "permanent" | "loan" | string;
  fromTeamName: string;
  fromOrgName: string;
  toTeamName: string;
  toOrgName: string;
  targetJerseyNumber?: number | null;
  targetPosition: string;
  tournamentName?: string | null;
  loanStartDate?: string | null;
  loanEndDate?: string | null;
  applicantNotes?: string | null;
  originNotes?: string | null;
  approvedAt?: string | null;
}

export async function exportTransferRecommendationPdf(data: TransferPdfData): Promise<void> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  let y = 20;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(21, 50, 71);
  doc.text("ASOSIASI PELATIH SEPAK BOLA SELURUH INDONESIA (APSSI)", pageWidth / 2, y, { align: "center" });
  y += 6;
  doc.setFontSize(11);
  doc.setTextColor(30, 41, 59);
  doc.text("SISTEM INTEGRASI IDENTITAS SEPAK BOLA (APSSI-BolaID)", pageWidth / 2, y, { align: "center" });
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text("Portal Verifikasi & Registrasi Mandiri Sepak Bola Sulawesi Selatan", pageWidth / 2, y, { align: "center" });
  y += 4;

  doc.setDrawColor(21, 50, 71);
  doc.setLineWidth(0.8);
  doc.line(margin, y, pageWidth - margin, y);
  doc.setLineWidth(0.2);
  doc.line(margin, y + 1, pageWidth - margin, y + 1);
  y += 10;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  const isLoan = data.movementType === "loan";
  doc.text(isLoan ? "SURAT REKOMENDASI PEMINJAMAN ATLET (GUEST PLAYER)" : "SURAT REKOMENDASI MUTASI / ALIH STATUS ATLET", pageWidth / 2, y, { align: "center" });
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`NO: MUT/${data.transferId.slice(0, 8).toUpperCase()}/${new Date().getFullYear()}`, pageWidth / 2, y, { align: "center" });
  y += 10;

  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text(
    "Menerangkan bahwa proses administrasi perpindahan/peminjaman atlet sepak bola berikut telah disetujui resmi oleh klub asal sesuai regulasi keanggotaan:",
    margin,
    y,
    { maxWidth: contentWidth }
  );
  y += 10;

  const renderRow = (label: string, value: string) => {
    doc.setFont("helvetica", "bold");
    doc.text(label, margin, y);
    doc.setFont("helvetica", "normal");
    doc.text(`:  ${value}`, margin + 50, y);
    y += 6.5;
  };

  renderRow("Nama Atlet", data.playerName);
  renderRow("Nomor Football ID", data.footballIdCode);
  renderRow("Usia / Posisi", `${data.playerAge} Tahun / ${data.targetPosition}`);
  renderRow("Klub Asal (Pelepas)", `${data.fromTeamName} - ${data.fromOrgName}`);
  renderRow("Klub Tujuan (Penerima)", `${data.toTeamName} - ${data.toOrgName}`);
  renderRow("Status Perpindahan", isLoan ? "Peminjaman Sementara" : "Transfer Permanen");

  if (isLoan) {
    renderRow("Nama Turnamen", data.tournamentName || "Tidak disebutkan");
    const start = data.loanStartDate ? new Date(`${data.loanStartDate}T00:00:00`).toLocaleDateString("id-ID") : "-";
    const end = data.loanEndDate ? new Date(`${data.loanEndDate}T00:00:00`).toLocaleDateString("id-ID") : "-";
    renderRow("Masa Berlaku Pinjaman", `${start} s/d ${end}`);
  }
  if (data.targetJerseyNumber) renderRow("Nomor Punggung Tujuan", `#${data.targetJerseyNumber}`);

  y += 4;
  if (data.applicantNotes) {
    doc.setFont("helvetica", "bold");
    doc.text("Catatan Klub Pemohon:", margin, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(data.applicantNotes, margin + 4, y, { maxWidth: contentWidth - 8 });
    y += 7;
    doc.setFontSize(10);
  }
  if (data.originNotes) {
    doc.setFont("helvetica", "bold");
    doc.text("Pernyataan Persetujuan Klub Asal:", margin, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(data.originNotes, margin + 4, y, { maxWidth: contentWidth - 8 });
    y += 7;
    doc.setFontSize(10);
  }

  y += 4;
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text("Surat ini diterbitkan secara elektronik melalui Sistem APSSI-BolaID dan memiliki kekuatan hukum administrasi turnamen yang sah.", margin, y, { maxWidth: contentWidth });
  y += 12;

  const verificationUrl = typeof window !== "undefined"
    ? `${window.location.origin}/verifikasi?id=${encodeURIComponent(data.footballIdCode)}`
    : `https://bola-nusantara-hub.lovable.app/verifikasi?id=${encodeURIComponent(data.footballIdCode)}`;
  const qrDataUrl = await QRCode.toDataURL(verificationUrl, { width: 140, margin: 1, errorCorrectionLevel: "M" });
  const qrSize = 28;
  const qrX = pageWidth - margin - qrSize;
  doc.addImage(qrDataUrl, "PNG", qrX, y, qrSize, qrSize);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text("Pindai QR untuk verifikasi keabsahan KTA", qrX + qrSize / 2, y + qrSize + 4, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text("Makassar, Sulawesi Selatan", margin, y + 4);
  doc.setFont("helvetica", "normal");
  doc.text("Divalidasi elektronik oleh APSSI SULSEL", margin, y + 9);
  doc.setFont("helvetica", "italic");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Waktu terbit: ${new Date().toLocaleString("id-ID")}`, margin, y + 14);

  doc.save(`Surat_${isLoan ? "Pinjaman" : "Mutasi"}_${data.footballIdCode}_${data.transferId.slice(0, 8)}.pdf`);
}
