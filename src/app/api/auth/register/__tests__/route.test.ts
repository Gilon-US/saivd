/** @jest-environment node */

import {POST} from "../route";

describe("POST /api/auth/register", () => {
  it("refuses self-registration", async () => {
    const res = await POST();
    const body = await res.json();
    expect(res.status).toBe(403);
    expect(body).toEqual({
      success: false,
      error: {code: "registration_closed", message: "Registration is closed"},
    });
  });
});
