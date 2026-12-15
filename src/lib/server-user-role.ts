import {isBootstrapSuperuserEmail} from "@/lib/bootstrap-superuser";
import type {AppRole} from "@/lib/app-role";
import {writeAudit} from "@/utils/audit";
import {createServiceRoleClient} from "@/utils/supabase/service";

/** Mirrors `public.set_user_role` rules; used with service role (bypasses role-change trigger). */
export function getSetUserRoleBlocker(input: {
  actorRole: string | null | undefined;
  actorEmail: string | null | undefined;
  actorUserId: string;
  targetId: string;
  targetRole: string | null | undefined;
  targetEmail?: string | null;
  newRole: AppRole;
  /** Count of profiles with role = admin; only needed when promoting to admin. */
  adminCount: number;
}): string | null {
  const privileged =
    input.actorRole === "superuser" || isBootstrapSuperuserEmail(input.actorEmail);

  if (!privileged && (input.actorRole === "admin" || input.actorRole === "artist_admin")) {
    return getStaffRoleBlocker(input);
  }

  if (!privileged) {
    return "only superuser can change roles";
  }

  if (isBootstrapSuperuserEmail(input.targetEmail)) {
    return "cannot change this account";
  }

  if (input.targetId === input.actorUserId && input.newRole !== "superuser") {
    return "superuser cannot demote themselves";
  }

  if (input.newRole === "superuser" && input.targetId !== input.actorUserId) {
    return "cannot create a second superuser";
  }

  if (input.newRole === "admin" && input.targetRole !== "admin" && input.adminCount >= 3) {
    return "admin cap reached (3)";
  }

  return null;
}

const STAFF_ASSIGNABLE_ROLES = ["user", "artist", "artist_admin", "admin", "network"] as const;

/**
 * Admin and artist_admin may set User, Artist, Artist Admin, Admin, or Network.
 * Cannot change their own role, a superuser, or the bootstrap account.
 */
export function getStaffRoleBlocker(input: {
  actorUserId: string;
  targetId: string;
  targetRole: string | null | undefined;
  targetEmail?: string | null;
  newRole: AppRole;
  adminCount: number;
}): string | null {
  if (isBootstrapSuperuserEmail(input.targetEmail)) {
    return "cannot change this account";
  }
  if (input.targetId === input.actorUserId) {
    return "cannot change own role";
  }
  if (input.targetRole === "superuser") {
    return "cannot change a superuser";
  }
  if (!(STAFF_ASSIGNABLE_ROLES as readonly string[]).includes(input.newRole)) {
    return "cannot assign superuser";
  }
  if (input.newRole === "admin" && input.targetRole !== "admin" && input.adminCount >= 3) {
    return "admin cap reached (3)";
  }
  return null;
}

/**
 * Who may set another account's password.
 * Superuser (or bootstrap email): anyone except the bootstrap account.
 * Admin / artist_admin: only non-staff accounts (user, artist, network).
 */
export function getPasswordResetBlocker(input: {
  actorRole: string | null | undefined;
  actorEmail: string | null | undefined;
  targetRole: string | null | undefined;
  targetEmail: string | null | undefined;
}): string | null {
  if (isBootstrapSuperuserEmail(input.targetEmail)) {
    return "Cannot change this account";
  }
  const privileged = input.actorRole === "superuser" || isBootstrapSuperuserEmail(input.actorEmail);
  if (privileged) {
    return null;
  }
  const target = input.targetRole ?? "user";
  if (target === "superuser" || target === "admin" || target === "artist_admin") {
    return "Only a superuser can change a staff account's password";
  }
  return null;
}

const ACCOUNT_EMAIL_RE = /\S+@\S+\.\S+/;

export function normalizeAccountEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function parseAccountEmail(value: unknown): {ok: true; email: string | null} | {ok: false; error: string} {
  if (value === undefined) return {ok: true, email: null};
  if (typeof value !== "string") return {ok: false, error: "Invalid email address"};
  const email = normalizeAccountEmail(value);
  if (!email || !ACCOUNT_EMAIL_RE.test(email)) return {ok: false, error: "Invalid email address"};
  return {ok: true, email};
}

/**
 * Login email and profile email are saved separately.
 * Superuser may change another account. Admin / artist_admin may change a User, Artist, or Network account.
 * The bootstrap login cannot be changed, and the signed-in account cannot change its own login here.
 */
