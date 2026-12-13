import {BOOTSTRAP_SUPERUSER_EMAIL} from "@/lib/bootstrap-superuser";
import {effectiveProfileRole, homePath, isStaffProfile, isStaffRole, isSuperuserProfile, uiBasePath} from "@/lib/app-role";

describe("isStaffRole", () => {
  it("returns true for admin, superuser, and artist_admin", () => {
    expect(isStaffRole("admin")).toBe(true);
    expect(isStaffRole("superuser")).toBe(true);
    expect(isStaffRole("artist_admin")).toBe(true);
  });

  it("returns false for user, artist, network, and unknown", () => {
    expect(isStaffRole("user")).toBe(false);
    expect(isStaffRole("artist")).toBe(false);
    expect(isStaffRole("network")).toBe(false);
    expect(isStaffRole("")).toBe(false);
    expect(isStaffRole(undefined)).toBe(false);
    expect(isStaffRole(null)).toBe(false);
  });
});

describe("uiBasePath", () => {
  it("sends artist roles to the artist UI", () => {
    expect(uiBasePath("artist")).toBe("/artists");
    expect(uiBasePath("artist_admin")).toBe("/artists");
  });

  it("sends everyone else to the creator UI", () => {
    expect(uiBasePath("user")).toBe("/dashboard");
    expect(uiBasePath("network")).toBe("/dashboard");
    expect(uiBasePath("admin")).toBe("/dashboard");
    expect(uiBasePath("superuser")).toBe("/dashboard");
    expect(uiBasePath(null)).toBe("/dashboard");
  });
});

describe("homePath", () => {
  it("sends artist roles to /artists/dashboard", () => {
    expect(homePath("artist")).toBe("/artists/dashboard");
    expect(homePath("artist_admin")).toBe("/artists/dashboard");
  });

  it("sends everyone else to /dashboard/videos", () => {
    expect(homePath("user")).toBe("/dashboard/videos");
    expect(homePath("admin")).toBe("/dashboard/videos");
    expect(homePath("superuser")).toBe("/dashboard/videos");
    expect(homePath(null)).toBe("/dashboard/videos");
  });
});

describe("bootstrap superuser profile helpers", () => {
  it("treats bootstrap email as staff and superuser regardless of stored role", () => {
    const p = {email: BOOTSTRAP_SUPERUSER_EMAIL, role: "user"};
    expect(isStaffProfile(p)).toBe(true);
    expect(isSuperuserProfile(p)).toBe(true);
    expect(effectiveProfileRole(p)).toBe("superuser");
  });

  it("does not treat other emails as bootstrap", () => {
    const p = {email: "other@example.com", role: "user"};
    expect(isStaffProfile(p)).toBe(false);
    expect(isSuperuserProfile(p)).toBe(false);
    expect(effectiveProfileRole(p)).toBe("user");
  });

  it("grants staff via authEmail even when profile is null", () => {
    expect(isStaffProfile(null, BOOTSTRAP_SUPERUSER_EMAIL)).toBe(true);
    expect(isSuperuserProfile(null, BOOTSTRAP_SUPERUSER_EMAIL)).toBe(true);
    expect(effectiveProfileRole(null, BOOTSTRAP_SUPERUSER_EMAIL)).toBe("superuser");
  });

  it("does not grant staff via non-bootstrap authEmail", () => {
    expect(isStaffProfile(null, "other@example.com")).toBe(false);
    expect(isSuperuserProfile(null, "other@example.com")).toBe(false);
    expect(effectiveProfileRole(null, "other@example.com")).toBe("user");
  });
});
