/**
 * Server-only Virtual Try-On daily quota helper using HMAC-SHA256 signed HttpOnly cookies.
 * Prevents client-side localStorage tampering or quota resets while remaining stateless.
 */
import crypto from "crypto";
import { NextRequest } from "next/server";

export const TRYON_QUOTA_COOKIE = "looku_vto_quota";
export const MAX_DAILY_TRYON_QUOTA = 3;

interface QuotaPayload {
  date: string;
  used: number;
}

function getQuotaSecret(): string {
  const seed =
    process.env.ADMIN_SESSION_SECRET ||
    process.env.GEMINI_API_KEY ||
    process.env.ADMIN_PIN ||
    "looku-vto-quota-dev-key";
  return crypto.createHash("sha256").update(`looku-vto-quota-v1:${seed}`).digest("hex");
}

function getTodayWib(): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", getQuotaSecret())
    .update(encodedPayload)
    .digest("base64url");
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Reads and verifies the current day's Try-On quota usage from the HttpOnly cookie.
 */
export function readTryOnQuota(req: NextRequest): {
  date: string;
  usedToday: number;
  remainingQuota: number;
  maxDailyQuota: number;
} {
  const today = getTodayWib();
  const raw = req.cookies.get(TRYON_QUOTA_COOKIE)?.value;

  if (!raw) {
    return {
      date: today,
      usedToday: 0,
      remainingQuota: MAX_DAILY_TRYON_QUOTA,
      maxDailyQuota: MAX_DAILY_TRYON_QUOTA,
    };
  }

  const dotIdx = raw.indexOf(".");
  if (dotIdx <= 0) {
    return {
      date: today,
      usedToday: 0,
      remainingQuota: MAX_DAILY_TRYON_QUOTA,
      maxDailyQuota: MAX_DAILY_TRYON_QUOTA,
    };
  }

  const encoded = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  const expectedSig = signPayload(encoded);

  if (!timingSafeEqualStr(sig, expectedSig)) {
    return {
      date: today,
      usedToday: 0,
      remainingQuota: MAX_DAILY_TRYON_QUOTA,
      maxDailyQuota: MAX_DAILY_TRYON_QUOTA,
    };
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf-8")
    ) as Partial<QuotaPayload>;

    if (parsed.date !== today || typeof parsed.used !== "number" || !Number.isFinite(parsed.used)) {
      return {
        date: today,
        usedToday: 0,
        remainingQuota: MAX_DAILY_TRYON_QUOTA,
        maxDailyQuota: MAX_DAILY_TRYON_QUOTA,
      };
    }

    const usedToday = Math.max(0, Math.min(MAX_DAILY_TRYON_QUOTA, Math.floor(parsed.used)));
    return {
      date: today,
      usedToday,
      remainingQuota: Math.max(0, MAX_DAILY_TRYON_QUOTA - usedToday),
      maxDailyQuota: MAX_DAILY_TRYON_QUOTA,
    };
  } catch {
    return {
      date: today,
      usedToday: 0,
      remainingQuota: MAX_DAILY_TRYON_QUOTA,
      maxDailyQuota: MAX_DAILY_TRYON_QUOTA,
    };
  }
}

/**
 * Generates an incremented signed quota cookie token and state.
 */
export function buildConsumedQuotaCookie(req: NextRequest): {
  token: string;
  usedToday: number;
  remainingQuota: number;
  maxDailyQuota: number;
  cookieOptions: {
    httpOnly: boolean;
    sameSite: "lax";
    secure: boolean;
    path: string;
    maxAge: number;
  };
} {
  const current = readTryOnQuota(req);
  const nextUsed = Math.min(MAX_DAILY_TRYON_QUOTA, current.usedToday + 1);
  const payloadObj: QuotaPayload = {
    date: current.date,
    used: nextUsed,
  };
  const encoded = Buffer.from(JSON.stringify(payloadObj), "utf-8").toString("base64url");
  const sig = signPayload(encoded);

  return {
    token: `${encoded}.${sig}`,
    usedToday: nextUsed,
    remainingQuota: Math.max(0, MAX_DAILY_TRYON_QUOTA - nextUsed),
    maxDailyQuota: MAX_DAILY_TRYON_QUOTA,
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24,
    },
  };
}
