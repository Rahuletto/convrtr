import { useLayoutEffect } from "react";
import { navigate } from "manicjs";
import { ConvertBodyTheme } from "@/components/ConvertBodyTheme";

export default function Home() {
  useLayoutEffect(() => {
    document.body.style.backgroundColor = "var(--theme-green)";
    navigate("/convert", { replace: true });
  }, []);

  return <ConvertBodyTheme />;
}
