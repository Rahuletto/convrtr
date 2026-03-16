import {
  useState,
  useRef,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

interface DropdownPortalProps {
  open: boolean;
  onClose: () => void;
  triggerRef: React.RefObject<HTMLElement | null>;
  align?: "left" | "right";
  prefer?: "above" | "below";
  className?: string;
  children: ReactNode;
}

export default function DropdownPortal({
  open,
  onClose,
  triggerRef,
  align = "right",
  prefer = "below",
  className,
  children,
}: DropdownPortalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  const reposition = useCallback(() => {
    const trigger = triggerRef.current;
    const panel = panelRef.current;
    if (!trigger || !panel) return;

    const tRect = trigger.getBoundingClientRect();
    const pRect = panel.getBoundingClientRect();
    const gap = 8;

    const spaceBelow = window.innerHeight - tRect.bottom;
    const spaceAbove = tRect.top;

    let above: boolean;
    if (prefer === "above") {
      above = spaceAbove >= pRect.height + gap || spaceAbove > spaceBelow;
    } else {
      above = spaceBelow < pRect.height + gap && spaceAbove > spaceBelow;
    }

    const top = above
      ? tRect.top - pRect.height - gap
      : tRect.bottom + gap;

    let left: number;
    if (align === "right") {
      left = tRect.right - pRect.width;
    } else {
      left = tRect.left;
    }

    // clamp horizontal
    const pad = 8;
    if (left < pad) left = pad;
    if (left + pRect.width > window.innerWidth - pad)
      left = window.innerWidth - pRect.width - pad;

    setPos({ top, left });
  }, [triggerRef, align, prefer]);

  useEffect(() => {
    if (!open) return;
    // position on next frame so panel has rendered and has dimensions
    const raf = requestAnimationFrame(reposition);
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
    };
  }, [open, reposition]);

  // close on outside click
  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (
        triggerRef.current?.contains(e.target as Node) ||
        panelRef.current?.contains(e.target as Node)
      )
        return;
      onClose();
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open, onClose, triggerRef]);

  if (!open) return null;

  return createPortal(
    <div
      ref={panelRef}
      style={{ position: "fixed", top: pos.top, left: pos.left, zIndex: 9999 }}
      className={className}
    >
      {children}
    </div>,
    document.body
  );
}
