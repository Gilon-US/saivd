/** @jest-environment node */

import {GET, PUT} from "../route";
import {NextRequest} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {createServiceRoleClient} from "@/utils/supabase/service";

jest.mock("@/utils/supabase/server", () => ({
  createClient: jest.fn(),
}));

jest.mock("@/utils/supabase/service", () => ({
  createServiceRoleClient: jest.fn(),
}));

jest.mock("@/lib/wasabi-urls", () => ({
  resolvePhotoUrl: jest.fn(async (value: string | null) => value),
}));

jest.mock("@/lib/qr-codes", () => ({
  generateAndUploadUserQrCode: jest.fn(),
}));

const mockCreateClient = createClient as jest.MockedFunction<typeof createClient>;
const mockCreateServiceRoleClient = createServiceRoleClient as jest.MockedFunction<typeof createServiceRoleClient>;

function profileQuery(result: {data: unknown; error: unknown}) {
  const chain: Record<string, jest.Mock> = {};
  chain.select = jest.fn(() => chain);
  chain.eq = jest.fn(() => chain);
  chain.update = jest.fn(() => chain);
  chain.insert = jest.fn(async () => ({error: null}));
  chain.single = jest.fn(async () => result);
  return chain;
}

describe("Profile API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("GET /api/profile", () => {
    it("returns 401 when user is not authenticated", async () => {
      mockCreateClient.mockResolvedValue({
        auth: {
          getUser: jest.fn().mockResolvedValue({data: {user: null}, error: null}),
        },
      } as never);

      const response = await GET();
      const body = await response.json();

      expect(response.status).toBe(401);
      expect(body).toEqual({success: false, error: "Authentication required"});
    });

    it("returns profile data when user is authenticated", async () => {
      const mockProfile = {
        id: "user-123",
        email: "user@example.com",
        display_name: "Test User",
        avatar_url: null,
        photo: null,
        logo: null,
        bio: null,
        numeric_user_id: null,
        rsa_public: "public",
        rsa_private: "private",
        created_at: "2023-01-01T00:00:00Z",
        updated_at: "2023-01-01T00:00:00Z",
      };

      mockCreateClient.mockResolvedValue({
        auth: {
          getUser: jest.fn().mockResolvedValue({
            data: {user: {id: "user-123", email: "user@example.com"}},
            error: null,
          }),
        },
      } as never);

      const query = profileQuery({data: mockProfile, error: null});
      mockCreateServiceRoleClient.mockReturnValue({
        from: jest.fn(() => query),
      } as never);

      const response = await GET();
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data).toEqual(
        expect.objectContaining({
          id: "user-123",
          email: "user@example.com",
          display_name: "Test User",
        })
      );
      expect(body.data).not.toHaveProperty("rsa_public");
      expect(body.data).not.toHaveProperty("rsa_private");
    });

    it("handles database errors", async () => {
      mockCreateClient.mockResolvedValue({
        auth: {
          getUser: jest.fn().mockResolvedValue({
            data: {user: {id: "user-123"}},
            error: null,
          }),
        },
      } as never);

      const query = profileQuery({data: null, error: {message: "Database error"}});
      mockCreateServiceRoleClient.mockReturnValue({
        from: jest.fn(() => query),
      } as never);

      const response = await GET();
      const body = await response.json();

      expect(response.status).toBe(500);
      expect(body).toEqual({success: false, error: "Failed to fetch profile"});
    });
  });

  describe("PUT /api/profile", () => {
    it("validates input data", async () => {
      mockCreateClient.mockResolvedValue({
        auth: {
          getUser: jest.fn().mockResolvedValue({
            data: {user: {id: "user-123"}},
            error: null,
          }),
        },
      } as never);

      const request = new NextRequest("http://localhost/api/profile", {
        method: "PUT",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({display_name: "A"}),
      });

      const response = await PUT(request);
      const body = await response.json();

      expect(response.status).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error).toBe("Display name must be at least 2 characters");
    });

    it("updates profile successfully", async () => {
      const updatedProfile = {
        id: "user-123",
        email: "user@example.com",
        display_name: "Updated Name",
        avatar_url: null,
        photo: null,
        logo: null,
        created_at: "2023-01-01T00:00:00Z",
        updated_at: "2023-01-02T00:00:00Z",
      };

      const userQuery = profileQuery({data: updatedProfile, error: null});
      userQuery.eq = jest.fn(async () => ({error: null}));
      mockCreateClient.mockResolvedValue({
        auth: {
          getUser: jest.fn().mockResolvedValue({
            data: {user: {id: "user-123"}},
            error: null,
          }),
        },
        from: jest.fn(() => userQuery),
      } as never);

      const serviceQuery = profileQuery({data: updatedProfile, error: null});
      mockCreateServiceRoleClient.mockReturnValue({
        from: jest.fn(() => serviceQuery),
      } as never);

      const request = new NextRequest("http://localhost/api/profile", {
        method: "PUT",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({display_name: "Updated Name"}),
      });

      const response = await PUT(request);
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data).toEqual(
        expect.objectContaining({
          id: "user-123",
          display_name: "Updated Name",
        })
      );
    });
  });
});
