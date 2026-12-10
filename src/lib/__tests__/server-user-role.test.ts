jest.mock("@/utils/supabase/service", () => ({
  createServiceRoleClient: jest.fn(),
}));

jest.mock("@/utils/audit", () => ({
  writeAudit: jest.fn().mockResolvedValue(undefined),
}));

import {BOOTSTRAP_SUPERUSER_EMAIL} from "@/lib/bootstrap-superuser";
import {applyUserRoleChange, getPasswordResetBlocker, getSetUserRoleBlocker} from "@/lib/server-user-role";
import {createServiceRoleClient} from "@/utils/supabase/service";

const actorId = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const targetId = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

describe("getSetUserRoleBlocker", () => {
  it("allows superuser to promote when under cap", () => {
    expect(
      getSetUserRoleBlocker({
        actorRole: "superuser",
        actorEmail: "su@example.com",
        actorUserId: actorId,
        targetId,
        targetRole: "user",
        newRole: "admin",
        adminCount: 0,
      })
    ).toBeNull();
  });

  it("allows bootstrap email as actor even when role is user", () => {
    expect(
      getSetUserRoleBlocker({
        actorRole: "user",
        actorEmail: BOOTSTRAP_SUPERUSER_EMAIL,
        actorUserId: actorId,
        targetId,
        targetRole: "user",
        newRole: "admin",
        adminCount: 1,
      })
    ).toBeNull();
  });

  it("rejects non-privileged actor", () => {
    expect(
      getSetUserRoleBlocker({
        actorRole: "user",
        actorEmail: "other@example.com",
        actorUserId: actorId,
        targetId,
        targetRole: "user",
        newRole: "admin",
        adminCount: 0,
      })
    ).toBe("only superuser can change roles");
  });

  it("enforces admin cap", () => {
    expect(
      getSetUserRoleBlocker({
        actorRole: "superuser",
        actorEmail: "su@example.com",
        actorUserId: actorId,
        targetId,
        targetRole: "user",
        newRole: "admin",
        adminCount: 3,
      })
    ).toBe("admin cap reached (3)");
  });

  it("does not count cap when target is already admin", () => {
    expect(
      getSetUserRoleBlocker({
        actorRole: "superuser",
        actorEmail: "su@example.com",
        actorUserId: actorId,
        targetId,
        targetRole: "admin",
        newRole: "admin",
        adminCount: 3,
      })
    ).toBeNull();
  });

  it("blocks self demotion / self role change except to superuser", () => {
    expect(
      getSetUserRoleBlocker({
        actorRole: "superuser",
        actorEmail: "su@example.com",
        actorUserId: actorId,
        targetId: actorId,
        targetRole: "superuser",
        newRole: "admin",
        adminCount: 0,
      })
    ).toBe("superuser cannot demote themselves");
  });

  it("blocks promoting another user to superuser", () => {
    expect(
      getSetUserRoleBlocker({
        actorRole: "superuser",
        actorEmail: "su@example.com",
        actorUserId: actorId,
        targetId,
        targetRole: "user",
        newRole: "superuser",
        adminCount: 0,
      })
    ).toBe("cannot create a second superuser");
  });
});

