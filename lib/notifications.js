import { supabaseAdmin } from "./supabaseAdmin";

const EXPO_PUSH_API = "https://exp.host/--/api/v2/push/send";

// Best-effort — must never throw or block whatever action it's attached to. Mirrors the
// desktop app's sendPushNotifications (Desktop/Gradus/src/services/notificationService.js):
// looks up Expo push tokens via the shared get_push_tokens RPC, then POSTs straight to
// Expo's push API. No Electron/IPC bridge needed here — that bridge exists on desktop only
// because Expo's API can't be called from a browser renderer (CORS); plain Node server code
// has no such restriction.
async function sendPushNotifications(userIds, { title, message, notificationType }) {
  try {
    if (!userIds.length) return;
    const { data: rows, error } = await supabaseAdmin.rpc("get_push_tokens", { p_user_ids: userIds });
    if (error) throw error;

    const messages = (rows ?? [])
      .filter((r) => r.push_token)
      .map((r) => ({ to: r.push_token, title, body: message, data: { notificationType } }));
    if (!messages.length) return;

    const res = await fetch(EXPO_PUSH_API, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(messages),
    });
    if (!res.ok) {
      console.warn("[notifications] Expo push API error:", res.status, await res.text().catch(() => ""));
    }
  } catch (err) {
    console.warn("[notifications] push send failed (non-fatal):", err.message);
  }
}

// Broadcasts one notification to every active student with a linked account. Best-effort —
// swallows all errors so a notification failure can never block the caller (e.g. publishing
// a schedule should always succeed even if this fails).
export async function notifyAllStudents({ notificationType = "general", title, message, metadata }) {
  try {
    const { data: students, error } = await supabaseAdmin
      .from("students")
      .select("user_id")
      .eq("is_active", true)
      .not("user_id", "is", null);
    if (error) throw error;

    const userIds = (students ?? []).map((s) => s.user_id);
    if (!userIds.length) return 0;

    const rows = userIds.map((recipient_user_id) => ({
      recipient_user_id,
      notification_type: notificationType,
      title,
      message,
      metadata: metadata ?? null,
    }));
    const { error: insErr } = await supabaseAdmin.from("notifications").insert(rows);
    if (insErr) throw insErr;

    await sendPushNotifications(userIds, { title, message, notificationType });
    return rows.length;
  } catch (err) {
    console.warn("[notifyAllStudents] failed (non-fatal):", err.message);
    return 0;
  }
}
