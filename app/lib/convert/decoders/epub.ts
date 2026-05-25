/**
 * EPUB decoder using fflate.
 * Extracts content from EPUB and returns HTML.
 */

import type { TextIR } from "@/lib/convert/ir";

export async function decodeEpub(file: File): Promise<TextIR> {
  const fflate = await import("fflate");
  
  const arrayBuffer = await file.arrayBuffer();
  const zip = fflate.unzipSync(new Uint8Array(arrayBuffer));
  
  let content = "";
  
  let contentOpf: string | null = null;
  for (const key in zip) {
    if (key.endsWith(".opf")) {
      contentOpf = new TextDecoder().decode(zip[key]);
      break;
    }
  }
  
  if (!contentOpf) {
    for (const key in zip) {
      if (key.match(/\.(xhtml|html)$/)) {
        const text = new TextDecoder().decode(zip[key]);
        content += text + "\n\n";
      }
    }
  } else {
    const doc = new DOMParser().parseFromString(contentOpf, "application/xml");
    const items = doc.querySelectorAll("item");
    
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const href = item.getAttribute("href");
      if (href && (href.endsWith(".xhtml") || href.endsWith(".html"))) {
        const itemData = zip[href];
        if (itemData) {
          const text = new TextDecoder().decode(itemData);
          content += text + "\n\n";
        }
      }
    }
  }
  
  return {
    kind: "text",
    content: content || "<html><body><p>Empty EPUB</p></body></html>",
  };
}
