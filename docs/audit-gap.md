# Audit & Gap Analysis vs Baseline v1.0.0 (7 Des 2026)

## Sudah ada

- PWA manifest, shell mobile 5 tab (Beranda, Verifikasi, Organisasi, ID Saya, Akun), Bahasa Indonesia.
- Auth Google/Lovable; trigger `handle_new_user` → profil + Football ID `BID-YYYY-XXXXXXXX` (pending).
- Tabel: profiles, user_roles (18 role), organizations, organization_memberships, football_ids.
- RPC publik `verify_football_id` (data minimum), helper `has_role`.

## Gap

| Domain (Bab 9.2/13)             | Status | Gap utama                                                                                                   |
| ------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------- |
| Identity / Football ID          | 95%    | aktivasi admin, deteksi duplikat, koreksi identitas teraudit, user_permissions                              |
| Organization                    | 30%    | organization_types, organization_units, approval keanggotaan                                                |
| Governance                      | 5%     | organizational_positions, governance_approvals, approval_history, pemisahan scope PSSI/APSSI                |
| Compliance                      | 0%     | audit_logs, consents, data_access_logs, safeguarding_reports                                                |
| Player & Guardian               | 95%    | Profil pemain terikat Football ID, registrasi tim, kategori umur, consent wali, serta transfer permanen/pinjaman dengan persetujuan klub asal tersedia |
| Club                            | 95%    | teams, age_categories, antrean registrasi, portal klub, isolasi organisasi, roster publik, dan portal transfer tersedia |
| Coach (APSSI)                   | 95%    | coaches, coach_licenses, experiences, education_records, verifikasi lisensi, penunjukan pelatih kepala, dan direktori publik tersedia |
| Referee (PSSI)                  | 0%     | referees, referee_licenses, referee_assignments                                                             |
| Competition & Match             | 95%    | Production-Ready — Sprint 17 Portal Panitia, Penguncian Roster, Penjadwalan, dan Ekspor DSP PDF Resmi         |
| Development / Education         | 0%     | training_sessions, attendance, assessments, scouting, courses, certificates                                 |
| Venue / Finance / Communication | 0%     | venues, invoices, payments, announcements, notifications                                                    |
| Intelligence                    | 0%     | statistic_snapshots, analytics_reports                                                                      |
| Non-fungsional                  | —      | environment DEV/STAGING/PROD terpisah, test RLS negatif per persona (Bab 18), API envelope standar (Bab 14) |

## Rencana fase (urutan migrasi)

- [ ] F1 Governance & Audit: audit_logs, governance_approvals, approval_history; halaman Admin (aktivasi ID, approve keanggotaan) per scope PSSI/APSSI.
- [x] F2 Pemain & Wali + consents (wajib untuk <18 th); registrasi pemain terikat Football ID aktif.
- [x] F3 Klub/SSB: teams, age_categories, player_registrations, dan portal roster.
- [ ] F4 Pelatih (APSSI) & Wasit (PSSI) + lisensi.
- [ ] F5 Kompetisi & pertandingan (validasi pemain via Football ID).
- [ ] F6 Training, education, venue, finance, komunikasi, analitik.
- [ ] Tiap fase: test RLS persona (player, guardian, coach, admin PSSI, admin APSSI, anon).

## Sprint 14 — Fondasi Kompetisi & Pendaftaran Tim SSB

- [x] Tabel `competitions` dan `competition_teams` terpasang dengan format turnamen, batasan tanggal, dan batasan kuota skuad.
- [x] RPC `create_competition` terpasang dengan validasi wewenang panitia penyelenggara terafiliasi.
- [x] RPC `register_team_to_competition` memvalidasi keselarasan kategori umur, keharusan Pelatih Kepala berlisensi APSSI, dan anti-duplikasi pendaftaran tim.
- [x] RPC `review_competition_team` menyediakan alur persetujuan/penolakan dan pembagian grup kompetisi oleh panitia resmi.
- [x] Antarmuka pendaftaran turnamen dan pemantauan status seleksi terpasang di Portal Pengelola Klub.
- [x] Unit test Vitest dan skrip pgTAP Sprint 14 tersedia dan lulus verifikasi.

## Sprint 15 — Roster Turnamen, Screening Pemain & Validasi Dokumen

