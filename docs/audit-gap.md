# Audit & Gap Analysis vs Baseline v1.0.0 (7 Des 2026)

## Sudah ada

- PWA manifest, shell mobile 5 tab (Beranda, Verifikasi, Organisasi, ID Saya, Akun), Bahasa Indonesia.
- Auth Google/Lovable; trigger `handle_new_user` → profil + Football ID `BID-YYYY-XXXXXXXX` (pending).
- Tabel: profiles, user_roles (18 role), organizations, organization_memberships, football_ids.
- RPC publik `verify_football_id` (data minimum), helper `has_role`.

## Gap

| Domain (Bab 9.2/13)             | Status | Gap utama                                                                                                   |
| ------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------- |
| Identity / Football ID          | 70%    | aktivasi admin, deteksi duplikat, koreksi identitas teraudit, user_permissions                              |
| Organization                    | 30%    | organization_types, organization_units, approval keanggotaan                                                |
| Governance                      | 5%     | organizational_positions, governance_approvals, approval_history, pemisahan scope PSSI/APSSI                |
| Compliance                      | 0%     | audit_logs, consents, data_access_logs, safeguarding_reports                                                |
| Player & Guardian               | 0%     | players, player_guardians, player_registrations, player_transfers                                           |
| Club                            | 0%     | teams, team_memberships, age_categories                                                                     |
| Coach (APSSI)                   | 0%     | coaches, coach_licenses, experiences, education_records                                                     |
| Referee (PSSI)                  | 0%     | referees, referee_licenses, referee_assignments                                                             |
| Competition & Match             | 0%     | competitions, competition_teams, rules, matches, officials, events, reports, results                        |
| Development / Education         | 0%     | training_sessions, attendance, assessments, scouting, courses, certificates                                 |
| Venue / Finance / Communication | 0%     | venues, invoices, payments, announcements, notifications                                                    |
| Intelligence                    | 0%     | statistic_snapshots, analytics_reports                                                                      |
| Non-fungsional                  | —      | environment DEV/STAGING/PROD terpisah, test RLS negatif per persona (Bab 18), API envelope standar (Bab 14) |

## Rencana fase (urutan migrasi)

- [ ] F1 Governance & Audit: audit_logs, governance_approvals, approval_history; halaman Admin (aktivasi ID, approve keanggotaan) per scope PSSI/APSSI.
- [ ] F2 Pemain & Wali + consents (wajib untuk <18 th).
- [ ] F3 Klub/SSB: teams, age_categories, team_memberships.
- [ ] F4 Pelatih (APSSI) & Wasit (PSSI) + lisensi.
- [ ] F5 Kompetisi & pertandingan (validasi pemain via Football ID).
- [ ] F6 Training, education, venue, finance, komunikasi, analitik.
- [ ] Tiap fase: test RLS persona (player, guardian, coach, admin PSSI, admin APSSI, anon).

## Keputusan Sprint 2

- Approval verifikasi identitas diarahkan ke scope `platform` sampai pemetaan petugas PSSI/APSSI per kabupaten/kota ditetapkan. RPC menentukan scope di server; pemohon tidak dapat memilih atau memperluas kewenangan.

## Sprint 3 — Portal Review Admin

- [x] Antrean pusat menetapkan instansi PSSI/APSSI melalui RPC khusus `platform_super_admin`.
- [x] Review identitas dibatasi oleh peran lembaga dan delegasi kabupaten/kota atau provinsi.
- [x] Deteksi hash duplikasi, eskalasi provinsi, aktivasi Football ID atomik, dan audit status.
- [x] Portal admin, pratinjau dokumen bertautan sementara, serta tes otorisasi.
