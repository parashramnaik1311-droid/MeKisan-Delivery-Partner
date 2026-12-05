import { NextResponse } from "next/server";
import { CURRENT_PARTNER_APP_VERSION, evaluatePartnerAppConfig } from "@/lib/appConfig";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const platform = searchParams.get("platform")?.toLowerCase() === "ios" ? "ios" : "android";
  const version = searchParams.get("version") || CURRENT_PARTNER_APP_VERSION;
  const userId = searchParams.get("userId");
  const phone = searchParams.get("phone");
  const email = searchParams.get("email");

  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("app_system_settings")
      .select("*")
      .in("setting_key", ["default", "partner"]);

    if (error) {
      return NextResponse.json(
        evaluatePartnerAppConfig({
          appRow: null,
          defaultRow: null,
          platform,
          currentVersion: version,
          userId,
          phone,
          email,
        }),
        { headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    const byKey = new Map<string, Record<string, unknown>>();
    for (const row of data ?? []) {
      if (row?.setting_key) byKey.set(String(row.setting_key), row as Record<string, unknown>);
    }

    return NextResponse.json(
      evaluatePartnerAppConfig({
        appRow: byKey.get("partner") ?? null,
        defaultRow: byKey.get("default") ?? null,
        platform,
        currentVersion: version,
        userId,
        phone,
        email,
      }),
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch {
    return NextResponse.json(
      evaluatePartnerAppConfig({
        appRow: null,
        defaultRow: null,
        platform,
        currentVersion: version,
        userId,
        phone,
        email,
      }),
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
