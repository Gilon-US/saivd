import {normalizeWatermarkPath} from "@/lib/watermark-path";

describe("normalizeWatermarkPath", () => {
  it("strips the s3://bucket prefix and returns the object key", () => {
    expect(normalizeWatermarkPath("s3://saivd-bucket/videos/user-1/clip.mp4")).toBe(
      "videos/user-1/clip.mp4"
    );
  });

  it("returns the original path when it is already a storage key", () => {
    expect(normalizeWatermarkPath("videos/user-1/clip.mp4")).toBe("videos/user-1/clip.mp4");
  });

  it("returns the original value when the s3 URL has no object key", () => {
    expect(normalizeWatermarkPath("s3://saivd-bucket")).toBe("s3://saivd-bucket");
    expect(normalizeWatermarkPath("s3://saivd-bucket/")).toBe("s3://saivd-bucket/");
  });
});
