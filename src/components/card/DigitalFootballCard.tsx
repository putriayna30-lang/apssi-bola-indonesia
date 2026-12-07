import { useEffect, useState } from "react";
import { BadgeCheck, Clock3, RotateCw, ShieldAlert, ShieldCheck } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { cardStatusPresentation, type DigitalCardStatus } from "@/lib/digital-card";

export interface DigitalFootballCardProps {
  fullName: string;
  avatarUrl: string | null;
  code: string;
  status: DigitalCardStatus;
  issuedAt: string | null;
  verifiedAt: string | null;
  organizationNames: string[];
  dynamicVerificationUrl: string | null;
  staticVerificationUrl: string;
  expiresIn: number;
}

export function DigitalFootballCard(props: DigitalFootballCardProps) {
  const [showBack, setShowBack] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(props.expiresIn);
  const presentation = cardStatusPresentation(props.status);
  const liveQrUrl = presentation.dynamicQrEnabled ? props.dynamicVerificationUrl : null;

  useEffect(() => {
    setSecondsLeft(props.expiresIn);
    if (!liveQrUrl) return;

    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      setSecondsLeft(Math.max(0, props.expiresIn - elapsed));
    }, 250);

    return () => window.clearInterval(timer);
  }, [liveQrUrl, props.expiresIn]);

  const cardProps = { ...props, presentation };

  return (
    <>
      <div className="w-full">
        <div className="digital-card-perspective w-full" aria-label="Kartu Digital Football ID">
          <div className={`digital-card-flipper ${showBack ? "is-flipped" : ""}`}>
            <CardFace {...cardProps} side="front" />
            <CardFace
              {...cardProps}
              side="back"
              qrValue={liveQrUrl ?? (props.status === "pending" ? props.staticVerificationUrl : null)}
              live={Boolean(liveQrUrl)}
              secondsLeft={secondsLeft}
            />
          </div>
        </div>
        <button
          type="button"
          className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          aria-pressed={showBack}
          onClick={() => setShowBack((current) => !current)}
        >
          <RotateCw className={`size-4 transition-transform duration-500 ${showBack ? "rotate-180" : ""}`} aria-hidden />
          Putar Kartu ({showBack ? "Tampak Muka" : "Tampak Belakang"})
        </button>
      </div>

      <div id="football-id-print-sheet" aria-hidden="true">
        <CardFace {...cardProps} side="front" print />
        <CardFace {...cardProps} side="back" print qrValue={props.status === "revoked" ? null : props.staticVerificationUrl} />
      </div>
    </>
  );
}

export function DigitalFootballCardPrintPreview(props: DigitalFootballCardProps) {
  const presentation = cardStatusPresentation(props.status);
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-label="Pratinjau kartu cetak depan dan belakang">
      <CardFace {...props} presentation={presentation} side="front" preview />
      <CardFace {...props} presentation={presentation} side="back" preview qrValue={props.status === "revoked" ? null : props.staticVerificationUrl} />
    </div>
  );
}

type CardFaceProps = DigitalFootballCardProps & {
  presentation: ReturnType<typeof cardStatusPresentation>;
  side: "front" | "back";
  print?: boolean;
  preview?: boolean;
  qrValue?: string | null;
  live?: boolean;
  secondsLeft?: number;
};

