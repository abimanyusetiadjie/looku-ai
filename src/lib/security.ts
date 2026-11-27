/**
 * look.u AI - Security, Sanitization & Double-Validation Utilities
 * Standar perlindungan data formulir dan validasi URL / SSRF
 */

// RFC-5322 compliant regex untuk validasi email
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

// Regex nomor telepon internasional / Indonesia (8 - 16 digit, diawali +, 08, 62)
const PHONE_REGEX = /^(\+?[0-9]{8,16})$/;

// Format MIME gambar yang diizinkan
const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
]);

/**
 * Validasi ketat format email
 */
export function isValidEmail(email: unknown): boolean {
  if (typeof email !== "string") return false;
  const trimmed = email.trim();
  if (trimmed.length < 5 || trimmed.length > 254) return false;
  return EMAIL_REGEX.test(trimmed);
}

/**
 * Validasi nomor telepon / WhatsApp opsional
 */
export function isValidPhone(phone: unknown): boolean {
  if (typeof phone !== "string") return false;
  const cleaned = phone.replace(/[\s\-()]/g, "");
  if (!cleaned) return true; // Opsional jika kosong
  return PHONE_REGEX.test(cleaned);
}

/**
 * Sanitasi string teks bebas dari tag HTML, karakter kontrol (CRLF injection),
 * dan pemangkasan batas panjang karakter (XSS / Header Injection protection).
 */
export function sanitizePlainText(input: unknown, maxLen = 250): string {
  if (typeof input !== "string") return "";

  return input
    // Hapus seluruh blok <script>...</script> dan isinya
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    // Hapus seluruh blok <style>...</style> dan isinya
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
    // Hapus sisa seluruh tag HTML (<img ...>, <div ...>, dll)
    .replace(/<[^>]*>/g, "")
    // Hapus karakter CRLF untuk mencegah email/HTTP header injection
    .replace(/[\r\n\t]/g, " ")
    // Hapus karakter kontrol ASCII tersembunyi
    .replace(/[\x00-\x1F\x7F]/g, "")
    // Normalisasi spasi ganda
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

/**
 * Validasi MIME type berkas gambar
 */
export function isValidImageMime(mime: unknown): boolean {
  if (typeof mime !== "string") return false;
  return ALLOWED_IMAGE_MIMES.has(mime.toLowerCase());
}

/**
 * Deteksi bot honeypot (field tersembunyi harus selalu kosong)
 */
export function isHoneypotTriggered(val: unknown): boolean {
  if (typeof val === "string" && val.trim().length > 0) return true;
  return false;
}

/**
 * Cek apakah sebuah IP (v4 / v6 / mapped IPv4) termasuk jaringan privat, loopback, atau metadata cloud.
 */
export function isPrivateOrReservedIp(ipInput: string): boolean {
  const clean = ipInput.trim().toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
  if (!clean) return true;

  // Handle IPv4-mapped IPv6 addresses (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
  if (clean.startsWith("::ffff:")) {
    const mapped = clean.slice(7);
    if (mapped.includes(".")) {
      return isPrivateOrReservedIp(mapped);
    }
    const hexParts = mapped.split(":");
    if (hexParts.length === 2) {
      const hi = parseInt(hexParts[0], 16);
      const lo = parseInt(hexParts[1], 16);
      if (!isNaN(hi) && !isNaN(lo)) {
        const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
        return isPrivateOrReservedIp(ipv4);
      }
    }
    return true;
  }

  // IPv4 dotted decimal check
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(clean)) {
    const octets = clean.split(".").map((n) => parseInt(n, 10));
    if (octets.some((o) => Number.isNaN(o) || o < 0 || o > 255)) return true;
    const [a, b] = octets;

    if (a === 0) return true; // 0.0.0.0/8 ("this" network)
    if (a === 10) return true; // 10.0.0.0/8 (RFC1918)
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
    if (a === 127) return true; // 127.0.0.0/8 (loopback)
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local / cloud metadata)
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC1918)
    if (a === 192 && b === 0 && octets[2] === 0) return true; // 192.0.0.0/24
    if (a === 192 && b === 0 && octets[2] === 2) return true; // TEST-NET-1
    if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC1918)
    if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 benchmarking
    if (a === 198 && b === 51 && octets[2] === 100) return true; // TEST-NET-2
    if (a === 203 && b === 0 && octets[2] === 113) return true; // TEST-NET-3
    if (a >= 224) return true; // Multicast & Reserved
    return false;
  }

  // IPv6 check
  if (clean.includes(":")) {
    if (clean === "::" || clean === "::1") return true;
    // Unique local (fc00::/7 -> fc.. or fd..)
    if (clean.startsWith("fc") || clean.startsWith("fd")) return true;
    // Link-local (fe80::/10 -> fe8., fe9., fea., feb.)
    if (/^fe[89ab][0-9a-f]/i.test(clean)) return true;
    // Multicast (ff00::/8)
    if (clean.startsWith("ff")) return true;
    return false;
  }

  return false;
}

/**
 * Cek apakah hostname termasuk domain lokal/internal terlarang atau IP privat.
 */
export function isBlockedHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, "");
  if (!host) return true;

  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localdomain") ||
    host === "metadata.google.internal"
  ) {
    return true;
  }

  // Tolak IP literal dalam bentuk angka desimal/hex/octal (e.g. 2130706433, 0x7f000001)
  if (/^(0x[0-9a-f]+|\d+)$/i.test(host)) return true;

  // Jika IPv4 / IPv6 literal, wajib bukan IP privat
  const unwrapped = host.replace(/^\[|\]$/g, "");
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(unwrapped) || unwrapped.includes(":")) {
    return isPrivateOrReservedIp(unwrapped);
  }

  return false;
}

/**
 * Validasi sintaks URL eksternal publik HTTPS (mencegah SSRF ke protokol/host lokal).
 */
export function validateExternalHttpsUrl(
  rawUrl: unknown,
  options?: { allowedHosts?: RegExp[] }
): { ok: true; url: URL } | { ok: false; error: string } {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    return { ok: false, error: "URL tidak valid atau kosong." };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, error: "Format URL tidak valid." };
  }

  if (parsed.protocol !== "https:") {
    return { ok: false, error: "Hanya URL HTTPS publik yang diizinkan." };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, error: "URL tidak boleh mengandung kredensial." };
  }

  if (parsed.port && parsed.port !== "443") {
    return { ok: false, error: "Port URL tidak diizinkan." };
  }

  if (isBlockedHostname(parsed.hostname)) {
    return { ok: false, error: "Akses ke host lokal atau alamat privat diblokir." };
  }

  if (options?.allowedHosts && options.allowedHosts.length > 0) {
    const matched = options.allowedHosts.some((rx) => rx.test(parsed.hostname));
    if (!matched) {
      return { ok: false, error: "Domain URL tidak termasuk sumber yang diizinkan." };
    }
  }

  return { ok: true, url: parsed };
}
