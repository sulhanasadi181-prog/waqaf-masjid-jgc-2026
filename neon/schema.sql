-- =====================================================================
-- SKEMA DATABASE NEON (POSTGRESQL) — SESUAI DRIZZLE (src/db/schema.ts)
-- Program Pengembangan & Renovasi Fasilitas Wudhu & Sanitasi Masjid JGC
-- Target RAB: Rp1.688.862.627 | Dana Awal: Rp0
-- Periode: Februari 2027 - Februari 2028
-- =====================================================================
-- Anda bisa menjalankan file ini langsung di Neon SQL Editor,
-- ATAU menjalankan: npm run db:push && npm run db:seed
-- =====================================================================

-- 1. Akun Admin CMS (autentikasi email + password hash scrypt)
CREATE TABLE IF NOT EXISTS public.admin_users (
  id serial PRIMARY KEY,
  uid text UNIQUE,
  email text NOT NULL UNIQUE,
  display_name text,
  password_hash text,
  created_at timestamp NOT NULL DEFAULT now()
);

-- 2. Pengaturan Situs & QRIS Resmi
CREATE TABLE IF NOT EXISTS public.site_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamp NOT NULL DEFAULT now()
);

-- 3. Paket Donasi (TANPA kuota/sisa unit)
CREATE TABLE IF NOT EXISTS public.donation_packages (
  id serial PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  amount_idr bigint,
  description text NOT NULL,
  note text,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamp NOT NULL DEFAULT now()
);