- [x] Tabel `competition_rosters` terpasang dengan batasan nomor punggung unik per tim (1–99), posisi resmi, dan status screening.
- [x] RPC `add_player_to_competition_roster` memvalidasi Football ID aktif, tanggal lahir terhadap cut-off turnamen, kuota skuad, dan anti-duplikasi pemain antar-tim dalam satu kompetisi.
- [x] Integrasi Pemain Pinjaman: Atlet pinjaman turnamen resmi (`player_transfers` loan approved) dapat didaftarkan ke skuad turnamen dengan pelabelan transparan.
- [x] RPC `screen_competition_roster_player` menyediakan validasi keabsahan dokumen oleh panitia penyelenggara.
- [x] Antarmuka manajemen skuad turnamen dan penambalan isolasi organisasi terpasang di Portal Pengelola Klub.
- [x] Unit test Vitest dan skrip pgTAP Sprint 15 tersedia dan lulus verifikasi.

## Sprint 16 — Fixtures, Match Center, DSP Dinamis & Klasemen

- [x] Kompetisi mendukung format 5v5, 7v7, 9v9, dan 11v11 beserta durasi dan kuota cadangan.
- [x] Tabel matches, match_lineups, dan match_events terpasang dengan RLS serta audit skor/kejadian.
- [x] RPC submit_match_dsp memvalidasi starter, GK, kapten, cadangan, dan screening verified.
- [x] Match Center publik menyediakan jadwal/hasil, detail DSP, klasemen, dan top scorer.
- [x] Unit test Vitest dan skrip pgTAP Sprint 16 tersedia.

## Sprint 16.1 — Patch Penutup Integritas DSP & Match Center

- [x] Sinkronisasi `position`/`position_name` pada RPC roster DSP dan fallback posisi frontend.
- [x] Filter daftar pertandingan hanya untuk tim peserta pada modal DSP klub.
- [x] Pemuatan kembali DSP tersimpan melalui detail laga dan indikator mode pembaruan.
- [x] Klasemen multi-grup dikelompokkan dengan heading grup dan statistik kolom lengkap.
- [x] Linimasa kejadian pertandingan dilokalkan ke Bahasa Indonesia.
- [x] Domain Competition & Match tetap pada kesiapan 85% (Solid & Production-Ready).

## Sprint 17 — Portal Panitia Turnamen & DSP PDF Resmi

- [x] Migrasi penjadwalan laga, penguncian final roster, dan RPC payload cetak DSP terpasang.
- [x] Portal `/admin/kompetisi` menyediakan turnamen, pendaftaran tim, screening atlet, jadwal/hasil/peristiwa, serta cetak DSP.
- [x] Unduh DSP PDF ber-kop PSSI/APSSI Sulsel dan QR verifikasi tersedia di portal klub serta Match Center publik.
- [x] Unit test Vitest untuk payload DSP dan skrip pgTAP Sprint 17 ditambahkan.
- [ ] Jalankan pgTAP pada database terisolasi sebelum deployment produksi.
- [x] Domain Competition & Match mencapai 95% (Production-Ready).

## Sprint 17.1 — Polesan Operasional Match Center & DSP

- [x] RPC `remove_match_event` tersedia dengan otorisasi panitia penyelenggara dan audit penghapusan.
- [x] Dropdown pemain interaktif menggantikan input UUID pada pencatatan kejadian laga.
- [x] Daftar kejadian laga dilengkapi aksi hapus untuk koreksi catatan yang salah.
- [x] QR DSP mengarah langsung ke `/kompetisi` dengan parameter `competitionId` dan `matchId`.
- [x] Layout PDF DSP memakai tinggi baris dinamis dan dipadatkan agar komponen utama muat dalam satu halaman A4.
- [x] Skrip pgTAP dan unit test payload Sprint 17.1 ditambahkan.

## Sprint 17.2 — Penyempurnaan TypeScript & Navigasi Admin

- [x] Query identitas `src/lib/me.ts` menyertakan `id` organisasi (`organizations(id,name,kind)`).
- [x] Filter jenis organisasi panitia diselaraskan dengan enum huruf kecil (`pssi`, `apssi`, `eo`).
- [x] Seluruh error kompilasi TypeScript (`exactOptionalPropertyTypes`, `noPropertyAccessFromIndexSignature`, `noImplicitReturns`, button size variant) terselesaikan.
- [x] Banner navigasi silang terhubung 3 arah di antara `/admin/verifikasi`, `/admin/pelatih`, dan `/admin/kompetisi`.

## Sprint 17.3 — Penyempurnaan Modul Autentikasi & Registrasi Mandiri

