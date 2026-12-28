/** @jest-environment node */

import {NextRequest} from "next/server";
import {createPresignedPost} from "@aws-sdk/s3-presigned-post";
import {wasabiClient, WASABI_BUCKET} from "@/lib/wasabi";
import {createClient} from "@/utils/supabase/server";
import {refuseIfOverQuota} from "@/lib/billing/quota";
import {POST} from "../route";

jest.mock("@/utils/supabase/server", () => ({
  createClient: jest.fn(),
}));

jest.mock("@aws-sdk/s3-presigned-post", () => ({
  createPresignedPost: jest.fn(),
}));

jest.mock("@/lib/wasabi", () => ({
  wasabiClient: {},
  WASABI_BUCKET: "test-bucket",
  URL_EXPIRATION_SECONDS: 3600,
}));

jest.mock("@/lib/app-settings", () => ({
  getAllowedVideoTypes: jest.fn(async () => ["video/mp4", "video/quicktime", "video/x-msvideo", "video/webm"]),
  getMaxVideoSizeBytes: jest.fn(async () => 500 * 1024 * 1024),
}));

jest.mock("@/lib/billing/quota", () => ({
  refuseIfOverQuota: jest.fn(async () => null),
}));

jest.mock("uuid", () => ({
  v4: jest.fn(() => "mocked-uuid"),
}));

const mockCreateClient = createClient as jest.MockedFunction<typeof createClient>;

function jsonRequest(body: unknown) {
  return new NextRequest("http://localhost/api/videos/upload", {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify(body),
  });
}

describe("Upload API Endpoint", () => {
  const mockUser = {id: "test-user-id"};

  const mockPresignedPost = {
    url: "https://test-bucket.wasabisys.com",
    fields: {
      key: "videos/test-user-id/123456-mocked-uuid.mp4",
      "Content-Type": "video/mp4",
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: jest.fn().mockResolvedValue({data: {user: mockUser}}),
        refreshSession: jest.fn(),
      },
    } as never);
    (createPresignedPost as jest.Mock).mockResolvedValue(mockPresignedPost);
    (refuseIfOverQuota as jest.Mock).mockResolvedValue(null);
    jest.spyOn(console, "log").mockImplementation(() => {});
  });

  it("returns a pre-signed URL for valid input", async () => {
    const response = await POST(
      jsonRequest({
        filename: "test-video.mp4",
        contentType: "video/mp4",
        filesize: 1024 * 1024,
      })
    );
    const body = await response.json();

    expect(createPresignedPost).toHaveBeenCalledWith(
      wasabiClient,
      expect.objectContaining({
        Bucket: WASABI_BUCKET,
        Key: expect.stringContaining("videos/test-user-id/"),
        Fields: expect.objectContaining({
          "Content-Type": "video/mp4",
        }),
      })
    );

    expect(response.status).toBe(200);
    expect(body).toEqual({
      success: true,
      data: {
        uploadUrl: mockPresignedPost.url,
        fields: mockPresignedPost.fields,
        key: expect.stringContaining("videos/test-user-id/"),
      },
    });
  });

  it("returns 401 when user is not authenticated", async () => {
    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: jest.fn().mockResolvedValue({data: {user: null}}),
        refreshSession: jest.fn(),
      },
    } as never);

    const response = await POST(jsonRequest({}));
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body).toEqual({
      success: false,
      error: {code: "unauthorized", message: "Authentication required"},
    });
  });

  it("validates required fields", async () => {
    const response = await POST(
      jsonRequest({
        filename: "test-video.mp4",
      })
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({
      success: false,
      error: {code: "validation_error", message: "Missing required fields"},
    });
  });

  it("validates file type", async () => {
    const response = await POST(
      jsonRequest({
        filename: "test-document.pdf",
        contentType: "application/pdf",
        filesize: 1024 * 1024,
      })
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("validation_error");
    expect(body.error.message).toContain("Invalid file type");
  });

  it("validates file size", async () => {
    const response = await POST(
      jsonRequest({
        filename: "large-video.mp4",
        contentType: "video/mp4",
        filesize: 1000 * 1024 * 1024,
      })
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("validation_error");
    expect(body.error.message).toContain("File too large");
  });

  it("handles errors during URL generation", async () => {
    (createPresignedPost as jest.Mock).mockRejectedValueOnce(new Error("S3 error"));
    jest.spyOn(console, "error").mockImplementation(() => {});

    const response = await POST(
      jsonRequest({
        filename: "test-video.mp4",
        contentType: "video/mp4",
        filesize: 1024 * 1024,
      })
    );
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toEqual({
      success: false,
      error: {code: "server_error", message: "Failed to create upload URL"},
    });
    expect(console.error).toHaveBeenCalled();
  });
});
