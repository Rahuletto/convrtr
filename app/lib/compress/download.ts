function sanitizeDownloadFilename(name: string): string {
  const base = name.replace(/^.*[/\\]/, "").replace(/\.\./g, "_");
  const trimmed = base.trim();
  return trimmed.length > 0 ? trimmed : "download";
}

export function downloadBlob(blob: Blob, filename: string): void {
  const safe = sanitizeDownloadFilename(filename);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = safe;
  a.rel = "noopener noreferrer";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
