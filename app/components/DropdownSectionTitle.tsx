import type { ReactNode } from "react";

export function DropdownSectionTitle({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs font-bold uppercase tracking-wider text-foreground/50 px-2 pt-2 pb-1">
      {children}
    </p>
  );
}
