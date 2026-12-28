/** @jest-environment node */

import {NextRequest} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {storedObjectBytes} from "@/lib/billing/stored-object";
import {refuseIfOverQuota} from "@/lib/billing/quota";
import {wasabiClient} from "@/lib/wasabi";
import {POST} from "../route";

jest.mock("@/utils/supabase/server", () => ({
  createClient: jest.fn(),
}));

jest.mock("@/lib/billing/stored-object", () => ({
  storedObjectBytes: jest.fn(),
  deleteStoredObject: jest.fn(),
}));

jest.mock("@/lib/billing/quota", () => ({
  refuseIfOverQuota: jest.fn(async () => null),
}));

jest.mock("@/lib/wasabi", () => ({
  wasabiClient: {
    send: jest.fn(),
  },
  WASABI_BUCKET: "test-bucket",
}));

const mockCreateClient = createClient as jest.MockedFunction<typeof createClient>;
const mockStoredBytes = storedObjectBytes as jest.MockedFunction<typeof storedObjectBytes>;

function jsonRequest(body: unknown) {
  return new NextRequest("http://localhost/api/videos/confirm", {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify(body),
  });
}

function mockSupabase(user: {id: string} | null, insertResult?: {data: unknown; error: unknown}) {
  const single = jest.fn().mockResolvedValue(
    insertResult ?? {
      data: {
        id: "video-1",
        filename: "test-video.mp4",
        original_url: "uploads/test-user-id/test-video.mp4",
        original_thumbnail_url: null,
        upload_date: "2025-09-20T00:00:00Z",
      },
      error: null,
    }
  );
  const select = jest.fn().mockReturnValue({single});
  const insert = jest.fn().mockReturnValue({select});
  return {
    auth: {
      getUser: jest.fn().mockResolvedValue({data: {user}}),
    },
    from: jest.fn().mockReturnValue({insert}),
    _insert: insert,
  };
}

describe("Upload Confirmation API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockStoredBytes.mockResolvedValue(1024 * 1024);
    (refuseIfOverQuota as jest.Mock).mockResolvedValue(null);
    (wasabiClient.send as jest.Mock).mockRejectedValue(new Error("skip media read"));
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("confirms a successful upload", async () => {
    const supabase = mockSupabase({id: "test-user-id"});
    mockCreateClient.mockResolvedValue(supabase as never);

    const response = await POST(
      jsonRequest({
        key: "uploads/test-user-id/test-video.mp4",
        filename: "test-video.mp4",
        filesize: 1024 * 1024,
        contentType: "video/mp4",
      })
    );
    const body = await response.json();

    expect(mockStoredBytes).toHaveBeenCalledWith("uploads/test-user-id/test-video.mp4");
    expect(supabase.from).toHaveBeenCalledWith("videos");
    expect(response.status).toBe(200);
    expect(body).toEqual({
      success: true,
      data: expect.objectContaining({
        key: "uploads/test-user-id/test-video.mp4",
        filename: "test-video.mp4",
        originalUrl: "uploads/test-user-id/test-video.mp4",
      }),
    });
  });

  it("returns 401 when user is not authenticated", async () => {
    mockCreateClient.mockResolvedValue(mockSupabase(null) as never);

    const response = await POST(jsonRequest({}));
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body).toEqual({
      success: false,
      error: {code: "unauthorized", message: "Authentication required"},
    });
  });

  it("validates required fields", async () => {
    mockCreateClient.mockResolvedValue(mockSupabase({id: "test-user-id"}) as never);

    const response = await POST(
      jsonRequest({
        key: "uploads/test-user-id/test-video.mp4",
      })
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({
      success: false,
      error: {code: "validation_error", message: "Missing required fields"},
    });
  });

  it("handles file not found in Wasabi", async () => {
    mockCreateClient.mockResolvedValue(mockSupabase({id: "test-user-id"}) as never);
    mockStoredBytes.mockResolvedValueOnce(null);

    const response = await POST(
      jsonRequest({
        key: "uploads/test-user-id/test-video.mp4",
        filename: "test-video.mp4",
        filesize: 1024 * 1024,
        contentType: "video/mp4",
      })
    );
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body).toEqual({
      success: false,
      error: {code: "not_found", message: "Uploaded file not found or inaccessible"},
    });
  });

  it("handles server errors", async () => {
    mockCreateClient.mockResolvedValue(mockSupabase({id: "test-user-id"}) as never);
    jest.spyOn(console, "error").mockImplementation(() => {});

    const badRequest = {
      json: jest.fn().mockRejectedValueOnce(new Error("Server error")),
    } as unknown as NextRequest;

    const response = await POST(badRequest);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toEqual({
      success: false,
      error: {code: "server_error", message: "Failed to confirm upload"},
    });
    expect(console.error).toHaveBeenCalled();
  });
});
