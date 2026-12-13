import {isBootstrapSuperuserEmail} from "@/lib/bootstrap-superuser";

export type AppRole = "user" | "admin" | "superuser" | "artist" | "artist_admin" | "network";

export const APP_ROLES: readonly AppRole[] = ["user", "admin", "superuser", "artist", "artist_admin", "network"];

export function isAppRole(value: unknown): value is AppRole {
  return typeof value === "string" && (APP_ROLES as readonly string[]).includes(value);
}

/** Artist segment roles. Both use the artist UI. `artist_admin` is also staff. */
export function isArtistRole(role: string | null | undefined): boolean {
  return role === "artist" || role === "artist_admin";
}

/** Admin powers. `artist_admin` matches `admin`. `superuser` stays above both. */
export function isStaffRole(role: string | null | undefined): boolean {
  return role === "admin" || role === "superuser" || role === "artist_admin";
}

/** Home shell for a role. Artists use `/artists`. Everyone else uses `/dashboard`. */
export function uiBasePath(role: string | null | undefined): "/artists" | "/dashboard" {
  return isArtistRole(role) ? "/artists" : "/dashboard";
}

/** Post-login / root landing path. Artists → dashboard; staff/creators → videos. */
export function homePath(role: string | null | undefined): "/artists/dashboard" | "/dashboard/videos" {
  return isArtistRole(role) ? "/artists/dashboard" : "/dashboard/videos";
}

/**
 * Staff when DB role qualifies or the signed-in user is the bootstrap superuser email.
 * Pass `authEmail` (from useAuth) as a second argument so the check works even while
 * the profile is still loading (profile === null).
 */
export function isStaffProfile(
  profile: {role?: string | null; email?: string | null} | null | undefined,
  authEmail?: string | null
): boolean {
  if (isBootstrapSuperuserEmail(authEmail)) return true;
  if (!profile) return false;
  if (isBootstrapSuperuserEmail(profile.email)) return true;
  return isStaffRole(profile.role);
}

export function isSuperuserProfile(
  profile: {role?: string | null; email?: string | null} | null | undefined,
  authEmail?: string | null
): boolean {
  if (isBootstrapSuperuserEmail(authEmail)) return true;
  if (!profile) return false;
  if (isBootstrapSuperuserEmail(profile.email)) return true;
  return profile.role === "superuser";
}

export function effectiveProfileRole(
  profile: {role?: string | null; email?: string | null} | null | undefined,
  authEmail?: string | null
): AppRole {
  if (isBootstrapSuperuserEmail(authEmail)) return "superuser";
  if (!profile) return "user";
  if (isBootstrapSuperuserEmail(profile.email)) return "superuser";
  const r = profile.role;
  if (isAppRole(r)) return r;
  return "user";
}

/** True for artist / artist_admin profiles (bootstrap superuser is never an artist). */
export function isArtistProfile(
  profile: {role?: string | null; email?: string | null} | null | undefined,
  authEmail?: string | null
): boolean {
  return isArtistRole(effectiveProfileRole(profile, authEmail));
}

export function isArtistAdminProfile(
  profile: {role?: string | null; email?: string | null} | null | undefined,
  authEmail?: string | null
): boolean {
  return effectiveProfileRole(profile, authEmail) === "artist_admin";
}
