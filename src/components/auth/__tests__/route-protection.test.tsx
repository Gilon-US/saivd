/**
 * Route Protection Tests
 */

import {render, screen, waitFor} from "@testing-library/react";
import {AuthGuard} from "../AuthGuard";
import {middleware} from "@/middleware";
import {useAuth} from "@/contexts/AuthContext";
import {supabase} from "@/lib/supabase";
import {hardRedirect} from "@/lib/hard-redirect";
import {createServerClient} from "@supabase/ssr";
import {NextResponse} from "next/server";
import type {NextRequest} from "next/server";

jest.mock("next/server", () => ({
  NextResponse: {
    next: jest.fn(() => ({
      status: 200,
      headers: {get: () => null},
      cookies: {set: jest.fn()},
    })),
    redirect: jest.fn((url: URL | string) => ({
      status: 307,
      headers: {get: (name: string) => (name === "location" ? String(url) : null)},
    })),
    json: jest.fn((body: unknown, init?: {status?: number}) => ({
      status: init?.status ?? 200,
      json: async () => body,
      headers: {get: () => null},
    })),
  },
}));

jest.mock("@/contexts/AuthContext", () => ({
  useAuth: jest.fn(),
  AuthProvider: ({children}: {children: React.ReactNode}) => <div>{children}</div>,
}));

jest.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
    },
  },
}));

jest.mock("@supabase/ssr", () => ({
  createServerClient: jest.fn(),
}));

jest.mock("@/lib/hard-redirect", () => ({
  hardRedirect: jest.fn(),
}));

const mockUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;
const mockGetSession = supabase.auth.getSession as jest.Mock;
const mockCreateServerClient = createServerClient as jest.MockedFunction<typeof createServerClient>;

describe("Route Protection", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("AuthGuard Component", () => {
    it("shows loading state when authentication is in progress", () => {
      mockUseAuth.mockReturnValue({
        user: null,
        loading: true,
        refreshSession: jest.fn(),
      } as never);
      mockGetSession.mockResolvedValue({data: {session: null}});

      render(
        <AuthGuard>
          <div>Protected Content</div>
        </AuthGuard>
      );

      expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
    });

    it("redirects unauthenticated users", async () => {
      mockUseAuth.mockReturnValue({
        user: null,
        loading: false,
        refreshSession: jest.fn(),
      } as never);
      mockGetSession.mockResolvedValue({data: {session: null}});

      render(
        <AuthGuard>
          <div>Protected Content</div>
        </AuthGuard>
      );

      await waitFor(() => {
        expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
        expect(hardRedirect).toHaveBeenCalledWith(expect.stringContaining("/login"));
      });
    });

    it("renders children for authenticated users", async () => {
      mockUseAuth.mockReturnValue({
        user: {id: "123", email: "user@example.com"},
        loading: false,
        refreshSession: jest.fn(),
      } as never);
      mockGetSession.mockResolvedValue({data: {session: {user: {id: "123"}}}});

      render(
        <AuthGuard>
          <div>Protected Content</div>
        </AuthGuard>
      );

      await waitFor(() => {
        expect(screen.getByText("Protected Content")).toBeInTheDocument();
      });
    });
  });

  describe("Next.js Middleware", () => {
    function mockMiddlewareUser(user: {id: string; email?: string} | null) {
      mockCreateServerClient.mockReturnValue({
        auth: {
          getUser: jest.fn().mockResolvedValue({data: {user}}),
        },
        from: jest.fn(() => ({
          select: jest.fn(() => ({
            eq: jest.fn(() => ({
              maybeSingle: jest.fn().mockResolvedValue({data: {role: "user"}, error: null}),
            })),
          })),
        })),
      } as never);
    }

    function mockRequest(pathname: string): NextRequest {
      const url = `http://localhost:3000${pathname}`;
      return {
        url,
        nextUrl: new URL(url),
        cookies: {
          getAll: () => [],
          set: jest.fn(),
        },
      } as unknown as NextRequest;
    }

    it("allows authenticated users to access protected routes", async () => {
      mockMiddlewareUser({id: "123", email: "user@example.com"});

      await middleware(mockRequest("/dashboard"));

      expect(NextResponse.next).toHaveBeenCalled();
      expect(NextResponse.redirect).not.toHaveBeenCalled();
    });

    it("redirects unauthenticated users from protected routes", async () => {
      mockMiddlewareUser(null);

      await middleware(mockRequest("/dashboard"));

      expect(NextResponse.redirect).toHaveBeenCalled();
    });

    it("returns 401 for unauthenticated API requests", async () => {
      mockMiddlewareUser(null);

      await middleware(mockRequest("/api/user"));

      expect(NextResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: "unauthorized",
          }),
        }),
        expect.objectContaining({
          status: 401,
        })
      );
    });
  });
});