-- 4. Pemasukan Amal / Donasi (Verifikasi Manual oleh Admin)
CREATE TABLE IF NOT EXISTS public.donations (
  id serial PRIMARY KEY,
  package_id integer REFERENCES public.donation_packages(id) ON DELETE SET NULL,
  donor_initials text NOT NULL,
  internal_donor_name text,
  internal_donor_contact text,
  channel text NOT NULL, -- 'qris' | 'transfer' | 'cash'
  amount_idr bigint NOT NULL,
  donated_at text NOT NULL, -- YYYY-MM-DD
  status text NOT NULL DEFAULT 'pending', -- 'pending' | 'verified' | 'rejected'
  is_published boolean NOT NULL DEFAULT false,
  proof_path text,
  notes text,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

-- 5. Pengeluaran Konstruksi & RAB
CREATE TABLE IF NOT EXISTS public.expenses (
  id serial PRIMARY KEY,
  rab_division text NOT NULL,
  description text NOT NULL,
  vendor_name text NOT NULL,
  invoice_number text,
  amount_idr bigint NOT NULL,
  spent_at text NOT NULL, -- YYYY-MM-DD
  status text NOT NULL DEFAULT 'draft', -- 'draft' | 'approved' | 'paid'
  is_published boolean NOT NULL DEFAULT false,
  proof_path text,
  notes text,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

-- 6. Update Progres Fisik Konstruksi
CREATE TABLE IF NOT EXISTS public.progress_updates (
  id serial PRIMARY KEY,
  title text NOT NULL,
  phase_label text NOT NULL,
  category text NOT NULL DEFAULT 'dokumentasi',
  completion_pct integer NOT NULL DEFAULT 0,
  summary text NOT NULL,
  published_at text NOT NULL, -- YYYY-MM-DD
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamp NOT NULL DEFAULT now()
);

-- 7. Galeri Media Before - After & Progres
CREATE TABLE IF NOT EXISTS public.progress_media (
  id serial PRIMARY KEY,
  update_id integer REFERENCES public.progress_updates(id) ON DELETE SET NULL,
  category text NOT NULL,
  media_path text NOT NULL,
  caption text NOT NULL,
  media_type text NOT NULL DEFAULT 'progress', -- 'before' | 'after' | 'progress'
  sort_order integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamp NOT NULL DEFAULT now()
);

-- 8. Arsip Laporan Bulanan
CREATE TABLE IF NOT EXISTS public.monthly_reports (
  id serial PRIMARY KEY,
  period_month text NOT NULL UNIQUE, -- YYYY-MM
  title text NOT NULL,
  total_income_idr bigint NOT NULL DEFAULT 0,
  total_expense_idr bigint NOT NULL DEFAULT 0,
  summary text,
  report_path text,
  published_at text,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamp NOT NULL DEFAULT now()
);

-- 9. Audit Log Aktivitas Admin
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id serial PRIMARY KEY,
  actor_uid text NOT NULL,
  actor_email text NOT NULL,
  table_name text NOT NULL,
  record_id text NOT NULL,
  action text NOT NULL,
  diff_json text,
  created_at timestamp NOT NULL DEFAULT now()
);

-- =====================================================================
-- SEED DATA AWAL (Dana Terkumpul = Rp0, idempoten)
-- =====================================================================

-- Admin awal tanpa password_hash agar bisa di-klaim pertama kali di /admin
-- (atau langsung login memakai ADMIN_INITIAL_EMAIL + ADMIN_INITIAL_PASSWORD di Vercel)
INSERT INTO public.admin_users (email, display_name)
VALUES ('sulhanasadi181@gmail.com', 'Admin Ta''mir Masjid JGC')
ON CONFLICT (email) DO NOTHING;

INSERT INTO public.site_settings (key, value) VALUES
  ('campaign_target_idr', '1688862627'),
  ('campaign_period', 'Februari 2027 – Februari 2028'),
  ('qris_merchant_name', 'Yayasan Amaliah Warga JGC'),
  ('qris_nmid', ''),
  ('qris_image_path', ''),
  ('qris_payload', ''),
  ('bank_transfer_info', 'Konfirmasi rekening resmi melalui Bapak Zuhdi Mamduhi (0813-9507-9506)')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.donation_packages (slug, title, amount_idr, description, note, is_active, sort_order) VALUES
  (
    'tetesan-kebaikan',
    'Paket Tetesan Kebaikan',
    NULL,
    'Kontribusi amal jariyah dengan nominal bebas melalui QRIS resmi Yayasan Amaliah Warga JGC sesuai kelapangan rezeki.',
    'Bebas nominal · Scan QRIS',
    true,
    1
  ),
  (
    '1-kran-wudhu',
    'Paket 1 Kran Wudhu',
    500000,
    'Berpartisipasi menghadirkan 1 titik kran wudhu ergonomis hemat air dari total 58 titik yang melayani jamaah setiap waktu shalat.',
    'Panduan nilai satuan',
    true,
    2
  ),
  (
    '1-m2-area-bersuci',
    'Paket 1 m² Area Bersuci',
    1500000,
    'Mendukung pengerjaan 1 meter persegi lantai batu alam anti-selip, dinding porselen, dan sistem drainase area wudhu serta sanitasi.',
    'Panduan nilai satuan',
    true,
    3
  ),
  (
    '1-bilik-sanitasi-disabilitas',
    'Paket 1 Bilik Sanitasi / Disabilitas',
    25000000,
    'Mewujudkan 1 bilik toilet modern atau akses disabilitas berpintu 1,20 m yang nyaman bagi lansia dan pengguna kursi roda.',
    'Opsi patungan keluarga, cluster, atau perusahaan',
    true,
    4
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.progress_updates (title, phase_label, category, completion_pct, summary, published_at, is_published)
SELECT
  'Finalisasi Desain Arsitektur (DED) & RAB Renovasi',
  'Tahap 01 · Perencanaan',
  'dokumentasi',
  0,
  'Dokumen Detail Engineering Design (DED) dan Rencana Anggaran Biaya sebesar Rp1.688.862.627 telah rampung untuk mencakup 58 titik kran wudhu, 17 bilik toilet modern, pintu akses disabilitas 1,20 m, dan sistem reuse tank 4,5 m³.',
  '2027-02-01',
  true
WHERE NOT EXISTS (SELECT 1 FROM public.progress_updates);

INSERT INTO public.progress_updates (title, phase_label, category, completion_pct, summary, published_at, is_published)
SELECT
  'Kajian Teknis Paviliun Putra, Putri & Akses Disabilitas',
  'Tahap 02 · Pra-Konstruksi',
  'disabilitas',
  0,
  'Dua opsi material fasad (kayu hangat dan batu alam) beserta desain kanopi wudhu outdoor telah disusun sebagai referensi visual bersama jamaah.',
  '2027-02-05',
  true
WHERE (SELECT count(*) FROM public.progress_updates) = 1;

INSERT INTO public.progress_media (category, media_path, caption, media_type, sort_order, is_published)
SELECT * FROM (
  VALUES
    (
      'paviliun_putri',
      '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.41.10__2__c723344a.jpeg',
      'Render utama fasad kayu hangat & batu alam krem: Paviliun Wudhu Putri (kiri) dan Paviliun 2 Lantai Putra (kanan).',
      'after',
      1,
      true
    ),
    (
      'paviliun_putra',
      '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.49.28_81b61a64.jpeg',
      'Render kanopi terbuka area wudhu putra dengan bangku batu, dudukan ergonomis, dan lanskap tropis.',
      'after',
      2,
      true
    ),
    (
      'dokumentasi',
      '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.39.02__1__00a4f7c0.jpeg',
      'Kondisi eksisting sudut wudhu lama dengan keramik usang dan selang tambahan.',
      'before',
      3,
      true
    )
) AS v(category, media_path, caption, media_type, sort_order, is_published)
WHERE NOT EXISTS (SELECT 1 FROM public.progress_media);
