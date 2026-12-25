import { useState, useMemo } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  Download,
  ExternalLink,
  Instagram,
  Menu,
  MessageCircle,
  Phone,
  ShieldCheck,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  CAMPAIGN_INFO,
  CHANNEL_LABELS,
  FAQ_ITEMS,
  GALLERY_CATEGORIES,
  MEDIA_TYPE_LABELS,
  formatDateId,
  formatMonthId,
  formatRupiah,
} from '../lib/constants.ts';
import type {
  DonationPackage,
  ProgressMedia,
  PublicOverviewResponse,
} from '../types/app.ts';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import { QrisCanvas } from '../components/QrisCanvas.tsx';
import { QrisModal } from '../components/QrisModal.tsx';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider.tsx';

interface Props {
  data: PublicOverviewResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onNavigateAdmin: () => void;
}

const LOGO_URL = '/assets/aistudio/Logo_Masjid_JGC-color_ca063286.png';
const HERO_IMAGE = '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.41.10__2__c723344a.jpeg';

const COMPARISON_MODES = [
  {
    key: 'wudhu',
    label: 'Area Wudhu',
    beforeSrc: '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.39.02__1__00a4f7c0.jpeg',
    afterSrc: '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.49.28_81b61a64.jpeg',
    beforeLabel: 'Kondisi Eksisting',
    afterLabel: 'Kanopi Wudhu Baru',
    caption:
      'Fig. 01 — Perbandingan sudut wudhu eksisting terhadap rencana kanopi terbuka dengan dudukan ergonomis dan lanskap tropis.',
  },
  {
    key: 'fasad',
    label: 'Model 3D vs Render',
    beforeSrc: '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.41.11_12d8ecb5.jpeg',
    afterSrc: '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.41.10__2__c723344a.jpeg',
    beforeLabel: 'Model 3D (SketchUp)',
    afterLabel: 'Visualisasi Akhir',
    caption:
      'Fig. 02 — Transformasi rancangan kerja 3D menjadi visualisasi fasad kayu hangat dan batu alam krem Paviliun Putri & Putra.',
  },
  {
    key: 'material',
    label: 'Opsi Material Fasad',
    beforeSrc: '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.13.13__2__70ce685d.jpeg',
    afterSrc: '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.41.10__2__c723344a.jpeg',
    beforeLabel: 'Alternatif Batu Alam',
    afterLabel: 'Alternatif Kayu Hangat',
    caption:
      'Fig. 03 — Perbandingan dua alternatif material fasad yang disiapkan tim perencana untuk musyawarah Ta’mir dan jamaah.',
  },
] as const;

