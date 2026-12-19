import {NextResponse} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {createServiceRoleClient} from "@/utils/supabase/service";
import {isPremiumActive} from "@/lib/plan";
import {issueGalleryPass} from "@/lib/gallery-pass";

export async function POST() {
  const supabase = await createClient();
  const {
    data: {user},
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({success: false, error: {code: "unauthorized", message: "Authentication required"}}, {status: 401});
  }
  const svc = createServiceRoleClient();
  const {data: profile, error} = await svc.from("profiles").select("display_name, plan, plan_ends_at").eq("id", user.id).maybeSingle();
  if (error || !isPremiumActive(profile)) {
    return NextResponse.json({success: false, error: {code: "premium_required", message: "Premium is required"}}, {status: 403});
  }
  if (!process.env.DRM_PASS_PRIVATE_KEY?.trim()) {
    return NextResponse.json(
      {success: false, error: {code: "pass_unavailable", message: "Private key missing; no pass issued"}},
      {status: 503, headers: {"Cache-Control": "no-store"}},
    );
  }
  try {
    const pass = issueGalleryPass({
      sub: user.id,
      name: profile?.display_name || "Creator",
      plan: profile?.plan || "premium",
      planEndsAt: profile?.plan_ends_at || "",
    });
    return NextResponse.json({success: true, data: {pass}}, {headers: {"Cache-Control": "no-store"}});
  } catch {
    return NextResponse.json(
      {success: false, error: {code: "pass_unavailable", message: "Gallery pass is not configured"}},
      {status: 503, headers: {"Cache-Control": "no-store"}},
    );
  }
}
