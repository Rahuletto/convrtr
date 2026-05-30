/** Re-apply flags after `manic build` overwrites wrangler.toml */
import { readFileSync, writeFileSync } from "node:fs";

const path = "wrangler.toml";
let content = readFileSync(path, "utf8");

if (!content.includes("nodejs_compat")) {
  content = content.replace(
    /^(compatibility_date = .+)$/m,
    `$1\ncompatibility_flags = ["nodejs_compat"]`,
  );
  writeFileSync(path, content);
}

// Copy PWA Service Worker and Manifest to the production client root
import { copyFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const clientOutDir = join(import.meta.dirname, "..", ".manic", "client");
if (existsSync(clientOutDir)) {
  try {
    copyFileSync(
      join(import.meta.dirname, "..", "assets", "pwa", "sw.js"),
      join(clientOutDir, "sw.js")
    );
    copyFileSync(
      join(import.meta.dirname, "..", "assets", "pwa", "manifest.json"),
      join(clientOutDir, "manifest.json")
    );
    console.log("Successfully copied PWA sw.js and manifest.json to production build root.");
  } catch (err) {
    console.error("Error copying PWA files to build root:", err);
  }
}

