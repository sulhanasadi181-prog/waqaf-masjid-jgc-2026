export const CAMPAIGN_INFO = {
  title: 'Pengembangan & Renovasi Fasilitas Tempat Wudhu dan Sanitasi Masjid JGC',
  shortTitle: 'Masjid JGC',
  location: 'Jakarta Garden City, Cakung Timur, Jakarta Timur',
  period: 'Februari 2027 – Februari 2028',
  targetBudgetIdr: 1_688_862_627,
  qrisRecipient: 'Yayasan Amaliah Warga JGC',
  chairmanName: 'Bapak Zuhdi Mamduhi',
  chairmanRole: "Ketua Ta'mir Masjid JGC",
  chairmanPhoneDisplay: '0813-9507-9506',
  chairmanPhoneWa: '6281395079506',
  instagramHandle: '@masjidrayajgc',
  instagramUrl: 'https://www.instagram.com/masjidrayajgc/',
  specs: [
    { value: '58', label: 'Titik Kran Wudhu', detail: 'Ergonomis & hemat air' },
    { value: '17', label: 'Bilik Toilet Modern', detail: 'Sirkulasi silang alami' },
    { value: '1,20 m', label: 'Akses Disabilitas', detail: 'Pintu geser tanpa undakan' },
    { value: '4,5 m³', label: 'Reuse Tank', detail: 'Daur ulang air wudhu' },
  ],
} as const;

export const RAB_DIVISIONS = [
  'Persiapan, Pembongkaran & K3',
  'Struktur & Pekerjaan Sipil',
  'Arsitektur, Lantai & Finishing Batu Alam',
  'Sanitasi, Plumbing & 58 Titik Kran Wudhu',
  'Sistem Reuse Tank 4,5 m³ & Drainase',
  'Akses Disabilitas & Fasilitas Ramah Lansia',
  'MEP, Pencahayaan & Ventilasi',
  'Pengawasan & Biaya Tak Terduga',
] as const;

export const GALLERY_CATEGORIES = [
  { key: 'all', label: 'Semua' },
  { key: 'paviliun_putri', label: 'Paviliun Putri' },
  { key: 'paviliun_putra', label: 'Paviliun Putra' },
  { key: 'disabilitas', label: 'Akses Disabilitas' },
  { key: 'reuse_tank', label: 'Tata Letak 3D' },
  { key: 'dokumentasi', label: 'Kondisi Awal' },
] as const;

export const CHANNEL_LABELS: Record<string, string> = {
  qris: 'QRIS',
  transfer: 'Transfer Bank',
  cash: 'Tunai',
};

export const DONATION_STATUS_LABELS: Record<string, string> = {
  pending: 'Menunggu Verifikasi',
  verified: 'Terverifikasi',
  rejected: 'Ditolak',
};

export const EXPENSE_STATUS_LABELS: Record<string, string> = {
  draft: 'Draf',
  approved: 'Disetujui',
  paid: 'Dibayar',
};

export const MEDIA_TYPE_LABELS: Record<string, string> = {
  before: 'Kondisi Eksisting',
  after: 'Render Desain',
  progress: 'Model 3D',
};

export const FAQ_ITEMS = [
  {
    q: 'Apakah saya harus menyebutkan nama lengkap saat berdonasi?',
    a: 'Tidak. Untuk menjaga privasi dan adab amal jariyah, papan transparansi publik Masjid JGC hanya menampilkan inisial (misalnya B.S., H.A.) atau Anonim. Nama lengkap dan nomor kontak hanya dicatat di buku internal bendahara bila diperlukan untuk konfirmasi kuitansi.',
  },
  {
    q: 'Bagaimana cara memastikan QRIS yang saya pindai resmi?',
    a: 'Sebelum menyelesaikan pembayaran di aplikasi perbankan atau dompet digital Anda, pastikan nama merchant/penerima tertulis tepat "Yayasan Amaliah Warga JGC". Apabila terdapat perbedaan nama penerima, mohon batalkan transaksi dan konfirmasi ke Bapak Zuhdi Mamduhi (0813-9507-9506).',
  },
  {
    q: 'Apakah paket donasi memiliki kuota unit yang bisa habis?',
    a: 'Tidak. Empat paket amal jariyah (Tetesan Kebaikan, 1 Kran Wudhu, 1 m² Area Bersuci, dan 1 Bilik Sanitasi / Disabilitas) disusun sebagai panduan niat kontribusi tanpa pembatasan sisa unit atau kuota. Paket Bilik Sanitasi juga dapat diambil secara patungan keluarga, cluster, atau perusahaan.',
  },
  {
    q: 'Kapan transaksi saya tampil di papan transparansi publik?',
    a: 'Seluruh pemasukan melalui QRIS, transfer bank, maupun tunai dicatat dan diverifikasi secara manual oleh bendahara/admin berdasarkan mutasi rekening atau kuitansi resmi. Setelah berstatus Terverifikasi dan diaktifkan untuk publikasi, nominal dan inisial Anda langsung terakumulasi di halaman publik.',
  },
  {
    q: 'Bagaimana pengelolaan anggaran dan laporan bulanan disampaikan?',
    a: 'Setiap belanja material dan jasa diklasifikasikan berdasarkan divisi RAB lengkap dengan nomor kuitansi dan vendor. Rekap pemasukan, pengeluaran, serta arsip laporan bulanan dipublikasikan secara berkala di papan transparansi dan dapat diunduh untuk keperluan jamaah maupun donatur.',
  },
] as const;

export function formatRupiah(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return 'Rp0';
  return 'Rp' + Math.round(num).toLocaleString('id-ID');
}

export function formatDateId(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const date = new Date(Date.UTC(year, month, day));
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatMonthId(periodMonth: string): string {
  const [yearStr, monthStr] = periodMonth.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr) - 1;
  const date = new Date(Date.UTC(year, month, 1));
  if (Number.isNaN(date.getTime())) return periodMonth;
  return date.toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
