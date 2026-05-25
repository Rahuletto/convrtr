import { useEffect } from "react";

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