function CardFace({
  fullName,
  avatarUrl,
  code,
  status,
  issuedAt,
  verifiedAt,
  organizationNames,
  staticVerificationUrl,
  presentation,
  side,
  print = false,
  preview = false,
  qrValue = null,
  live = false,
  secondsLeft = 0,
}: CardFaceProps) {
  const inactive = status === "suspended" || status === "revoked";
  const date = verifiedAt ?? issuedAt;
  const dateLabel = date
    ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(date))
    : "Belum diterbitkan";
  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  if (side === "front") {
    return (
      <article
        className={`digital-card-face ${print ? "football-card-print-face" : preview ? "digital-card-preview-face" : "digital-card-face-screen"} ${inactive ? "digital-card-inactive" : status === "pending" ? "digital-card-pending" : "digital-card-active"}`}
        aria-label={`Football ID ${code}, ${presentation.label}`}
      >
        <div className="digital-card-guilloche" aria-hidden="true" />
        <div className="relative z-10 flex h-full flex-col justify-between p-[clamp(12px,4vw,20px)]">
          <header className="flex items-center justify-between gap-2 border-b border-amber-200/50 pb-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-amber-200/80 bg-amber-100/10 text-xs font-black text-amber-100">APSSI</span>
              <div className="min-w-0">
                <p className="truncate text-[9px] font-bold uppercase text-amber-100 sm:text-[10px]">Asosiasi PSSI / APSSI Sulawesi Selatan</p>
                <p className="text-[8px] uppercase text-white/70">Kartu Identitas Digital</p>
              </div>
            </div>
            {status === "active" ? <BadgeCheck className="size-5 shrink-0 text-sky-300" aria-label="Terverifikasi" /> : null}
          </header>

          <div className="flex min-h-0 items-center gap-3 sm:gap-4">
            <div className="relative size-[clamp(64px,19vw,96px)] shrink-0 overflow-hidden rounded-xl border-2 border-amber-200 bg-white/10 shadow-[0_0_18px_color-mix(in_oklch,oklch(0.82_0.14_85)_45%,transparent)]">
              {avatarUrl ? (
                <img src={avatarUrl} alt={`Foto ${fullName}`} className="size-full object-cover" />
              ) : (
                <div className="flex size-full items-center justify-center text-xl font-black text-amber-100">{initials || "ID"}</div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-base font-extrabold leading-tight text-white sm:text-xl">{fullName}</p>
              <p className="mt-1 break-all font-mono text-sm font-bold tracking-[0.12em] text-amber-200">{code}</p>
              <span className={`mt-2 inline-flex max-w-full items-center rounded-sm px-2 py-1 text-[9px] font-extrabold ${status === "active" ? "bg-emerald-300 text-emerald-950" : status === "pending" ? "bg-amber-200 text-amber-950" : "bg-red-300 text-red-950"}`}>
                {presentation.label}
              </span>
            </div>
          </div>

          <footer className="flex items-end justify-between gap-2 border-t border-amber-200/40 pt-2 text-[9px] text-white/80">
            <div className="min-w-0">
              <p className="truncate text-amber-100">{organizationNames.length ? organizationNames.join(" · ") : "Sepak Bola Sulawesi Selatan"}</p>
              <p className="mt-0.5">{verifiedAt ? "Terverifikasi" : "Diterbitkan"} · {dateLabel}</p>
            </div>
            <span className="shrink-0 font-mono text-[8px]">APSSI-BID · ID-1</span>
          </footer>
        </div>
        {inactive ? (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-red-950/45" aria-hidden="true">
            <span className="-rotate-12 border-y-[3px] border-red-100 px-3 py-1 text-center text-lg font-black tracking-[0.08em] text-red-50 sm:text-2xl">
              {status === "suspended" ? "DITANGGUHKAN" : "DICABUT"}
            </span>
          </div>
        ) : null}
        {status === "active" ? <p className="absolute right-3 top-14 z-10 rotate-12 text-[7px] font-black uppercase tracking-[0.12em] text-amber-100/55" aria-hidden="true">Terverifikasi Resmi</p> : null}
      </article>
    );
  }

  return (
    <article
      className={`digital-card-face ${print ? "football-card-print-face" : preview ? "digital-card-preview-face" : "digital-card-face-screen"} ${inactive ? "digital-card-inactive" : status === "pending" ? "digital-card-pending" : "digital-card-active"}`}
      aria-label="Bagian keamanan dan kode verifikasi"
    >
      <div className="digital-card-guilloche" aria-hidden="true" />
      <div className="relative z-10 flex h-full flex-col items-center justify-between p-3 text-center sm:p-4">
        <div className="flex w-full items-center justify-between gap-2 border-b border-amber-200/50 pb-2 text-[9px] font-bold uppercase text-amber-100">
          <span>APSSI-BolaID · Sulsel</span>
          <span>{print ? "KTA CETAK" : live ? "QR LIVE" : status === "pending" ? "PENDAFTARAN" : "STATUS ONLINE"}</span>
        </div>
        {inactive ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-white" role="status">
            <ShieldAlert className="size-10 text-red-300" aria-hidden />
            <p className="text-lg font-black">{status === "suspended" ? "DITANGGUHKAN" : "DICABUT"}</p>
            <p className="max-w-[260px] text-xs text-white/75">QR live dinonaktifkan. Hubungi pengurus wilayah Anda.</p>
          </div>
        ) : qrValue ? (
          <div role="img" aria-label={live ? "QR verifikasi live aktif" : "QR status pendaftaran"} className={`relative flex size-[clamp(148px,48vw,192px)] items-center justify-center rounded-lg bg-white p-2 ${live ? "digital-card-live-qr" : ""}`}>
            <QRCodeSVG value={qrValue} size={print ? 164 : preview ? 106 : 176} level="H" includeMargin />
            {live ? <div className="digital-card-live-scan" aria-hidden="true" /> : null}
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-white">
            <Clock3 className="size-9 text-amber-200" aria-hidden />
            <p className="font-bold">QR dinamis belum tersedia</p>
          </div>
        )}
        {live && !print ? (
          <div className="flex w-full items-center gap-2 text-[10px] text-white">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/20" role="progressbar" aria-label="Masa berlaku QR" aria-valuemin={0} aria-valuemax={30} aria-valuenow={secondsLeft}>
              <div className="h-full rounded-full bg-amber-300 transition-[width] duration-300" style={{ width: `${(secondsLeft / 30) * 100}%` }} />
            </div>
            <span className="flex w-12 items-center justify-end gap-1 font-mono"><Clock3 className="size-3" aria-hidden />{secondsLeft}s</span>
          </div>
        ) : (
          <p className="text-[9px] text-white/75">{status === "pending" ? "Pindai untuk melihat status pendaftaran." : "Verifikasi status melalui kanal resmi APSSI-BolaID."}</p>
        )}
        {live && !print ? <p className="text-[9px] leading-4 text-white/80">Tunjukkan QR bergerak ini kepada Pengawas Pertandingan / Match Commissioner.</p> : null}
        <footer className="flex w-full items-center justify-between border-t border-amber-200/40 pt-2 text-[8px] text-white/70">
          <span className="flex items-center gap-1"><ShieldCheck className="size-3 text-amber-200" aria-hidden /> VERIFIKASI STATUS ONLINE</span>
          <span className="font-mono">SERI {code.slice(-8)}</span>
        </footer>
        {print ? <span className="sr-only">Link statis: {staticVerificationUrl}</span> : null}
      </div>
    </article>
  );
}