export function PublicPage({ data, loading, error, onRetry, onNavigateAdmin }: Props) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [qrisModalOpen, setQrisModalOpen] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<DonationPackage | null>(null);
  const [galleryFilter, setGalleryFilter] = useState<string>('all');
  const [comparisonKey, setComparisonKey] = useState<(typeof COMPARISON_MODES)[number]['key']>('wudhu');
  const [lightboxItem, setLightboxItem] = useState<ProgressMedia | null>(null);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const summary = data?.summary ?? {
    targetBudgetIdr: CAMPAIGN_INFO.targetBudgetIdr,
    totalVerifiedIncomeIdr: 0,
    totalVerifiedCount: 0,
    totalPublishedExpenseIdr: 0,
    cashBalanceIdr: 0,
    remainingNeedIdr: CAMPAIGN_INFO.targetBudgetIdr,
    fundingPct: 0,
    latestCompletionPct: 0,
    campaignPeriod: CAMPAIGN_INFO.period,
  };

  const settings = data?.settings ?? {
    qrisMerchantName: CAMPAIGN_INFO.qrisRecipient,
    qrisNmid: '',
    qrisImagePath: '',
    bankTransferInfo: `Konfirmasi rekening resmi melalui ${CAMPAIGN_INFO.chairmanName} (${CAMPAIGN_INFO.chairmanPhoneDisplay})`,
  };

  const filteredMedia = useMemo(() => {
    const items = data?.media ?? [];
    if (galleryFilter === 'all') return items;
    return items.filter((item) => item.category === galleryFilter);
  }, [data?.media, galleryFilter]);

  const activeComparison =
    COMPARISON_MODES.find((m) => m.key === comparisonKey) || COMPARISON_MODES[0];

  const openDonateModal = (pkg: DonationPackage | null = null) => {
    setSelectedPackage(pkg);
    setQrisModalOpen(true);
    setMobileMenuOpen(false);
  };

  const navLinks = [
    { href: '#program', label: 'Program' },
    { href: '#paket', label: 'Paket' },
    { href: '#galeri', label: 'Galeri' },
    { href: '#transparansi', label: 'Transparansi' },
  ];

  const categoryLabel = (key: string) =>
    GALLERY_CATEGORIES.find((c) => c.key === key)?.label || key;

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#152019]">
      {/* Sticky Top Bar (3-zone contract) + whisper-thin tri-color Masjid JGC accent line */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E4DFD4]">
        <div className="h-[3px] w-full flex" aria-hidden="true">
          <span className="h-full flex-[5] bg-[#076E36]" />
          <span className="h-full flex-[2] bg-[#F4A620]" />
          <span className="h-full flex-[3] bg-[#107CF2]" />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#program"
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <img
              src={LOGO_URL}
              alt="Logo Masjid JGC"
              className="h-8 w-auto object-contain shrink-0"
            />
            <span className="font-display text-xl font-semibold tracking-tight text-[#152019]">
              Masjid JGC
            </span>
          </a>

          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#505A53]"
            aria-label="Navigasi utama"
          >
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="hover:text-[#076E36] transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openDonateModal(null)}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#076E36] text-white text-sm font-medium hover:bg-[#055228] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Salurkan Amal
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
              className="md:hidden w-10 h-10 inline-flex items-center justify-center rounded-lg border border-[#E4DFD4] text-[#152019] hover:bg-[#F2EFE7] transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen ? (
          <nav className="md:hidden border-t border-[#E4DFD4] bg-white px-4 py-4 space-y-1">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2.5 text-sm font-medium text-[#152019] hover:text-[#076E36]"
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => openDonateModal(null)}
              className="mt-2 w-full py-3 rounded-lg bg-[#076E36] text-white text-sm font-medium cursor-pointer"
            >
              Salurkan Amal via QRIS
            </button>
          </nav>
        ) : null}
      </header>

      <main>
        {error ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
            <div className="p-4 rounded-lg border border-[#F4A620]/40 bg-[#FEF6E4] flex flex-wrap items-center justify-between gap-4 text-sm text-[#152019]">
              <span>{error} Menampilkan informasi dasar program sementara.</span>
              <button
                type="button"
                onClick={onRetry}
                className="px-3 py-1.5 rounded-md border border-[#A86506]/40 bg-white text-xs font-medium hover:bg-[#FAF8F4] cursor-pointer"
              >
                Coba Muat Ulang
              </button>
            </div>
          </div>
        ) : null}

        {/* HERO SECTION */}
        <section id="program" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-12 lg:pb-16">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left copy & fundraising progress */}
            <div className="lg:col-span-6 flex flex-col justify-between">
              <div>
                <p className="text-xs sm:text-sm text-[#505A53] flex flex-wrap items-center gap-2">
                  <span>{CAMPAIGN_INFO.location}</span>
                  <span aria-hidden="true">·</span>
                  <span>{summary.campaignPeriod}</span>
                </p>

                <h1 className="mt-4 font-display text-[clamp(2.15rem,3.8vw,3.45rem)] leading-[1.12] font-semibold text-[#152019] [text-wrap:balance]">
                  Ruang Bersuci yang Teduh, Layak, dan Berkelanjutan
                </h1>

                <p className="mt-5 text-base sm:text-[17px] leading-[1.7] text-[#3F4A42] max-w-xl">
                  Program Pengembangan &amp; Renovasi Fasilitas Tempat Wudhu dan Sanitasi Masjid JGC menghadirkan kenyamanan ibadah bagi seluruh jamaah—ramah lansia, inklusif bagi difabel, dan hemat air dengan sistem daur ulang.
                </p>
              </div>

              {/* Fundraising Progress Card */}
              <div className="mt-8 p-6 rounded-xl border border-[#E4DFD4] bg-white">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#505A53]">Dana terverifikasi terkumpul</p>
                    <p className="mt-1 font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#076E36]">
                      {loading ? 'Memuat...' : formatRupiah(summary.totalVerifiedIncomeIdr)}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-xs text-[#505A53]">Target anggaran (RAB)</p>
                    <p className="mt-1 font-mono tabular-nums text-base sm:text-lg font-medium text-[#152019]">
                      {formatRupiah(summary.targetBudgetIdr)}
                    </p>
                  </div>
                </div>

                <div
                  className="mt-4 h-2.5 w-full rounded-full bg-[#F2EFE7] overflow-hidden"
                  role="progressbar"
                  aria-valuenow={Math.round(summary.fundingPct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Persentase pencapaian dana renovasi"
                >
                  <div
                    className="h-full bg-gradient-to-r from-[#076E36] via-[#0B8743] to-[#107CF2] transition-transform duration-500 origin-left"
                    style={{
                      transform: `scaleX(${Math.max(summary.totalVerifiedIncomeIdr > 0 ? 0.015 : 0, summary.fundingPct / 100)})`,
                    }}
                  />
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#505A53]">
                  <span className="font-mono tabular-nums">
                    {summary.fundingPct.toFixed(1)}% tercapai · Sisa {formatRupiah(summary.remainingNeedIdr)}
                  </span>
                  <span>{summary.totalVerifiedCount} transaksi terverifikasi</span>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => openDonateModal(null)}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#076E36] text-white text-sm font-medium hover:bg-[#055228] transition-colors cursor-pointer"
                  >
                    <span>Tunaikan Amal via QRIS</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                  <a
                    href="#transparansi"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0B5BC0] hover:text-[#076E36] underline underline-offset-4 transition-colors"
                  >
                    Lihat Papan Transparansi
                  </a>
                </div>
              </div>
            </div>

            {/* Right REAL architectural render */}
            <div className="lg:col-span-6 flex flex-col">
              <div className="relative flex-1 min-h-[280px] sm:min-h-[380px] lg:min-h-[440px] rounded-xl overflow-hidden border border-[#E4DFD4] bg-[#F2EFE7]">
                <ImageWithFallback
                  src={HERO_IMAGE}
                  alt="Render desain renovasi Paviliun Wudhu Putri dan Paviliun 2 Lantai Putra Masjid JGC dengan aksen kayu hangat dan batu alam krem"
                  className="w-full h-full object-cover"
                />
              </div>
              <p className="mt-2.5 text-xs text-[#505A53]">
                Visualisasi desain renovasi Masjid JGC (Paviliun Putri &amp; Putra) · Penerima resmi: {settings.qrisMerchantName}
              </p>
            </div>
          </div>

          {/* Full-width 4-column Technical Specifications Strip */}
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 border border-[#E4DFD4] rounded-xl overflow-hidden divide-y lg:divide-y-0 sm:divide-x divide-[#E4DFD4] bg-white">
            {CAMPAIGN_INFO.specs.map((spec, idx) => {
              const accentClass =
                idx === 3
                  ? 'text-[#0B5BC0]'
                  : idx === 2
                    ? 'text-[#A86506]'
                    : 'text-[#076E36]';
              return (
                <div key={spec.label} className="px-5 py-6 sm:px-7">
                  <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#152019]">
                    {spec.value}
                  </p>
                  <p className={`mt-1 text-sm font-semibold ${accentClass}`}>{spec.label}</p>
                  <p className="mt-0.5 text-xs text-[#505A53]">{spec.detail}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* PACKAGES & OFFICIAL QRIS SECTION */}
        <section id="paket" className="border-t border-[#E4DFD4] bg-[#F2EFE7]/75 py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#076E36]">Paket Amal Jariyah</p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold text-[#152019] [text-wrap:balance]">
                Empat Pilihan Niat Kontribusi Tanpa Batas Kuota
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#505A53] leading-relaxed">
                Seluruh paket di bawah berfungsi sebagai panduan nilai niat wakaf dan amal jariyah tanpa pembatasan sisa unit. Anda dapat berpartisipasi secara pribadi maupun patungan keluarga, cluster, dan perusahaan.
              </p>
            </div>

            <div className="mt-10 grid lg:grid-cols-12 gap-8 items-start">
              {/* 4 Package Cards */}
              <div className="lg:col-span-8 grid sm:grid-cols-2 gap-6">
                {(data?.packages ?? []).map((pkg, idx) => (
                  <article
                    key={pkg.id}
                    className="flex flex-col justify-between p-6 rounded-xl border border-[#E4DFD4] bg-white hover:border-[#076E36]/45 transition-colors"
                  >
                    <div>
                      <p className="text-xs text-[#505A53]">
                        0{idx + 1}. {pkg.note || 'Amal Jariyah'}
                      </p>
                      <h3 className="mt-2 font-display text-xl font-semibold text-[#152019]">
                        {pkg.title}
                      </h3>
                      <p
                        className={`mt-3 font-mono tabular-nums text-2xl font-semibold ${
                          idx === 3 ? 'text-[#A86506]' : idx === 0 ? 'text-[#0B5BC0]' : 'text-[#076E36]'
                        }`}
                      >
                        {pkg.amountIdr ? formatRupiah(pkg.amountIdr) : 'Bebas Nominal'}
                      </p>
                      <p className="mt-3 text-sm text-[#3F4A42] leading-relaxed">
                        {pkg.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => openDonateModal(pkg)}
                      className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#076E36] text-[#076E36] text-sm font-medium hover:bg-[#076E36] hover:text-white transition-colors cursor-pointer"
                    >
                      <span>Pilih &amp; Lihat QRIS</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </button>
                  </article>
                ))}
              </div>

              {/* Official QRIS Panel */}
              <aside className="lg:col-span-4 rounded-xl border border-[#E4DFD4] bg-white overflow-hidden">
                <div className="h-1 w-full bg-gradient-to-r from-[#076E36] via-[#F4A620] to-[#107CF2]" />
                <div className="p-6 flex flex-col items-center text-center">
                  <p className="text-xs font-medium text-[#076E36]">Kanal Resmi</p>
                  <h3 className="mt-1 font-display text-xl font-semibold text-[#152019]">
                    QRIS {settings.qrisMerchantName}
                  </h3>

                  <div className="mt-5">
                    <QrisCanvas
                      imagePath={settings.qrisImagePath}
                      merchantName={settings.qrisMerchantName}
                      nmid={settings.qrisNmid}
                      size={210}
                    />
                  </div>

                  <div className="mt-5 p-3.5 rounded-lg bg-[#E7F3EC] text-left flex items-start gap-2.5 w-full">
                    <ShieldCheck className="w-4 h-4 text-[#076E36] shrink-0 mt-0.5" />
                    <p className="text-xs text-[#152019] leading-relaxed">
                      Pastikan nama penerima pada aplikasi pembayaran Anda tertulis tepat{' '}
                      <strong>{settings.qrisMerchantName}</strong> sebelum mengonfirmasi transfer.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openDonateModal(null)}
                    className="mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#076E36] text-white text-sm font-medium hover:bg-[#055228] transition-colors cursor-pointer"
                  >
                    <ZoomIn className="w-4 h-4" />
                    <span>Perbesar &amp; Unduh QRIS</span>
                  </button>
                </div>
              </aside>
            </div>
          </div>
        </section>

        {/* BEFORE-AFTER & REAL ARCHITECTURAL GALLERY */}
        <section id="galeri" className="border-t border-[#E4DFD4] py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="text-xs font-medium text-[#0B5BC0]">Galeri Arsitektur &amp; Dokumentasi Asli</p>
                <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold text-[#152019] [text-wrap:balance]">
                  Kondisi Eksisting &amp; Rancangan Pengembangan
                </h2>
                <p className="mt-3 text-sm sm:text-base text-[#505A53] leading-relaxed">
                  Tinjau perbandingan langsung foto kondisi saat ini, model kerja 3D, serta dua opsi material fasad (kayu hangat &amp; batu alam) yang disiapkan untuk Masjid JGC.
                </p>
              </div>

              {/* Comparison mode switcher */}
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F2EFE7] border border-[#E4DFD4] rounded-lg w-fit shrink-0">
                {COMPARISON_MODES.map((mode) => (
                  <button
                    key={mode.key}
                    type="button"
                    onClick={() => setComparisonKey(mode.key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      comparisonKey === mode.key
                        ? 'bg-white text-[#152019] shadow-xs'
                        : 'text-[#505A53] hover:text-[#152019]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-7">
              <BeforeAfterSlider
                beforeSrc={activeComparison.beforeSrc}
                afterSrc={activeComparison.afterSrc}
                beforeLabel={activeComparison.beforeLabel}
                afterLabel={activeComparison.afterLabel}
                caption={activeComparison.caption}
              />
            </div>

            {/* Category filter bar */}
            <div className="mt-12 flex flex-wrap items-center gap-1.5 p-1 bg-[#F2EFE7] border border-[#E4DFD4] rounded-lg w-fit max-w-full overflow-x-auto">
              {GALLERY_CATEGORIES.map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setGalleryFilter(cat.key)}
                  className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    galleryFilter === cat.key
                      ? 'bg-[#076E36] text-white'
                      : 'text-[#505A53] hover:text-[#152019]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Gallery Grid */}
            <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredMedia.length === 0 ? (
                <div className="sm:col-span-2 lg:col-span-3 p-10 rounded-xl border border-[#E4DFD4] bg-white text-center text-sm text-[#505A53]">
                  Belum ada dokumentasi visual pada kategori ini.
                </div>
              ) : (
                filteredMedia.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLightboxItem(item)}
                    className="group text-left flex flex-col rounded-xl border border-[#E4DFD4] bg-white overflow-hidden hover:border-[#076E36]/45 transition-colors cursor-pointer"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-[#F2EFE7]">
                      <ImageWithFallback
                        src={item.mediaPath}
                        alt={item.caption}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                    <div className="p-4 flex-1 flex flex-col">
                      <p className="text-xs text-[#505A53] flex items-center gap-2">
                        <span
                          className={
                            item.mediaType === 'before'
                              ? 'text-[#A86506] font-medium'
                              : item.mediaType === 'after'
                                ? 'text-[#076E36] font-medium'
                                : 'text-[#0B5BC0] font-medium'
                          }
                        >
                          {MEDIA_TYPE_LABELS[item.mediaType] || item.mediaType}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{categoryLabel(item.category)}</span>
                      </p>
                      <p className="mt-1.5 text-sm text-[#152019] leading-snug group-hover:text-[#076E36] transition-colors">
                        {item.caption}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </section>

        {/* PUBLIC TRANSPARENCY BOARD */}
        <section id="transparansi" className="border-t border-[#E4DFD4] bg-[#F2EFE7]/75 py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#076E36]">Papan Transparansi Publik</p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold text-[#152019] [text-wrap:balance]">
                Akuntabilitas Dana, RAB &amp; Laporan Berkala
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#505A53] leading-relaxed">
                Seluruh angka di bawah dihimpun dari pencatatan yang telah diverifikasi manual oleh admin bendahara. Identitas kontributor di ruang publik dijaga ketat dengan format inisial atau Anonim.
              </p>
            </div>

            {/* Aggregate KPI Strip */}
            <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 border border-[#E4DFD4] rounded-xl overflow-hidden divide-y lg:divide-y-0 sm:divide-x divide-[#E4DFD4] bg-white">
              <div className="py-6 px-5 sm:px-6">
                <p className="text-xs text-[#505A53]">Dana Terverifikasi</p>
                <p className="mt-1 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#076E36]">
                  {formatRupiah(summary.totalVerifiedIncomeIdr)}
                </p>
              </div>
              <div className="py-6 px-5 sm:px-6">
                <p className="text-xs text-[#505A53]">Pengeluaran Terpublikasi</p>
                <p className="mt-1 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#152019]">
                  {formatRupiah(summary.totalPublishedExpenseIdr)}
                </p>
              </div>
              <div className="py-6 px-5 sm:px-6">
                <p className="text-xs text-[#505A53]">Sisa Kebutuhan Dana</p>
                <p className="mt-1 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#A86506]">
                  {formatRupiah(summary.remainingNeedIdr)}
                </p>
              </div>
              <div className="py-6 px-5 sm:px-6">
                <p className="text-xs text-[#505A53]">Progres Fisik Terkini</p>
                <p className="mt-1 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#0B5BC0]">
                  {summary.latestCompletionPct}%
                </p>
              </div>
            </div>

            {/* Two-column breakdown */}
            <div className="mt-10 grid lg:grid-cols-12 gap-8">
              <div className="lg:col-span-6 p-6 rounded-xl border border-[#E4DFD4] bg-white">
                <h3 className="font-display text-xl font-semibold text-[#152019]">
                  Rekap Pengeluaran per Divisi RAB
                </h3>
                <p className="mt-1 text-xs text-[#505A53]">
                  Hanya menampilkan belanja berstatus Dibayar yang telah dipublikasikan.
                </p>

                <div className="mt-4 border-t border-[#E4DFD4] divide-y divide-[#E4DFD4]">
                  {(data?.rabBreakdown ?? []).map((row) => (
                    <div
                      key={row.rabDivision}
                      className="py-3.5 flex items-baseline justify-between gap-4 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="text-[#152019] font-medium leading-snug">{row.rabDivision}</p>
                        <p className="text-xs text-[#505A53]">
                          {row.itemCount > 0 ? `${row.itemCount} kuitansi tercatat` : 'Belum ada realisasi'}
                        </p>
                      </div>
                      <p className="font-mono tabular-nums text-sm font-medium text-[#152019] shrink-0">
                        {formatRupiah(row.totalSpentIdr)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6 p-6 rounded-xl border border-[#E4DFD4] bg-white">
                <h3 className="font-display text-xl font-semibold text-[#152019]">
                  Riwayat Kontribusi Publik (Inisial / Anonim)
                </h3>
                <p className="mt-1 text-xs text-[#505A53]">
                  Nama lengkap dan kontak pribadi tidak pernah ditampilkan di halaman publik.
                </p>

                <div className="mt-4 overflow-x-auto border-t border-[#E4DFD4]">
                  {data && data.donations.length > 0 ? (
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-[#E4DFD4] text-xs text-[#505A53]">
                          <th className="py-3 pr-3 font-medium">Tanggal</th>
                          <th className="py-3 px-3 font-medium">Donatur</th>
                          <th className="py-3 px-3 font-medium">Kanal</th>
                          <th className="py-3 pl-3 font-medium text-right">Nominal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4DFD4]">
                        {data.donations.map((d) => (
                          <tr key={d.id} className="hover:bg-[#FAF8F4]">
                            <td className="py-3 pr-3 text-xs font-mono tabular-nums text-[#505A53] whitespace-nowrap">
                              {formatDateId(d.donatedAt)}
                            </td>
                            <td className="py-3 px-3 font-medium text-[#152019]">
                              <span>{d.donorInitials}</span>
                              {d.packageTitle ? (
                                <span className="block text-xs font-normal text-[#505A53]">
                                  {d.packageTitle}
                                </span>
                              ) : null}
                            </td>
                            <td className="py-3 px-3 text-xs text-[#505A53] whitespace-nowrap">
                              {CHANNEL_LABELS[d.channel] || d.channel}
                            </td>
                            <td className="py-3 pl-3 font-mono tabular-nums font-semibold text-[#076E36] text-right whitespace-nowrap">
                              {formatRupiah(d.amountIdr)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="py-12 text-center">
                      <p className="text-sm font-medium text-[#152019]">
                        Belum ada transaksi terpublikasi (Saldo awal: Rp0)
                      </p>
                      <p className="mt-1.5 text-xs text-[#505A53] max-w-sm mx-auto leading-relaxed">
                        Periode kampanye dibuka Februari 2027. Setiap kontribusi terverifikasi akan muncul di daftar ini hanya dengan inisial atau Anonim.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Progress Timeline & Monthly Reports */}
            <div className="mt-10 grid lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 p-6 rounded-xl border border-[#E4DFD4] bg-white">
                <h3 className="font-display text-xl font-semibold text-[#152019]">
                  Catatan Progres Pembangunan
                </h3>
                <div className="mt-4 border-t border-[#E4DFD4] divide-y divide-[#E4DFD4]">
                  {(data?.progressUpdates ?? []).length === 0 ? (
                    <p className="py-6 text-sm text-[#505A53]">Belum ada pembaruan progres dipublikasikan.</p>
                  ) : (
                    (data?.progressUpdates ?? []).map((u) => (
                      <article key={u.id} className="py-5">
                        <p className="text-xs text-[#505A53] flex flex-wrap items-center gap-2">
                          <span className="text-[#076E36] font-medium">{u.phaseLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{formatDateId(u.publishedAt)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-[#0B5BC0]">Fisik {u.completionPct}%</span>
                        </p>
                        <h4 className="mt-1.5 text-base font-semibold text-[#152019]">{u.title}</h4>
                        <p className="mt-1.5 text-sm text-[#3F4A42] leading-relaxed">{u.summary}</p>
                      </article>
                    ))
                  )}
                </div>
              </div>

              <div className="lg:col-span-5 p-6 rounded-xl border border-[#E4DFD4] bg-white">
                <h3 className="font-display text-xl font-semibold text-[#152019]">
                  Arsip Laporan Bulanan
                </h3>
                <div className="mt-4 divide-y divide-[#E4DFD4] border-t border-[#E4DFD4]">
                  {(data?.monthlyReports ?? []).length === 0 ? (
                    <div className="py-6 text-sm text-[#505A53] leading-relaxed">
                      Arsip laporan bulanan pertama akan dipublikasikan setelah periode penggalangan Februari 2027 berjalan.
                    </div>
                  ) : (
                    (data?.monthlyReports ?? []).map((rep) => (
                      <div key={rep.id} className="py-4 flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-xs text-[#505A53]">{formatMonthId(rep.periodMonth)}</p>
                          <p className="mt-0.5 text-sm font-semibold text-[#152019]">{rep.title}</p>
                          <p className="mt-1 text-xs font-mono tabular-nums text-[#505A53]">
                            Masuk {formatRupiah(rep.totalIncomeIdr)} · Keluar {formatRupiah(rep.totalExpenseIdr)}
                          </p>
                        </div>
                        {rep.reportPath ? (
                          <a
                            href={rep.reportPath}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#E4DFD4] bg-[#FAF8F4] text-xs font-medium text-[#152019] hover:bg-[#F2EFE7] shrink-0"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Unduh</span>
                          </a>
                        ) : null}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CONTACT & FAQ */}
        <section id="kontak" className="border-t border-[#E4DFD4] py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-[#076E36]">Kontak &amp; Akuntabilitas</p>
              <h2 className="mt-2 font-display text-3xl font-semibold text-[#152019]">
                Konfirmasi &amp; Informasi Resmi
              </h2>
              <p className="mt-3 text-sm text-[#505A53] leading-relaxed">
                Untuk konfirmasi patungan bilik sanitasi, permintaan kuitansi yayasan, atau kunjungan langsung ke lokasi renovasi, silakan menghubungi pengurus Ta&apos;mir Masjid JGC.
              </p>

              <dl className="mt-6 border-t border-[#E4DFD4] divide-y divide-[#E4DFD4] text-sm">
                <div className="py-4">
                  <dt className="text-xs text-[#505A53]">{CAMPAIGN_INFO.chairmanRole}</dt>
                  <dd className="mt-1 font-semibold text-[#152019]">{CAMPAIGN_INFO.chairmanName}</dd>
                </div>
                <div className="py-4 flex items-center justify-between gap-4">
                  <div>
                    <dt className="text-xs text-[#505A53]">Telepon &amp; WhatsApp</dt>
                    <dd className="mt-1 font-mono tabular-nums font-medium text-[#152019]">
                      {CAMPAIGN_INFO.chairmanPhoneDisplay}
                    </dd>
                  </div>
                  <a
                    href={`https://wa.me/${CAMPAIGN_INFO.chairmanPhoneWa}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#076E36] text-white text-xs font-medium hover:bg-[#055228] transition-colors shrink-0"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </a>
                </div>
                <div className="py-4 flex items-center justify-between gap-4">
                  <div>
                    <dt className="text-xs text-[#505A53]">Kanal Dokumentasi Instagram</dt>
                    <dd className="mt-1 font-medium text-[#152019]">{CAMPAIGN_INFO.instagramHandle}</dd>
                  </div>
                  <a
                    href={CAMPAIGN_INFO.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E4DFD4] bg-white text-[#152019] text-xs font-medium hover:bg-[#F2EFE7] transition-colors shrink-0"
                  >
                    <Instagram className="w-3.5 h-3.5" />
                    <span>Buka</span>
                    <ExternalLink className="w-3 h-3 opacity-70" />
                  </a>
                </div>
                <div className="py-4">
                  <dt className="text-xs text-[#505A53]">Lokasi Program</dt>
                  <dd className="mt-1 text-[#152019]">{CAMPAIGN_INFO.location}</dd>
                </div>
              </dl>

              <a
                href={`tel:${CAMPAIGN_INFO.chairmanPhoneWa}`}
                className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-[#505A53] hover:text-[#076E36]"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Hubungi langsung melalui telepon seluler</span>
              </a>
            </div>

            <div className="lg:col-span-7">
              <p className="text-xs font-medium text-[#0B5BC0]">Pertanyaan Umum</p>
              <h3 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#152019]">
                Seputar Donasi &amp; Transparansi
              </h3>

              <div className="mt-6 border-t border-[#E4DFD4] divide-y divide-[#E4DFD4]">
                {FAQ_ITEMS.map((item, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <div key={item.q}>
                      <button
                        type="button"
                        onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                        aria-expanded={isOpen}
                        className="w-full py-4 flex items-center justify-between gap-4 text-left text-sm sm:text-base font-medium text-[#152019] hover:text-[#076E36] transition-colors cursor-pointer"
                      >
                        <span>{item.q}</span>
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 text-[#505A53] transition-transform duration-200 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen ? (
                        <p className="pb-5 text-sm text-[#3F4A42] leading-relaxed pr-8">
                          {item.a}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer with Official Masjid JGC Logo */}
      <footer className="border-t border-[#E4DFD4] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-xs text-[#505A53]">
          <div className="flex items-center gap-3">
            <img
              src={LOGO_URL}
              alt="Logo Masjid JGC"
              className="h-9 w-auto object-contain shrink-0"
            />
            <div>
              <p className="font-medium text-[#152019]">
                Masjid JGC · {settings.qrisMerchantName}
              </p>
              <p className="mt-0.5">
                {CAMPAIGN_INFO.location} · {summary.campaignPeriod}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <a href="#program" className="hover:text-[#076E36] transition-colors">Program</a>
            <a href="#paket" className="hover:text-[#076E36] transition-colors">Paket</a>
            <a href="#galeri" className="hover:text-[#076E36] transition-colors">Galeri</a>
            <a href="#transparansi" className="hover:text-[#076E36] transition-colors">Transparansi</a>
            <button
              type="button"
              onClick={onNavigateAdmin}
              className="hover:text-[#076E36] font-medium text-[#152019] underline underline-offset-4 cursor-pointer"
            >
              CMS Admin
            </button>
          </div>
        </div>
        <div className="h-[3px] w-full flex" aria-hidden="true">
          <span className="h-full flex-[5] bg-[#076E36]" />
          <span className="h-full flex-[2] bg-[#F4A620]" />
          <span className="h-full flex-[3] bg-[#107CF2]" />
        </div>
      </footer>

      <QrisModal
        open={qrisModalOpen}
        onClose={() => setQrisModalOpen(false)}
        selectedPackage={selectedPackage}
        merchantName={settings.qrisMerchantName}
        nmid={settings.qrisNmid}
        qrisImagePath={settings.qrisImagePath}
        bankTransferInfo={settings.bankTransferInfo}
      />

      {lightboxItem ? (
        <div
          className="fixed inset-0 z-50 bg-[#152019]/85 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="max-w-4xl w-full bg-white rounded-xl overflow-hidden border border-[#E4DFD4]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-[16/10] bg-[#152019]">
              <ImageWithFallback
                src={lightboxItem.mediaPath}
                alt={lightboxItem.caption}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="p-4 sm:p-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#505A53]">
                  {MEDIA_TYPE_LABELS[lightboxItem.mediaType] || lightboxItem.mediaType} · {categoryLabel(lightboxItem.category)}
                </p>
                <p className="mt-1 text-sm text-[#152019]">{lightboxItem.caption}</p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label="Tutup tampilan foto"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E4DFD4] hover:bg-[#FAF8F4] shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
