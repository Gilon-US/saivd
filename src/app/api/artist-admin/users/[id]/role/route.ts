import {NextRequest, NextResponse} from "next/server";
import {applyUserRoleChange} from "@/lib/server-user-role";
import {requireArtistAdmin} from "@/utils/auth-roles";

function isValidUUID(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

// POST /api/artist-admin/users/[id]/role  body: {role: "artist" | "user"}
export async function POST(request: NextRequest, context: {params: Promise<{id: string}>}) {
  try {
    const {id} = await context.params;
    if (!isValidUUID(id)) {
      return NextResponse.json({success: false, error: {code: "validation_error", message: "Invalid user ID"}}, {status: 400});
    }

    const gate = await requireArtistAdmin();
    if (gate.error) {
      return NextResponse.json({success: false, error: {code: "forbidden", message: gate.error.message}}, {status: gate.error.status});
    }

    const body = (await request.json().catch(() => ({}))) as {role?: unknown};
    if (body.role !== "artist" && body.role !== "user") {
      return NextResponse.json({success: false, error: {code: "validation_error", message: "Invalid role"}}, {status: 400});
    }

    const applied = await applyUserRoleChange({
      actorUserId: gate.user.id,
      actorEmail: gate.user.email,
      targetId: id,
      newRole: body.role,
      request,
    });
    if (!applied.ok) {
      const status = applied.message === "target user not found" ? 404 : 403;
      return NextResponse.json({success: false, error: {code: "rpc_error", message: applied.message}}, {status});
    }

    return NextResponse.json({success: true, data: {id, role: body.role}});
  } catch (err) {
    console.error("POST /api/artist-admin/users/[id]/role:", err);
    return NextResponse.json({success: false, error: {code: "server_error", message: "Server error"}}, {status: 500});
  }
}
