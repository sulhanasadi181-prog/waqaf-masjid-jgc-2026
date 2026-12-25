import { useState, useRef, useCallback } from 'react';
import { MoveHorizontal } from 'lucide-react';
import { ImageWithFallback } from './ImageWithFallback.tsx';

interface Props {
  beforeSrc: string;
  afterSrc: string;
  beforeLabel?: string;
  afterLabel?: string;
  caption?: string;
}

export function BeforeAfterSlider({
  beforeSrc,
  afterSrc,
  beforeLabel = 'Kondisi Awal',
  afterLabel = 'Rencana Renovasi',
  caption,
}: Props) {
  const [position, setPosition] = useState(50);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = useCallback((clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(4, Math.min(96, pct)));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  return (
    <div>
      <div
        ref={containerRef}
        className="relative w-full aspect-[16/10] sm:aspect-[16/9] lg:aspect-[21/10] overflow-hidden rounded-xl border border-[#E4DFD4] bg-[#F2EFE7] select-none touch-none cursor-ew-resize"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {/* After (full base layer) */}
        <ImageWithFallback
          src={afterSrc}
          alt={afterLabel}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />

        {/* Before (clipped overlay layer) */}
        <div
          className="absolute inset-0 overflow-hidden pointer-events-none"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        >
          <ImageWithFallback
            src={beforeSrc}
            alt={beforeLabel}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Contrast scrim labels */}
        <span className="pointer-events-none absolute top-4 left-4 text-xs font-medium text-white bg-[#152019]/80 px-3 py-1 rounded-md">
          {beforeLabel}
        </span>
        <span className="pointer-events-none absolute top-4 right-4 text-xs font-medium text-white bg-[#076E36]/92 px-3 py-1 rounded-md">
          {afterLabel}
        </span>

        {/* Handle line */}
        <div
          className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-white shadow"
          style={{ left: `${position}%` }}
        >
          <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-white border border-[#E4DFD4] shadow-md flex items-center justify-center text-[#076E36]">
            <MoveHorizontal className="w-4 h-4" />
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        {caption ? (
          <p className="text-xs text-[#505A53] leading-relaxed">{caption}</p>
        ) : (
          <span />
        )}
        <label className="flex items-center gap-2 text-xs text-[#505A53] shrink-0">
          <span className="sr-only">Geser perbandingan kondisi awal dan rencana</span>
          <input
            type="range"
            min={4}
            max={96}
            value={Math.round(position)}
            onChange={(e) => setPosition(Number(e.target.value))}
            aria-label="Perbandingan kondisi awal dan rencana renovasi"
            className="w-28 accent-[#076E36]"
          />
          <span className="font-mono tabular-nums w-9 text-right">{Math.round(position)}%</span>
        </label>
      </div>
    </div>
  );
}
