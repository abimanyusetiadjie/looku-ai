import { NextRequest, NextResponse } from "next/server";
import { getClientIp, rateLimitDistributed } from "@/lib/rate-limit";
import { sanitizePlainText } from "@/lib/security";
import { recordAffiliateClickToDb } from "@/lib/supabase";

const ALLOWED_PLATFORMS = new Set(["shopee", "tokopedia"]);
const ALLOWED_SOURCES = new Set([
  "catalog",
  "outfit_card",
  "chatbot",
  "influencer_dupe",
  "story",
  "couple_card",
]);

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limitResult = await rateLimitDistributed(`affiliate:${ip}`, {
      limit: 60,
      windowMs: 60 * 1000,
    });

    if (!limitResult.success) {
      return NextResponse.json({ error: "Rate limit tercapai." }, { status: 429 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
    }

    const platform = String(body.platform || "").toLowerCase();
    const source = String(body.source || "catalog");
    const query = sanitizePlainText(body.query, 180);
    const itemName = sanitizePlainText(body.itemName, 180);

    if (!ALLOWED_PLATFORMS.has(platform) || !query || !itemName) {
      return NextResponse.json({ error: "Data klik affiliate tidak lengkap." }, { status: 400 });
    }

    const dbRes = await recordAffiliateClickToDb({
      platform,
      query,
      itemName,
      source: ALLOWED_SOURCES.has(source) ? source : "catalog",
      timestamp: typeof body.timestamp === "string" ? body.timestamp : undefined,
    });

    return NextResponse.json({
      success: true,
      persisted: dbRes.persisted,
    });
  } catch (err) {
    console.error("Affiliate API error:", err);
    return NextResponse.json({ error: "Gagal mencatat klik affiliate." }, { status: 500 });
  }
}
