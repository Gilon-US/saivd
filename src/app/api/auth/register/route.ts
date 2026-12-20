import {NextResponse} from "next/server";

/** Self-registration is closed. An old page gets a clear refusal. */
export async function POST() {
  return NextResponse.json(
    {success: false, error: {code: "registration_closed", message: "Registration is closed"}},
    {status: 403},
  );
}
