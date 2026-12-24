import {originalPurgeEligible} from "@/lib/purge-originals";

describe("originalPurgeEligible", () => {
  const ready = {
    id: "v1",
    user_id: "u1",
    original_url: "videos/u1/clip.mov",
    normalized_url: "videos/u1/clip-clean.mp4",
    processed_url: "videos/u1/clip-clean-watermarked.mp4",
    status: "processed",
    normalization_status: "completed",
  };

  it("allows a finished video that still has its original", () => {
    expect(originalPurgeEligible(ready)).toBe(true);
  });

  it("keeps originals while normalize or watermark is unfinished", () => {
    expect(originalPurgeEligible({...ready, normalization_status: "normalizing"})).toBe(false);
    expect(originalPurgeEligible({...ready, status: "processing", processed_url: null})).toBe(false);
    expect(originalPurgeEligible({...ready, normalized_url: null})).toBe(false);
  });

  it("skips videos whose original was already purged", () => {
    expect(originalPurgeEligible({...ready, original_purged_at: "2026-12-24T00:00:00.000Z"})).toBe(false);
  });
});
