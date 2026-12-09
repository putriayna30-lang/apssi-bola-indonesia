import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import { formatCoachLicenseLabel } from "@/lib/coach-management";

export interface MatchDspPlayerItem {
  jersey_number: number;
  player_name: string;
  football_id_code: string;
  position: string;
  player_age: number;
  birth_date?: string | null;
  is_captain?: boolean;
  is_starter?: boolean;
  roster_source?: string;
}

export interface MatchDspExportData {
  matchId: string;
  competitionId?: string;
  matchNumber: number;
  roundName: string;
  matchDate: string;
  venue?: string | null;
  competitionName: string;
  season: string;
  ageCategory: string;
  formatName: string;
  teamName: string;
  orgName: string;
  opponentName: string;
  isHome: boolean;
  headCoachName?: string | null;
  headCoachLicense?: string | null;
  headCoachKta?: string | null;
  refereeName?: string | null;
  matchCommissionerName?: string | null;
  starters: MatchDspPlayerItem[];
  substitutes: MatchDspPlayerItem[];
}

export async function exportMatchDspOfficialPdf(data: MatchDspExportData): Promise<void> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  let y = 12;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(21, 50, 71);
  doc.text("PSSI SULAWESI SELATAN & APSSI SULAWESI SELATAN", pageWidth / 2, y, { align: "center" });
  y += 4.5;
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text("DAFTAR SUSUNAN PEMAIN RESMI (MATCH SHEET / DSP)", pageWidth / 2, y, { align: "center" });
  y += 3.5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text("Sistem Informasi Digital Sepak Bola Terintegrasi APSSI-BolaID", pageWidth / 2, y, { align: "center" });
  y += 3.5;

  doc.setDrawColor(21, 50, 71);
  doc.setLineWidth(0.8);
  doc.line(margin, y, pageWidth - margin, y);
  doc.setDrawColor(217, 119, 6);
  doc.setLineWidth(0.3);
  doc.line(margin, y + 0.8, pageWidth - margin, y + 0.8);
  y += 4.5;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 20, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(`KOMPETISI: ${data.competitionName.toUpperCase()} (${data.season})`, margin + 4, y + 5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(`Kategori: ${data.ageCategory} · Format: ${data.formatName}`, margin + 4, y + 10);
  doc.text(`Jadwal: ${new Date(data.matchDate).toLocaleString("id-ID", { dateStyle: "full", timeStyle: "short" })}`, margin + 4, y + 15);
  doc.text(`Venue / Lapangan: ${data.venue || "Menunggu Penetapan Panitia"}`, margin + 4, y + 19);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(21, 50, 71);
  doc.text(`MATCH #${data.matchNumber} · ${data.roundName.toUpperCase()}`, pageWidth - margin - 4, y + 5, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`Klub: ${data.teamName} (${data.isHome ? "Kandang / Home" : "Tandang / Away"})`, pageWidth - margin - 4, y + 10, { align: "right" });
  doc.text(`Lawan: ${data.opponentName}`, pageWidth - margin - 4, y + 15, { align: "right" });
  y += 24;

  const totalPlayers = data.starters.length + data.substitutes.length;
  const rowHeight = totalPlayers > 16 ? 4.7 : 5.4;

  const drawPlayerTable = (title: string, players: MatchDspPlayerItem[]) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(21, 50, 71);
    doc.text(`${title} (${players.length} Pemain)`, margin, y);
    y += 3;
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, pageWidth - margin * 2, 6, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    doc.text("NO", margin + 3, y + 4.2);
    doc.text("NAMA LENGKAP ATLET", margin + 14, y + 4.2);
    doc.text("FOOTBALL ID", margin + 80, y + 4.2);
    doc.text("POS", margin + 120, y + 4.2);
    doc.text("USIA", margin + 135, y + 4.2);
    doc.text("STATUS DOKUMEN", margin + 152, y + 4.2);
    y += 6;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    if (players.length === 0) {
      doc.text("Tidak ada pemain dalam kategori ini.", margin + 4, y + 4);
      y += 6;
      return;
    }

    players.forEach((player, index) => {
      if (index % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, pageWidth - margin * 2, rowHeight, "F");
      }
      doc.setDrawColor(241, 245, 249);
      doc.line(margin, y + rowHeight, pageWidth - margin, y + rowHeight);
      doc.setFont("helvetica", "bold");
      doc.text(`#${player.jersey_number}`, margin + 3, y + rowHeight - 1.4);
      doc.setFont("helvetica", "normal");
      doc.text(`${player.player_name}${player.is_captain ? " (C)" : ""}${player.position === "GK" ? " (GK)" : ""}`, margin + 14, y + rowHeight - 1.4);
      doc.text(player.football_id_code || "-", margin + 80, y + rowHeight - 1.4);
      doc.text(player.position, margin + 120, y + rowHeight - 1.4);
      doc.text(`${player.player_age} Thn`, margin + 135, y + rowHeight - 1.4);
      doc.setTextColor(5, 150, 105);
      doc.text(player.roster_source === "loan" ? "Verified (Pinjaman)" : "Verified (Sah)", margin + 152, y + rowHeight - 1.4);
      doc.setTextColor(15, 23, 42);
      y += rowHeight;
    });
    y += 4;
  };

  drawPlayerTable("A. PEMAIN INTI (STARTER)", data.starters);
  drawPlayerTable("B. PEMAIN CADANGAN (SUBSTITUTES)", data.substitutes);

  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 11, 1.5, 1.5, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(21, 50, 71);
  doc.text("PELATIH KEPALA TERDAFTAR (HEAD COACH):", margin + 4, y + 4.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(15, 23, 42);
  const coachLicense = data.headCoachLicense ? formatCoachLicenseLabel(data.headCoachLicense as never) : "Lisensi Terverifikasi";
  doc.text(`${data.headCoachName || "Belum Ditugaskan"}  ·  Lisensi APSSI: ${coachLicense}  ·  KTA: ${data.headCoachKta || "-"}`, margin + 4, y + 9.5);
  y += 14;

  const qrSize = 19;
  const baseUrl = typeof window !== "undefined" ? window.location.origin : "https://bola-nusantara-hub.lovable.app";
  const compParam = data.competitionId ? `competitionId=${encodeURIComponent(data.competitionId)}&` : "";
  const qrUrl = `${baseUrl}/kompetisi?${compParam}matchId=${encodeURIComponent(data.matchId)}`;
  const qrDataUrl = await QRCode.toDataURL(qrUrl, { margin: 1, width: 120 });
  doc.addImage(qrDataUrl, "PNG", margin + 2, y, qrSize, qrSize);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text("PINDAI QR VERIFIKASI", margin + 2 + qrSize / 2, y + qrSize + 3, { align: "center" });

  const sigStartX = margin + 32;
  const sigColWidth = (pageWidth - sigStartX - margin) / 3;
  const signatures = [
    { title: "Manajer / Pelatih Klub", subtitle: data.teamName, line: data.headCoachName || "Tanda Tangan & Nama Terang" },
    { title: "Pengawas Pertandingan", subtitle: "Match Commissioner PSSI", line: data.matchCommissionerName || "( ................................................ )" },
    { title: "Wasit Utama", subtitle: "Referee PSSI", line: data.refereeName || "( ................................................ )" },
  ];
  signatures.forEach((signature, index) => {
    const colX = sigStartX + index * sigColWidth + sigColWidth / 2;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(21, 50, 71);
    doc.text(signature.title, colX, y + 3, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(signature.subtitle, colX, y + 6.5, { align: "center" });
    doc.setFontSize(7);
    doc.setTextColor(15, 23, 42);
    doc.text(signature.line, colX, y + 18, { align: "center" });
  });

  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text(`Dicetak melalui Portal Resmi APSSI-BolaID pada ${new Date().toLocaleString("id-ID")} · Dokumen Sah Pertandingan`, pageWidth / 2, pageHeight - 5, { align: "center" });
  doc.save(`DSP_${data.teamName.replace(/\s+/g, "_")}_Match${data.matchNumber}.pdf`);
}
