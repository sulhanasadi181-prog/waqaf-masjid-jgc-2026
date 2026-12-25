import 'dotenv/config';
import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  adminUsers,
  donationPackages,
  progressMedia,
  progressUpdates,
  siteSettings,
} from './schema.ts';

export async function runSeed() {
  const initialAdminEmail = (
    process.env['ADMIN_INITIAL_EMAIL'] ||
    process.env['ADMIN_EMAILS'] ||
    'sulhanasadi181@gmail.com'
  )
    .split(',')[0]
    .trim()
    .toLowerCase();

  if (initialAdminEmail) {
    await db
      .insert(adminUsers)
      .values({
        email: initialAdminEmail,
        displayName: "Admin Ta'mir Masjid JGC",
      })
      .onConflictDoNothing({ target: adminUsers.email });
  }

  const defaultSettings = [
    { key: 'campaign_target_idr', value: '1688862627' },
    { key: 'campaign_period', value: 'Februari 2027 – Februari 2028' },
    { key: 'qris_merchant_name', value: 'Yayasan Amaliah Warga JGC' },
    { key: 'qris_nmid', value: '' },
    { key: 'qris_image_path', value: '' },
    { key: 'qris_payload', value: '' },
    { key: 'bank_transfer_info', value: 'Konfirmasi rekening resmi melalui Bapak Zuhdi Mamduhi (0813-9507-9506)' },
  ];

  for (const setting of defaultSettings) {
    await db
      .insert(siteSettings)
      .values(setting)
      .onConflictDoNothing({ target: siteSettings.key });
  }

  const packages = [
    {
      slug: 'tetesan-kebaikan',
      title: 'Paket Tetesan Kebaikan',
      amountIdr: null,
      description:
        'Kontribusi amal jariyah dengan nominal bebas melalui QRIS resmi Yayasan Amaliah Warga JGC sesuai kelapangan rezeki.',
      note: 'Bebas nominal · Scan QRIS',
      sortOrder: 1,
    },
    {
      slug: '1-kran-wudhu',
      title: 'Paket 1 Kran Wudhu',
      amountIdr: 500_000,
      description:
        'Berpartisipasi menghadirkan 1 titik kran wudhu ergonomis hemat air dari total 58 titik yang melayani jamaah setiap waktu shalat.',
      note: 'Panduan nilai satuan',
      sortOrder: 2,
    },
    {
      slug: '1-m2-area-bersuci',
      title: 'Paket 1 m² Area Bersuci',
      amountIdr: 1_500_000,
      description:
        'Mendukung pengerjaan 1 meter persegi lantai batu alam anti-selip, dinding porselen, dan sistem drainase area wudhu serta sanitasi.',
      note: 'Panduan nilai satuan',
      sortOrder: 3,
    },
    {
      slug: '1-bilik-sanitasi-disabilitas',
      title: 'Paket 1 Bilik Sanitasi / Disabilitas',
      amountIdr: 25_000_000,
      description:
        'Mewujudkan 1 bilik toilet modern atau akses disabilitas berpintu 1,20 m yang nyaman bagi lansia dan pengguna kursi roda.',
      note: 'Opsi patungan keluarga, cluster, atau perusahaan',
      sortOrder: 4,
    },
  ];

  for (const pkg of packages) {
    await db
      .insert(donationPackages)
      .values({ ...pkg, isActive: true })
      .onConflictDoNothing({ target: donationPackages.slug });
  }

  const existingUpdates = await db.select({ value: count() }).from(progressUpdates);
  if ((existingUpdates[0]?.value ?? 0) === 0) {
    await db.insert(progressUpdates).values([
      {
        title: 'Finalisasi Desain Arsitektur (DED) & RAB Renovasi',
        phaseLabel: 'Tahap 01 · Perencanaan',
        category: 'dokumentasi',
        completionPct: 0,
        summary:
          'Dokumen Detail Engineering Design (DED) dan Rencana Anggaran Biaya sebesar Rp1.688.862.627 telah rampung untuk mencakup 58 titik kran wudhu, 17 bilik toilet modern, pintu akses disabilitas 1,20 m, dan sistem reuse tank 4,5 m³.',
        publishedAt: '2027-02-01',
        isPublished: true,
      },
      {
        title: 'Kajian Teknis Paviliun Putra, Putri & Akses Disabilitas',
        phaseLabel: 'Tahap 02 · Pra-Konstruksi',
        category: 'disabilitas',
        completionPct: 0,
        summary:
          'Dua opsi material fasad (kayu hangat dan batu alam) beserta desain kanopi wudhu outdoor telah disusun sebagai referensi visual bersama jamaah.',
        publishedAt: '2027-02-05',
        isPublished: true,
      },
    ]);
  }

  const existingMedia = await db.select({ value: count() }).from(progressMedia);
  if ((existingMedia[0]?.value ?? 0) === 0) {
    await db.insert(progressMedia).values([
      {
        category: 'paviliun_putri',
        mediaPath: '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.41.10__2__c723344a.jpeg',
        caption: 'Render utama fasad kayu hangat & batu alam krem: Paviliun Wudhu Putri (kiri) dan Paviliun 2 Lantai Putra (kanan).',
        mediaType: 'after',
        sortOrder: 1,
        isPublished: true,
      },
      {
        category: 'paviliun_putra',
        mediaPath: '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.49.28_81b61a64.jpeg',
        caption: 'Render kanopi terbuka area wudhu putra dengan bangku batu, dudukan ergonomis, dan lanskap tropis.',
        mediaType: 'after',
        sortOrder: 2,
        isPublished: true,
      },
      {
        category: 'dokumentasi',
        mediaPath: '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.39.02__1__00a4f7c0.jpeg',
        caption: 'Kondisi eksisting sudut wudhu lama dengan keramik usang dan selang tambahan.',
        mediaType: 'before',
        sortOrder: 3,
        isPublished: true,
      },
    ]);
  }

  const existingSetting = await db
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.key, 'campaign_target_idr'))
    .limit(1);

  return {
    ok: true,
    targetBudgetIdr: Number(existingSetting[0]?.value ?? '1688862627'),
  };
}

const isDirectRun =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.replace(/\\/g, '/').endsWith('src/db/seed.ts');

if (isDirectRun) {
  runSeed()
    .then((result) => {
      console.log('Seed selesai:', result);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed gagal:', err);
      process.exit(1);
    });
}
