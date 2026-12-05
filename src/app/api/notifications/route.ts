import { NextResponse } from "next/server";
import { getAuthUserFromRequest, getSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { user, error: authError } = await getAuthUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: authError || "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = getSupabaseAdminClient();
    const [notifRes, readsRes] = await Promise.all([
      supabase
        .from("app_notifications")
        .select("*")
        .in("target_role", ["all", "partner"])
        .or(`target_user_id.eq.${user.id},target_user_id.is.null`)
        .order("created_at", { ascending: false })
        .limit(30),
      supabase
        .from("app_notification_reads")
        .select("notification_id, read_at")
        .eq("user_id", user.id),
    ]);

    if (notifRes.error) {
      return NextResponse.json({ notifications: [] });
    }

    const readMap = new Map<string, string>();
    if (!readsRes.error && Array.isArray(readsRes.data)) {
      for (const r of readsRes.data) {
        if (r?.notification_id) {
          readMap.set(String(r.notification_id), String(r.read_at || ""));
        }
      }
    }

    const notifications = (notifRes.data ?? []).map((n) => {
      const nid = String(n.id);
      const readAt = readMap.get(nid) || null;
      const directRead = Boolean(n.target_user_id === user.id && n.is_read);
      return {
        ...n,
        is_read: Boolean(readAt || directRead),
        read_at: readAt || (directRead ? n.read_at || null : null),
      };
    });

    return NextResponse.json(
      { notifications },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch {
    return NextResponse.json({ notifications: [] });
  }
}

export async function POST(request: Request) {
  const { user } = await getAuthUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ ok: true, localOnly: true });
  }

  try {
    const supabase = getSupabaseAdminClient();
    const body = (await request.json().catch(() => ({}))) as {
      action?: "mark_read" | "mark_all_read";
      notificationId?: string;
    };
    const now = new Date().toISOString();

    if (body.action === "mark_all_read") {
      const { data: rows } = await supabase
        .from("app_notifications")
        .select("id")
        .in("target_role", ["all", "partner"])
        .or(`target_user_id.eq.${user.id},target_user_id.is.null`)
        .order("created_at", { ascending: false })
        .limit(100);

      const ids = (rows ?? []).map((r) => String(r.id)).filter(Boolean);
      if (ids.length > 0) {
        try {
          await supabase.from("app_notification_reads").upsert(
            ids.map((nid) => ({
              notification_id: nid,
              user_id: user.id,
              read_at: now,
            })),
            { onConflict: "notification_id,user_id" }
          );
        } catch {}
      }

      try {
        await supabase
          .from("app_notifications")
          .update({ is_read: true, read_at: now, read_by: user.id })
          .eq("target_user_id", user.id);
      } catch {}

      return NextResponse.json({ ok: true, markedCount: ids.length });
    }

    const rawId = String(body.notificationId || "").replace(/^adm:/, "").trim();
    if (!rawId) {
      return NextResponse.json({ ok: true });
    }

    try {
      await supabase
        .from("app_notification_reads")
        .upsert(
          { notification_id: rawId, user_id: user.id, read_at: now },
          { onConflict: "notification_id,user_id" }
        );
    } catch {}

    try {
      await supabase
        .from("app_notifications")
        .update({ is_read: true, read_at: now, read_by: user.id })
        .eq("id", rawId)
        .eq("target_user_id", user.id);
    } catch {}

    return NextResponse.json({ ok: true, id: rawId });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
