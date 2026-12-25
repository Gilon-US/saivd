/** @jest-environment node */

import {NextRequest} from "next/server";
import {GET} from "../route";
import {getPublicPlaybackData} from "@/lib/playback-url";

jest.mock("@/lib/playback-url", () => ({
  getPublicPlaybackData: jest.fn(),
}));

const mockGetPublicPlaybackData = getPublicPlaybackData as jest.MockedFunction<typeof getPublicPlaybackData>;

describe("GET /api/public/videos/[id]/play", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetPublicPlaybackData.mockResolvedValue({
      ok: true,
      playbackUrl: "https://wasabi.example/watermarked",
    });
  });

  it("refuses variant=original without resolving a playback URL", async () => {
    const req = new NextRequest("http://localhost/api/public/videos/v1/play?variant=original");
    const res = await GET(req, {params: Promise.resolve({id: "v1"})});
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("original_not_public");
    expect(mockGetPublicPlaybackData).not.toHaveBeenCalled();
  });

  it("returns a watermarked playback URL", async () => {
    const req = new NextRequest("http://localhost/api/public/videos/v1/play?variant=watermarked");
    const res = await GET(req, {params: Promise.resolve({id: "v1"})});
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data.playbackUrl).toBe("https://wasabi.example/watermarked");
    expect(mockGetPublicPlaybackData).toHaveBeenCalledWith("v1", "watermarked");
  });
});