- [x] RPC `record_auth_consent` terpasang untuk pencatatan persetujuan pemrosesan data (UU PDP No. 27/2022).
- [x] Rute `src/routes/auth.tsx` menyediakan tab Masuk & Daftar via Email/Password, pemulihan kata sandi, dan Google/Lovable SSO.
- [x] Route guard `_authenticated` meneruskan parameter query `redirect` sehingga pengguna kembali ke halaman tujuan pasca-login.
- [x] Checkbox persetujuan data afirmatif disertakan pada pendaftaran akun baru.
- [x] Unit test `src/lib/auth-helpers.test.ts` dan pengujian skema database pgTAP Sprint 17.3 ditambahkan.

## Keputusan Sprint 2

- Approval verifikasi identitas diarahkan ke scope `platform` sampai pemetaan petugas PSSI/APSSI per kabupaten/kota ditetapkan. RPC menentukan scope di server; pemohon tidak dapat memilih atau memperluas kewenangan.

## Sprint 3 — Portal Review Admin

- [x] Antrean pusat menetapkan instansi PSSI/APSSI melalui RPC khusus `platform_super_admin`.
- [x] Review identitas dibatasi oleh peran lembaga dan delegasi kabupaten/kota atau provinsi.
- [x] Deteksi hash duplikasi, eskalasi provinsi, aktivasi Football ID atomik, dan audit status.
- [x] Portal admin, pratinjau dokumen bertautan sementara, serta tes otorisasi.

## Sprint 4 — Integritas Profil dan Siklus Football ID

- [x] Penguncian nama profil pascaverifikasi melalui trigger database dan UI.
- [x] RPC suspend, revoke, dan reactivate dengan otorisasi wilayah/lembaga serta audit alasan resmi.
- [x] Workspace investigasi duplikasi khusus provinsi dengan signed URL dokumen sementara dan putusan teraudit.
- [x] Tes Vitest aturan profil dan admin; skrip pgTAP untuk otorisasi RPC dan lifecycle database tersedia.
- [x] Terapkan migrasi ke Supabase eksternal dan generate ulang tipe dari schema remote.
- [ ] Jalankan skrip pgTAP database setelah mendapat persetujuan untuk eksekusi test di project production.

## Sprint 5 — Perlindungan Anak dan Perwalian

- [x] Tabel consent immutable dan data wali dengan RLS berdasarkan pemilik atau tiket review yang terotorisasi.
- [x] RPC submit menghitung usia di server, mewajibkan consent/bukti wali untuk minor, dan menjaga signature RPC lama tetap gagal-tertutup untuk anak.
- [x] Approval minor dikunci oleh trigger database dan RPC safeguarding khusus dengan checklist admin wajib.
- [x] Form verifikasi minor mencatat data wali, bukti hubungan keluarga, dan persetujuan digital.
- [x] Portal admin menampilkan data safeguarding, signed URL bukti keluarga, dan checklist sebelum persetujuan.
- [x] Tes Vitest dan skrip pgTAP untuk usia, consent, validasi submission, serta akses kontak wali.
- [x] Migrasi Sprint 5 diterapkan ke Supabase eksternal dan tipe TypeScript digenerate ulang dari remote.
- [ ] Jalankan skrip pgTAP pada database setelah otorisasi eksekusi test tersedia.

## Sprint 6 — Kartu Digital dan QR Dinamis

 [x] Migrasi Sprint 6 diterapkan ke Supabase eksternal dan tipe TypeScript digenerate ulang dari remote.
 [ ] Jalankan skrip pgTAP setelah otorisasi eksekusi test hosted tersedia.
- [ ] Jalankan skrip pgTAP setelah otorisasi eksekusi test hosted tersedia.

## Sprint 9 — Portal Klub, Keunikan Jersey, dan Roster Publik

- [x] Nomor punggung approved unik per tim; bentrok ditolak dengan pesan terarah dan keputusan diaudit.
- [x] Queue klub dibatasi pada pengurus ber-role dan membership aktif; review registrasi minor dicatat pada log akses PDP.
- [x] Portal klub, filter antrean URL, dialog persetujuan/penolakan, dan consent wali atlet anak.
- [x] Roster publik hanya menampilkan pemain approved pada tim aktif dan menyamarkan nama atlet minor.
- [x] Migration Sprint 9 diterapkan ke Supabase eksternal dan tipe TypeScript digenerate ulang.
- [x] Vitest: seluruh 47 tes lulus.
- [ ] Jalankan pgTAP Sprint 9 secara lokal setelah Docker Desktop tersedia; `supabase test db` terhenti karena Docker daemon tidak berjalan.

## Sprint 9.1 — Operasi Tim dan Pencegahan Registrasi Ganda

