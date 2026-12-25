import { useEffect, useRef } from 'react';
import QRCode from 'qrcode';

interface Props {
  imagePath?: string;
  merchantName: string;
  nmid?: string;
  size?: number;
  className?: string;
}

export function QrisCanvas({
  imagePath,
  merchantName,
  nmid,
  size = 240,
  className = '',
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hasUploadedImage = Boolean(imagePath && imagePath.trim().length > 0);

  useEffect(() => {
    if (hasUploadedImage || !canvasRef.current) return;
    const payload = `https://www.instagram.com/masjidrayajgc/?penerima=${encodeURIComponent(merchantName)}`;
    QRCode.toCanvas(
      canvasRef.current,
      payload,
      {
        width: size,
        margin: 2,
        color: {
          dark: '#1C211D',
          light: '#FFFFFF',
        },
        errorCorrectionLevel: 'M',
      },
      (err) => {
        if (err) console.error('QR render error:', err);
      },
    );
  }, [hasUploadedImage, merchantName, size]);

  if (hasUploadedImage) {
    return (
      <div className={`bg-white p-3 rounded-lg border border-[#E3DCD0] inline-flex flex-col items-center ${className}`}>
        <img
          src={imagePath}
          alt={`QRIS Resmi ${merchantName}`}
          referrerPolicy="no-referrer"
          className="object-contain rounded"
          style={{ width: size, height: size }}
        />
        <p className="mt-2 text-[11px] font-medium text-[#1C211D] text-center">{merchantName}</p>
        {nmid ? (
          <p className="text-[10px] font-mono tabular-nums text-[#525953]">NMID: {nmid}</p>
        ) : null}
      </div>
    );
  }

  return (
    <div className={`bg-white p-4 rounded-lg border border-[#E3DCD0] inline-flex flex-col items-center ${className}`}>
      <div className="w-full flex items-center justify-between border-b border-[#E3DCD0] pb-2 mb-3">
        <span className="text-xs font-bold tracking-wider text-[#1C211D]">QRIS</span>
        <span className="text-[10px] text-[#525953]">Ilustrasi · Pra-Publikasi</span>
      </div>
      <canvas ref={canvasRef} className="rounded" aria-label={`Kode QR ilustrasi ${merchantName}`} />
      <p className="mt-3 text-xs font-semibold text-[#1C211D] text-center">{merchantName}</p>
      <p className="mt-0.5 text-[11px] text-[#525953] text-center max-w-[220px] leading-snug">
        Unggah gambar QRIS resmi bank/PJSP melalui CMS Admin untuk mengaktifkan kode pembayaran.
      </p>
    </div>
  );
}
