import heic2any from "heic2any";
import { getFileKind } from "@/utils/fileKind";
import {
  compressRasterImage,
  compressedImageFilename,
} from "@/lib/compress/image";
import { compressWithFfmpeg } from "@/lib/compress/ffmpegCompress";
import {
  compressPdf,
  compressedPdfFilename,
} from "@/lib/compress/pdfCompress";
import {
  compressOfficeFile,
  compressedOfficeFilename,
} from "@/lib/compress/officeCompress";
import { parseCompressionScale } from "@/lib/compress/level";
import { targetByteBudget } from "@/lib/compress/budget";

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
      const converted = await heic2any({
        blob: file,
        toType: "image/jpeg",
        quality: Math.min(1, Math.max(0.2, 0.45 + scale * 0.55)),
      });
      const blob = Array.isArray(converted) ? converted[0] : converted;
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
    return await compressWithFfmpeg(file, kind, scale, index, onProgress);
  }

  if (kind === "pdf") {
    const blob = await compressPdf(file);
    return {
      blob,
      filename: compressedPdfFilename(file.name),
    };
  }

  if (kind === "office") {
    const blob = await compressOfficeFile(file);
    return {
      blob,
      filename: compressedOfficeFilename(file.name),
    };
  }

  throw new Error(`Unsupported file type: ${file.name}`);
}
