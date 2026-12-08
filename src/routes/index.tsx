import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import {
  ShieldCheck,
  Building2,
  IdCard,
  Trophy,
  Users,
  GraduationCap,
  ArrowRight,
  Search,
  CheckCircle2,
  Lock,
  FileCheck2,
  QrCode,
  MapPin,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "APSSI-BolaID - Portal Resmi Ekosistem Sepakbola Sulawesi Selatan" },
      {
        name: "description",
        content:
          "Satu identitas digital resmi sepakbola Sulawesi Selatan untuk pemain, pelatih, wasit, SSB, dan klub. Dikelola bersama APSSI Sulsel dan Asprov PSSI Sulsel.",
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

function Homepage() {
  const navigate = useNavigate();
  const [searchId, setSearchId] = useState("");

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
      <header className="sticky top-0 z-50 border-b border-border/80 bg-background/95 backdrop-blur-md">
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
                <span className="rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-bold text-success">SULSEL RESMI</span>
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

      <section className="relative overflow-hidden bg-hero py-14 text-primary-foreground sm:py-20 lg:py-24">
        <div className="pointer-events-none absolute inset-0 opacity-10">
          <div className="absolute -left-20 -top-20 size-96 rounded-full bg-white blur-3xl" />
          <div className="absolute -bottom-20 right-0 size-96 rounded-full bg-accent blur-3xl" />
        </div>

        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-3 py-1 text-xs font-semibold backdrop-blur">
                <CheckCircle2 className="size-3.5 text-success-foreground" />
                <span>Pusat Data Terpadu Sepakbola Sulawesi Selatan</span>
              </div>

              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.15]">
                Satu Identitas Digital, Melindungi Seluruh Karier Sepakbola Anda.
              </h1>

              <p className="mt-4 text-base leading-relaxed text-primary-foreground/85 sm:text-lg">
                Menghubungkan <strong>Asprov PSSI Sulsel</strong>, <strong>APSSI Sulsel</strong>, 24 Askab/Askot, ratusan SSB/Klub, pelatih berlisensi, dan atlet usia dini dalam satu paspor karier yang sah dan terlindungi UU PDP.
              </p>

              <div className="mt-8 flex flex-wrap gap-3.5">
                <Link to="/auth" className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-primary shadow-lg transition-transform hover:-translate-y-0.5 hover:bg-white/95">
                  <IdCard className="size-4" />
                  Dapatkan Football ID
                </Link>
                <Link to="/kompetisi" className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur transition-all hover:bg-white/20">
                  <Trophy className="size-4" />
                  Jadwal &amp; Klasemen Turnamen
                </Link>
                <Link to="/organisasi" className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur transition-all hover:bg-white/20">
                  <Building2 className="size-4" />
                  Direktori Klub dan SSB
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-4 text-xs text-primary-foreground/75">
                <span className="flex items-center gap-1.5"><Lock className="size-3.5" /> Enkripsi KTP dan KK Terverifikasi</span>
                <span className="flex items-center gap-1.5"><ShieldCheck className="size-3.5" /> Perlindungan Hak Atlet Anak</span>
                <span className="flex items-center gap-1.5"><FileCheck2 className="size-3.5" /> Dokumen Ber-QR Anti-Fraud</span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-white/20 bg-card p-6 text-card-foreground shadow-2xl sm:p-8">
                <div className="flex items-center gap-3 border-b border-border pb-4">
                  <div className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary"><QrCode className="size-6" /></div>
                  <div>
                    <h2 className="text-base font-bold text-foreground sm:text-lg">Verifikasi Cepat Football ID</h2>
                    <p className="text-xs text-muted-foreground">Cek status keabsahan atlet, lisensi pelatih, atau KTA</p>
                  </div>
                </div>

                <form onSubmit={handleQuickVerify} className="mt-5 space-y-3.5">
                  <div>
                    <label htmlFor="football-id-input" className="block text-xs font-semibold text-muted-foreground">Masukkan Nomor Football ID / Kode KTA</label>
                    <div className="relative mt-1.5">
                      <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        id="football-id-input"
                        type="text"
                        value={searchId}
                        onChange={(event) => setSearchId(event.target.value)}
                        placeholder="Contoh: BID-SS-2026-0001"
                        className="w-full rounded-xl border border-input bg-background py-2.5 pl-10 pr-4 text-sm font-medium uppercase tracking-wider text-foreground placeholder:normal-case placeholder:tracking-normal placeholder:text-muted-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                      />
                    </div>
                  </div>
                  <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground shadow transition-all hover:bg-primary/90">
                    <ShieldCheck className="size-4" />
                    Periksa Keabsahan ID
                  </button>
                  <div className="pt-2 text-center">
                    <Link to="/verifikasi" className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">
                      Atau gunakan kamera untuk memindai QR dinamis
                      <ArrowRight className="size-3" />
                    </Link>
                  </div>
                </form>

                <div className="mt-5 rounded-xl bg-muted/60 p-3 text-[11px] text-muted-foreground">
                  <p><strong>Catatan:</strong> Verifikasi publik hanya menampilkan data minimum yang disahkan sesuai amanat UU Perlindungan Data Pribadi (UU PDP No. 27/2022).</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-card">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-4 sm:gap-8">
            <div className="flex flex-col border-r border-border/60 pr-4 sm:pr-0"><span className="text-2xl font-black text-primary sm:text-3xl">24</span><span className="mt-1 text-xs font-semibold text-foreground">Kabupaten dan Kota</span><span className="text-[11px] text-muted-foreground">Terintegrasi se-Sulawesi Selatan</span></div>
            <div className="flex flex-col border-r border-border/60 pr-4 sm:pr-0"><span className="text-2xl font-black text-primary sm:text-3xl">100%</span><span className="mt-1 text-xs font-semibold text-foreground">Kepatuhan UU PDP</span><span className="text-[11px] text-muted-foreground">Log akses berkeamanan tinggi</span></div>
            <div className="flex flex-col border-r border-border/60 pr-4 sm:pr-0"><span className="text-2xl font-black text-primary sm:text-3xl">Anti-Fraud</span><span className="mt-1 text-xs font-semibold text-foreground">QR Dinamis Terenkripsi</span><span className="text-[11px] text-muted-foreground">Cegah rekayasa usia dan pencurian identitas</span></div>
            <div className="flex flex-col"><span className="text-2xl font-black text-primary sm:text-3xl">Sah dan Teruji</span><span className="mt-1 text-xs font-semibold text-foreground">Regulasi Mutasi Resmi</span><span className="text-[11px] text-muted-foreground">Transfer permanen dan peminjaman turnamen</span></div>
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="rounded-full bg-accent/10 px-3 py-1 text-xs font-bold text-accent">EKOSISTEM DIGITAL TERPADU</span>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">Layanan Khusus untuk Setiap Pelaku Sepakbola</h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground">Dirancang untuk menjaga hak pembinaan, integritas kompetisi, dan transparansi administrasi tanpa melebur kewenangan organisasi.</p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <article className="group rounded-2xl border border-border bg-card p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md"><div className="grid size-12 place-items-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground"><Users className="size-6" /></div><h3 className="mt-4 text-base font-bold text-foreground">Pemain dan Wali Sah</h3><p className="mt-2 text-xs leading-relaxed text-muted-foreground">Satu Football ID seumur hidup dengan perlindungan atlet anak di bawah 18 tahun, bukti hubungan keluarga terverifikasi, dan KTA Digital resmi.</p><Link to="/auth" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">Registrasi Atlet <ArrowRight className="size-3" /></Link></article>
            <article className="group rounded-2xl border border-border bg-card p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md"><div className="grid size-12 place-items-center rounded-xl bg-accent/10 text-accent transition-colors group-hover:bg-accent group-hover:text-white"><GraduationCap className="size-6" /></div><h3 className="mt-4 text-base font-bold text-foreground">Pelatih Lisensi APSSI</h3><p className="mt-2 text-xs leading-relaxed text-muted-foreground">Pencatatan lisensi resmi kepelatihan, portofolio pembinaan klub/SSB, serta akses penunjukan pelatih kepala pada kompetisi terdaftar.</p><Link to="/organisasi" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">Direktori APSSI <ArrowRight className="size-3" /></Link></article>
            <article className="group rounded-2xl border border-border bg-card p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md"><div className="grid size-12 place-items-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground"><Building2 className="size-6" /></div><h3 className="mt-4 text-base font-bold text-foreground">Klub dan Akademi SSB</h3><p className="mt-2 text-xs leading-relaxed text-muted-foreground">Kelola antrean registrasi skuad, alokasi nomor punggung anti-bentrok, mutasi antar-klub, serta izin peminjaman pemain untuk turnamen.</p><Link to="/klub" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">Portal Pengurus Klub <ArrowRight className="size-3" /></Link></article>
            <article className="group rounded-2xl border border-border bg-card p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md"><div className="grid size-12 place-items-center rounded-xl bg-warning/15 text-warning-foreground transition-colors group-hover:bg-warning group-hover:text-white"><Trophy className="size-6" /></div><h3 className="mt-4 text-base font-bold text-foreground">Kompetisi dan Wasit</h3><p className="mt-2 text-xs leading-relaxed text-muted-foreground">Pengecekan keabsahan susunan pemain di lapangan, validasi surat rekomendasi transfer PDF ber-QR, dan verifikasi status aktif tanpa sengketa.</p><Link to="/verifikasi" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">Alat Verifikasi <ArrowRight className="size-3" /></Link></article>
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-muted/30 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="text-center"><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">ALUR MUDAH DAN TERSTANDAR</span><h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">3 Langkah Mendapatkan Football ID Resmi</h2><p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">Proses registrasi mandiri transparan dengan validasi bertingkat oleh admin wilayah.</p></div>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            <div className="relative rounded-2xl border border-border bg-card p-6 shadow-sm"><span className="absolute -top-3 left-6 inline-flex size-7 items-center justify-center rounded-full bg-primary text-xs font-black text-primary-foreground">1</span><h4 className="mt-2 text-base font-bold text-foreground">Daftar dan Unggah Berkas</h4><p className="mt-2 text-xs leading-relaxed text-muted-foreground">Buat akun dengan nomor telepon aktif, unggah KTP/KIA/Akte Kelahiran, dan sertakan persetujuan wali digital bila berusia di bawah 18 tahun.</p></div>
            <div className="relative rounded-2xl border border-border bg-card p-6 shadow-sm"><span className="absolute -top-3 left-6 inline-flex size-7 items-center justify-center rounded-full bg-primary text-xs font-black text-primary-foreground">2</span><h4 className="mt-2 text-base font-bold text-foreground">Verifikasi Dokumen Wilayah</h4><p className="mt-2 text-xs leading-relaxed text-muted-foreground">Admin Askab/Askot dan Asprov memverifikasi keabsahan data, mengecek anti-duplikasi nomor identitas, dan memastikan kelayakan kategori usia.</p></div>
            <div className="relative rounded-2xl border border-border bg-card p-6 shadow-sm"><span className="absolute -top-3 left-6 inline-flex size-7 items-center justify-center rounded-full bg-primary text-xs font-black text-primary-foreground">3</span><h4 className="mt-2 text-base font-bold text-foreground">Terbit KTA Digital dan Paspor</h4><p className="mt-2 text-xs leading-relaxed text-muted-foreground">Football ID aktif seketika. Kartu digital dengan QR dinamis siap digunakan untuk bergabung ke SSB, registrasi turnamen, atau unduh PDF resolusi cetak.</p></div>
          </div>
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
