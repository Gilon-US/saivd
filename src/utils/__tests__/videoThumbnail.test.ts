import {
  fitThumbnailCanvasSize,
  thumbnailAspectRatio,
} from "@/utils/videoThumbnail";

describe("videoThumbnail display aspect", () => {
  it("fits landscape within max bounds", () => {
    const size = fitThumbnailCanvasSize(16 / 9, 240, 135);
    expect(size.width).toBe(240);
    expect(size.height).toBe(135);
  });

  it("fits portrait within max bounds", () => {
    const size = fitThumbnailCanvasSize(9 / 16, 240, 135);
    expect(size.width).toBe(Math.round(135 * (9 / 16)));
    expect(size.height).toBe(135);
  });

  it("uses coded aspect when sourceDisplayAspect is omitted", () => {
    expect(thumbnailAspectRatio(1076, 1080)).toBeCloseTo(1076 / 1080, 5);
  });

  it("applies playback scale for anamorphic portrait SAR", () => {
    const aspect = thumbnailAspectRatio(1076, 1080, 269 / 480);
    expect(aspect).toBeCloseTo(269 / 480, 3);
    const size = fitThumbnailCanvasSize(aspect, 240, 135);
    expect(size.height).toBe(135);
    expect(size.width).toBeLessThan(size.height);
  });

  it("skips tiny landscape drift (same as watermarkedPlaybackScaleX)", () => {
    const aspect = thumbnailAspectRatio(3840, 2160, 16 / 9);
    expect(aspect).toBeCloseTo(3840 / 2160, 5);
  });
});
