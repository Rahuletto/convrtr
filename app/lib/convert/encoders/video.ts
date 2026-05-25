/**
 * Video encoder using ffmpeg.wasm.
 * Encodes to any video format or extracts audio.
 */

import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile } from "@ffmpeg/util";
import type { BytesIR } from "@/lib/convert/ir";
import type { FormatSpec } from "@/lib/convert/formats";

let ffmpegInstance: FFmpeg | null = null;
let loadPromise: Promise<FFmpeg> | null = null;

async function getFFmpeg(): Promise<FFmpeg> {
  if (ffmpegInstance?.loaded) return ffmpegInstance;
  if (!loadPromise) {
    loadPromise = (async () => {
      const ffmpeg = new FFmpeg();
      await ffmpeg.load({
        coreURL: "/assets/ffmpeg/ffmpeg-core.js",
        wasmURL: "/assets/ffmpeg/ffmpeg-core.wasm",
      });
      ffmpegInstance = ffmpeg;
      return ffmpeg;
    })();
  }
  return loadPromise;
}

export async function convertVideoToVideoDirect(
  file: File,
  target: FormatSpec,
  options?: { resolution?: string },
): Promise<BytesIR> {
  const ffmpeg = await getFFmpeg();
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
    args.push("-c:v", "libvpx-vp9", "-crf", "32", "-b:v", "0", "-c:a", "libopus", "-b:a", "128k");
  } else if (target.id === "mov") {
    args.push("-c:v", "prores", "-profile:v", "1", "-c:a", "pcm_s16le");
  } else if (target.id === "mkv") {
    args.push("-c:v", "libx264", "-preset", "fast", "-c:a", "aac");
  } else if (target.id === "avi") {
    args.push("-c:v", "mpeg4", "-q:v", "4", "-c:a", "mp3");
  } else {
    args.push("-preset", "fast");
  }
  args.push(outputName);

  await ffmpeg.exec(args);

  const data = await ffmpeg.readFile(outputName);
  await ffmpeg.deleteFile(inputName);
  await ffmpeg.deleteFile(outputName);

  return {
    kind: "bytes",
    bytes: data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer),
    mime: target.mime,
  };
}

export async function encodeVideo(
  input: BytesIR,
  target: FormatSpec,
): Promise<BytesIR> {
  const ffmpeg = await getFFmpeg();
  
  const inputName = `input_${Date.now()}.wav`;
  const outputName = `output_${Date.now()}.${target.id}`;
  
  await ffmpeg.writeFile(inputName, input.bytes);
  
  const args = ["-i", inputName];
  
  if (target.kind === "video") {
    if (target.id === "mp4") {
      args.push("-c:v", "libx264", "-preset", "slow", "-crf", "18");
    } else if (target.id === "webm") {
      args.push("-c:v", "libvpx-vp9", "-b:v", "2M");
    } else if (target.id === "mov") {
      args.push("-c:v", "prores", "-profile:v", "3");
    } else if (target.id === "mkv") {
      args.push("-c:v", "libx264", "-preset", "slow");
    } else if (target.id === "avi") {
      args.push("-c:v", "mpeg4", "-q:v", "2");
    }
  }
  
  args.push(outputName);
  await ffmpeg.exec(args);
  
  const data = await ffmpeg.readFile(outputName);
  await ffmpeg.deleteFile(inputName);
  await ffmpeg.deleteFile(outputName);
  
  return {
    kind: "bytes",
    bytes: data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer),
    mime: target.mime,
  };
}

