import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import type { MatchBapData } from "./match-report-management";

export async function exportBapToPdf(data: MatchBapData): Promise<void> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const width = doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 12;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(21, 50, 71);
  doc.text("PSSI SULAWESI SELATAN & APSSI SULAWESI SELATAN", width / 2, y, { align: "center" });
  y += 5;
  doc.setFontSize(11);
  doc.text("BERITA ACARA PERTANDINGAN", width / 2, y, { align: "center" });
  y += 4;
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text("OFFICIAL MATCH REPORT", width / 2, y, { align: "center" });
  y += 4;

  doc.setDrawColor(21, 50, 71);
  doc.setLineWidth(0.8);
  doc.line(margin, y, width - margin, y);
  y += 5;

  const reportNumber = data.report.report_number ?? "MENUNGGU REGISTRASI BAP";
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text(`No. Registrasi: ${reportNumber}`, width - margin, y, { align: "right" });
  doc.text(`Diterbitkan: ${new Date().toLocaleDateString("id-ID")}`, width - margin, y + 4, { align: "right" });
  y += 8;

  const row = (label: string, value: string, x: number, lineY: number, columnWidth: number) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(label.toUpperCase(), x, lineY);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    const lines = doc.splitTextToSize(value || "-", columnWidth - 4) as string[];
    doc.text(lines, x, lineY + 4);
  };

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, width - margin * 2, 28, 2, 2, "FD");
  row("Turnamen", `${data.match.competition_name} · ${data.match.season}`, margin + 4, y + 5, 82);
  row("Kategori", data.match.age_category, margin + 88, y + 5, 45);
  row("Nomor / Babak", `#${data.match.match_number} · ${data.match.round_name}`, margin + 137, y + 5, 55);
  row("Tanggal / Waktu", new Date(data.match.match_date).toLocaleString("id-ID", { dateStyle: "full", timeStyle: "short" }), margin + 4, y + 15, 82);
  row("Venue", data.match.venue || "-", margin + 88, y + 15, 104);
  y += 32;

  doc.setFillColor(21, 50, 71);
  doc.roundedRect(margin, y, width - margin * 2, 24, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text(data.match.home_team_name, margin + 8, y + 9);
  doc.text(String(data.match.home_score ?? 0), width / 2 - 10, y + 15, { align: "center" });
  doc.setFontSize(13);
  doc.text("-", width / 2, y + 15, { align: "center" });
  doc.setFontSize(9);
  doc.text(String(data.match.away_score ?? 0), width / 2 + 10, y + 15, { align: "center" });
  doc.text(data.match.away_team_name, width - margin - 8, y + 9, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.text(`Adu penalti: ${data.match.penalty_home_score ?? "-"} - ${data.match.penalty_away_score ?? "-"}`, width / 2, y + 21, { align: "center" });
  y += 28;

  doc.setTextColor(21, 50, 71);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("PERANGKAT PERTANDINGAN", margin, y);
  y += 4;
  const officials = [
    ["Wasit Utama", data.officials.referee_name, data.officials.referee_reg_num],
    ["Asisten Wasit 1", data.officials.ar1_name, "-"],
    ["Asisten Wasit 2", data.officials.ar2_name, "-"],
    ["Wasit Cadangan", data.officials.fourth_official_name, "-"],
    ["Pengawas Pertandingan", data.officials.commissioner_name, "-"],
  ] as const;
  officials.forEach(([role, name, registration], index) => {
    if (index % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y - 3, width - margin * 2, 6, "F");
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`${role}: ${name} · KTA/No. ${registration}`, margin + 3, y);
    y += 6;
  });
  y += 2;

  doc.setFont("helvetica", "bold");
  doc.setTextColor(21, 50, 71);
  doc.setFontSize(9);
  doc.text("REKAPITULASI GOL & DISIPLIN", margin, y);
  y += 4;
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, width - margin * 2, 6, "F");
  doc.setFontSize(7);
  doc.setTextColor(51, 65, 85);
  doc.text("MENIT", margin + 3, y + 4);
  doc.text("PERISTIWA", margin + 18, y + 4);
  doc.text("PEMAIN", margin + 55, y + 4);
  doc.text("TIM", margin + 125, y + 4);
  y += 6;

  const relevantEvents = data.events.filter((event) => ["goal", "penalty_goal", "own_goal", "yellow_card", "red_card"].includes(event.event_type));
  if (relevantEvents.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text("Tidak ada gol atau kartu tercatat.", margin + 3, y + 4);
    y += 8;
  } else {
    relevantEvents.forEach((event, index) => {
      if (index % 2 === 1) { doc.setFillColor(248, 250, 252); doc.rect(margin, y, width - margin * 2, 6, "F"); }
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      const eventLabel = event.event_type === "goal" || event.event_type === "penalty_goal" || event.event_type === "own_goal" ? "Gol" : event.event_type === "yellow_card" ? "Kartu kuning" : "Kartu merah";
      doc.text(`${event.minute}'`, margin + 3, y + 4);
      doc.text(eventLabel, margin + 18, y + 4);
      doc.text(`#${event.jersey_number} ${event.player_name}`, margin + 55, y + 4);
      doc.text(event.team_name, margin + 125, y + 4);
      y += 6;
    });
  }
  y += 3;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, width - margin * 2, 30, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(21, 50, 71);
  doc.text("FAIR PLAY & KONDISI LAPANGAN", margin + 4, y + 5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Cuaca: ${data.report.weather_condition ?? "Cerah"}  |  Lapangan: ${data.report.pitch_condition ?? "Baik"}`, margin + 4, y + 10);
  doc.text(`Fair Play Tim A: ${data.report.home_fair_play_score ?? 10}/10  |  Tim B: ${data.report.away_fair_play_score ?? 10}/10`, margin + 4, y + 15);
  doc.text(`Pemain Terbaik: ${data.report.best_player_name ?? "-"}`, margin + 4, y + 20);
  doc.text(`Insiden khusus: ${data.report.special_incidents || "Tidak ada"}`, margin + 4, y + 25);
  y += 34;

  const qrSize = 22;
  const baseUrl = typeof window !== "undefined" ? window.location.origin : "https://bola-nusantara-hub.lovable.app";
  const competitionId = data.match.competition_id;
  const qrUrl = `${baseUrl}/kompetisi?${competitionId ? `competitionId=${encodeURIComponent(competitionId)}&` : ""}matchId=${encodeURIComponent(data.match.id)}`;
  const qrDataUrl = await QRCode.toDataURL(qrUrl, { margin: 1, width: 120 });
  doc.addImage(qrDataUrl, "PNG", margin, y, qrSize, qrSize);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text("QR INTEGRITAS", margin + qrSize / 2, y + qrSize + 3, { align: "center" });

  const signatureStart = margin + 27;
  const signatureWidth = (width - signatureStart - margin) / 4;
  const signatures = [
    ["Manajer Tim A", data.match.home_team_name],
    ["Manajer Tim B", data.match.away_team_name],
    ["Wasit Utama", data.officials.referee_name],
    ["Pengawas Pertandingan", data.officials.commissioner_name],
  ] as const;
  signatures.forEach(([title, name], index) => {
    const x = signatureStart + index * signatureWidth;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(21, 50, 71);
    doc.text(title, x + signatureWidth / 2, y + 2, { align: "center" });
    doc.setDrawColor(148, 163, 184);
    doc.line(x + 2, y + 16, x + signatureWidth - 2, y + 16);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(name, x + signatureWidth / 2, y + 20, { align: "center" });
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text("Dokumen resmi APSSI-BolaID · Keabsahan dapat diverifikasi melalui QR Code", width / 2, 286, { align: "center" });

  const safeNumber = reportNumber.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
  doc.save(`BAP-${safeNumber || data.match.id}.pdf`);
}