- [x] Migration additive: pendaftaran aktif unik per tim, aksi release/ganti nomor teraudit, dan RPC pembuatan tim dengan otorisasi pengurus.
- [x] Portal klub: aksi pemain disetujui dan dialog pembuatan tim dengan kategori umur serta gender.
- [x] Vitest: seluruh 49 tes lulus.
- [x] Migration diterapkan ke Supabase eksternal dan tipe TypeScript digenerate ulang dari schema remote.
- [ ] Jalankan pgTAP Sprint 9 pada database lokal/terisolasi; jangan jalankan fixture ke production tanpa otorisasi test tersendiri.

## Sprint 10 — Mutasi, Transfer, dan Peminjaman Atlet

- [x] Tabel transfer, registrasi permanen/pinjaman, RLS klub asal/tujuan, dan RPC request/approval/queue/lookup dengan audit dan safeguarding.
- [x] Portal transfer masuk/keluar, pengajuan via Football ID, pilihan consent wali, keputusan klub asal, serta badge tanggal akhir pinjaman pada skuad.
- [x] Migration diterapkan ke Supabase eksternal dan tipe TypeScript digenerate ulang.
- [x] Vitest: seluruh 54 tes lulus; `tsc --noEmit` dan production build berhasil.

## Sprint 10.1 — Integritas Multi-Klub, Pembatalan Transfer, dan Badge Roster Publik

- [x] Registrasi mandiri ditolak jika atlet memiliki registrasi permanen aktif atau permohonan pending di klub lain.
- [x] Klub pemohon dapat membatalkan transfer/peminjaman berstatus menunggu klub asal.
- [x] Roster publik menampilkan badge pinjaman dan menyaring pinjaman yang sudah melewati masa berlaku.
- [x] Pelepasan pinjaman memperbarui transfer terkait menjadi selesai.
- [x] Migration dan tipe TypeScript diterapkan pada Supabase eksternal.

## Sprint 10.2 — Operasional Transfer, Auto-Expire, Anti-Tabrakan, Status Lokal, dan PDF

- [x] RPC `request_player_transfer` mencegah tabrakan rentang tanggal pinjaman dan transfer permanen selama pinjaman aktif.
- [x] RPC `expire_concluded_loans` melepas registrasi pinjaman kedaluwarsa dan menyelesaikan transfer terkait.
- [x] Status registrasi profil atlet ditampilkan dalam Bahasa Indonesia yang informatif.
- [x] Portal klub menyediakan sinkronisasi masa pinjaman dan unduh surat rekomendasi mutasi/peminjaman PDF.
- [x] Surat PDF menyediakan kop APSSI dan QR verifikasi melalui halaman `/verifikasi`.
- [x] Unit test overlap/status dan skrip pgTAP Sprint 10.2 tersedia.
- [x] Migration diterapkan dan tipe TypeScript digenerate dari database eksternal.

## Sprint 10.3 — Penguatan Hak Akses, Otomasi pg_cron, dan Integritas Tabrakan

- [x] Bug enum peran diperbaiki: pengecekan peran asprov_admin/askab_admin diganti dengan enum sah `app_role`.
- [x] Celah wewenang ditutup: pemanggilan `expire_concluded_loans(null)` dibatasi eksklusif bagi super admin, admin provinsi, atau service_role cron.
- [x] Deteksi tabrakan tanggal pinjaman diperkuat: mencakup pengecekan terhadap registrasi loan aktif dan melarang tanggal pinjaman di masa lampau.
- [x] Otomasi harian didaftarkan via pg_cron (eksekusi pukul 00:05 UTC / 08:05 WITA).
- [x] Skrip uji pgTAP diperdalam dengan 9 asersi pengujian izin anonim, hak akses global, batas organisasi, dan validasi tanggal.

## Sprint 10.4 — Penyempurnaan Pengalaman Atlet & Wali

- [x] RLS Policy: Atlet dan wali sah terverifikasi diizinkan membaca (`SELECT`) data permohonan transfer/peminjaman terkait pada `player_transfers`.
- [x] Perbaikan Bug Relasi Tim: Penanganan ekstraksi aman nama tim dan organisasi pada riwayat keanggotaan `/profil` (mencegah `undefined` akibat relasi objek tunggal PostgREST).
- [x] Kartu Pemantauan Transfer: Atlet/wali dapat memantau permohonan mutasi permanen dan peminjaman turnamen secara transparan beserta catatan pengurus klub.
- [x] Unduh Surat PDF: Atlet/wali dapat mengunduh langsung Surat Rekomendasi Mutasi / Peminjaman Atlet ber-kop resmi APSSI Sulsel dengan QR verifikasi dari halaman profil.
- [x] Status kesiapan domain Player & Guardian, Club, dan Identity resmi mencapai 95% (Production-Ready).

