import { NextRequest, NextResponse } from "next/server";
import { getClientIp, rateLimitDistributed } from "@/lib/rate-limit";
import { sanitizePlainText } from "@/lib/security";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = await rateLimitDistributed(`telem:${ip}`, {
      limit: 120,
      windowMs: 60 * 1000,
    });

    if (!limit.success) {
      return NextResponse.json({ status: "rate_limited" }, { status: 429 });
    }

    const payload = await req.json().catch(() => null);
    if (!payload || typeof payload !== "object") {
      return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
    }

    const eventName = sanitizePlainText(payload.event, 80);
    if (!eventName) {
      return NextResponse.json({ error: "Event type is required." }, { status: 400 });
    }

    let persisted = false;
    if (isSupabaseConfigured && supabase) {
      try {
        const metadataJson =
          payload.metadata && typeof payload.metadata === "object"
            ? JSON.parse(JSON.stringify(payload.metadata).slice(0, 2000))
            : {};

        const { error } = await supabase.from("telemetry_events").insert([
          {
            event_name: eventName,
            session_id: sanitizePlainText(payload.sessionId, 64) || "anonymous",
            url: sanitizePlainText(payload.url, 300),
            metadata: metadataJson,
            created_at:
              typeof payload.timestamp === "string" ? payload.timestamp : new Date().toISOString(),
          },
        ]);
        persisted = !error;
        if (error) {
          console.warn("Telemetry insert warning:", error.message);
        }
      } catch (dbError) {
        console.warn("Failed to write telemetry event to Supabase:", dbError);
      }
    }

    return NextResponse.json({ success: true, persisted, recorded: eventName });
  } catch (error) {
    console.error("Telemetry API error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memproses telemetry event." },
      { status: 500 }
    );
  }
}
