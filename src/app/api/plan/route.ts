import {NextResponse} from "next/server";
import {requirePremium} from "@/lib/server-plan";

/** Shared premium check, used by later DRM routes. */
export async function GET() {
  const gate = await requirePremium();
  if (gate.error) return gate.error;
  return NextResponse.json({success: true, data: {premium: true}});
}
