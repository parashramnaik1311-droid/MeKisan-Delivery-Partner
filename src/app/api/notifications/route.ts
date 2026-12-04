import { NextResponse } from "next/server";
import { getAuthUserFromRequest, getSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { user, error: authError } = await getAuthUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: authError || "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("app_notifications")
      .select("*")
      .in("target_role", ["all", "partner"])
      .or(`target_user_id.eq.${user.id},target_user_id.is.null`)
      .order("created_at", { ascending: false })
      .limit(30);

    if (error) {
      return NextResponse.json({ notifications: [] });
    }
    return NextResponse.json(
      { notifications: data ?? [] },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch {
    return NextResponse.json({ notifications: [] });
  }
}
