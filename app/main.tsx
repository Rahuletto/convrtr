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
    // In production, we copy sw.js to the root folder. In development, we load from /assets/pwa/sw.js.
    const isDev = import.meta.env.DEV;
    const swPath = isDev ? "/assets/pwa/sw.js" : "/sw.js";
    const options = isDev ? { scope: "/assets/pwa/" } : { scope: "/" };

    navigator.serviceWorker
      .register(swPath, options)
      .then((registration) => {
        console.log(`[PWA] Service Worker registered with scope: ${registration.scope}`);
      })
      .catch((error) => {
        console.error("[PWA] Service Worker registration failed:", error);
      });
  });
}