export function getAccountEmailChangeBlocker(input: {
  actorRole: string | null | undefined;
  actorEmail: string | null | undefined;
  actorUserId: string;
  targetId: string;
  targetRole: string | null | undefined;
  targetLoginEmail: string | null | undefined;
  nextLoginEmail: string | null;
  nextProfileEmail: string | null;
}): string | null {
  const currentLogin = normalizeAccountEmail(input.targetLoginEmail ?? "");
  const nextLogin = input.nextLoginEmail === null ? null : normalizeAccountEmail(input.nextLoginEmail);
  const nextProfile = input.nextProfileEmail === null ? null : normalizeAccountEmail(input.nextProfileEmail);
  const loginChanging = nextLogin !== null && nextLogin !== currentLogin;
  const profileChanging = nextProfile !== null;
  if (!loginChanging && !profileChanging) return null;

  const privileged = input.actorRole === "superuser" || isBootstrapSuperuserEmail(input.actorEmail);
  if (isBootstrapSuperuserEmail(currentLogin) && !privileged) return "Cannot change this account";
  if (loginChanging && isBootstrapSuperuserEmail(currentLogin)) return "Cannot change this login email";
  if (loginChanging && input.targetId === input.actorUserId) return "You cannot change your own login email";
  if (loginChanging && isBootstrapSuperuserEmail(nextLogin)) return "Cannot assign this login email";
  if (profileChanging && isBootstrapSuperuserEmail(nextProfile) && !isBootstrapSuperuserEmail(currentLogin)) {
    return "Cannot assign this profile email";
  }
  if (privileged) return null;
  if (input.actorRole === "admin" || input.actorRole === "artist_admin") {
    const target = input.targetRole ?? "user";
    if (target === "superuser" || target === "admin" || target === "artist_admin") {
      return "Only a superuser can change a staff account's email";
    }
    return null;
  }
  return "Only a superuser can change a staff account's email";
}

export async function applyUserRoleChange(params: {
  actorUserId: string;
  actorEmail: string | null | undefined;
  targetId: string;
  newRole: AppRole;
  request?: Request;
}): Promise<{ok: true} | {ok: false; message: string}> {
  const svc = createServiceRoleClient();

  const {data: actor, error: actorErr} = await svc
    .from("profiles")
    .select("role")
    .eq("id", params.actorUserId)
    .maybeSingle();

  if (actorErr || !actor) {
    return {ok: false, message: "only superuser can change roles"};
  }

  const {data: target, error: targetErr} = await svc
    .from("profiles")
    .select("role, email")
    .eq("id", params.targetId)
    .single();

  if (targetErr?.code === "PGRST116" || !target) {
    return {ok: false, message: "target user not found"};
  }

  const targetRole = (target.role as string | null | undefined) ?? "user";

  let adminCount = 0;
  if (params.newRole === "admin" && targetRole !== "admin") {
    const {count, error: countErr} = await svc
      .from("profiles")
      .select("id", {count: "exact", head: true})
      .eq("role", "admin");
    if (countErr) {
      console.error("applyUserRoleChange admin count:", countErr);
      return {ok: false, message: countErr.message || "Role update failed"};
    }
    adminCount = count ?? 0;
  }

  const blocker = getSetUserRoleBlocker({
    actorRole: actor.role as string | null | undefined,
    actorEmail: params.actorEmail,
    actorUserId: params.actorUserId,
    targetId: params.targetId,
    targetRole,
    targetEmail: target.email,
    newRole: params.newRole,
    adminCount,
  });

  if (blocker) {
    return {ok: false, message: blocker};
  }

  const {error: updErr} = await svc
    .from("profiles")
    .update({role: params.newRole, updated_at: new Date().toISOString()})
    .eq("id", params.targetId);

  if (updErr) {
    console.error("applyUserRoleChange update:", updErr);
    return {ok: false, message: updErr.message || "Role update failed"};
  }

  // Audit is best-effort: role update already succeeded; do not roll back if audit table is missing.
  try {
    await writeAudit({
      actorId: params.actorUserId,
      action: "set_user_role",
      targetId: params.targetId,
      before: {role: targetRole},
      after: {role: params.newRole},
      request: params.request,
    });
  } catch (e) {
    console.warn("applyUserRoleChange: audit write failed (non-fatal — apply migrations to enable audit logging):", e);
  }

  return {ok: true};
}
