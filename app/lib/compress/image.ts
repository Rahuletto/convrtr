function extFromFile(file: File): string {
  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";
  if (file.type === "image/jpeg" || file.type === "image/jpg") return "jpg";
  const m = file.name.match(/\.([^.]+)$/i);
  return m ? m[1].toLowerCase() : "jpg";
}

async function encodeJpegOrWebpUnderBudget(
  canvas: HTMLCanvasElement,
  mime: "image/jpeg" | "image/webp",
  startQuality: number,
  budget: number,
): Promise<Blob | null> {
  const cap = Math.min(1, startQuality);
  let lo = 0.05;
  let hi = cap;
  let best: Blob | null = null;
  for (let i = 0; i < 18; i++) {
    if (hi - lo < 0.012) break;
    const mid = (lo + hi) / 2;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), mime, mid),
    );
    if (!blob) break;
    if (blob.size <= budget) {
      best = blob;
      lo = mid;
    } else {
      hi = mid;
    }
  }
  if (best) return best;
  let q = cap;
  for (let step = 0; step < 22; step++) {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), mime, q),
    );
    if (blob && blob.size <= budget) return blob;
    q = Math.max(0.05, q * 0.84);
  }
  return null;
}

export async function compressRasterImage(
  file: File,
  scale: number,
  byteBudget?: number,
): Promise<{ blob: Blob; ext: string }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("image decode"));
      img.src = url;
    });
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.drawImage(img, 0, 0, w, h);
    const startQuality = Math.min(1, Math.max(0.08, 0.5 + scale * 0.5));
    const budget = byteBudget ?? file.size;
    const origExt = extFromFile(file);

    if (file.type === "image/png") {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/png"),
      );
      const out = blob ?? new Blob();
      if (out.size <= budget) {
        return { blob: out, ext: "png" };
      }
      return { blob: file, ext: origExt };
    }
    if (file.type === "image/webp") {
      const out = await encodeJpegOrWebpUnderBudget(
        canvas,
        "image/webp",
        startQuality,
        budget,
      );
      if (out) return { blob: out, ext: "webp" };
      return { blob: file, ext: origExt };
    }
    const out = await encodeJpegOrWebpUnderBudget(
      canvas,
      "image/jpeg",
      startQuality,
      budget,
    );
    if (out) return { blob: out, ext: "jpg" };
    return { blob: file, ext: origExt };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function compressedImageFilename(
  originalName: string,
  ext: string,
): string {
  const base = originalName.replace(/\.[^/.]+$/, "");
  return `${base}_compressed.${ext}`;
}
