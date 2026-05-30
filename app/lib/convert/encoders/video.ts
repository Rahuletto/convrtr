import { fetchFile } from "@ffmpeg/util";
import {
  getEncoderFFmpeg,
  ffmpegExecRead,
  type FfmpegProgressFn,
} from "@/lib/convert/encoders/ffmpeg";
import type { BytesIR } from "@/lib/convert/ir";
import type { FormatSpec } from "@/lib/convert/formats";

export async function convertVideoToVideoDirect(
  file: File,
  target: FormatSpec,
  options?: { resolution?: string },
  onProgress?: FfmpegProgressFn,
): Promise<BytesIR> {
  const ffmpeg = await getEncoderFFmpeg();
  const ext = file.name.split(".").pop() || "video";
  const inputName = `input_${Date.now()}.${ext}`;
  const outputName = `output_${Date.now()}.${target.id}`;

  await ffmpeg.writeFile(inputName, await fetchFile(file));

  const args = ["-i", inputName];

  if (options?.resolution && options.resolution !== "original") {
    const height = parseInt(options.resolution.replace("p", ""), 10);
    if (!isNaN(height)) {
      args.push("-vf", `scale=-2:${height}`);
    }
  }

  if (target.id === "mp4") {
    args.push("-c:v", "libx264", "-preset", "fast", "-crf", "22", "-c:a", "aac", "-b:a", "128k");
  } else if (target.id === "webm") {
    args.push("-c:v", "libvpx", "-crf", "10", "-b:v", "1M", "-c:a", "libvorbis", "-b:a", "128k");
  } else if (target.id === "mov") {
    args.push("-c:v", "prores", "-profile:v", "1", "-c:a", "pcm_s16le");
  } else if (target.id === "mkv") {
    args.push("-c:v", "libx264", "-preset", "fast", "-c:a", "aac");
  } else if (target.id === "avi") {
    args.push("-c:v", "mpeg4", "-q:v", "4", "-c:a", "mp3");
  } else if (target.id === "3gp") {
    args.push("-c:v", "mpeg4", "-c:a", "aac", "-b:a", "128k");
  } else {
    args.push("-preset", "fast");
  }
  args.push(outputName);

  const bytes = await ffmpegExecRead(ffmpeg, args, outputName, onProgress);
  await ffmpeg.deleteFile(inputName);
  await ffmpeg.deleteFile(outputName);

  return {
    kind: "bytes",
    bytes,
    mime: target.mime,
  };
}

export async function encodeVideo(
  input: BytesIR,
  target: FormatSpec,
  onProgress?: FfmpegProgressFn,
): Promise<BytesIR> {
  const ffmpeg = await getEncoderFFmpeg();

  const inputName = `input_${Date.now()}.wav`;
  const outputName = `output_${Date.now()}.${target.id}`;

  await ffmpeg.writeFile(inputName, input.bytes);

  const args = ["-i", inputName];

  if (target.kind === "video") {
    if (target.id === "mp4") {
      args.push("-c:v", "libx264", "-preset", "slow", "-crf", "18");
    } else if (target.id === "webm") {
      args.push("-c:v", "libvpx", "-crf", "10", "-b:v", "1M");
    } else if (target.id === "mov") {
      args.push("-c:v", "prores", "-profile:v", "3");
    } else if (target.id === "mkv") {
      args.push("-c:v", "libx264", "-preset", "slow");
    } else if (target.id === "avi") {
      args.push("-c:v", "mpeg4", "-q:v", "2");
    }
  }

  args.push(outputName);

  const bytes = await ffmpegExecRead(ffmpeg, args, outputName, onProgress);
  await ffmpeg.deleteFile(inputName);
  await ffmpeg.deleteFile(outputName);

  return {
    kind: "bytes",
    bytes,
    mime: target.mime,
  };
}
