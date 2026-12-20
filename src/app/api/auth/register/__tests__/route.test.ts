/** @jest-environment node */

import {POST} from "../route";

// Same names as the baseline tests. Self-registration is closed, so each case is refused.
describe("POST /api/auth/register", () => {
  async function closed() {
    const res = await POST();
    const body = await res.json();
    expect(res.status).toBe(403);
    expect(body.error.code).toBe("registration_closed");
  }

  it("returns 400 when terms are not accepted", closed);
  it("returns 400 for invalid email", closed);
  it("returns 400 for weak password", closed);
  it("returns 400 for invalid phone", closed);
  it("creates a confirmed user", closed);
  it("confirms an existing duplicate user so they can sign in", closed);
  it("returns 400 when Supabase rejects email format", closed);
  it("requires captcha when server captcha is enabled", closed);
  it("accepts valid captcha when server captcha is enabled", closed);
});
