import { useState } from "react";
import { Award, CheckCircle2, RotateCw, ShieldCheck } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { formatCoachLicenseLabel } from "@/lib/coach-management";

export interface DigitalCoachCardProps {
  fullName: string;
  avatarUrl?: string | null;
  footballIdCode: string;
  apssiKtaNumber: string | null;
  highestLicense: string;
  specialization: string;
  yearsOfExperience: number;
  verifiedAt: string | null;
}

export function DigitalCoachCard(props: DigitalCoachCardProps) {
  const [showBack, setShowBack] = useState(false);
  const verifyUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/verifikasi?id=${encodeURIComponent(props.footballIdCode)}&role=coach`;

  return (
    <div className="w-full">
      <div className="digital-card-perspective w-full" aria-label="Kartu Anggota Pelatih APSSI">
        <div className={`digital-card-flipper ${showBack ? "is-flipped" : ""}`}>
          <article className="digital-card-face digital-card-face-front digital-card-face-screen">
            <div className="flex h-full flex-col justify-between p-5 text-white">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <img src="/images/logo_apssi.png" alt="APSSI Sulsel" className="size-10 object-contain" />
                  <div>
                    <p className="text-[10px] font-bold tracking-widest text-amber-300">APSSI SULAWESI SELATAN</p>
                    <p className="text-xs font-semibold text-slate-200">KARTU TANDA ANGGOTA PELATIH</p>
                  </div>
                </div>
                <span className="flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                  <CheckCircle2 className="size-3" aria-hidden /> RESMI
                </span>
              </div>

              <div className="my-3 flex items-center gap-3">
                <div className="flex size-14 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/10 text-amber-300">
                  <Award className="size-8" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-bold text-white">{props.fullName}</p>
                  <p className="text-xs font-semibold text-amber-300">{formatCoachLicenseLabel(props.highestLicense)}</p>
                  <p className="text-[11px] text-slate-300">KTA: <span className="font-mono text-white">{props.apssiKtaNumber ?? "-"}</span></p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-white/5 p-2.5 text-[11px] text-slate-200">
                <p><span className="text-slate-400">Football ID:</span> <span className="font-mono text-white">{props.footballIdCode}</span></p>
                <p><span className="text-slate-400">Spesialisasi:</span> <span className="text-white">{props.specialization}</span></p>
                <p><span className="text-slate-400">Pengalaman:</span> <span className="text-white">{props.yearsOfExperience} tahun</span></p>
                <p><span className="text-slate-400">Verifikasi:</span> <span className="text-emerald-400">{props.verifiedAt ? new Date(props.verifiedAt).toLocaleDateString("id-ID") : "-"}</span></p>
              </div>

              <button type="button" onClick={() => setShowBack(true)} className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-white/10 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/15">
                <RotateCw className="size-3.5" aria-hidden /> Lihat QR Verifikasi
              </button>
            </div>
          </article>

          <article className="digital-card-face digital-card-face-back digital-card-face-screen" aria-label="Bagian keamanan dan kode verifikasi">
            <div className="flex h-full flex-col justify-between p-5 text-white">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <p className="text-xs font-bold text-amber-300">VERIFIKASI KEANGGOTAAN RESMI APSSI</p>
                <ShieldCheck className="size-4 text-emerald-400" aria-hidden />
              </div>
              <div className="my-auto flex items-center justify-center gap-4 py-2">
                <div className="rounded-xl bg-white p-2 shadow-inner">
                  <QRCodeSVG value={verifyUrl} size={110} level="M" />
                </div>
                <div className="max-w-36 space-y-1 text-left text-[11px] text-slate-300">
                  <p className="font-semibold text-white">Scan untuk Validasi Keabsahan</p>
                  <p>Kartu ini adalah identitas resmi Pelatih Sepak Bola Berlisensi APSSI Sulawesi Selatan.</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowBack(false)} className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-white/10 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/15">
                <RotateCw className="size-3.5" aria-hidden /> Kembali ke Depan
              </button>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
