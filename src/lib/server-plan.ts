import {NextResponse} from "next/server";
import {isPremiumActive} from "@/lib/plan";
import {createClient} from "@/utils/supabase/server";
import {createServiceRoleClient} from "@/utils/supabase/service";

function refuse(status: number, code: string, message: string) {
  return NextResponse.json({success: false, error: {code, message}}, {status});
}

/** Signed-in premium user, or a refusal. A failed plan read is a refusal. */
export async function requirePremium() {
  const supabase = await createClient();
  const {
    data: {user},
  } = await supabase.auth.getUser();
  if (!user) {
    return {user: null, error: refuse(401, "unauthorized", "Authentication required")};
  }
  try {
    const svc = createServiceRoleClient();
    const {data, error} = await svc.from("profiles").select("plan, plan_ends_at").eq("id", user.id).maybeSingle();
    if (error || !isPremiumActive(data, new Date())) {
      return {user: null, error: refuse(403, "premium_required", "Premium is required")};
    }
    return {user, error: null};
  } catch {
    return {user: null, error: refuse(403, "premium_required", "Premium is required")};
  }
}
