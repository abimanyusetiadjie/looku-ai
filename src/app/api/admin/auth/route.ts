import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  getAdminCookieOptions,
  getClearAdminCookieOptions,
  isAdminPinConfigured,
  verifyAdminPin,
  verifyAdminRequest,
} from "@/lib/admin-auth";
import { getClientIp, rateLimitDistributed } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  return NextResponse.json(
    {
      authenticated: verifyAdminRequest(req),
      configured: isAdminPinConfigured(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limitResult = await rateLimitDistributed(`admin_auth:${ip}`, {
      limit: 30,
      windowMs: 5 * 60 * 1000, // 30 attempts per 5 minutes (demo-friendly)
    });

    if (!limitResult.success) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan login. Silakan tunggu 5 menit." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const check = verifyAdminPin(body?.pin);

    if (!check.configured) {
      return NextResponse.json(
        {
          error:
            "ADMIN_PIN belum dikonfigurasi pada environment server. Set variabel ADMIN_PIN terlebih dahulu.",
        },
        { status: 503 }
      );
    }

    if (!check.valid) {
      return NextResponse.json(
        { error: "PIN akses tidak valid. Hubungi administrator." },
        { status: 401 }
      );
    }

    const token = createAdminSessionToken();
    const res = NextResponse.json({ success: true, authenticated: true });
    res.cookies.set(ADMIN_SESSION_COOKIE, token, getAdminCookieOptions());
    return res;
  } catch {
    return NextResponse.json(
      { error: "Gagal memproses autentikasi Admin." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ success: true, authenticated: false });
  res.cookies.set(ADMIN_SESSION_COOKIE, "", getClearAdminCookieOptions());
  return res;
}
