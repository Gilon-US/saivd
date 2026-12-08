/**
 * Tests for Public Profile API Endpoint
 * Story 2.2: Public Profile API Endpoint
 */

jest.mock("next/server", () => ({
  NextResponse: {
    json: (body: unknown, init?: {status?: number; headers?: Record<string, string>}) => ({
      status: init?.status ?? 200,
      headers: init?.headers,
      json: async () => body,
    }),
  },
}));

jest.mock("@/utils/supabase/server", () => ({
  createClient: jest.fn(),
}));

jest.mock("@/utils/supabase/service", () => ({
  createServiceRoleClient: jest.fn(),
}));

jest.mock("@/lib/wasabi-urls", () => ({
  resolvePhotoUrl: jest.fn(async (value: string | null) => value),
}));

import {GET} from "../route";
import {createClient} from "@/utils/supabase/server";
import {createServiceRoleClient} from "@/utils/supabase/service";

const mockCreateClient = createClient as jest.MockedFunction<typeof createClient>;
const mockCreateServiceRoleClient = createServiceRoleClient as jest.MockedFunction<typeof createServiceRoleClient>;

const publicSelect =
  "id, display_name, bio, photo, logo, created_at, numeric_user_id, qr_overlay_position, twitter_url, instagram_url, facebook_url, youtube_url, tiktok_url, website_url";

function mockQuery(result: {data: unknown; error: unknown}) {
  const chain: {
    select: jest.Mock;
    eq: jest.Mock;
    single: jest.Mock;
    maybeSingle: jest.Mock;
  } = {
    select: jest.fn(),
    eq: jest.fn(),
    single: jest.fn(async () => result),
    maybeSingle: jest.fn(async () => result),
  };
  chain.select.mockReturnValue(chain);
  chain.eq.mockReturnValue(chain);
  return {
    from: jest.fn(() => chain),
    chain,
  };
}

describe("GET /api/profile/[userId]", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 400 for a non-numeric user id", async () => {
    const response = await GET({} as never, {params: Promise.resolve({userId: "not-a-number"})});
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data).toEqual({success: false, error: "Invalid user ID format"});
    expect(mockCreateClient).not.toHaveBeenCalled();
    expect(mockCreateServiceRoleClient).not.toHaveBeenCalled();
  });

  it("returns public fields and is_artist without role", async () => {
    const profile = {
      id: "550e8400-e29b-41d4-a716-446655440000",
      display_name: "Ada Artist",
      bio: "Painter",
      photo: null,
      logo: null,
      created_at: "2026-01-01T00:00:00Z",
      numeric_user_id: 6,
      qr_overlay_position: "top-right",
      twitter_url: null,
      instagram_url: null,
      facebook_url: null,
      youtube_url: null,
      tiktok_url: null,
      website_url: null,
    };
    const anon = mockQuery({data: profile, error: null});
    const service = mockQuery({data: {role: "artist"}, error: null});
    mockCreateClient.mockResolvedValue(anon as never);
    mockCreateServiceRoleClient.mockReturnValue(service as never);

    const response = await GET({} as never, {params: Promise.resolve({userId: "6"})});
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.data.is_artist).toBe(true);
    expect(data.data).not.toHaveProperty("role");
    expect(data.data.display_name).toBe("Ada Artist");
    expect(anon.chain.select).toHaveBeenCalledWith(publicSelect);
    expect(service.from).toHaveBeenCalledWith("profiles");
    expect(service.chain.select).toHaveBeenCalledWith("role");
  });

  it("returns 404 when the public profile is missing", async () => {
    const anon = mockQuery({data: null, error: {code: "PGRST116", message: "No rows found"}});
    mockCreateClient.mockResolvedValue(anon as never);

    const response = await GET({} as never, {params: Promise.resolve({userId: "6"})});
    const data = await response.json();

    expect(response.status).toBe(404);
    expect(data).toEqual({success: false, error: "User not found"});
    expect(mockCreateServiceRoleClient).not.toHaveBeenCalled();
  });
});
