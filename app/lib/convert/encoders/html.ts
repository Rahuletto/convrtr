/**
 * HTML/MD/TXT encoders using marked/turndown.
 */

export async function htmlToMarkdown(html: string): Promise<string> {
  const turndownService = (await import("turndown")).default;
  const td = new turndownService();
  return td.turndown(html);
}

export async function markdownToHtml(md: string): Promise<string> {
  const marked = await import("marked");
  return marked.marked(md);
}

export async function textToHtml(text: string): Promise<string> {
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Text Document</title>\n</head>\n<body>\n<pre>${esc(text)}</pre>\n</body>\n</html>\n`;
}
