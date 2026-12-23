import {NextResponse} from "next/server";
import {listBillingPlans} from "@/lib/billing/plans";

export async function GET() {
  const plans = await listBillingPlans();
  return NextResponse.json({success: true, data: plans});
}
