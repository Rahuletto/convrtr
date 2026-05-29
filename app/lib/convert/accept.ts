import { FORMATS } from "./formats";

const mimes = new Set<string>();
const exts = new Set<string>();

for (const fmt of FORMATS) {
  if (fmt.mime) mimes.add(fmt.mime);
  if (fmt.id) exts.add(`.${fmt.id}`);
  for (const alias of fmt.aliases || []) {
    exts.add(`.${alias}`);
  }
}

export const ACCEPT = [...mimes, ...exts].join(",");
