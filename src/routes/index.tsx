import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck, Building2, IdCard, Trophy, Users, GraduationCap, Flag } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "APSSI-BolaID — Ekosistem Sepakbola Sulawesi Selatan" },
      { name: "description", content: "Satu identitas digital sepakbola untuk pemain, pelatih, wasit, SSB, dan klub di Sulawesi Selatan." },
      { property: "og:title", content: "APSSI-BolaID" },
      { property: "og:description", content: "Satu identitas digital sepakbola Sulawesi Selatan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const roadmap = [
  { icon: Users, label: "Pemain & Wali" },
  { icon: GraduationCap, label: "Pelatih" },
  { icon: Flag, label: "Wasit" },
  { icon: Trophy, label: "Kompetisi" },
];

function Index() {
  return (
    <div>
      <section className="bg-hero rounded-b-[2rem] px-5 pb-10 pt-[calc(env(safe-area-inset-top)+1.5rem)] text-primary-foreground">
        <div className="flex items-center gap-2">
          <img src="/icon.svg" alt="" className="size-9" />
          <span className="text-lg font-extrabold tracking-tight">APSSI-BolaID</span>
        </div>
        <h1 className="mt-8 text-3xl font-extrabold leading-tight tracking-tight">
          Satu identitas untuk seluruh perjalanan sepakbola Sulsel.
        </h1>
        <p className="mt-3 text-sm text-primary-foreground/80">
          Menghubungkan PSSI, APSSI, SSB, klub, pelatih, wasit, pemain, dan orang tua — tanpa melebur kewenangan organisasi.
        </p>
        <div className="mt-6 flex gap-3">
          <Link to="/football-id" className="rounded-full bg-card px-5 py-3 text-sm font-bold text-primary shadow-card">
            Dapatkan Football ID
          </Link>
          <Link to="/verifikasi" className="rounded-full border border-primary-foreground/40 px-5 py-3 text-sm font-semibold">
            Cek ID
          </Link>
        </div>
      </section>

      <section className="-mt-6 grid grid-cols-3 gap-3 px-5">
        {[
          { to: "/football-id" as const, icon: IdCard, label: "ID Saya" },
          { to: "/verifikasi" as const, icon: ShieldCheck, label: "Verifikasi" },
          { to: "/organisasi" as const, icon: Building2, label: "Organisasi" },
        ].map(({ to, icon: Icon, label }) => (
          <Link key={to} to={to} className="flex flex-col items-center gap-2 rounded-2xl bg-card p-4 text-xs font-semibold shadow-card">
            <span className="grid size-10 place-items-center rounded-xl bg-secondary text-accent">
              <Icon className="size-5" aria-hidden />
            </span>
            {label}
          </Link>
        ))}
      </section>

      <section className="px-5 pt-8">
        <h2 className="text-base font-bold">Modul yang sedang disiapkan</h2>
        <p className="mt-1 text-sm text-muted-foreground">Diaktifkan bertahap selama masa pilot.</p>
        <ul className="mt-4 grid grid-cols-2 gap-3">
          {roadmap.map(({ icon: Icon, label }) => (
            <li key={label} className="flex items-center gap-3 rounded-2xl border bg-card p-4 text-sm font-medium">
              <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0">{label}</span>
            </li>
          ))}
        </ul>
      </section>

      <p className="px-5 pt-8 text-xs text-muted-foreground">
        Versi pilot terkontrol. Football ID adalah identitas platform, bukan pengganti nomor registrasi resmi federasi.
      </p>
    </div>
  );
}
