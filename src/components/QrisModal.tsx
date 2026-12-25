import { useEffect } from 'react';
import { X, Download, ShieldCheck, MessageCircle } from 'lucide-react';
import { QrisCanvas } from './QrisCanvas.tsx';
import { CAMPAIGN_INFO, formatRupiah } from '../lib/constants.ts';
import type { DonationPackage } from '../types/app.ts';

interface Props {
  open: boolean;
  onClose: () => void;
  selectedPackage: DonationPackage | null;
  merchantName: string;
  nmid?: string;
  qrisImagePath?: string;
  bankTransferInfo?: string;
}

export function QrisModal({
  open,
  onClose,
  selectedPackage,
  merchantName,
  nmid,
  qrisImagePath,
  bankTransferInfo,
}: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  const waText = encodeURIComponent(
    selectedPackage
      ? `Assalamu'alaikum Bapak Zuhdi, saya bermaksud mengonfirmasi amal jariyah untuk Program Renovasi Wudhu & Sanitasi Masjid JGC (${selectedPackage.title}${selectedPackage.amountIdr ? ` - ${formatRupiah(selectedPackage.amountIdr)}` : ''}). Mohon dicatat sebagai inisial/Anonim.`
      : `Assalamu'alaikum Bapak Zuhdi, saya ingin mengonfirmasi donasi untuk Program Renovasi Wudhu & Sanitasi Masjid JGC.`,
  );

  const handleDownload = () => {
    if (qrisImagePath) {
      const a = document.createElement('a');
      a.href = qrisImagePath;
      a.download = 'qris-yayasan-amaliah-warga-jgc.png';
      a.click();
      return;
    }
    const canvas = document.querySelector('#qris-modal-content canvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = 'ilustrasi-qris-masjid-jgc.png';
    a.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#152019]/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qris-modal-title"
      onClick={onClose}
    >
      <div
        id="qris-modal-content"
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white rounded-xl border border-[#E4DFD4] shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1 w-full bg-gradient-to-r from-[#076E36] via-[#F4A620] to-[#107CF2]" />
        <div className="p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#E4DFD4]">
            <div className="flex items-center gap-3">
              <img
                src="/assets/aistudio/Logo_Masjid_JGC-color_ca063286.png"
                alt="Logo Masjid JGC"
                className="w-10 h-10 object-contain shrink-0"
              />
              <div>
                <p className="text-xs font-medium text-[#505A53]">Kanal Resmi Amal Jariyah</p>
                <h2 id="qris-modal-title" className="mt-0.5 font-display text-xl sm:text-2xl font-semibold text-[#152019]">
                  QRIS {merchantName}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal QRIS"
              className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-[#E4DFD4] text-[#505A53] hover:text-[#152019] hover:bg-[#FAF8F4] transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {selectedPackage ? (
            <div className="mt-5 pb-4 border-b border-[#E4DFD4] flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className="text-xs text-[#505A53]">Niat paket terpilih</p>
                <p className="text-base font-semibold text-[#152019]">{selectedPackage.title}</p>
              </div>
              <p className="font-mono tabular-nums text-base font-semibold text-[#076E36]">
                {selectedPackage.amountIdr ? formatRupiah(selectedPackage.amountIdr) : 'Bebas Nominal'}
              </p>
            </div>
          ) : null}

          <div className="mt-6 flex justify-center">
            <QrisCanvas
              imagePath={qrisImagePath}
              merchantName={merchantName}
              nmid={nmid}
              size={250}
            />
          </div>

          <div className="mt-6 p-4 rounded-lg bg-[#E7F3EC] border border-[#076E36]/20 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#076E36] shrink-0 mt-0.5" />
            <div className="text-sm leading-relaxed text-[#152019]">
              <p className="font-semibold">Verifikasi Nama Penerima Sebelum Bayar</p>
              <p className="mt-0.5 text-[#37433B]">
                Pastikan layar aplikasi perbankan atau e-wallet Anda menampilkan penerima tepat:{' '}
                <strong>{merchantName}</strong>. Transaksi akan diverifikasi manual oleh admin dan ditampilkan di papan transparansi hanya sebagai <strong>inisial</strong> atau <strong>Anonim</strong>.
              </p>
            </div>
          </div>

          {bankTransferInfo ? (
            <p className="mt-4 text-xs text-[#505A53] leading-relaxed">
              <strong>Transfer bank / tunai:</strong> {bankTransferInfo}
            </p>
          ) : null}

          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handleDownload}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4] text-sm font-medium text-[#152019] hover:bg-[#F2EFE7] transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Unduh Gambar QRIS</span>
            </button>
            <a
              href={`https://wa.me/${CAMPAIGN_INFO.chairmanPhoneWa}?text=${waText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#076E36] text-sm font-medium text-white hover:bg-[#055228] transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Konfirmasi via WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
