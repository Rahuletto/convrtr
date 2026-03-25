import { useState, useRef, useId, useCallback } from "react";
import { IoChevronDown } from "react-icons/io5";
import DropdownPortal from "@/components/DropdownPortal";
import { DROPDOWN_PANEL_BASE, DROPDOWN_TRIGGER_HOVER } from "@/components/dropdownShared";

const DEFAULT_LEVEL = "0.75x";

const COMPRESSION_STEPS = [0.1, 0.25, 0.5, 0.75, 0.9] as const;

function snapToNearestStep(n: number): number {
  let best = COMPRESSION_STEPS[0];
  let bestDist = Math.abs(n - best);
  for (const s of COMPRESSION_STEPS) {
    const d = Math.abs(n - s);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best;
}

const SIZE_STYLES = {
  sm: {
    trigger: "px-4 py-2 border-3 text-sm",
    panel: "border-3 p-3 min-w-[220px] max-w-[260px]",
    icon: 14,
    align: "right" as const,
    prefer: "below" as const,
    track: "h-2.5",
  },
  lg: {
    trigger: "px-6 py-3 border-4 text-base",
    panel: "border-4 p-4 min-w-[240px] max-w-[300px]",
    icon: 16,
    align: "left" as const,
    prefer: "above" as const,
    track: "h-3",
  },
};

function formatStrengthLabel(n: number): string {
  return `${parseFloat(n.toFixed(2)).toString()}x`;
}

function parseToStep(value: string | undefined): number {
  if (!value) return 0.75;
  const m = /^([\d.]+)x?$/i.exec(value.trim());
  if (!m) return 0.75;
  const raw = Number.parseFloat(m[1]);
  if (!Number.isFinite(raw)) return 0.75;
  return snapToNearestStep(raw);
}

function levelFromNumber(n: number): string {
  return `${parseFloat(n.toFixed(2))}x`;
}

function fillPercent(n: number): number {
  const lo = COMPRESSION_STEPS[0];
  const hi = COMPRESSION_STEPS[COMPRESSION_STEPS.length - 1];
  return ((n - lo) / (hi - lo)) * 100;
}

interface CompressSliderProps {
  value: number;
  onChange: (n: number) => void;
  size: "sm" | "lg";
  id: string;
}

function CompressSlider({ value, onChange, size, id }: CompressSliderProps) {
  const s = SIZE_STYLES[size];
  const pct = fillPercent(value);
  const thumbPx = size === "lg" ? 22 : 18;
  const half = thumbPx / 2;
  const thumbClass =
    size === "lg"
      ? "size-[22px] border-[3px] border-black"
      : "size-[18px] border-2 border-black";
  const trackRef = useRef<HTMLDivElement>(null);

  const valueFromClientX = useCallback(
    (clientX: number) => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const x = (clientX - rect.left) / rect.width;
      const lo = COMPRESSION_STEPS[0];
      const hi = COMPRESSION_STEPS[COMPRESSION_STEPS.length - 1];
      const raw = lo + Math.max(0, Math.min(1, x)) * (hi - lo);
      onChange(snapToNearestStep(raw));
    },
    [onChange],
  );

  return (
    <div className="relative w-full px-1 pb-0">
      <div
        ref={trackRef}
        id={id}
        role="slider"
        tabIndex={0}
        aria-valuemin={COMPRESSION_STEPS[0]}
        aria-valuemax={COMPRESSION_STEPS[COMPRESSION_STEPS.length - 1]}
        aria-valuenow={value}
        aria-label="Compression strength"
        className="flex w-full cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          valueFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          valueFromClientX(e.clientX);
        }}
        onPointerUp={(e) => {
          try {
            e.currentTarget.releasePointerCapture(e.pointerId);
          } catch {
            /* released */
          }
        }}
        onPointerCancel={(e) => {
          try {
            e.currentTarget.releasePointerCapture(e.pointerId);
          } catch {
            /* released */
          }
        }}
        onKeyDown={(e) => {
          const i = COMPRESSION_STEPS.findIndex(
            (s) => Math.abs(s - value) < 0.0001,
          );
          const safeI = i >= 0 ? i : 0;
          if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
            e.preventDefault();
            onChange(COMPRESSION_STEPS[Math.max(0, safeI - 1)]);
          } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
            e.preventDefault();
            onChange(
              COMPRESSION_STEPS[
                Math.min(COMPRESSION_STEPS.length - 1, safeI + 1)
              ],
            );
          } else if (e.key === "Home") {
            e.preventDefault();
            onChange(COMPRESSION_STEPS[0]);
          } else if (e.key === "End") {
            e.preventDefault();
            onChange(COMPRESSION_STEPS[COMPRESSION_STEPS.length - 1]);
          }
        }}
      >
        <div className="relative h-10 w-full min-h-10 shrink-0">
          <div
            className={`absolute left-0 right-0 top-1/2 -translate-y-1/2 ${s.track} overflow-hidden rounded-full border-2 border-black bg-foreground/10 shadow-[inset_1px_1px_0_0_rgba(0,0,0,0.12)] pointer-events-none`}
            aria-hidden
          >
            <div
              className="h-full rounded-l-full bg-foreground transition-[width] duration-75 ease-out"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div
            className={`absolute top-1/2 z-10 box-border rounded-full bg-offwhite shadow-[3px_3px_0_0_rgba(0,0,0,1)] pointer-events-none transition-[left] duration-75 ease-out will-change-[left] ${thumbClass}`}
            style={{
              left: `calc(${half}px + (100% - ${thumbPx}px) * ${pct / 100})`,
              transform: "translate3d(-50%, -50%, 0)",
            }}
          />
        </div>
      </div>
    </div>
  );
}

interface CompressDropdownProps {
  value: string;
  onChange: (level: string) => void;
  label?: string;
  size?: "sm" | "lg";
  className?: string;
}

export default function CompressDropdown({
  value,
  onChange,
  label = "Quality",
  size = "sm",
  className,
}: CompressDropdownProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const sliderId = useId();
  const s = SIZE_STYLES[size];
  const n = parseToStep(value || DEFAULT_LEVEL);

  return (
    <div className={className || ""}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(!open)}
        title={label}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`flex items-center gap-2 ${s.trigger} bg-offwhite border-black rounded-full font-normal text-foreground/90 cursor-pointer transition-all duration-150 ease-out ${DROPDOWN_TRIGGER_HOVER}`}
      >
        <span className="tabular-nums">{formatStrengthLabel(n)}</span>
        <span className="max-w-[6rem] truncate font-normal text-foreground/70 sm:max-w-[11rem]">
          {label}
        </span>
        <IoChevronDown
          size={s.icon}
          className={`shrink-0 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
        />
      </button>

      <DropdownPortal
        open={open}
        onClose={() => setOpen(false)}
        triggerRef={triggerRef}
        align={s.align}
        prefer={s.prefer}
        className={`${DROPDOWN_PANEL_BASE} ${s.panel}`}
      >
        <div className="flex items-center justify-between gap-2 px-2 pt-2 pb-0.5">
          <p className="text-[11px] font-normal uppercase tracking-wide text-foreground/45">
            Compression
          </p>
          <span className="text-xs font-normal tabular-nums text-foreground/75">
            {formatStrengthLabel(n)}
          </span>
        </div>
        <CompressSlider
          id={sliderId}
          size={size}
          value={n}
          onChange={(v) => onChange(levelFromNumber(v))}
        />
      </DropdownPortal>
    </div>
  );
}

export { DEFAULT_LEVEL as DEFAULT_COMPRESSION_LEVEL };
