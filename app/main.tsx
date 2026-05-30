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

// Register service worker for offline/PWA capabilities in production only
if ("serviceWorker" in navigator) {
  // Reload the page when a new service worker takes over
  let refreshing = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!refreshing) {
      refreshing = true;
      window.location.reload();
    }
  });

  window.addEventListener("load", () => {
    const isLocalhost =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1" ||
      window.location.hostname.startsWith("192.168.");

    if (isLocalhost) {
      // Unregister any active service workers on localhost to avoid stale dev cache issues
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) {
          registration.unregister().then((success) => {
            if (success) {
              console.log("[PWA] Unregistered active Service Worker on localhost for development");
              // Clear caches
              caches.keys().then((keys) => {
                Promise.all(keys.map((key) => caches.delete(key))).then(() => {
                  window.location.reload();
                });
              });
            }
          });
        }
      });
    } else {
      // Service worker is served from public/sw.js at the root /sw.js in all environments.
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((registration) => {
          console.log(`[PWA] Service Worker registered with scope: ${registration.scope}`);
          // Force check for updates on page load
          registration.update();
        })
        .catch((error) => {
          console.error("[PWA] Service Worker registration failed:", error);
        });
    }
  });
}

