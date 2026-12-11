import {NextRequest, NextResponse} from "next/server";
import {createServiceRoleClient} from "@/utils/supabase/service";
import {publicImageProcessedVerificationUrl} from "@/lib/image-verification-url";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
} as const;

export async function OPTIONS() {
  return new NextResponse(null, {status: 204, headers: {...CORS_HEADERS}});
}

type PublicVideoWork = {
  id: string;
  kind: "video";
  filename: string;
  status: string;
  upload_date: string;
  thumb_src: string | null;
};

type PublicImageWork = {
  id: string;
  kind: "image";
  filename: string;
  status: string;
  created_at: string;
  thumb_src: string | null;
};

/**
 * GET /api/public/artists/[numericUserId]/work
 *
 * Unauthenticated featured work for a discoverable artist profile.
 * Returns only rows with show_on_profile = true and only public display fields
 * (no original URLs, storage keys, or other private metadata).
 *
 * Query: media=videos|images (default videos), page, limit
 */
export async function GET(
  request: NextRequest,
  context: {params: Promise<{numericUserId: string}>},
) {
  try {
    const {numericUserId: rawId} = await context.params;
    const numericUserId = Number.parseInt(rawId, 10);
    if (!Number.isFinite(numericUserId) || numericUserId <= 0) {
      return NextResponse.json(
        {success: false, error: {code: "validation_error", message: "Invalid artist id"}},
        {status: 400, headers: {...CORS_HEADERS}},
      );
    }

    const url = new URL(request.url);
    const media = url.searchParams.get("media") || "videos";
    if (media !== "videos" && media !== "images") {
      return NextResponse.json(
        {success: false, error: {code: "validation_error", message: "media must be videos or images"}},
        {status: 400, headers: {...CORS_HEADERS}},
      );
    }

    const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10));
    const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get("limit") || "20", 10)));
    const from = (page - 1) * limit;

    const supabase = createServiceRoleClient();
    const {data: profile, error: profileError} = await supabase
      .from("profiles")
      .select("id, numeric_user_id, display_name")
      .eq("numeric_user_id", numericUserId)
      .maybeSingle();

    if (profileError) {
      console.error("[public/artists/work] profile error:", profileError);
      return NextResponse.json(
        {success: false, error: {code: "server_error", message: "Failed to load artist"}},
        {status: 500, headers: {...CORS_HEADERS}},
      );
    }
    if (!profile) {
      return NextResponse.json(
        {success: false, error: {code: "not_found", message: "Artist not found"}},
        {status: 404, headers: {...CORS_HEADERS}},
      );
    }

    if (media === "videos") {
      const {data, error, count} = await supabase
        .from("videos")
        .select(
          "id, filename, status, upload_date, processed_thumbnail_url, preview_thumbnail_data, show_on_profile",
          {count: "exact"},
        )
        .eq("user_id", profile.id)
        .eq("show_on_profile", true)
        .order("upload_date", {ascending: false})
        .range(from, from + limit - 1);

      if (error) {
        console.error("[public/artists/work] videos error:", error);
        return NextResponse.json(
          {success: false, error: {code: "database_error", message: "Failed to load work"}},
          {status: 500, headers: {...CORS_HEADERS}},
        );
      }

      const items: PublicVideoWork[] = (data ?? []).map((row) => ({
        id: row.id as string,
        kind: "video",
        filename: row.filename as string,
        status: row.status as string,
        upload_date: row.upload_date as string,
        thumb_src:
          (row.processed_thumbnail_url as string | null) ||
          (row.preview_thumbnail_data as string | null) ||
          null,
      }));

      return NextResponse.json(
        {
          success: true,
          data: {
            artist: {
              numeric_user_id: profile.numeric_user_id,
              display_name: profile.display_name,
            },
            media: "videos",
            items,
            pagination: {
              page,
              limit,
              total: count ?? 0,
              totalPages: count ? Math.ceil(count / limit) : 0,
            },
          },
        },
        {headers: {...CORS_HEADERS, "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60"}},
      );
    }

    const {data, error, count} = await supabase
      .from("images")
      .select("id, filename, status, created_at, show_on_profile", {count: "exact"})
      .eq("user_id", profile.id)
      .eq("show_on_profile", true)
      .order("created_at", {ascending: false})
      .range(from, from + limit - 1);

    if (error) {
      console.error("[public/artists/work] images error:", error);
      return NextResponse.json(
        {success: false, error: {code: "database_error", message: "Failed to load work"}},
        {status: 500, headers: {...CORS_HEADERS}},
      );
    }

    const items: PublicImageWork[] = (data ?? []).map((row) => ({
      id: row.id as string,
      kind: "image",
      filename: row.filename as string,
      status: row.status as string,
      created_at: row.created_at as string,
      // Public same-origin watermarked bytes only (no original / storage keys).
      thumb_src:
        row.status === "processed" ? publicImageProcessedVerificationUrl(row.id as string) : null,
    }));

    return NextResponse.json(
      {
        success: true,
        data: {
          artist: {
            numeric_user_id: profile.numeric_user_id,
            display_name: profile.display_name,
          },
          media: "images",
          items,
          pagination: {
            page,
            limit,
            total: count ?? 0,
            totalPages: count ? Math.ceil(count / limit) : 0,
          },
        },
      },
      {headers: {...CORS_HEADERS, "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60"}},
    );
  } catch (error) {
    console.error("[public/artists/work] error:", error);
    return NextResponse.json(
      {success: false, error: {code: "server_error", message: "Server error"}},
      {status: 500, headers: {...CORS_HEADERS}},
    );
  }
}
