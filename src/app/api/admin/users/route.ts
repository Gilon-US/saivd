import {NextResponse} from "next/server";
import {getPasswordPolicyError} from "@/lib/password-policy";
import {requireAdminUser} from "@/utils/admin";
import {requireStaff} from "@/utils/auth-roles";
import {writeAudit} from "@/utils/audit";
import {createServiceRoleClient} from "@/utils/supabase/service";

function isDuplicateUserError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("already") ||
    lower.includes("registered") ||
    lower.includes("exists") ||
    lower.includes("duplicate")
  );
}

const CREATABLE_ROLES = ["user", "artist", "artist_admin", "admin", "network"] as const;
type CreatableRole = (typeof CREATABLE_ROLES)[number];

function isCreatableRole(value: unknown): value is CreatableRole {
  return typeof value === "string" && (CREATABLE_ROLES as readonly string[]).includes(value);
}

function passwordPolicyMessage(password: string): string | null {
  const error = getPasswordPolicyError(password);
  if (error === "Password must meet all requirements below") {
    return "Password must be at least 8 characters and include upper and lower case, a number, and a special character";
  }
  return error;
}

// GET /api/admin/users
// Returns a paginated list of user profiles for admin users only
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const pageParam = url.searchParams.get("page");
    const limitParam = url.searchParams.get("limit");

    const page = Math.max(parseInt(pageParam || "1", 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(limitParam || "20", 10) || 20, 1), 100);

    const {error: adminError} = await requireAdminUser();
    if (adminError) {
      return NextResponse.json({success: false, error: adminError.message}, {status: adminError.status});
    }

    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const {data, error, count} = await createServiceRoleClient()
      .from("profiles")
      .select("id, numeric_user_id, display_name, email, avatar_url, role, plan, plan_ends_at", {count: "exact"})
      .range(from, to)
      .order("numeric_user_id", {ascending: true});

    if (error) {
      console.error("Error fetching admin user list:", error);
      return NextResponse.json({success: false, error: "Failed to fetch users"}, {status: 500});
    }

    return NextResponse.json({
      success: true,
      data: data || [],
      pagination: {
        page,
        limit,
        total: count ?? 0,
        totalPages: count ? Math.ceil(count / limit) : 0,
      },
    });
  } catch (err) {
    console.error("Unexpected error in GET /api/admin/users:", err);
    return NextResponse.json({success: false, error: "Server error"}, {status: 500});
  }
}

// POST /api/admin/users
// Staff creates a confirmed account and sets the initial role.
// Superuser is not assignable. Admin is capped at 3. Profile row comes from handle_new_user.
export async function POST(request: Request) {
  try {
    const gate = await requireStaff();
    if (gate.error) {
      return NextResponse.json({success: false, error: gate.error.message}, {status: gate.error.status});
    }

    const body = await request.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const displayName = typeof body?.display_name === "string" ? body.display_name.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    const requestedRole = body?.role == null || body.role === "" ? "user" : body.role;

    if (!email || !/\S+@\S+\.\S+/.test(email)) {
      return NextResponse.json({success: false, error: "Invalid email address"}, {status: 400});
    }

    if (displayName && (displayName.length < 2 || displayName.length > 50)) {
      return NextResponse.json(
        {success: false, error: "Display name must be between 2 and 50 characters"},
        {status: 400}
      );
    }

    const passwordError = passwordPolicyMessage(password);
    if (passwordError) {
      return NextResponse.json({success: false, error: passwordError}, {status: 400});
    }

    if (!isCreatableRole(requestedRole)) {
      return NextResponse.json({success: false, error: "Invalid role"}, {status: 400});
    }
    const role = requestedRole;

    const svc = createServiceRoleClient();

    if (role === "admin") {
      const {count, error: countErr} = await svc
        .from("profiles")
        .select("id", {count: "exact", head: true})
        .eq("role", "admin");
      if (countErr) {
        console.error("POST /api/admin/users admin count:", countErr);
        return NextResponse.json({success: false, error: "Failed to create user"}, {status: 500});
      }
      if ((count ?? 0) >= 3) {
        return NextResponse.json({success: false, error: "admin cap reached (3)"}, {status: 409});
      }
    }
    const {data, error} = await svc.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

    if (error || !data.user) {
      if (error && isDuplicateUserError(error.message)) {
        return NextResponse.json({success: false, error: "This email is already registered"}, {status: 409});
      }
      console.error("POST /api/admin/users createUser:", error);
      return NextResponse.json({success: false, error: "Failed to create user"}, {status: 500});
    }

    if (displayName) {
      const {error: nameErr} = await svc
        .from("profiles")
        .update({display_name: displayName, updated_at: new Date().toISOString()})
        .eq("id", data.user.id);
      if (nameErr) {
        console.error("POST /api/admin/users display_name:", nameErr);
      }
    }

    if (role !== "user") {
      const {error: roleErr} = await svc
        .from("profiles")
        .update({role, updated_at: new Date().toISOString()})
        .eq("id", data.user.id);
      if (roleErr) {
        console.error("POST /api/admin/users role:", roleErr);
        await svc.auth.admin.deleteUser(data.user.id);
        return NextResponse.json({success: false, error: "Failed to set role"}, {status: 500});
      }
    }

    const {data: profile, error: profileErr} = await svc
      .from("profiles")
      .select("id, numeric_user_id, display_name, email, avatar_url, role")
      .eq("id", data.user.id)
      .maybeSingle();

    if (profileErr) {
      console.error("POST /api/admin/users profile read:", profileErr);
    }

    try {
      await writeAudit({
        actorId: gate.user.id,
        action: "create_user",
        targetId: data.user.id,
        after: {email, role, display_name: displayName || null},
        request,
      });
    } catch (e) {
      console.warn("POST /api/admin/users audit failed:", e);
    }

    return NextResponse.json({
      success: true,
      data: profile ?? {
        id: data.user.id,
        numeric_user_id: null,
        display_name: displayName || email.split("@")[0],
        email,
        avatar_url: null,
        role,
      },
    });
  } catch (err) {
    console.error("Unexpected error in POST /api/admin/users:", err);
    return NextResponse.json({success: false, error: "Server error"}, {status: 500});
  }
}
