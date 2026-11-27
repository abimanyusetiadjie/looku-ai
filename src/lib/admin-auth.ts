/**
 * Server-only Admin Authentication helper (HMAC-SHA256 stateless HttpOnly session cookie).
 * NEVER expose PIN or session secrets to Client Components.
 */
import crypto from "crypto";
import { NextRequest } from "next/server";

export const ADMIN_SESSION_COOKIE = "looku_admin_session";
const SESSION_TTL_SEC = 60 * 60 * 24; // 24 hours

function getSessionSecret(): string {
  const explicit = process.env.ADMIN_SESSION_SECRET?.trim();
  if (explicit && explicit.length >= 16) return explicit;

  // Derive deterministic server-only key from existing private server secret (never NEXT_PUBLIC_)
  const seed = process.env.ADMIN_PIN || process.env.GEMINI_API_KEY || "looku-local-dev-session-key";
  return crypto.createHash("sha256").update(`looku-admin-v1:${seed}`).digest("hex");
}

function timingSafeMatch(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Checks whether Admin authentication is properly configured on the server.
 */
export function isAdminPinConfigured(): boolean {
  if (process.env.ADMIN_PIN && process.env.ADMIN_PIN.trim().length > 0) {
    return true;
  }
  // Allow development testing fallback only outside production builds
  return process.env.NODE_ENV !== "production";
}

/**
 * Verifies the submitted PIN on the server using constant-time comparison.
 */
export function verifyAdminPin(submittedPin: unknown): {
  valid: boolean;
  configured: boolean;
} {
  if (typeof submittedPin !== "string" || !submittedPin.trim()) {
    return { valid: false, configured: isAdminPinConfigured() };
  }

  const configuredPin = process.env.ADMIN_PIN?.trim();
  if (configuredPin && configuredPin.length > 0) {
    return {
      valid: timingSafeMatch(submittedPin.trim(), configuredPin),
      configured: true,
    };
  }

  // Never allow hardcoded fallback PIN in production deployments
  if (process.env.NODE_ENV === "production") {
    return { valid: false, configured: false };
  }

  const devFallback = process.env.ADMIN_DEV_PIN?.trim() || "looku2026";
  console.warn("[look.u Admin] ADMIN_PIN belum diset di .env.local; menggunakan mode development sementara.");
  return {
    valid: timingSafeMatch(submittedPin.trim(), devFallback),
    configured: true,
  };
}

/**
 * Creates a signed HMAC session token for the HttpOnly admin cookie.
 */
export function createAdminSessionToken(): string {
  const issuedAt = Math.floor(Date.now() / 1000);
  const exp = issuedAt + SESSION_TTL_SEC;
  const nonce = crypto.randomBytes(12).toString("hex");
  const payload = `${issuedAt}.${exp}.${nonce}`;
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

/**
 * Verifies the signed HMAC session token.
 */
export function verifyAdminSessionToken(token: string | undefined): boolean {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 4) return false;

  const [iatStr, expStr, nonce, sig] = parts;
  const exp = Number(expStr);
  if (!iatStr || !nonce || !sig || !Number.isFinite(exp)) return false;

  if (Math.floor(Date.now() / 1000) > exp) return false;

  const payload = `${iatStr}.${expStr}.${nonce}`;
  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");

  return timingSafeMatch(sig, expectedSig);
}

/**
 * Checks whether an incoming NextRequest carries a valid Admin HttpOnly session cookie.
 */
export function verifyAdminRequest(req: NextRequest): boolean {
  const token = req.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  return verifyAdminSessionToken(token);
}

export function getAdminCookieOptions(isProd = process.env.NODE_ENV === "production") {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isProd,
    path: "/",
    maxAge: SESSION_TTL_SEC,
  };
}

export function getClearAdminCookieOptions(isProd = process.env.NODE_ENV === "production") {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isProd,
    path: "/",
    maxAge: 0,
  };
}
