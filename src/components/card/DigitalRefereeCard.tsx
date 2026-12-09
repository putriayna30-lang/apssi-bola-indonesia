import { useState } from "react";
import { CheckCircle2, RotateCw, ShieldCheck } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { formatRefereeLicenseLabel, formatRefereeRegistrationNumber } from "@/lib/referee-management";

export interface DigitalRefereeCardProps {
  fullName: string;
  avatarUrl?: string | null;
  footballIdCode: string;
  registrationNumber: string | null;
  highestLicense: string | null;
  regencyName?: string | null;
  totalMatchesOfficiated: number;
  verifiedAt?: string | null;
}

export function DigitalRefereeCard(props: DigitalRefereeCardProps) {
  const [showBack, setShowBack] = useState(false);
  const verifyUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/verifikasi?id=${encodeURIComponent(props.footballIdCode)}&role=referee`;

  return (
    <div className="w-full">
      <div className="digital-card-perspective w-full" aria-label="Kartu Digital Perangkat Pertandingan PSSI">
        <div className={`digital-card-flipper ${showBack ? "is-flipped" : ""}`}>
          <article className="digital-card-face digital-card-face-front digital-card-face-screen">
            <div className="flex h-full flex-col justify-between p-4 text-primary-foreground sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <img src="/images/logo_pssi.png" alt="PSSI" className="size-10 object-contain" />
                  <div>
                    <p className="text-[10px] font-bold tracking-widest text-amber-300">PSSI SULAWESI SELATAN</p>
                    <p className="text-[10px] font-semibold text-primary-foreground/80">KARTU TANDA ANGGOTA PERANGKAT PERTANDINGAN / WASIT</p>
                  </div>
                </div>
                <span className="flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/20 px-2 py-0.5 text-[9px] font-bold text-emerald-300">
                  <ShieldCheck className="size-3" aria-hidden /> PERANGKAT RESMI PSSI
                </span>
              </div>

              <div className="my-2 flex items-center gap-3">
                {props.avatarUrl ? (
                  <img src={props.avatarUrl} alt={props.fullName} className="size-14 shrink-0 rounded-xl border border-primary-foreground/20 object-cover" />
                ) : (
                  <div className="flex size-14 shrink-0 items-center justify-center rounded-xl border border-primary-foreground/20 bg-primary-foreground/10 text-primary-foreground">
                    <ShieldCheck className="size-8" aria-hidden />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-bold">{props.fullName}</p>
                  <p className="text-xs font-semibold text-amber-300">{formatRefereeLicenseLabel(props.highestLicense)}</p>
                  <p className="font-mono text-[11px] text-primary-foreground/80">{formatRefereeRegistrationNumber(props.registrationNumber)}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-xl border border-primary-foreground/10 bg-primary-foreground/5 p-2 text-[10px]">
                <p><span className="text-primary-foreground/60">Football ID:</span> <span className="font-mono">{props.footballIdCode}</span></p>
                <p><span className="text-primary-foreground/60">Domisili:</span> <span>{props.regencyName ?? "Sulawesi Selatan"}</span></p>
                <p><span className="text-primary-foreground/60">Pertandingan:</span> <span>{props.totalMatchesOfficiated} laga</span></p>
                <p><span className="text-primary-foreground/60">Disahkan:</span> <span>{props.verifiedAt ? new Date(props.verifiedAt).toLocaleDateString("id-ID") : "-"}</span></p>
              </div>

              <button type="button" onClick={() => setShowBack(true)} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary-foreground/10 py-1.5 text-xs font-medium hover:bg-primary-foreground/15">
                <RotateCw className="size-3.5" aria-hidden /> Lihat QR Verifikasi
              </button>
            </div>
          </article>

          <article className="digital-card-face digital-card-face-back digital-card-face-screen" aria-label="Bagian keamanan dan kode verifikasi">
            <div className="flex h-full flex-col justify-between p-5 text-primary-foreground">
              <div className="flex items-center justify-between border-b border-primary-foreground/10 pb-2">
                <p className="text-xs font-bold text-amber-300">VERIFIKASI KEANGGOTAAN WASIT PSSI</p>
                <CheckCircle2 className="size-4 text-emerald-300" aria-hidden />
              </div>
              <div className="my-auto flex items-center justify-center gap-4 py-2">
                <div className="rounded-xl bg-primary-foreground p-2 shadow-inner">
                  <QRCodeSVG value={verifyUrl} size={110} level="M" />
                </div>
                <div className="max-w-36 space-y-1 text-left text-[11px] text-primary-foreground/75">
                  <p className="font-semibold">Scan untuk Validasi Keabsahan</p>
                  <p>Kartu ini sah dikeluarkan oleh Komite Wasit Asprov PSSI Sulawesi Selatan.</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowBack(false)} className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary-foreground/10 py-1.5 text-xs font-medium hover:bg-primary-foreground/15">
                <RotateCw className="size-3.5" aria-hidden /> Kembali ke Depan
              </button>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
