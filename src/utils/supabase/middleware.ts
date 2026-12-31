import {createServerClient} from "@supabase/ssr";
import {NextResponse, type NextRequest} from "next/server";
import {isBootstrapSuperuserEmail} from "@/lib/bootstrap-superuser";
import {homePath} from "@/lib/app-role";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({name, value}) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({name, value, options}) => supabaseResponse.cookies.set(name, value, options));
        },
      },
    }
  );

  // IMPORTANT: Avoid writing any logic between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  const {
    data: {user},
  } = await supabase.auth.getUser();

  // Get the pathname from the URL
  const {pathname} = request.nextUrl;

  // Check if this is the root route
  const isRootRoute = pathname === "/";

  // Public profile routes (numeric user IDs and optional /qr suffix)
  const isPublicProfileRoute = /^\/profile\/[0-9]+(\/qr)?$/.test(pathname);

  // Public verified media watch + embed (creator-hosted)
  const isPublicMediaRoute =
    /^\/i\/[^/]+$/.test(pathname) ||
    /^\/v\/[^/]+$/.test(pathname) ||
    /^\/embed\/[^/]+$/.test(pathname) ||
    /^\/embed\/i\/[^/]+$/.test(pathname);

  // Protected routes that require authentication
  const protectedRoutes = ["/dashboard", "/artists", "/profile", "/videos"];
  let isProtectedRoute = protectedRoutes.some((route) => pathname.startsWith(route));

  // Do NOT protect numeric public profile routes (e.g. /profile/123, /profile/123/qr)
  if (isPublicProfileRoute || isPublicMediaRoute) {
    isProtectedRoute = false;
  }

  // Auth routes that should redirect to dashboard if already authenticated
  const authRoutes = ["/login", "/register"];
  const isAuthRoute = authRoutes.some((route) => pathname === route);

  // Protected API routes pattern
  const isProtectedApiRoute =
    pathname.startsWith("/api/") &&
    !pathname.startsWith("/api/health") &&
    !pathname.startsWith("/api/auth") &&
    !pathname.startsWith("/api/auth-test") &&
    !pathname.startsWith("/api/videos/upload/limits") && // Public upload constraint lookup
    !pathname.startsWith("/api/callbacks") &&
    !pathname.startsWith("/api/profile") && // Public profile API
    !pathname.startsWith("/api/users/") && // Public user QR API
    !pathname.startsWith("/api/public/") && // Token-protected public endpoints (e.g. cross-app transfers)
    !pathname.startsWith("/api/presentation/") && // Time-bound presentation QR mint (rate-limited, no session)
    !pathname.startsWith("/api/webhooks/") && // Webhooks use HMAC/secret auth, no user session
    !pathname.startsWith("/api/internal/") && // Server-to-server gallery transfer and billing
    !pathname.startsWith("/api/billing/plans"); // Public pricing table

  // Redirect if accessing protected route without authentication
  if (isProtectedRoute && !user) {
    const redirectUrl = new URL("/login", request.url);
    redirectUrl.searchParams.set("redirectTo", pathname);
    return NextResponse.redirect(redirectUrl);
  }

  // Redirect to login if accessing root route without authentication
  if (isRootRoute && !user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Role-based UI routing: artists use /artists, everyone else uses /dashboard.
  // artist_admin has admin powers, and those screens live under /artists/settings.
  const isDashboardPath = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const isArtistsPath = pathname === "/artists" || pathname.startsWith("/artists/");
  if (user && (isAuthRoute || isRootRoute || isDashboardPath || isArtistsPath)) {
    let role = "user";
    if (!isBootstrapSuperuserEmail(user.email)) {
      const {data: profile} = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
      role = (profile?.role as string | undefined) ?? "user";
    } else {
      role = "superuser";
    }
    const isArtist = role === "artist" || role === "artist_admin";

    if (isAuthRoute || isRootRoute) {
      return NextResponse.redirect(new URL(homePath(role), request.url));
    }

    if (isArtist && isDashboardPath) {
      const rest = pathname.slice("/dashboard".length);
      if (role === "artist_admin" && (rest === "/settings" || rest.startsWith("/settings/"))) {
        return NextResponse.redirect(new URL(`/artists${rest}`, request.url));
      }
      const allowed = ["", "/videos", "/images", "/upload", "/profile", "/profile/edit"];
      const target = allowed.includes(rest) ? `/artists${rest}` : "/artists/videos";
      return NextResponse.redirect(new URL(target, request.url));
    }
    if (!isArtist && isArtistsPath) {
      return NextResponse.redirect(new URL("/dashboard/videos", request.url));
    }
    if (isArtistsPath && pathname.startsWith("/artists/users") && role !== "artist_admin") {
      return NextResponse.redirect(new URL("/artists/videos", request.url));
    }
    if (isArtistsPath && (pathname === "/artists/settings" || pathname.startsWith("/artists/settings/")) && role !== "artist_admin") {
      return NextResponse.redirect(new URL("/artists/videos", request.url));
    }
  }

  // Handle protected API routes
  if (isProtectedApiRoute && !user) {
    return NextResponse.json(
      {success: false, error: {code: "unauthorized", message: "Authentication required"}},
      {status: 401}
    );
  }

  // IMPORTANT: You *must* return the supabaseResponse object as it is.
  return supabaseResponse;
}
