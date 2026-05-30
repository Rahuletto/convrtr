import { describe, expect, test } from "bun:test";

import { getRemuxPlan } from "@/lib/convert/media/videoRemuxPlan";
import type { VideoFileProbe } from "@/lib/convert/media/videoProbe";

describe("getRemuxPlan", () => {
  test("MOV H.264 + AAC → MP4 full copy", () => {
    const probe: VideoFileProbe = {
      video: { codec: "h264", width: 1920, height: 1080 },
      audio: { codec: "aac", channels: 2 },
      durationSec: 60,
    };
    const plan = getRemuxPlan(probe, "mp4");
    expect(plan).toEqual({
      mode: "copy-all",
      hevcMp4Tag: false,
      hasAudio: true,
    });
  });

  test("MOV HEVC + AAC → MP4 copy with hvc1 tag", () => {
    const probe: VideoFileProbe = {
      video: { codec: "hevc", width: 1920, height: 1080 },
      audio: { codec: "aac", channels: 2 },
      durationSec: 60,
    };
    const plan = getRemuxPlan(probe, "mp4");
    expect(plan?.mode).toBe("copy-all");
    expect(plan?.hevcMp4Tag).toBe(true);
  });

  test("MOV H.264 + PCM → MP4 video copy, audio encode", () => {
    const probe: VideoFileProbe = {
      video: { codec: "h264", width: 1280, height: 720 },
      audio: { codec: "pcm", channels: 2 },
      durationSec: 10,
    };
    const plan = getRemuxPlan(probe, "mp4");
    expect(plan?.mode).toBe("copy-video-encode-audio");
  });

  test("returns null when resolution change requested", () => {
    const probe: VideoFileProbe = {
      video: { codec: "h264", width: 1920, height: 1080 },
      audio: { codec: "aac", channels: 2 },
      durationSec: 60,
    };
    expect(getRemuxPlan(probe, "mp4", { resolution: "720p" })).toBeNull();
  });

  test("returns null when video codec incompatible with WebM", () => {
    const probe: VideoFileProbe = {
      video: { codec: "h264", width: 1920, height: 1080 },
      audio: { codec: "aac", channels: 2 },
      durationSec: 60,
    };
    expect(getRemuxPlan(probe, "webm")).toBeNull();
  });

  test("VP9 + Opus → WebM full copy", () => {
    const probe: VideoFileProbe = {
      video: { codec: "vp9", width: 1280, height: 720 },
      audio: { codec: "opus", channels: 2 },
      durationSec: 30,
    };
    const plan = getRemuxPlan(probe, "webm");
    expect(plan?.mode).toBe("copy-all");
  });
});
