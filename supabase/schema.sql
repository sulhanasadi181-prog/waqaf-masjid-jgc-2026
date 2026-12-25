-- =====================================================================
-- SKEMA DATABASE SUPABASE (POSTGRESQL) & KEBIJAKAN RLS
-- Program Pengembangan & Renovasi Fasilitas Wudhu & Sanitasi Masjid JGC
-- Target RAB: Rp1.688.862.627 | Dana Awal: Rp0
-- Periode: Februari 2027 - Februari 2028
-- =====================================================================
-- Catatan: Aplikasi ini menggunakan Drizzle ORM (src/db/schema.ts)
-- sehingga dapat dijalankan di Cloud SQL, Supabase Postgres, maupun Neon.
-- Jalankan SQL ini di Supabase SQL Editor bila beralih ke Supabase.
-- =====================================================================

create extension if not exists "pgcrypto";

-- 1. Allowlist 1 peran Admin (Single Role: admin)
create table if not exists public.admin_users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text,
  created_at timestamptz not null default now()
);

-- Helper: cek apakah auth.uid() terdaftar sebagai admin
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users where id = auth.uid()
  );
$$;

-- 2. Pengaturan Situs & QRIS Resmi
create table if not exists public.site_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

-- 3. Paket Donasi (TANPA kuota/sisa unit)
create table if not exists public.donation_packages (
  id serial primary key,
  slug text not null unique,
  title text not null,
  amount_idr bigint, -- NULL untuk nominal bebas (Paket Tetesan Kebaikan)
  description text not null,
  note text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 4. Pemasukan Amal / Donasi (Verifikasi Manual oleh Admin)
create table if not exists public.donations (
  id serial primary key,
  package_id integer references public.donation_packages(id) on delete set null,
  donor_initials text not null check (char_length(trim(donor_initials)) between 1 and 24),
  internal_donor_name text,     -- PRIVAT: tidak pernah diekspos ke publik
  internal_donor_contact text,  -- PRIVAT: tidak pernah diekspos ke publik
  channel text not null check (channel in ('qris', 'transfer', 'cash')),
  amount_idr bigint not null check (amount_idr > 0),
  donated_at date not null default current_date,
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  is_published boolean not null default false,
  proof_path text,              -- PRIVAT: path di private bucket
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Pengeluaran Konstruksi & RAB
create table if not exists public.expenses (
  id serial primary key,
  rab_division text not null,
  description text not null,
  vendor_name text not null,
  invoice_number text,
  amount_idr bigint not null check (amount_idr > 0),
  spent_at date not null default current_date,
  status text not null default 'draft' check (status in ('draft', 'approved', 'paid')),
  is_published boolean not null default false,
  proof_path text,              -- PRIVAT: bukti nota di private bucket
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Update Progres Fisik Konstruksi
create table if not exists public.progress_updates (
  id serial primary key,
  title text not null,
  phase_label text not null,
  category text not null default 'dokumentasi'
    check (category in ('paviliun_putra', 'paviliun_putri', 'disabilitas', 'reuse_tank', 'dokumentasi')),
  completion_pct integer not null default 0 check (completion_pct between 0 and 100),
  summary text not null,
  published_at date not null default current_date,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

-- 7. Galeri Media Before - After & Progres
create table if not exists public.progress_media (
  id serial primary key,
  update_id integer references public.progress_updates(id) on delete set null,
  category text not null
    check (category in ('paviliun_putra', 'paviliun_putri', 'disabilitas', 'reuse_tank', 'dokumentasi')),
  media_path text not null,
  caption text not null,
  media_type text not null default 'progress' check (media_type in ('before', 'after', 'progress')),
  sort_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

-- 8. Arsip Laporan Bulanan
create table if not exists public.monthly_reports (
  id serial primary key,
  period_month text not null unique check (period_month ~ '^\d{4}-\d{2}$'),
  title text not null,
  total_income_idr bigint not null default 0 check (total_income_idr >= 0),
  total_expense_idr bigint not null default 0 check (total_expense_idr >= 0),
  summary text,
  report_path text,
  published_at date,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

-- 9. Audit Log Perubahan Admin
create table if not exists public.audit_logs (
  id serial primary key,
  actor_uid uuid not null,
  actor_email text not null,
  table_name text not null,
  record_id text not null,
  action text not null,
  diff_json jsonb,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- VIEW PUBLIK NON-SENSITIF (Menjamin privasi nama lengkap & proof_path)
-- =====================================================================
create or replace view public.public_donations as
select
  d.id,
  d.package_id,
  p.title as package_title,
  d.donor_initials,
  d.channel,
  d.amount_idr,
  d.donated_at
from public.donations d
left join public.donation_packages p on p.id = d.package_id
where d.status = 'verified' and d.is_published = true;

-- =====================================================================
-- ROW LEVEL SECURITY (RLS)
-- =====================================================================
alter table public.admin_users enable row level security;
alter table public.site_settings enable row level security;
alter table public.donation_packages enable row level security;
alter table public.donations enable row level security;
alter table public.expenses enable row level security;
alter table public.progress_updates enable row level security;
alter table public.progress_media enable row level security;
alter table public.monthly_reports enable row level security;
alter table public.audit_logs enable row level security;

-- admin_users: hanya admin yang bisa membaca
create policy "admin_users_admin_only" on public.admin_users
  for all using (public.is_admin()) with check (public.is_admin());

-- site_settings: publik baca, admin kelola
create policy "site_settings_public_read" on public.site_settings
  for select using (true);
create policy "site_settings_admin_write" on public.site_settings
  for all using (public.is_admin()) with check (public.is_admin());

-- donation_packages: publik baca paket aktif, admin kelola
create policy "packages_public_read" on public.donation_packages
  for select using (is_active = true or public.is_admin());
create policy "packages_admin_write" on public.donation_packages
  for all using (public.is_admin()) with check (public.is_admin());

-- donations: publik hanya baca melalui view public_donations (kolom sensitif tidak diekspos);
-- akses langsung tabel donations dibatasi ke admin saja
create policy "donations_admin_all" on public.donations
  for all using (public.is_admin()) with check (public.is_admin());
grant select on public.public_donations to anon, authenticated;

-- expenses: publik baca yg dipublikasikan (status paid/approved), admin kelola semua
create policy "expenses_public_read" on public.expenses
  for select using (is_published = true or public.is_admin());
create policy "expenses_admin_write" on public.expenses
  for all using (public.is_admin()) with check (public.is_admin());

-- progress_updates: publik baca yg dipublikasikan
create policy "progress_updates_public_read" on public.progress_updates
  for select using (is_published = true or public.is_admin());
create policy "progress_updates_admin_write" on public.progress_updates
  for all using (public.is_admin()) with check (public.is_admin());

-- progress_media: publik baca yg dipublikasikan
create policy "progress_media_public_read" on public.progress_media
  for select using (is_published = true or public.is_admin());
create policy "progress_media_admin_write" on public.progress_media
  for all using (public.is_admin()) with check (public.is_admin());

-- monthly_reports: publik baca yg dipublikasikan
create policy "monthly_reports_public_read" on public.monthly_reports
  for select using (is_published = true or public.is_admin());
create policy "monthly_reports_admin_write" on public.monthly_reports
  for all using (public.is_admin()) with check (public.is_admin());

-- audit_logs: khusus admin
create policy "audit_logs_admin_only" on public.audit_logs
  for all using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- SUPABASE STORAGE BUCKETS & POLICIES
-- =====================================================================
-- Bucket publik: 'public-assets' (QRIS resmi, foto progres, DED, PDF laporan bulanan)
-- Bucket privat: 'private-proofs' (bukti transfer donatur & nota/kuitansi internal)
insert into storage.buckets (id, name, public)
values ('public-assets', 'public-assets', true),
       ('private-proofs', 'private-proofs', false)
on conflict (id) do nothing;

create policy "public_assets_read" on storage.objects
  for select using (bucket_id = 'public-assets');
create policy "public_assets_admin_write" on storage.objects
  for all using (bucket_id = 'public-assets' and public.is_admin())
  with check (bucket_id = 'public-assets' and public.is_admin());

create policy "private_proofs_admin_only" on storage.objects
  for all using (bucket_id = 'private-proofs' and public.is_admin())
  with check (bucket_id = 'private-proofs' and public.is_admin());

-- =====================================================================
-- SEED DATA AWAL (Dana Terkumpul = Rp0)
-- =====================================================================
insert into public.site_settings (key, value) values
  ('campaign_target_idr', '1688862627'),
  ('campaign_period', 'Februari 2027 – Februari 2028'),
  ('qris_merchant_name', 'Yayasan Amaliah Warga JGC')
on conflict (key) do nothing;

insert into public.donation_packages (slug, title, amount_idr, description, note, sort_order) values
  ('tetesan-kebaikan', 'Paket Tetesan Kebaikan', null, 'Kontribusi amal jariyah bebas nominal melalui QRIS resmi Yayasan Amaliah Warga JGC.', 'Bebas nominal · Scan QRIS', 1),
  ('1-kran-wudhu', 'Paket 1 Kran Wudhu', 500000, 'Berpartisipasi menghadirkan 1 titik kran wudhu ergonomis hemat air dari total 58 titik.', 'Panduan nilai satuan', 2),
  ('1-m2-area-bersuci', 'Paket 1 m² Area Bersuci', 1500000, 'Mendukung 1 m² lantai batu alam anti-selip, dinding porselen, dan drainase.', 'Panduan nilai satuan', 3),
  ('1-bilik-sanitasi-disabilitas', 'Paket 1 Bilik Sanitasi / Disabilitas', 25000000, 'Mewujudkan 1 bilik toilet modern atau akses disabilitas pintu 1,20 m.', 'Opsi patungan keluarga/cluster/perusahaan', 4)
on conflict (slug) do nothing;

-- Tambahkan 1 akun admin pertama Anda setelah membuat user di Supabase Auth:
-- insert into public.admin_users (id, email, display_name)
-- values ('<AUTH_USER_UUID>', 'admin@masjidjgc.id', 'Admin Ta''mir Masjid JGC');
