export function isSvgFile(file: File): boolean {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return ext === "svg" || ext === "svgz" || file.type === "image/svg+xml";
}

export function compressedSvgFilename(originalName: string): string {
  const ext = originalName.toLowerCase().endsWith(".svgz") ? "svgz" : "svg";
  const base = originalName.replace(/\.[^/.]+$/i, "");
  return `${base}_comprzd.${ext}`;
}
