-- SPRINT 27: Master Akun Pengujian Live / Staging (Idempotent Reference)
-- Berkas ini memetakan akun uji untuk pengujian live antar-persona:

-- 1. Akun Pengurus Inti:
-- Super Admin:        superadmin@apssi-sulsel.org       / SuperAdmin2026# (platform_super_admin)
-- Asprov PSSI:        admin.asprov@pssi-sulsel.org      / AsprovPssi2026! (pssi_provincial_admin)
-- DPD APSSI:          admin.dpd@apssi-sulsel.org        / ApssiSulsel2026! (apssi_provincial_admin)
-- Askot Makassar:     admin.askot.makassar@pssi-sulsel.org / AskotMks2026! (pssi_regional_admin)
-- DPC APSSI Makassar: admin.dpc.makassar@apssi-sulsel.org / DpcApssiMks2026! (apssi_regional_admin)

-- 2. Akun Pelatih Berlisensi:
-- Lisensi A: coach.syamsuddin@apssi-sulsel.org / Coach123#
-- Lisensi B: coach.anshari@apssi-sulsel.org    / Coach123#
-- Lisensi C: coach.marwal@apssi-sulsel.org     / Coach123#
-- Lisensi D: coach.kadir@apssi-sulsel.org      / Coach123#

-- 3. Verifikasi Keberadaan Wilayah Sulawesi Selatan:
select count(*) as total_regencies from public.regencies where province_id = '73';
-- Ekspektasi: 24 Kabupaten/Kota terdaftar.