describe("artist_admin role changes", () => {
  const base = {actorRole: "artist_admin", actorEmail: "artist-admin@example.com", actorUserId: actorId, targetId, adminCount: 0};

  it("allows the same assignments as admin", () => {
    expect(getSetUserRoleBlocker({...base, targetRole: "user", newRole: "artist"})).toBeNull();
    expect(getSetUserRoleBlocker({...base, targetRole: "artist", newRole: "user"})).toBeNull();
    expect(getSetUserRoleBlocker({...base, targetRole: "user", newRole: "artist_admin"})).toBeNull();
    expect(getSetUserRoleBlocker({...base, targetRole: "user", newRole: "admin", adminCount: 1})).toBeNull();
    expect(getSetUserRoleBlocker({...base, targetRole: "user", newRole: "network"})).toBeNull();
  });

  it("blocks assigning superuser and changing a superuser", () => {
    expect(getSetUserRoleBlocker({...base, targetRole: "user", newRole: "superuser"})).toBe("cannot assign superuser");
    expect(getSetUserRoleBlocker({...base, targetRole: "superuser", newRole: "user"})).toBe("cannot change a superuser");
  });

  it("enforces the admin cap", () => {
    expect(getSetUserRoleBlocker({...base, targetRole: "user", newRole: "admin", adminCount: 3})).toBe(
      "admin cap reached (3)"
    );
  });

  it("blocks changing own role and the bootstrap account", () => {
    expect(getSetUserRoleBlocker({...base, targetId: actorId, targetRole: "artist_admin", newRole: "artist"})).toBe(
      "cannot change own role"
    );
    expect(
      getSetUserRoleBlocker({
        ...base,
        targetRole: "user",
        targetEmail: BOOTSTRAP_SUPERUSER_EMAIL,
        newRole: "artist",
      })
    ).toBe("cannot change this account");
  });

  it("allows a staff admin to assign artist", () => {
    expect(
      getSetUserRoleBlocker({
        actorRole: "admin",
        actorEmail: "admin@example.com",
        actorUserId: actorId,
        targetId,
        targetRole: "user",
        newRole: "artist",
        adminCount: 0,
      })
    ).toBeNull();
  });

  it("blocks a staff admin from changing their own role", () => {
    expect(
      getSetUserRoleBlocker({
        actorRole: "admin",
        actorEmail: "admin@example.com",
        actorUserId: actorId,
        targetId: actorId,
        targetRole: "admin",
        newRole: "user",
        adminCount: 1,
      })
    ).toBe("cannot change own role");
  });

  it("blocks a staff admin from assigning superuser", () => {
    expect(
      getSetUserRoleBlocker({
        actorRole: "admin",
        actorEmail: "admin@example.com",
        actorUserId: actorId,
        targetId,
        targetRole: "user",
        newRole: "superuser",
        adminCount: 0,
      })
    ).toBe("cannot assign superuser");
  });

  it("artist role cannot change roles", () => {
    expect(getSetUserRoleBlocker({...base, actorRole: "artist", targetRole: "user", newRole: "artist"})).toBe(
      "only superuser can change roles"
    );
  });

  it("network role cannot change roles", () => {
    expect(getSetUserRoleBlocker({...base, actorRole: "network", targetRole: "user", newRole: "user"})).toBe(
      "only superuser can change roles"
    );
  });
});

describe("applyUserRoleChange", () => {
  it("uses the signed-in email instead of profiles.email for the actor", async () => {
    const selects: string[] = [];
    const chain: {
      select: jest.Mock;
      eq: jest.Mock;
      maybeSingle: jest.Mock;
      single: jest.Mock;
      update: jest.Mock;
    } = {
      select: jest.fn((cols: string) => {
        selects.push(cols);
        return chain;
      }),
      eq: jest.fn(() => chain),
      maybeSingle: jest.fn(async () => ({data: {role: "user"}, error: null})),
      single: jest.fn(async () => ({data: {role: "user", email: "stored@example.com"}, error: null})),
      update: jest.fn(() => ({
        eq: jest.fn(async () => ({error: null})),
      })),
    };
    (createServiceRoleClient as jest.Mock).mockReturnValue({
      from: jest.fn(() => chain),
    });

    const result = await applyUserRoleChange({
      actorUserId: actorId,
      actorEmail: BOOTSTRAP_SUPERUSER_EMAIL,
      targetId,
      newRole: "artist",
    });

    expect(result).toEqual({ok: true});
    expect(selects[0]).toBe("role");
    expect(selects[1]).toBe("role, email");
  });
});

describe("getPasswordResetBlocker", () => {
  const staff = (actorRole: string) => ({actorRole, actorEmail: "staff@example.com"});

  it("never allows the bootstrap account", () => {
    expect(
      getPasswordResetBlocker({...staff("superuser"), targetRole: "superuser", targetEmail: BOOTSTRAP_SUPERUSER_EMAIL})
    ).toBe("Cannot change this account");
  });

  it("superuser can reset any other account", () => {
    for (const targetRole of ["user", "artist", "network", "admin", "artist_admin"]) {
      expect(getPasswordResetBlocker({...staff("superuser"), targetRole, targetEmail: "t@example.com"})).toBeNull();
    }
  });

  it("admin and artist_admin can reset user, artist, and network accounts", () => {
    for (const actor of ["admin", "artist_admin"]) {
      for (const targetRole of ["user", "artist", "network"]) {
        expect(getPasswordResetBlocker({...staff(actor), targetRole, targetEmail: "t@example.com"})).toBeNull();
      }
    }
  });

  it("admin and artist_admin cannot reset staff accounts", () => {
    for (const actor of ["admin", "artist_admin"]) {
      for (const targetRole of ["superuser", "admin", "artist_admin"]) {
        expect(getPasswordResetBlocker({...staff(actor), targetRole, targetEmail: "t@example.com"})).toBe(
          "Only a superuser can change a staff account's password"
        );
      }
    }
  });
});
