import {NextRequest, NextResponse} from "next/server";
import {createClient} from "@/utils/supabase/server";

type ShowOnProfileBody = {
  kind?: "video" | "image";
  ids?: unknown;
  show_on_profile?: unknown;
};

/**
 * PATCH /api/media/show-on-profile
 *
 * Authenticated owner write for featuring media on the discoverable profile.
 * Body: { kind: "video" | "image", ids: string[], show_on_profile: boolean }
 * Supports a single id or a bulk list (max 100).
 */
export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: {user},
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        {success: false, error: {code: "unauthorized", message: "Authentication required"}},
        {status: 401},
      );
    }

    let body: ShowOnProfileBody;
    try {
      body = (await request.json()) as ShowOnProfileBody;
    } catch {
      return NextResponse.json(
        {success: false, error: {code: "validation_error", message: "Invalid JSON body"}},
        {status: 400},
      );
    }

    const kind = body.kind;
    if (kind !== "video" && kind !== "image") {
      return NextResponse.json(
        {success: false, error: {code: "validation_error", message: "kind must be video or image"}},
        {status: 400},
      );
    }

    if (typeof body.show_on_profile !== "boolean") {
      return NextResponse.json(
        {
          success: false,
          error: {code: "validation_error", message: "show_on_profile must be a boolean"},
        },
        {status: 400},
      );
    }

    const rawIds = Array.isArray(body.ids) ? body.ids : [];
    const ids = [
      ...new Set(
        rawIds.filter((id): id is string => typeof id === "string" && id.trim().length > 0),
      ),
    ];
    if (ids.length === 0) {
      return NextResponse.json(
        {success: false, error: {code: "validation_error", message: "ids must be a non-empty array"}},
        {status: 400},
      );
    }
    if (ids.length > 100) {
      return NextResponse.json(
        {success: false, error: {code: "validation_error", message: "At most 100 ids per request"}},
        {status: 400},
      );
    }

    const table = kind === "video" ? "videos" : "images";
    const {data, error} = await supabase
      .from(table)
      .update({show_on_profile: body.show_on_profile})
      .eq("user_id", user.id)
      .in("id", ids)
      .select("id, show_on_profile");

    if (error) {
      console.error("[media/show-on-profile] update error:", error);
      return NextResponse.json(
        {success: false, error: {code: "database_error", message: "Failed to update show_on_profile"}},
        {status: 500},
      );
    }

    const updated = data ?? [];
    return NextResponse.json({
      success: true,
      data: {
        kind,
        show_on_profile: body.show_on_profile,
        updatedIds: updated.map((row) => row.id as string),
        updatedCount: updated.length,
      },
    });
  } catch (error) {
    console.error("[media/show-on-profile] error:", error);
    return NextResponse.json(
      {success: false, error: {code: "server_error", message: "Server error"}},
      {status: 500},
    );
  }
}
