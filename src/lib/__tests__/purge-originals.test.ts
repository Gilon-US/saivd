import {
  keepKeysForUser,
  leftoverObjects,
  originalPurgeEligible,
  videoNeedsMetadataBackfill,
  videoProcessingComplete,
} from "@/lib/purge-originals";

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
    expect(videoProcessingComplete(ready)).toBe(true);
  });

  it("keeps originals while normalize or watermark is unfinished", () => {
    expect(originalPurgeEligible({...ready, normalization_status: "normalizing"})).toBe(false);
    expect(originalPurgeEligible({...ready, status: "processing", processed_url: null})).toBe(false);
    expect(originalPurgeEligible({...ready, normalized_url: null})).toBe(false);
  });

  it("still considers a finished original purgeable after original_purged_at is set", () => {
    expect(originalPurgeEligible({...ready, original_purged_at: "2026-12-24T00:00:00.000Z"})).toBe(true);
  });
});

describe("keepKeysForUser", () => {
  it("keeps unfinished originals and drops finished originals from the keep set", () => {
    const keep = keepKeysForUser(
      [
        {
          id: "done",
          user_id: "u1",
          original_url: "videos/u1/done.mov",
          normalized_url: "videos/u1/done-clean.mp4",
          processed_url: "videos/u1/done-clean-watermarked.mp4",
          original_thumbnail_url: "videos/u1/done.jpg",
          status: "processed",
          normalization_status: "completed",
        },
        {
          id: "busy",
          user_id: "u1",
          original_url: "videos/u1/busy.mov",
          normalized_url: null,
          processed_url: null,
          status: "processing",
          normalization_status: "normalizing",
        },
      ],
      [{original_url: "images/u1/photo.jpg", processed_url: "images/u1/photo-wm.jpg"}],
    );

    expect(keep.has("videos/u1/done.mov")).toBe(false);
    expect(keep.has("videos/u1/done-clean.mp4")).toBe(true);
    expect(keep.has("videos/u1/done-clean-watermarked.mp4")).toBe(true);
    expect(keep.has("videos/u1/done.jpg")).toBe(true);
    expect(keep.has("videos/u1/busy.mov")).toBe(true);
    expect(keep.has("images/u1/photo.jpg")).toBe(true);
    expect(keep.has("images/u1/photo-wm.jpg")).toBe(true);
  });

  it("treats unreferenced objects as leftovers", () => {
    const keep = new Set(["videos/u1/done-clean.mp4"]);
    expect(
      leftoverObjects(
        [
          {key: "videos/u1/done-clean.mp4", size: 10},
          {key: "videos/u1/old.mov", size: 20},
        ],
        keep,
      ),
    ).toEqual([{key: "videos/u1/old.mov", size: 20}]);
  });
});

describe("videoNeedsMetadataBackfill", () => {
  it("skips download when description, location, and aspect are already stored", () => {
    expect(
      videoNeedsMetadataBackfill({
        id: "v1",
        user_id: "u1",
        description: "Created 2026-12-24",
        source_display_aspect: 1.777,
        location_lat: 32.1,
        location_lng: 34.8,
      }),
    ).toBe(false);
  });

  it("still treats a finished original as purgeable when location is missing", () => {
    expect(
      originalPurgeEligible({
        id: "v1",
        user_id: "u1",
        original_url: "videos/u1/clip.mp4",
        normalized_url: "videos/u1/clip-clean.mp4",
        processed_url: "videos/u1/clip-clean-watermarked.mp4",
        status: "processed",
        normalization_status: "completed",
        description: "test",
        source_display_aspect: 1.777,
        location_lat: null,
        location_lng: null,
      }),
    ).toBe(true);
  });
});
