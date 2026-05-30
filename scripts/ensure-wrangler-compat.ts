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
