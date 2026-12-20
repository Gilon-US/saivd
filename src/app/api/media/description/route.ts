import {NextRequest, NextResponse} from "next/server";
import {createClient} from "@/utils/supabase/server";

export async function PATCH(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: {user},
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({success: false, error: {code: "unauthorized", message: "Authentication required"}}, {status: 401});
  }
  const body = (await request.json().catch(() => null)) as {kind?: string; id?: string; description?: unknown} | null;
  if (!body || (body.kind !== "video" && body.kind !== "image") || typeof body.id !== "string") {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "kind and id are required"}}, {status: 400});
  }
  if (typeof body.description !== "string") {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "description must be text"}}, {status: 400});
  }
  if (body.description.length > 2000) {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "Description must be 2000 characters or fewer"}}, {status: 400});
  }
  const description = body.description.trim() === "" ? null : body.description;
  const table = body.kind === "video" ? "videos" : "images";
  const {data: existing} = await supabase.from(table).select("id, user_id").eq("id", body.id).maybeSingle();
  if (!existing || existing.user_id !== user.id) {
    return NextResponse.json({success: false, error: {code: "not_found", message: "Work not found"}}, {status: 404});
  }
  const {data, error} = await supabase.from(table).update({description}).eq("id", body.id).eq("user_id", user.id).select("id, description").single();
  if (error || !data) {
    const missingDescription = typeof error?.message === "string" && error.message.toLowerCase().includes("description");
    return NextResponse.json(
      {success: false, error: {code: "server_error", message: missingDescription ? "Description cannot be saved yet" : "Could not save description"}},
      {status: 500},
    );
  }
  return NextResponse.json({success: true, data});
}
