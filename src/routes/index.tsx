import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import {
  ShieldCheck,
  Building2,
  Trophy,
  GraduationCap,
  ArrowRight,
  Search,
  CheckCircle2,
  QrCode,
  MapPin,
  ChevronRight,
  Sparkles,
  Award,
  Users,
  Phone,
} from "lucide-react";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from "@/components/ui/carousel";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "APSSI-BolaID — Portal Resmi Sepakbola Sulawesi Selatan" },
      {
        name: "description",
        content:
          "Portal resmi terpadu Asprov PSSI Sulsel dan APSSI Sulsel. Paspor digital atlet, verifikasi KTA, lisensi pelatih, kompetisi usia dini, dan mutasi pemain.",
      },
      { property: "og:title", content: "APSSI-BolaID - Portal Resmi Sepakbola Sulsel" },
      {
        property: "og:description",
        content:
          "Identitas digital sepakbola Sulawesi Selatan dengan perlindungan data pribadi dan verifikasi keabsahan terintegrasi.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Homepage,
});

const HERO_SLIDES = [
  {
    tag: "PASPOR DIGITAL ATLET",
    title: "Satu Identitas Resmi, Melindungi Karier Seumur Hidup",
    description: "Football ID resmi terdaftar di Asprov PSSI Sulsel dengan QR dinamis anti-fraud, perlindungan anak di bawah 18 tahun, dan kepatuhan UU PDP.",
    ctaText: "Dapatkan Football ID",
    ctaLink: "/auth",
    badgeColor: "bg-primary text-primary-foreground",
    accent: "from-blue-900 via-slate-900 to-indigo-950",
  },
  {
    tag: "STANDARISASI APSSI SULSEL",
    title: "Pelatih Berlisensi Resmi Membangun Masa Depan Sepakbola",
    description: "Pencatatan lisensi D Nasional hingga AFC Pro, kurikulum pembinaan Filanesia, dan penunjukan resmi pelatih kepala tim SSB/Klub.",
    ctaText: "Direktori Pelatih",
    ctaLink: "/organisasi",
    badgeColor: "bg-amber-500 text-slate-950",
    accent: "from-slate-900 via-amber-950/40 to-slate-950",
  },
  {
    tag: "KOMPETISI & MATCH CENTER",
    title: "Pusat Jadwal, Klasemen & Formulir DSP Resmi",
    description: "Dukungan format pertandingan festival 5v5, 7v7, 9v9, hingga 11v11 dengan screening digital terintegrasi dan cetak DSP PDF ber-QR.",
    ctaText: "Buka Match Center",
    ctaLink: "/kompetisi",
    badgeColor: "bg-emerald-600 text-white",
    accent: "from-slate-900 via-emerald-950/40 to-slate-950",
  },
  {
    tag: "PERLINDUNGAN ATLET ANAK",
    title: "Safeguarding Terintegrasi untuk Generasi Sepakbola Indonesia",
    description: "Persetujuan wali digital, data minimum, dan proses verifikasi bertingkat untuk menjaga hak, keselamatan, dan privasi atlet junior.",
    ctaText: "Buka Portal Wali",
    ctaLink: "/auth",
    badgeColor: "bg-sky-500 text-slate-950",
    accent: "from-slate-900 via-sky-950/50 to-slate-950",
  },
] as const;

