/**
 * Server-only SSRF protection helper using DNS resolution & manual redirect validation.
 * Import ONLY in Next.js Route Handlers or Server Actions (uses node:dns).
 */
import dns from "dns/promises";
import { isPrivateOrReservedIp, validateExternalHttpsUrl } from "./security";

export interface SafeFetchOptions {
  allowedHosts?: RegExp[];
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRedirects?: number;
}

/**
 * Validasi URL HTTPS dan pastikan DNS tidak mengarah ke IP privat/loopback/metadata.
 */
export async function resolveAndValidatePublicUrl(
  rawUrl: string,
  options?: { allowedHosts?: RegExp[] }
): Promise<{ ok: true; url: URL } | { ok: false; error: string }> {
  const syntaxCheck = validateExternalHttpsUrl(rawUrl, options);
  if (!syntaxCheck.ok) return syntaxCheck;

  const target = syntaxCheck.url;
  const unwrappedHost = target.hostname.replace(/^\[|\]$/g, "");

  // Reject direct private IPs immediately
  if (unwrappedHost.includes(":") || /^\d{1,3}(\.\d{1,3}){3}$/.test(unwrappedHost)) {
    if (isPrivateOrReservedIp(unwrappedHost)) {
      return { ok: false, error: "Alamat IP target berada pada jaringan privat." };
    }
    return { ok: true, url: target };
  }

  try {
    const records = await dns.lookup(unwrappedHost, { all: true, verbatim: true });
    if (!records || records.length === 0) {
      return { ok: false, error: "Host target tidak dapat diresolusi." };
    }

    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        return {
          ok: false,
          error: "Resolusi DNS target mengarah ke jaringan lokal atau privat yang diblokir.",
        };
      }
    }

    return { ok: true, url: target };
  } catch {
    return { ok: false, error: "Gagal memverifikasi host DNS target." };
  }
}

/**
 * Fetch eksternal dengan proteksi SSRF penuh (validasi DNS + validasi setiap redirect hop).
 */
export async function safeExternalFetch(
  rawUrl: string,
  options: SafeFetchOptions = {}
): Promise<Response> {
  const maxRedirects = options.maxRedirects ?? 3;
  const timeoutMs = options.timeoutMs ?? 7000;
  let currentUrl = rawUrl;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const check = await resolveAndValidatePublicUrl(currentUrl, {
      allowedHosts: options.allowedHosts,
    });
    if (!check.ok) {
      throw new Error(check.error);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(check.url.toString(), {
        method: "GET",
        headers: options.headers,
        signal: controller.signal,
        redirect: "manual",
        cache: "no-store",
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location) {
          throw new Error("Redirect tidak menyertakan tujuan yang valid.");
        }
        currentUrl = new URL(location, check.url).toString();
        continue;
      }

      return res;
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error("Terlalu banyak pengalihan URL.");
}
