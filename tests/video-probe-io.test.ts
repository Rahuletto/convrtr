import { describe, expect, test } from "bun:test";

import { parseFfmpegIoLog } from "@/lib/convert/media/videoProbe";

const SAMPLE_MOV_LOG = `
ffmpeg version 6.0 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten)
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'input.mov':
  Duration: 00:02:15.50, start: 0.000000, bitrate: 19745 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(tv, bt709), 1920x1080 [SAR 1:1 DAR 16:9], 19500 kb/s, 30 fps
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 256 kb/s
At least one output file must be specified
`;

describe("parseFfmpegIoLog", () => {
  test("parses h264 + aac from ffmpeg -i output", () => {
    const probe = parseFfmpegIoLog(SAMPLE_MOV_LOG);
    expect(probe.video?.codec).toBe("h264");
    expect(probe.video?.width).toBe(1920);
    expect(probe.video?.height).toBe(1080);
    expect(probe.audio?.codec).toBe("aac");
    expect(probe.durationSec).toBeCloseTo(135.5, 0);
  });

  test("parses prores", () => {
    const log = `Stream #0:0: Video: prores (HQ) (apch / 0x68637061), yuv422p10le, 3840x2160`;
    const probe = parseFfmpegIoLog(log);
    expect(probe.video?.codec).toBe("prores");
  });
});
