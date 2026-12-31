import {
  asWatermarkedMp4Filename,
  galleryTransferAuthorized,
  resolveStorageKey,
} from "../gallery-transfer";
import {imageReadyForGallery, videoReadyForGallery} from "../gallery-transfer-ready";

describe("gallery transfer helpers", () => {
  const originalGallery = process.env.GALLERY_TRANSFER_INTERNAL_SECRET;
  const originalBilling = process.env.BILLING_INTERNAL_SECRET;

  afterEach(() => {
    process.env.GALLERY_TRANSFER_INTERNAL_SECRET = originalGallery;
    process.env.BILLING_INTERNAL_SECRET = originalBilling;
  });

  it("accepts only processed media with a watermarked file", () => {
    expect(videoReadyForGallery({status: "processed", processed_url: "wm.mp4"})).toBe(true);
    expect(videoReadyForGallery({status: "processed", processed_url: null})).toBe(false);
    expect(videoReadyForGallery({status: "uploaded", processed_url: "wm.mp4"})).toBe(false);
    expect(imageReadyForGallery({status: "processed", processed_url: "wm.png"})).toBe(true);
    expect(imageReadyForGallery({status: "processing", processed_url: "wm.png"})).toBe(false);
  });

  it("snapshots a storage key and names watermarked videos as mp4", () => {
    expect(resolveStorageKey("users/a/wm.mp4")).toBe("users/a/wm.mp4");
    expect(asWatermarkedMp4Filename("clip.mov")).toBe("clip.mp4");
  });

  it("requires the internal bearer secret", () => {
    process.env.GALLERY_TRANSFER_INTERNAL_SECRET = "gallery-secret";
    process.env.BILLING_INTERNAL_SECRET = "billing-secret";
    expect(
      galleryTransferAuthorized({headers: {get: (name) => (name === "authorization" ? "Bearer gallery-secret" : null)}}),
    ).toBe(true);
    expect(
      galleryTransferAuthorized({headers: {get: (name) => (name === "authorization" ? "Bearer billing-secret" : null)}}),
    ).toBe(false);
  });
});
