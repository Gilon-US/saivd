import {NextRequest, NextResponse} from "next/server";
import {getPasswordResetBlocker} from "@/lib/server-user-role";
import {getPasswordPolicyError} from "@/lib/password-policy";
import {requireStaff} from "@/utils/auth-roles";
import {writeAudit} from "@/utils/audit";
import {createServiceRoleClient} from "@/utils/supabase/service";

function isValidUUID(id: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(id);
}

function passwordPolicyMessage(password: string): string | null {
  const error = getPasswordPolicyError(password);
  if (error === "Password must meet all requirements below") {
    return "Password must be at least 8 characters and include upper and lower case, a number, and a special character";
  }
  return error;
}

// POST /api/admin/users/[id]/password
// Staff sets a new password. The password is not stored in the audit log.
export async function POST(request: NextRequest, context: {params: Promise<{id: string}>}) {
  try {
    const {id} = await context.params;

    if (!isValidUUID(id)) {
      return NextResponse.json({success: false, error: "Invalid user ID"}, {status: 400});
    }

    const gate = await requireStaff();
    if (gate.error) {
      return NextResponse.json({success: false, error: gate.error.message}, {status: gate.error.status});
    }

    const body = await request.json().catch(() => null);
    const password = typeof body?.password === "string" ? body.password : "";
    const passwordError = passwordPolicyMessage(password);
    if (passwordError) {
      return NextResponse.json({success: false, error: passwordError}, {status: 400});
    }

    const svc = createServiceRoleClient();
    const {data: target, error: targetErr} = await svc
      .from("profiles")
      .select("email, role")
      .eq("id", id)
      .maybeSingle();

    if (targetErr) {
      console.error("POST /api/admin/users/[id]/password profile:", targetErr);
      return NextResponse.json({success: false, error: "Failed to update password"}, {status: 500});
    }
    if (!target) {
      return NextResponse.json({success: false, error: "User not found"}, {status: 404});
    }
    const blocker = getPasswordResetBlocker({
      actorRole: gate.role,
      actorEmail: gate.user.email,
      targetRole: target.role as string | null,
      targetEmail: target.email,
    });
    if (blocker) {
      return NextResponse.json({success: false, error: blocker}, {status: 403});
    }

    const {error} = await svc.auth.admin.updateUserById(id, {password});
    if (error) {
      console.error("POST /api/admin/users/[id]/password:", error);
      return NextResponse.json({success: false, error: "Failed to update password"}, {status: 500});
    }

    try {
      await writeAudit({
        actorId: gate.user.id,
        action: "change_password",
        targetId: id,
        after: {email: target.email},
        request,
      });
    } catch (e) {
      console.warn("POST /api/admin/users/[id]/password audit failed:", e);
    }

    return NextResponse.json({success: true, data: {id}});
  } catch (err) {
    console.error("Unexpected error in POST /api/admin/users/[id]/password:", err);
    return NextResponse.json({success: false, error: "Server error"}, {status: 500});
  }
}
