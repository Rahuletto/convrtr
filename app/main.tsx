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
