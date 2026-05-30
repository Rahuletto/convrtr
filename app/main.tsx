import { createRoot } from "react-dom/client";
import { Router } from "manicjs";
import { ThemeProvider } from "manicjs/theme";
import { routes } from "./~routes.generated";
import "./global.css";
import { FileProvider } from "./FileContext";
window.__MANIC_ROUTES__ = routes;

import "./lib/convert/core/registry";

const root = createRoot(document.getElementById("root")!);
root.render(
  <ThemeProvider>
    <FileProvider>
      <Router />
    </FileProvider>
  </ThemeProvider>,
);

// Register service worker for offline/PWA capabilities
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    // Service worker is served from public/sw.js at the root /sw.js in all environments.
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((registration) => {
        console.log(`[PWA] Service Worker registered with scope: ${registration.scope}`);
      })
      .catch((error) => {
        console.error("[PWA] Service Worker registration failed:", error);
      });
  });
}

