/** @jest-environment node */

import {NextRequest} from "next/server";
import {GET as getVideos} from "../route";
import {GET as getVideo, DELETE as deleteVideo} from "../[id]/route";
import {POST as confirmUpload} from "../confirm/route";
import {createClient} from "@/utils/supabase/server";
import {wasabiClient} from "@/lib/wasabi";
import {storedObjectBytes} from "@/lib/billing/stored-object";
import {refuseIfOverQuota} from "@/lib/billing/quota";

jest.mock("@/utils/supabase/server", () => ({
  createClient: jest.fn(),
}));

jest.mock("@aws-sdk/client-s3", () => ({
  HeadObjectCommand: jest.fn(),
  DeleteObjectCommand: jest.fn(),
  GetObjectCommand: jest.fn(),
}));

jest.mock("@/lib/wasabi", () => ({
  wasabiClient: {
    send: jest.fn(),
  },
  WASABI_BUCKET: "test-bucket",
}));

jest.mock("@/lib/wasabi-urls", () => ({
  extractKeyFromUrl: jest.fn((url: string) => {
    try {
      return new URL(url).pathname.replace(/^\//, "");
    } catch {
      return url;
    }
  }),
}));

jest.mock("@/lib/watermark-queue", () => ({
  clearWatermarkQueueJobsForVideo: jest.fn(),
}));

jest.mock("@/lib/billing/stored-object", () => ({
  storedObjectBytes: jest.fn(),
  deleteStoredObject: jest.fn(),
}));

jest.mock("@/lib/billing/quota", () => ({
  refuseIfOverQuota: jest.fn(async () => null),
}));

const mockCreateClient = createClient as jest.MockedFunction<typeof createClient>;
const mockStoredBytes = storedObjectBytes as jest.MockedFunction<typeof storedObjectBytes>;

function listQuery(result: {data: unknown; error: unknown; count: number | null}) {
  const chain: Record<string, jest.Mock> = {};
  chain.select = jest.fn(() => chain);
  chain.eq = jest.fn(() => chain);
  chain.order = jest.fn(() => chain);
  chain.range = jest.fn(async () => result);
  return chain;
}

function singleQuery(result: {data: unknown; error: unknown}) {
  const chain: Record<string, jest.Mock> = {};
  chain.select = jest.fn(() => chain);
  chain.eq = jest.fn(() => chain);
  chain.single = jest.fn(async () => result);
  chain.delete = jest.fn(() => chain);
  chain.insert = jest.fn(() => chain);
  return chain;
}

describe("Videos API", () => {
  const user = {id: "test-user-id"};

  beforeEach(() => {
    jest.clearAllMocks();
    mockStoredBytes.mockResolvedValue(1024 * 1024);
    (refuseIfOverQuota as jest.Mock).mockResolvedValue(null);
    (wasabiClient.send as jest.Mock).mockResolvedValue({});
    jest.spyOn(console, "warn").mockImplementation(() => {});
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  describe("GET /api/videos", () => {
    it("returns videos for authenticated user", async () => {
      const videos = [
        {
          id: "video-1",
          user_id: "test-user-id",
          filename: "test-video.mp4",
          filesize: 1024 * 1024,
          content_type: "video/mp4",
          original_url: "https://test-bucket.s3.wasabisys.com/test-key",
          upload_date: "2025-09-20T00:00:00Z",
        },
      ];
      const query = listQuery({data: videos, error: null, count: 1});
      mockCreateClient.mockResolvedValue({
        auth: {getUser: jest.fn().mockResolvedValue({data: {user}})},
        from: jest.fn(() => query),
      } as never);

      const request = new NextRequest("https://example.com/api/videos?page=1&limit=20");
      const response = await getVideos(request);
      const body = await response.json();

      expect(query.select).toHaveBeenCalledWith("*", {count: "exact"});
      expect(query.eq).toHaveBeenCalledWith("user_id", "test-user-id");
      expect(body).toEqual({
        success: true,
        data: {
          videos,
          pagination: {
            page: 1,
            limit: 20,
            total: 1,
            totalPages: 1,
          },
        },
      });
    });

    it("returns 401 when user is not authenticated", async () => {
      mockCreateClient.mockResolvedValue({
        auth: {getUser: jest.fn().mockResolvedValue({data: {user: null}})},
        from: jest.fn(),
      } as never);

      const request = new NextRequest("https://example.com/api/videos");
      const response = await getVideos(request);
      const body = await response.json();

      expect(response.status).toBe(401);
      expect(body).toEqual({
        success: false,
        error: {code: "unauthorized", message: "Authentication required"},
      });
    });
  });

  describe("GET /api/videos/[id]", () => {
    it("returns a specific video for authenticated user", async () => {
      const video = {
        id: "video-1",
        user_id: "test-user-id",
        filename: "test-video.mp4",
      };
      const query = singleQuery({data: video, error: null});
      mockCreateClient.mockResolvedValue({
        auth: {getUser: jest.fn().mockResolvedValue({data: {user}})},
        from: jest.fn(() => query),
      } as never);

      const response = await getVideo({} as NextRequest, {params: Promise.resolve({id: "video-1"})});
      const body = await response.json();

      expect(query.select).toHaveBeenCalledWith("*");
      expect(query.eq).toHaveBeenCalledWith("id", "video-1");
      expect(query.eq).toHaveBeenCalledWith("user_id", "test-user-id");
      expect(body).toEqual({
        success: true,
        data: expect.objectContaining({
          id: "video-1",
          filename: "test-video.mp4",
        }),
      });
    });

    it("returns 404 when video is not found", async () => {
      const query = singleQuery({data: null, error: {message: "Not found"}});
      mockCreateClient.mockResolvedValue({
        auth: {getUser: jest.fn().mockResolvedValue({data: {user}})},
        from: jest.fn(() => query),
      } as never);

      const response = await getVideo({} as NextRequest, {
        params: Promise.resolve({id: "non-existent-video"}),
      });
      const body = await response.json();

      expect(response.status).toBe(404);
      expect(body).toEqual({
        success: false,
        error: {code: "not_found", message: "Video not found"},
      });
    });
  });

  describe("DELETE /api/videos/[id]", () => {
    it("deletes a video and its file", async () => {
      const video = {
        id: "video-1",
        user_id: "test-user-id",
        filename: "test-video.mp4",
        original_url: "https://test-bucket.s3.wasabisys.com/test-key",
      };
      const videoQuery = singleQuery({data: video, error: null});
      videoQuery.eq = jest.fn(() => videoQuery);
      const deleteEq = jest.fn().mockResolvedValue({error: null});
      videoQuery.delete = jest.fn(() => ({eq: deleteEq}));

      const profileQuery = singleQuery({data: {numeric_user_id: null}, error: null});

      mockCreateClient.mockResolvedValue({
        auth: {getUser: jest.fn().mockResolvedValue({data: {user}})},
        from: jest.fn((table: string) => (table === "profiles" ? profileQuery : videoQuery)),
      } as never);

      const response = await deleteVideo({} as NextRequest, {params: Promise.resolve({id: "video-1"})});
      const body = await response.json();

      expect(videoQuery.delete).toHaveBeenCalled();
      expect(deleteEq).toHaveBeenCalledWith("id", "video-1");
      expect(wasabiClient.send).toHaveBeenCalled();
      expect(body).toEqual({
        success: true,
        data: {
          message: "Video deleted successfully",
          id: "video-1",
        },
      });
    });

    it("returns 404 when video is not found", async () => {
      const query = singleQuery({data: null, error: {message: "Not found"}});
      mockCreateClient.mockResolvedValue({
        auth: {getUser: jest.fn().mockResolvedValue({data: {user}})},
        from: jest.fn(() => query),
      } as never);

      const response = await deleteVideo({} as NextRequest, {
        params: Promise.resolve({id: "non-existent-video"}),
      });
      const body = await response.json();

      expect(response.status).toBe(404);
      expect(body).toEqual({
        success: false,
        error: {code: "not_found", message: "Video not found"},
      });
    });
  });

  describe("POST /api/videos/confirm", () => {
    it("stores video metadata in the database", async () => {
      const inserted = {
        id: "video-1",
        filename: "test-video.mp4",
        original_url: "test-key",
        original_thumbnail_url: null,
        upload_date: "2025-09-20T00:00:00Z",
      };
      const query = singleQuery({data: inserted, error: null});
      mockCreateClient.mockResolvedValue({
        auth: {getUser: jest.fn().mockResolvedValue({data: {user}})},
        from: jest.fn(() => query),
      } as never);

      const request = new NextRequest("https://example.com/api/videos/confirm", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({
          key: "test-key",
          filename: "test-video.mp4",
          filesize: 1024 * 1024,
          contentType: "video/mp4",
        }),
      });

      const response = await confirmUpload(request);
      const body = await response.json();

      expect(mockStoredBytes).toHaveBeenCalledWith("test-key");
      expect(query.insert).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: "test-user-id",
          filename: "test-video.mp4",
          content_type: "video/mp4",
        })
      );
      expect(body).toEqual({
        success: true,
        data: expect.objectContaining({
          id: "video-1",
          filename: "test-video.mp4",
        }),
      });
    });

    it("returns 404 when file is not found in Wasabi", async () => {
      mockCreateClient.mockResolvedValue({
        auth: {getUser: jest.fn().mockResolvedValue({data: {user}})},
        from: jest.fn(),
      } as never);
      mockStoredBytes.mockResolvedValueOnce(null);

      const request = new NextRequest("https://example.com/api/videos/confirm", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({
          key: "non-existent-key",
          filename: "test-video.mp4",
          filesize: 1024 * 1024,
          contentType: "video/mp4",
        }),
      });

      const response = await confirmUpload(request);
      const body = await response.json();

      expect(response.status).toBe(404);
      expect(body).toEqual({
        success: false,
        error: {code: "not_found", message: "Uploaded file not found or inaccessible"},
      });
    });

    it("returns 400 when required fields are missing", async () => {
      mockCreateClient.mockResolvedValue({
        auth: {getUser: jest.fn().mockResolvedValue({data: {user}})},
        from: jest.fn(),
      } as never);

      const request = new NextRequest("https://example.com/api/videos/confirm", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({
          key: "test-key",
        }),
      });

      const response = await confirmUpload(request);
      const body = await response.json();

      expect(response.status).toBe(400);
      expect(body).toEqual({
        success: false,
        error: {code: "validation_error", message: "Missing required fields"},
      });
    });
  });
});
