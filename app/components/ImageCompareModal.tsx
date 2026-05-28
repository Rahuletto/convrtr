import { useCallback, useEffect, useId, useRef, useState } from "react";
import { IoClose } from "react-icons/io5";

interface ImageCompareModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  originalUrl: string;
  compressedUrl: string;
  originalSize: number;
  outputSize: number;
}

function formatBytes(n: number): string {
  if (n < 1000) return `${n} B`;
  if (n < 1000 * 1000) return `${(n / 1000).toFixed(1)} KB`;
  return `${(n / (1000 * 1000)).toFixed(1)} MB`;
}

const btnClass =
  "p-2 rounded-full border-2 border-black bg-offwhite hover:bg-pink cursor-pointer transition-colors duration-150";

const COMPARE_MAX_HEIGHT_PX = 520;
const COMPARE_MAX_HEIGHT_CSS = `min(75vh, ${COMPARE_MAX_HEIGHT_PX}px)`;

function fitCompareBox(
  naturalW: number,
  naturalH: number,
  maxW: number,
  maxH: number,
): { w: number; h: number; scale: number } {
  if (naturalW <= 0 || naturalH <= 0) return { w: 0, h: 0, scale: 1 };
  const scale = Math.min(maxW / naturalW, maxH / naturalH, 1);
  return {
    w: Math.floor(naturalW * scale),
    h: Math.floor(naturalH * scale),
    scale,
  };
}

function loadImageSize(url: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => reject(new Error("image load failed"));
    img.src = url;
  });
}

interface CompareViewportProps {
  originalUrl: string;
  compressedUrl: string;
  split: number;
  onSplitChange: (pct: number) => void;
}

function CompareViewport({
  originalUrl,
  compressedUrl,
  split,
  onSplitChange,
}: CompareViewportProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    setBox(null);
    let cancelled = false;
    void (async () => {
      try {
        const [comp, orig] = await Promise.all([
          loadImageSize(compressedUrl),
          loadImageSize(originalUrl),
        ]);
        if (cancelled) return;
        const boundW = Math.max(comp.w, orig.w);
        const boundH = Math.max(comp.h, orig.h);
        const maxW = Math.min(window.innerWidth * 0.85, 1100);
        const maxH = Math.min(window.innerHeight * 0.75, COMPARE_MAX_HEIGHT_PX);
        const fit = fitCompareBox(boundW, boundH, maxW, maxH);
        setBox({ w: fit.w, h: fit.h });
      } catch {
        if (!cancelled) setBox(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [compressedUrl, originalUrl]);

  const updateSplit = useCallback(
    (clientX: number) => {
      const el = wrapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const x = Math.min(rect.right, Math.max(rect.left, clientX));
      const pct = ((x - rect.left) / rect.width) * 100;
      onSplitChange(Math.min(100, Math.max(0, pct)));
    },
    [onSplitChange],
  );

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      updateSplit(e.clientX);
    },
    [updateSplit],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
      updateSplit(e.clientX);
    },
    [updateSplit],
  );

  if (!box || box.w <= 0 || box.h <= 0) {
    return (
      <div
        className="flex items-center justify-center rounded-lg bg-foreground/5 text-sm text-foreground/50"
        style={{ width: 200, height: 120, maxHeight: COMPARE_MAX_HEIGHT_CSS }}
      >
        Loading…
      </div>
    );
  }

  return (
    <div
      ref={wrapRef}
      className="relative shrink-0"
      style={{
        width: box.w,
        height: box.h,
        maxHeight: COMPARE_MAX_HEIGHT_CSS,
        maxWidth: "100%",
        touchAction: "none",
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-lg">
        <img
          src={compressedUrl}
          alt="Compressed"
          className="absolute top-0 left-0 max-w-none object-contain object-center"
          style={{ width: box.w, height: box.h }}
          draggable={false}
        />

        <div
          className="absolute top-0 left-0 h-full overflow-hidden"
          style={{ width: `${split}%` }}
        >
          <img
            src={originalUrl}
            alt="Original"
            className="absolute top-0 left-0 max-w-none object-contain object-center"
            style={{ width: box.w, height: box.h }}
            draggable={false}
          />
        </div>

        <span className="absolute left-2 top-2 z-10 rounded-md border border-black bg-offwhite/95 px-2 py-0.5 text-[10px] font-bold">
          Original
        </span>
        <span className="absolute right-2 top-2 z-10 rounded-md border border-black bg-offwhite/95 px-2 py-0.5 text-[10px] font-bold">
          Compressed
        </span>
      </div>

      <div
        className="pointer-events-none absolute top-0 bottom-0 z-20 w-[3px] -translate-x-1/2 bg-black"
        style={{ left: `${split}%` }}
        aria-hidden
      />

      <div
        className="pointer-events-none absolute top-1/2 z-30 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-3 border-black bg-offwhite text-xs font-bold shadow-[2px_2px_0_#0e0e0e]"
        style={{ left: `${split}%` }}
        aria-hidden
      >
        ↔
      </div>
    </div>
  );
}

export function ImageCompareModal({
  open,
  onClose,
  title,
  originalUrl,
  compressedUrl,
  originalSize,
  outputSize,
}: ImageCompareModalProps) {
  const [split, setSplit] = useState(50);
  const sliderId = useId();

  useEffect(() => {
    if (!open) return;
    setSplit(50);
  }, [open, originalUrl, compressedUrl]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const savedPct =
    originalSize > 0 ? Math.round((1 - outputSize / originalSize) * 100) : 0;

  return (
    <div
      className="dotted-noise-orange fixed inset-0 z-50 flex items-center justify-center animate-[fadeIn_0.2s_ease-out] p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="absolute bottom-12 flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" onClick={onClose} className={btnClass} aria-label="Close comparison">
          <IoClose size={22} />
        </button>
      </div>

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${sliderId}-title`}
        className="bg-offwhite text-foreground border-4 border-foreground rounded-3xl p-4 max-h-[90vh] w-[90vw] max-w-[1200px] flex flex-col overflow-hidden animate-[slideUp_0.25s_ease-out]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 border-b-2 border-foreground/15 pb-3">
          <h2 id={`${sliderId}-title`} className="truncate text-lg font-bold">
            {title}
          </h2>
          <p className="text-sm text-foreground/60">
            {formatBytes(originalSize)} → {formatBytes(outputSize)}
            {savedPct > 0 ? ` · ${savedPct}% smaller` : ""}
          </p>
        </div>

        <div
          className="flex min-h-0 shrink items-center justify-center overflow-hidden py-2"
          style={{ maxHeight: COMPARE_MAX_HEIGHT_CSS }}
        >
          <CompareViewport
            originalUrl={originalUrl}
            compressedUrl={compressedUrl}
            split={split}
            onSplitChange={setSplit}
          />
        </div>
      </div>
    </div>
  );
}
