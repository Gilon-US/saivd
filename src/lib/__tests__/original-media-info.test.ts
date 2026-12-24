import {
  descriptionWithCreatedLine,
  formatCreatedLine,
  mediaInfoFromConfirmBody,
  readOriginalMediaInfo,
} from "@/lib/original-media-info";

describe("original media information", () => {
  it("formats a created line from date, time, and location", () => {
    expect(
      formatCreatedLine({
        createdDate: "2026-12-24",
        createdTime: "13:10 UTC",
        lat: 32.0853,
        lng: 34.7818,
      }),
    ).toBe("Created 2026-12-24 13:10 UTC · 32.085300, 34.781800");
  });

  it("prepends the created line without dropping a user description", () => {
    expect(descriptionWithCreatedLine("Night shoot", "Created 2026-12-24 13:10 UTC")).toBe(
      "Created 2026-12-24 13:10 UTC\nNight shoot",
    );
  });

  it("reads GPS from a small video buffer", async () => {
    const marker = "xxxx+32.085300+034.781800/";
    const bytes = Uint8Array.from(marker, (ch) => ch.charCodeAt(0));
    await expect(readOriginalMediaInfo(bytes, "video")).resolves.toMatchObject({
      lat: 32.0853,
      lng: 34.7818,
    });
  });

  it("reads GPS from a large buffer without building one giant string", async () => {
    const bytes = new Uint8Array(1024 * 1024 + 32);
    const marker = "+32.085300+034.781800/";
    for (let i = 0; i < marker.length; i += 1) {
      bytes[1024 * 1024 - 8 + i] = marker.charCodeAt(i);
    }
    await expect(readOriginalMediaInfo(bytes, "video")).resolves.toEqual({
      createdDate: null,
      createdTime: null,
      lat: 32.0853,
      lng: 34.7818,
    });
  });

  it("reads confirm body media fields", () => {
    expect(
      mediaInfoFromConfirmBody({
        createdDate: "2026-12-24",
        createdTime: "13:10 UTC",
        mediaLat: 32.0853,
        mediaLng: 34.7818,
      }),
    ).toEqual({
      createdDate: "2026-12-24",
      createdTime: "13:10 UTC",
      lat: 32.0853,
      lng: 34.7818,
    });
  });
});
