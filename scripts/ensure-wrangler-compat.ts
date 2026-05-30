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
const distOutDir = join(import.meta.dirname, "..", "dist");

function copyPwaFiles(targetDir: string) {
  if (existsSync(targetDir)) {
    try {
      copyFileSync(
        join(import.meta.dirname, "..", "public", "sw.js"),
        join(targetDir, "sw.js")
      );
      copyFileSync(
        join(import.meta.dirname, "..", "public", "manifest.json"),
        join(targetDir, "manifest.json")
      );
      console.log(`Successfully copied PWA files to: ${targetDir}`);
    } catch (err) {
      console.error(`Error copying PWA files to ${targetDir}:`, err);
    }
  }
}

copyPwaFiles(clientOutDir);
copyPwaFiles(distOutDir);