const QUICK_ACTIONS = [
  { title: "Cek Keabsahan ID / KTA", subtitle: "Pindai QR atau masukkan nomor ID atlet & lisensi pelatih", icon: QrCode, link: "/verifikasi", badge: "Verifikasi Instan", color: "text-amber-500 bg-amber-500/10 border-amber-500/20" },
  { title: "Jadwal & Klasemen Turnamen", subtitle: "Lihat hasil laga, susunan pemain, dan top scorer", icon: Trophy, link: "/kompetisi", badge: "Match Center", color: "text-blue-500 bg-blue-500/10 border-blue-500/20" },
  { title: "Direktori Pelatih APSSI", subtitle: "Cari pelatih berlisensi D Nasional, C, B, A, hingga AFC Pro", icon: GraduationCap, link: "/organisasi", badge: "APSSI Sulsel", color: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20" },
  { title: "Portal Pengurus SSB & Klub", subtitle: "Kelola skuad, mutasi pemain, dan pendaftaran kompetisi", icon: Building2, link: "/klub", badge: "Manajemen Tim", color: "text-indigo-500 bg-indigo-500/10 border-indigo-500/20" },
] as const;

const FEATURED_TOURNAMENTS = [
  { name: "Piala Asprov PSSI Sulsel U-15", category: "U-15 Junior", format: "11 vs 11", status: "Sedang Berlangsung", statusColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400", teamsCount: 16, venue: "Stadion Barombong, Makassar" },
  { name: "Festival Filanesia APSSI Grassroots", category: "U-10 & U-12", format: "7 vs 7", status: "Pendaftaran Dibuka", statusColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400", teamsCount: 24, venue: "Lapangan Karebosi, Makassar" },
  { name: "Piala Soeratin Rayon Sulsel", category: "U-17 Remaja", format: "11 vs 11", status: "Akan Datang", statusColor: "bg-amber-500/15 text-amber-600 dark:text-amber-400", teamsCount: 20, venue: "Parepare & Bone" },
] as const;

const APSSI_REGIONAL_OFFICES = [
  { region: "Sulawesi Selatan (Provinsi)", chairman: "Drs. H. M. Agus Arifin Nu'mang, M.S.", status: "Pengprov Aktif", address: "Jl. Urip Sumoharjo No. 234, Makassar", phone: "+62 811-445-901" },
  { region: "Kota Makassar", chairman: "Drs. Syamsuddin Umar, M.Si.", status: "Pengcab Aktif", address: "Kompleks Olahraga Karebosi", phone: "+62 812-421-889" },
  { region: "Kabupaten Gowa", chairman: "H. Assegaf Razak", status: "Pengcab Aktif", address: "Stadion Kalegowa, Sungguminasa", phone: "+62 852-998-112" },
  { region: "Kabupaten Maros", chairman: "Yusrifar Djafar", status: "Pengcab Aktif", address: "Jl. Jenderal Sudirman, Maros", phone: "+62 813-556-783" },
  { region: "Kota Parepare", chairman: "Faisal Amir, S.Pd.", status: "Pengcab Aktif", address: "Kompleks Gelora B.J. Habibie", phone: "+62 821-900-452" },
  { region: "Kabupaten Bone", chairman: "Andi Baso Ryadi Mappasulle", status: "Pengcab Aktif", address: "Stadion Lapatau Matanna Tikka, Watampone", phone: "+62 812-411-903" },
  { region: "Kota Palopo & Luwu Raya", chairman: "Parambung, S.Sos.", status: "Pengcab Aktif", address: "Stadion Lagaligo, Palopo", phone: "+62 853-401-229" },
  { region: "Kabupaten Bulukumba", chairman: "Ahmad Dani, M.Pd.", status: "Pengcab Aktif", address: "Stadion Mini Bulukumba", phone: "+62 813-429-001" },
] as const;

type CompetitionRow = {
  id: string;
  name: string;
  season: string;
  status: string;
  max_squad_size: number;
  venue: string | null;
  age_categories: { name: string } | null;
};

type CompetitionQueryClient = {
  from: (table: "competitions") => {
    select: (columns: string) => {
      order: (column: string, options: { ascending: boolean }) => {
        limit: (count: number) => Promise<{ data: CompetitionRow[] | null }>;
      };
    };
  };
};

const SPOTLIGHT_COACHES = [
  { name: "Syamsuddin Umar", license: "A AFC / PSSI", role: "Instruktur & Dewan Penasihat APSSI Sulsel", region: "Makassar" },
  { name: "Assegaf Razak", license: "A AFC", role: "Pelatih Kepala Elite Youth", region: "Sulawesi Selatan" },
  { name: "Yusrifar Djafar", license: "B AFC", role: "Pembina Akademi Grassroots", region: "Gowa / Makassar" },
] as const;

function Homepage() {
  const navigate = useNavigate();
  const [searchId, setSearchId] = useState("");
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroHovered, setHeroHovered] = useState(false);
  const [heroApi, setHeroApi] = useState<CarouselApi>();
  const [tournamentApi, setTournamentApi] = useState<CarouselApi>();
  const [coachApi, setCoachApi] = useState<CarouselApi>();
  const [apssiApi, setApssiApi] = useState<CarouselApi>();
  const [dbTournaments, setDbTournaments] = useState<CompetitionRow[]>([]);
  const [dbCoaches, setDbCoaches] = useState<Array<{ full_name: string; highest_license: string; specialization: string | null; regency: string | null }>>([]);

  useEffect(() => {
    const competitionClient = supabase as unknown as CompetitionQueryClient;
    void competitionClient
      .from("competitions")
      .select("id, name, season, status, max_squad_size, venue, age_categories(name)")
      .order("created_at", { ascending: false })
      .limit(8)
      .then(({ data }) => {
        if (data) setDbTournaments(data);
      });
  }, []);

  useEffect(() => {
    void supabase.rpc("get_public_coaches_directory", { _limit: 8 }).then(({ data }) => {
      if (data) setDbCoaches(data as typeof dbCoaches);
    });
  }, []);

  useEffect(() => { if (!heroApi || heroHovered) return; const timer = setInterval(() => heroApi.scrollNext(), 6000); return () => clearInterval(timer); }, [heroApi, heroHovered]);
  useEffect(() => { if (!tournamentApi) return; const timer = setInterval(() => tournamentApi.scrollNext(), 7000); return () => clearInterval(timer); }, [tournamentApi]);
  useEffect(() => { if (!coachApi) return; const timer = setInterval(() => coachApi.scrollNext(), 6500); return () => clearInterval(timer); }, [coachApi]);
  useEffect(() => { if (!apssiApi) return; const timer = setInterval(() => apssiApi.scrollNext(), 7500); return () => clearInterval(timer); }, [apssiApi]);

  const handleQuickVerify = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = searchId.trim();
    if (!trimmed) return;
    void navigate({
      to: "/verifikasi",
      search: { id: trimmed },
    });
  };

  return (
    <div className="min-h-screen bg-background text-foreground antialiased selection:bg-accent selection:text-white">
      <header className="sticky top-0 z-50 border-b border-border/80 os-glass">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex shrink-0 items-center gap-2">
              <img src="/images/logo_pssi.png" alt="Asprov PSSI Sulsel" className="h-9 w-auto object-contain sm:h-11" />
              <div className="h-6 w-px bg-border" />
              <img src="/images/logo_apssi.png" alt="APSSI Sulsel" className="h-9 w-auto object-contain sm:h-11" />
            </div>
            <div className="hidden min-w-0 flex-col sm:flex">
              <div className="flex items-center gap-1.5">
                <span className="text-base font-extrabold tracking-tight text-foreground sm:text-lg">APSSI-BolaID</span>
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">PORTAL RESMI SULSEL</span>
              </div>
              <span className="truncate text-[11px] font-medium text-muted-foreground">Ekosistem Digital Sepakbola Sulawesi Selatan</span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <Link to="/verifikasi" className="hidden items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted sm:inline-flex">
              <QrCode className="size-4 text-accent" />
              Verifikasi KTA
            </Link>
            <Link to="/auth" className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-primary-foreground shadow-sm transition-all hover:bg-primary/90 sm:px-3.5">
              Masuk Portal
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <div className="border-b border-border/70 bg-card">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-foreground">
            <ShieldCheck className="size-4 shrink-0 text-primary" />
            <span className="truncate">Pusat Data Sepakbola Usia Dini &amp; Amatir Sulawesi Selatan</span>
            <span className="ml-auto hidden whitespace-nowrap text-muted-foreground lg:inline">Musim 2026/2027 · UU PDP Aktif · WITA</span>
          </div>
          <form onSubmit={handleQuickVerify} className="flex min-w-0 gap-2 lg:w-[420px]">
            <div className="relative min-w-0 flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input type="text" value={searchId} onChange={(event) => setSearchId(event.target.value)} placeholder="ID atlet atau nama klub" className="min-h-11 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <button type="submit" className="min-h-11 rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground">Cek</button>
          </form>
        </div>
      </div>

      <section className="relative bg-primary text-primary-foreground" onMouseEnter={() => setHeroHovered(true)} onMouseLeave={() => setHeroHovered(false)}>
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <Carousel
            opts={{ loop: true }}
            setApi={(api) => {
              if (!api) return;
              setHeroApi(api);
              const updateIndex = () => setHeroIndex(api.selectedScrollSnap());
              updateIndex();
              api.on("select", updateIndex);
            }}
            className="w-full"
          >
            <CarouselContent>
              {HERO_SLIDES.map((slide, index) => (
                <CarouselItem key={index}>
                  <div className={`relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br ${slide.accent} p-6 shadow-2xl sm:p-10 lg:p-12`}>
                    <div className="relative z-10 max-w-2xl">
                      <span className={`inline-block rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider ${slide.badgeColor}`}>{slide.tag}</span>
                      <h1 className="mt-4 text-2xl font-black leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">{slide.title}</h1>
                      <p className="mt-3 text-xs leading-relaxed text-slate-300 sm:text-sm lg:text-base">{slide.description}</p>
                      <div className="mt-6 flex flex-wrap items-center gap-3">
                        <Link to={slide.ctaLink} className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-slate-950 shadow-md transition-transform hover:scale-105">{slide.ctaText}<ArrowRight className="size-3.5" /></Link>
                        <Link to="/verifikasi" className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur hover:bg-white/10"><QrCode className="size-3.5 text-amber-400" />Pindai QR</Link>
                      </div>
                    </div>
                    <Trophy className="pointer-events-none absolute -bottom-12 -right-12 size-72 text-white opacity-15" />
                  </div>
                </CarouselItem>
              ))}
            </CarouselContent>
            <div className="hidden sm:block"><CarouselPrevious className="left-4 bg-slate-900/80 text-white hover:bg-slate-800" /><CarouselNext className="right-4 bg-slate-900/80 text-white hover:bg-slate-800" /></div>
          </Carousel>
          <div className="mt-4 flex justify-center gap-2" aria-label="Indikator slide">
            {HERO_SLIDES.map((slide, index) => (
              <span key={slide.tag} className={`h-1.5 rounded-full transition-all ${heroIndex === index ? "w-8 bg-amber-400" : "w-2 bg-white/30"}`} />
            ))}
          </div>
        </div>
      </section>

      <section className="hidden border-y border-border/80 bg-card py-4 shadow-sm">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <form onSubmit={handleQuickVerify} className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex shrink-0 items-center gap-2 text-xs font-bold text-foreground"><ShieldCheck className="size-4 text-primary" /><span>Verifikasi Cepat:</span></div>
            <div className="relative flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input type="text" value={searchId} onChange={(event) => setSearchId(event.target.value)} placeholder="Masukkan Nomor Football ID / Lisensi..." className="w-full rounded-xl border border-input bg-background py-2 pl-9 pr-3 text-xs font-medium uppercase tracking-wider text-foreground placeholder:normal-case placeholder:tracking-normal placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary" /></div>
            <button type="submit" className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow transition hover:bg-primary/90">Cek Keabsahan</button>
          </form>
        </div>
      </section>

      <section className="border-y border-border bg-card py-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-6 text-center sm:grid-cols-4">
            <div className="border-r border-border/60 pr-2"><span className="text-2xl font-black text-primary sm:text-3xl">24</span><p className="mt-1 text-xs font-bold text-foreground">Askab & Askot</p><p className="text-[11px] text-muted-foreground">PSSI Se-Sulsel</p></div>
            <div className="border-r border-border/60 pr-2"><span className="text-2xl font-black text-primary sm:text-3xl">100+</span><p className="mt-1 text-xs font-bold text-foreground">SSB & Klub</p><p className="text-[11px] text-muted-foreground">Ekosistem Pembinaan</p></div>
            <div className="border-r border-border/60 pr-2"><span className="text-2xl font-black text-primary sm:text-3xl">QR 30s</span><p className="mt-1 text-xs font-bold text-foreground">Dinamis Anti-Fraud</p><p className="text-[11px] text-muted-foreground">Cegah Pemalsuan ID</p></div>
            <div><span className="text-2xl font-black text-primary sm:text-3xl">Filanesia</span><p className="mt-1 text-xs font-bold text-foreground">Standar Kurikulum</p><p className="text-[11px] text-muted-foreground">Pembinaan Terstruktur</p></div>
          </div>
        </div>
      </section>

      <section className="py-8 sm:py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between"><div><h2 className="text-lg font-black tracking-tight text-foreground sm:text-2xl">Layanan Ekosistem Utama</h2><p className="mt-0.5 text-xs text-muted-foreground">Pilih portal sesuai peran dan kebutuhan operasional Anda.</p></div></div>
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            {QUICK_ACTIONS.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.title} to={item.link} className="group os-card-hover flex min-h-44 flex-col justify-between rounded-lg border border-border/80 bg-card p-4 shadow-sm sm:p-5">
                  <div><div className="flex items-center justify-between"><div className={`grid size-11 place-items-center rounded-xl border ${item.color}`}><Icon className="size-5" /></div><span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{item.badge}</span></div><h3 className="mt-4 text-sm font-bold text-foreground transition-colors group-hover:text-primary">{item.title}</h3><p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{item.subtitle}</p></div>
                  <div className="mt-4 flex items-center gap-1 text-xs font-bold text-primary"><span>Buka Layanan</span><ChevronRight className="size-3.5 transition-transform group-hover:translate-x-1" /></div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="border-t border-border/80 bg-muted/30 py-8 sm:py-12">
        <div className="mx-auto grid max-w-7xl gap-4 px-4 sm:px-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,.65fr)] lg:px-8">
          <Card className="min-w-0 overflow-hidden rounded-lg border-border/80">
            <CardContent className="p-0">
              <div className="flex items-center justify-between border-b px-4 py-3">
                <div><p className="text-xs font-semibold text-primary">Jadwal kompetisi</p><h2 className="text-base font-bold">Agenda resmi terbaru</h2></div>
                <Link to="/kompetisi" className="text-xs font-bold text-primary">Lihat semua</Link>
              </div>
              <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Kompetisi</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Kategori</TableHead></TableRow></TableHeader><TableBody>{dbTournaments.length ? dbTournaments.slice(0, 5).map((row) => <TableRow key={row.id} className="os-table-row"><TableCell className="font-semibold">{row.name}</TableCell><TableCell><span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] font-semibold text-primary">{row.status}</span></TableCell><TableCell className="text-right text-muted-foreground">{row.age_categories?.name ?? "Semua kategori"}</TableCell></TableRow>) : <TableRow><TableCell colSpan={3} className="py-8 text-center text-muted-foreground">Belum ada agenda kompetisi tersedia.</TableCell></TableRow>}</TableBody></Table></div>
            </CardContent>
          </Card>
          <Card className="min-w-0 rounded-lg border-border/80"><CardContent className="p-4"><p className="text-xs font-semibold text-primary">Klasemen sementara</p><h2 className="mt-1 text-base font-bold">Grup unggulan</h2><div className="mt-3 rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Pilih kompetisi aktif untuk membuka klasemen.</div></CardContent></Card>
        </div>
      </section>

      <section className="border-t border-border/80 bg-card py-8 sm:py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between"><div><div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-primary"><Trophy className="size-3.5" /><span>KOMPETISI & TURNAMEN RESMI</span></div><h2 className="mt-1 text-lg font-black tracking-tight text-foreground sm:text-2xl">Jadwal & Agenda Turnamen Sulsel</h2></div><Link to="/kompetisi" className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline">Lihat Semua Laga <ArrowRight className="size-3" /></Link></div>
          <Carousel opts={{ loop: true, align: "start" }} setApi={setTournamentApi} className="w-full"><CarouselContent className="-ml-3">
            {(dbTournaments.length > 0 ? dbTournaments.map((item) => ({ name: item.name, category: item.age_categories?.name ?? "Semua Usia", status: item.status, format: `${item.max_squad_size} vs ${item.max_squad_size}`, teamsCount: null, venue: item.venue ?? "Sulawesi Selatan", statusColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" })) : FEATURED_TOURNAMENTS).map((tournament) => (
              <CarouselItem key={tournament.name} className="pl-3 md:basis-1/2 lg:basis-1/3"><Card className="h-full border-border/80 shadow-sm transition hover:shadow-md"><CardContent className="flex h-full flex-col justify-between p-5"><div><div className="flex items-center justify-between"><span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold text-primary">{"category" in tournament ? tournament.category : ""}</span><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${tournament.statusColor}`}>{tournament.status}</span></div><h3 className="mt-3 line-clamp-1 text-sm font-bold text-foreground">{tournament.name}</h3><div className="mt-3 space-y-1.5 text-xs text-muted-foreground"><div className="flex items-center gap-2"><Sparkles className="size-3.5 text-amber-500" /><span>Format {"format" in tournament ? tournament.format : "11 vs 11"}</span></div><div className="flex items-center gap-2"><MapPin className="size-3.5" /><span className="truncate">{tournament.venue}</span></div></div></div><div className="mt-4 border-t border-border pt-3"><Link to="/kompetisi" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">Detail Turnamen <ChevronRight className="size-3" /></Link></div></CardContent></Card></CarouselItem>
            ))}
          </CarouselContent></Carousel>
        </div>
      </section>

      <section className="py-8 sm:py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between"><div><div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-600 dark:text-amber-400"><GraduationCap className="size-3.5" /><span>DIREKTORI RESMI APSSI SULAWESI SELATAN</span></div><h2 className="mt-1 text-lg font-black tracking-tight text-foreground sm:text-2xl">Pelatih Berlisensi Terdaftar</h2></div><Link to="/organisasi" className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline">Semua Pelatih <ArrowRight className="size-3" /></Link></div>
          <Carousel opts={{ loop: true, align: "start" }} setApi={setCoachApi} className="w-full"><CarouselContent className="-ml-3">
            {(dbCoaches.length > 0 ? dbCoaches.map((coach) => ({ name: coach.full_name, license: coach.highest_license, role: coach.specialization ?? "Pelatih Terdaftar APSSI Sulsel", region: coach.regency ?? "Sulsel" })) : SPOTLIGHT_COACHES.map((coach) => ({ name: coach.name, license: coach.license, role: coach.role, region: coach.region }))).map((coach) => (
              <CarouselItem key={coach.name} className="pl-3 md:basis-1/2 lg:basis-1/3"><div className="flex h-full flex-col justify-between rounded-2xl border border-border/80 bg-card p-5 shadow-sm"><div><div className="flex items-center justify-between"><span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-700 dark:text-amber-300">Lisensi {coach.license}</span><Award className="size-4 text-amber-500" /></div><h3 className="mt-3 text-sm font-bold text-foreground">{coach.name}</h3><p className="mt-1 text-xs text-muted-foreground">{coach.role}</p></div><div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground"><span className="flex items-center gap-1"><MapPin className="size-3" />{coach.region}</span><span className="flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="size-3" />Terverifikasi APSSI</span></div></div></CarouselItem>
            ))}
          </CarouselContent></Carousel>
        </div>
      </section>

      <section className="border-t border-border bg-muted/20 py-8 sm:py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6"><div className="mb-6 flex items-center justify-between"><div><div className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400"><Users className="size-4" /><span>JARINGAN PENGURUS DAERAH</span></div><h2 className="mt-1 text-lg font-black tracking-tight sm:text-2xl">APSSI Provinsi &amp; Pengcab Kab/Kota Se-Sulsel</h2></div><Link to="/organisasi" className="flex items-center gap-1 text-xs font-bold text-primary hover:underline">Direktori Asosiasi <ArrowRight className="size-3" /></Link></div>
          <Carousel opts={{ loop: true, align: "start" }} setApi={setApssiApi} className="w-full"><CarouselContent className="-ml-3">{APSSI_REGIONAL_OFFICES.map((item) => (
            <CarouselItem key={item.region} className="pl-3 md:basis-1/2 lg:basis-1/3"><div className="flex h-full flex-col justify-between rounded-2xl border border-border/80 bg-card p-5 shadow-sm"><div><div className="flex items-center justify-between"><span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold text-primary">{item.status}</span><Building2 className="size-4 text-primary" /></div><h3 className="mt-3 text-sm font-bold text-foreground">{item.region}</h3><div className="mt-2 space-y-1 text-xs"><p className="font-semibold text-foreground">Ketua / Pimpinan:</p><p className="text-muted-foreground">{item.chairman}</p></div></div><div className="mt-4 space-y-1 border-t border-border pt-3 text-[11px] text-muted-foreground"><p className="flex items-center gap-1 truncate"><MapPin className="size-3" />{item.address}</p><p className="flex items-center gap-1 font-medium text-primary"><Phone className="size-3" />{item.phone}</p></div></div></CarouselItem>
          ))}</CarouselContent></Carousel>
        </div>
      </section>

      <section className="bg-hero py-14 text-primary-foreground sm:py-16">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="text-2xl font-extrabold sm:text-3xl">Siap Membawa Sepakbola Sulawesi Selatan ke Era Modern?</h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-primary-foreground/80 sm:text-base">Bergabunglah bersama ribuan atlet, pelatih, dan pengurus SSB yang telah terdata dalam ekosistem resmi APSSI-BolaID.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-4"><Link to="/auth" className="rounded-xl bg-white px-6 py-3 text-sm font-bold text-primary shadow-lg transition-transform hover:scale-105 hover:bg-white/95">Mulai Pendaftaran Sekarang</Link><Link to="/organisasi" className="rounded-xl border border-white/30 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur transition-all hover:bg-white/20">Cari SSB dan Klub Terdaftar</Link></div>
        </div>
      </section>

      <footer className="border-t border-border bg-card py-12 text-muted-foreground">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-3 lg:col-span-2"><div className="flex items-center gap-2"><img src="/images/logo_pssi.png" alt="PSSI" className="h-8 w-auto object-contain" /><div className="h-5 w-px bg-border" /><img src="/images/logo_apssi.png" alt="APSSI" className="h-8 w-auto object-contain" /><span className="text-sm font-bold text-foreground">APSSI-BolaID Sulawesi Selatan</span></div><p className="text-xs leading-relaxed">Platform resmi tata kelola identitas digital, keabsahan atlet, lisensi kepelatihan, dan transfer pemain di bawah mandat Asosiasi Pelatih Sepakbola Seluruh Indonesia (APSSI) Sulsel bersama Asosiasi Provinsi (Asprov) PSSI Sulawesi Selatan.</p><div className="flex items-center gap-1.5 text-[11px] text-muted-foreground/80"><MapPin className="size-3.5" /><span>Sekretariat Bersama Sepakbola Sulawesi Selatan, Makassar</span></div></div>
            <div><h5 className="text-xs font-bold uppercase tracking-wider text-foreground">Layanan Mandiri</h5><ul className="mt-3 space-y-2 text-xs"><li><Link to="/verifikasi" className="hover:text-foreground">Verifikasi Football ID</Link></li><li><Link to="/football-id" className="hover:text-foreground">Cek KTA Digital Saya</Link></li><li><Link to="/klub" className="hover:text-foreground">Portal Pengurus Klub/SSB</Link></li><li><Link to="/organisasi" className="hover:text-foreground">Direktori SSB dan Asosiasi</Link></li></ul></div>
            <div><h5 className="text-xs font-bold uppercase tracking-wider text-foreground">Kepatuhan dan Hukum</h5><ul className="mt-3 space-y-2 text-xs"><li><span>UU Perlindungan Data Pribadi No. 27/2022</span></li><li><span>Pedoman Safeguarding Perlindungan Anak</span></li><li><span>Regulasi Registrasi dan Mutasi APSSI/PSSI</span></li><li><Link to="/auth" className="text-accent hover:underline">Masuk ke Akun</Link></li></ul></div>
          </div>
          <div className="mt-10 border-t border-border pt-6 text-center text-xs text-muted-foreground"><p>© {new Date().getFullYear()} APSSI-BolaID Sulawesi Selatan. Seluruh hak cipta dilindungi undang-undang.</p></div>
        </div>
      </footer>
    </div>
  );
}
