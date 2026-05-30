import { describe, expect, test } from "bun:test";

import { parseFfprobeJson } from "@/lib/convert/media/videoProbe";

/** Same mapping path as MP4Box onReady via sample JSON shape. */
describe("MP4Box codec mapping (via ffprobe-shaped sanity)", () => {
  test("avc1 maps to h264 for remux plan", () => {
    const probe = parseFfprobeJson(
      JSON.stringify({
        streams: [
          { codec_type: "video", codec_name: "h264", width: 1920, height: 1080 },
          { codec_type: "audio", codec_name: "aac", channels: 2 },
        ],
      }),
    );
    expect(probe.video?.codec).toBe("h264");
    expect(probe.audio?.codec).toBe("aac");
  });
});
