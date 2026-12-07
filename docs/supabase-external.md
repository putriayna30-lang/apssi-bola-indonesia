# Workflow Supabase Eksternal (untuk Copilot)

## Setup sekali
```bash
npm i -g supabase            # atau: bunx supabase
supabase login               # pakai SUPABASE_ACCESS_TOKEN
supabase link --project-ref $SUPABASE_PROJECT_REF   # minta SUPABASE_DB_PASSWORD
supabase db push             # menerapkan 20261207000000_foundation.sql (baseline)
```
Ganti `.env` aplikasi: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID` ke project eksternal.
Aktifkan Google OAuth di dashboard Supabase eksternal (Auth → Providers) dan set redirect URL domain Anda.

## Siklus migrasi
```bash
supabase migration new <nama_fitur>      # buat file baru
# tulis SQL: CREATE TABLE → GRANT → ENABLE RLS → CREATE POLICY
supabase db push --dry-run               # cek
supabase db push                         # terapkan
supabase gen types typescript --linked > src/integrations/supabase/types.ts
```

## Aturan
- Satu fitur = satu migrasi; tidak mengedit migrasi yang sudah di-push, buat migrasi koreksi.
- Aditif: tanpa DROP/RENAME kecuali disetujui pemilik.
- Setiap tabel: GRANT eksplisit + RLS + policy `TO authenticated` dengan `(select auth.uid())`.
- Index setiap foreign key dan kolom yang dipakai policy.
- Perubahan status Football ID / role wajib tercatat di `audit_logs`.

## Catatan penting
Lovable Cloud dan Supabase eksternal adalah dua database terpisah. Setelah pindah ke eksternal, perubahan skema dari Lovable tidak otomatis masuk ke database eksternal, dan sebaliknya.
