import { getFileKind } from "@/utils/fileKind";
import { compressRasterImage, compressedImageFilename } from "@/lib/compress/image";
import { compressedSvgFilename, isSvgFile } from "@/lib/compress/svgDetect";
import { compressWithFfmpegInWorker } from "@/lib/compress/ffmpegWorkerClient";
import { convertHeicInWorker } from "@/lib/compress/heicWorkerClient";
import { compressedPdfFilename } from "@/lib/compress/pdfCompress";
import { compressedOfficeFilename } from "@/lib/compress/officeCompress";
import {
  compressPdfInWorker,
  compressOfficeInWorker,
} from "@/lib/compress/heavyCompressWorkerClient";
import { parseCompressionScale } from "@/lib/compress/level";
import { targetByteBudget } from "@/lib/compress/budget";
import { inDedicatedWorker } from "@/lib/compress/workerEnv";

export interface CompressOneResult {
  blob: Blob;
  filename: string;
}

export async function compressOne(
  file: File,
  level: string | undefined,
  index: number,
  onProgress?: (ratio: number) => void,
): Promise<CompressOneResult> {
  const scale = parseCompressionScale(level);
  const kind = getFileKind(file);

  if (kind === "heic") {
    try {
      const quality = Math.min(1, Math.max(0.2, 0.45 + scale * 0.55));
      const blob = inDedicatedWorker()
        ? await convertHeicDirect(file, quality)
        : await convertHeicInWorker(file, quality);
      const jpegFile = new File([blob], file.name.replace(/\.[^/.]+$/, ".jpg"), {
        type: "image/jpeg",
      });
      const { blob: out, ext } = await compressRasterImage(
        jpegFile,
        scale,
        targetByteBudget(file.size, scale),
        onProgress,
      );
      return {
        blob: out,
        filename: compressedImageFilename(file.name, ext),
      };
    } catch {
      return { blob: file, filename: file.name };
    }
  }

  if (kind === "image" && isSvgFile(file)) {
    const { compressSvg } = await import("@/lib/compress/svgCompress");
    const blob = await compressSvg(file, scale, onProgress);
    return {
      blob,
      filename: compressedSvgFilename(file.name),
    };
  }

  if (kind === "image") {
    const { blob, ext } = await compressRasterImage(
      file,
      scale,
      targetByteBudget(file.size, scale),
      onProgress,
    );
    return {
      blob,
      filename: compressedImageFilename(file.name, ext),
    };
  }

  if (kind === "video" || kind === "audio") {
    if (inDedicatedWorker()) {
      const { compressWithFfmpeg } = await import("@/lib/compress/ffmpegCompress");
      return compressWithFfmpeg(file, kind, scale, index, onProgress);
    }
    return compressWithFfmpegInWorker(file, kind, scale, index, onProgress);
  }

  if (kind === "pdf") {
    const blob = inDedicatedWorker()
      ? await (await import("@/lib/compress/pdfCompress")).compressPdf(file)
      : await compressPdfInWorker(file);
    return {
      blob,
      filename: compressedPdfFilename(file.name),
    };
  }

  if (kind === "office") {
    const blob = inDedicatedWorker()
      ? await (await import("@/lib/compress/officeCompress")).compressOfficeFile(file)
      : await compressOfficeInWorker(file);
    return {
      blob,
      filename: compressedOfficeFilename(file.name),
    };
  }

  throw new Error(`Unsupported file type: ${file.name}`);
}

async function convertHeicDirect(file: File, quality: number): Promise<Blob> {
  const heic2any = (await import("heic2any")).default;
  const converted = await heic2any({
    blob: file,
    toType: "image/jpeg",
    quality,
  });
  return Array.isArray(converted) ? converted[0] : converted;
}
