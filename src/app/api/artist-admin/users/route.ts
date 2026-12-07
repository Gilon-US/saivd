import {NextResponse} from "next/server";
import {requireArtistAdmin} from "@/utils/auth-roles";
import {createServiceRoleClient} from "@/utils/supabase/service";

// GET /api/artist-admin/users?q=&page=&limit=
// artist_admin only. Lists accounts the artist admin may manage (role user or artist).
export async function GET(request: Request) {
  try {
    const gate = await requireArtistAdmin();
    if (gate.error) {
      return NextResponse.json({success: false, error: gate.error.message}, {status: gate.error.status});
    }

    const url = new URL(request.url);
    const page = Math.max(parseInt(url.searchParams.get("page") || "1", 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(url.searchParams.get("limit") || "20", 10) || 20, 1), 100);
    const q = (url.searchParams.get("q") || "").trim();
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const svc = createServiceRoleClient();
    let query = svc
      .from("profiles")
      .select("id, numeric_user_id, display_name, email, role", {count: "exact"})
      .in("role", ["user", "artist"])
      .neq("id", gate.user.id);

    if (q) {
      const safe = q.replace(/[%,()]/g, "");
      query = query.or(`email.ilike.%${safe}%,display_name.ilike.%${safe}%`);
    }

    const {data, error, count} = await query.order("numeric_user_id", {ascending: true}).range(from, to);

    if (error) {
      console.error("GET /api/artist-admin/users:", error);
      return NextResponse.json({success: false, error: "Failed to fetch users"}, {status: 500});
    }

    return NextResponse.json({
      success: true,
      data: data || [],
      pagination: {page, limit, total: count ?? 0, totalPages: count ? Math.ceil(count / limit) : 0},
    });
  } catch (err) {
    console.error("Unexpected error in GET /api/artist-admin/users:", err);
    return NextResponse.json({success: false, error: "Server error"}, {status: 500});
  }
}