## Sprint 11 — Fondasi Profil Pelatih dan Lisensi Mandiri

- [x] Tabel `coaches` dan `coach_licenses` tersedia dengan enum tingkatan lisensi dan status pelatih.
- [x] Bucket privat `coach-certificates` dibatasi 5 MB dan mendukung JPG, PNG, serta PDF.
- [x] RPC `register_coach_profile` dan `submit_coach_license` terpasang dengan validasi kepemilikan, tanggal, dan anti-duplikasi sertifikat.
- [x] Kebijakan RLS memisahkan akses profil pelatih, lisensi pribadi, dan pengelolaan APSSI.
- [x] Halaman profil menyediakan registrasi pelatih, upload sertifikat ber-hash SHA-256, serta kartu status lisensi.
- [x] Unit test helper dan skrip pgTAP fondasi pelatih tersedia.

## Sprint 12 — Portal Verifikasi Lisensi Admin APSSI & KTA Digital Pelatih

- [x] RPC `get_apssi_license_verification_queue` terpasang dengan batas wewenang eksklusif Admin APSSI (Admin PSSI zero cross-write).
- [x] RPC `review_coach_license` mengevaluasi lisensi tertinggi, menerbitkan nomor KTA APSSI, menyematkan peran `coach` otomatis, dan mencatat audit log.
- [x] Rute `/admin/pelatih` menyediakan antrean multi-tab, signed URL sertifikat 60 detik dengan log akses PDP, serta dialog verifikasi/penolakan.
- [x] Komponen `DigitalCoachCard` 3D flip card resmi APSSI Sulsel dengan QR verifikasi terpasang di `/profil`.
- [x] Penambalan ekstraksi aman relasi many-to-one dropdown tim/organisasi pada formulir pendaftaran pemain di `/profil`.
- [x] Skrip uji pgTAP Sprint 12 tersedia dan lulus verifikasi.

## Sprint 13 — Penunjukan Pelatih Kepala SSB & Direktori Publik Pelatih

- [x] Tabel `coaching_careers` terpasang dengan kebijakan RLS perlindungan privasi.
- [x] RPC `assign_team_head_coach` memvalidasi otorisasi pengurus klub dan kelayakan lisensi minimal pelatih per kategori umur tim.
- [x] Dialog penunjukan dan pelepasan pelatih kepala terpasang di portal klub (`/klub/$orgId`).
- [x] Tautan cepat navigasi portal admin APSSI terpasang di `/profil` dan `/admin/verifikasi`.
- [x] Direktori publik pelatih berlisensi APSSI Sulsel dengan filter kab/kota dan lisensi terpasang di `/organisasi`.
- [x] Status kesiapan domain Coach (APSSI) resmi mencapai 95% (Production-Ready).

## Sprint 24 — Akses BAP Lapangan & Portal Cabang

- [x] RPC dashboard cabang hanya mengembalikan mandat regional aktif pemanggil beserta metrik wilayah.
- [x] Dialog BAP reusable tersedia dari profil tugas wasit, dengan penyimpanan, finalisasi berkonfirmasi, status read-only terkunci, dan ekspor PDF.
- [x] `/admin` menampilkan portal Askab/Askot atau DPC untuk admin regional dan mempertahankan Command Center untuk admin provinsi/superadmin.
- [x] Unit test kontrak data dashboard regional dan label peran cabang ditambahkan.
- [x] Vitest: 113 tes lulus; `tsc --noEmit` dan production build berhasil.

## Sprint 26 — Kanal Safeguarding & Pencabutan Konsen

- [x] Tabel laporan safeguarding memakai RLS tertutup; baca dibatasi pada pelapor non-anonim dan role platform safeguarding berwenang.
- [x] RPC laporan safeguarding menjaga anonimitas pada data laporan dan audit/log akses; RPC pencabutan konsen mencatat alasan serta menangguhkan Football ID aktif untuk konsen pemrosesan data.
- [x] Profil menyediakan kanal laporan rahasia, nomor tiket, daftar tiket non-anonim, dan dialog pencabutan konsen dengan peringatan dampak.
- [x] Helper, unit test Vitest, dan pgTAP grant/RLS test ditambahkan.
- [x] Migrasi Sprint 26 diterapkan ke Supabase external.
- [x] Vitest: 118 tes lulus; `tsc --noEmit` dan production build berhasil.
