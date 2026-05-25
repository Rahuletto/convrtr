import { useEffect } from "react";

/** Keeps document body green for the convert flow (no flash between routes). */
export function ConvertBodyTheme() {
  useEffect(() => {
    const prev = document.body.style.backgroundColor;
    document.body.style.backgroundColor = "var(--theme-green)";
    return () => {
      document.body.style.backgroundColor = prev;
    };
  }, []);
  return null;
}
