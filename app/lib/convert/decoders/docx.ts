/**
 * DOCX decoder using mammoth.
 * Converts DOCX to HTML AST.
 */

import type { TextIR } from "@/lib/convert/ir";

export async function decodeDocx(file: File): Promise<TextIR> {
  const mammoth = await import("mammoth");
  
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.convert({ buffer: arrayBuffer });
  
  return {
    kind: "text",
    content: result.value || "<p>Empty document</p>",
  };
}
