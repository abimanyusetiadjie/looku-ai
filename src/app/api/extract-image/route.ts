import { NextRequest, NextResponse } from "next/server";
import { getClientIp, rateLimitDistributed } from "@/lib/rate-limit";
import { validateExternalHttpsUrl } from "@/lib/security";
import { resolveAndValidatePublicUrl, safeExternalFetch } from "@/lib/server-ssrf";

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const limitResult = await rateLimitDistributed(`extract_image:${ip}`, {
    limit: 20,
    windowMs: 60 * 1000,
  });

  if (!limitResult.success) {
    return NextResponse.json(
      { error: "Batas permintaan ekstraksi gambar tercapai. Coba lagi sebentar." },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(req.url);
  const targetUrl = searchParams.get("url");

  if (!targetUrl) {
    return NextResponse.json({ error: "URL wajib diisi" }, { status: 400 });
  }

  try {
    const rawUrl = targetUrl.trim();

    // 1. Check if it's a Google Images redirect link
    if (rawUrl.includes("google.") && rawUrl.includes("/imgres")) {
      try {
        const parsed = new URL(rawUrl);
        const imgurl = parsed.searchParams.get("imgurl");
        if (imgurl) {
          const decoded = decodeURIComponent(imgurl);
          const safeDecoded = validateExternalHttpsUrl(decoded);
          if (safeDecoded.ok) {
            return NextResponse.json({
              success: true,
              imageUrl: safeDecoded.url.toString(),
              source: "google_images",
            });
          }
        }
      } catch {
        // Fallback to normal flow
      }
    }

    // 2. Enforce SSRF checks (HTTPS public only + DNS private IP blocking)
    const validatedTarget = await resolveAndValidatePublicUrl(rawUrl);
    if (!validatedTarget.ok) {
      return NextResponse.json({ error: validatedTarget.error }, { status: 400 });
    }

    const safeTargetStr = validatedTarget.url.toString();

    // 3. Check if it's already a direct image URL (file extension or trusted image CDN)
    const isDirectImage =
      /\.(jpg|jpeg|png|webp|avif|gif)(\?.*)?$/i.test(safeTargetStr) ||
      safeTargetStr.includes("images.unsplash.com") ||
      safeTargetStr.includes("i.pinimg.com") ||
      safeTargetStr.includes("image.uniqlo.com") ||
      safeTargetStr.includes("lp2.hm.com") ||
      safeTargetStr.includes("static.zara.net");

    if (isDirectImage) {
      return NextResponse.json({
        success: true,
        imageUrl: safeTargetStr,
        source: "direct_image_cdn",
      });
    }

    // 4. Fetch webpage with SSRF-protected manual redirect handling
    const res = await safeExternalFetch(safeTargetStr, {
      timeoutMs: 7000,
      maxRedirects: 2,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
      },
    });

    if (!res.ok) {
      return NextResponse.json(
        {
          error: `Gagal membaca halaman (HTTP ${res.status}). Silakan klik kanan pada foto lalu pilih 'Salin Alamat Gambar'.`,
        },
        { status: 400 }
      );
    }

    const contentType = res.headers.get("content-type") || "";
    if (contentType.startsWith("image/")) {
      return NextResponse.json({
        success: true,
        imageUrl: safeTargetStr,
        source: "direct_content_type",
      });
    }

    const html = (await res.text()).slice(0, 400_000);

    // A. Match OpenGraph og:image / twitter:image
    const ogMatch =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
      html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i);

    if (ogMatch && ogMatch[1]) {
      const resolvedOg = new URL(
        ogMatch[1].startsWith("//") ? `https:${ogMatch[1]}` : ogMatch[1],
        validatedTarget.url
      ).toString();

      const ogSafe = validateExternalHttpsUrl(resolvedOg);
      if (ogSafe.ok) {
        return NextResponse.json({
          success: true,
          imageUrl: ogSafe.url.toString(),
          source: "opengraph_meta",
        });
      }
    }

    // B. Pinterest Pin fallback
    if (validatedTarget.url.hostname.includes("pinterest.")) {
      const pinMatch =
        html.match(/https:\/\/[^"'\s]*i\.pinimg\.com\/originals\/[^"'\s]*/i) ||
        html.match(/https:\/\/[^"'\s]*i\.pinimg\.com\/736x\/[^"'\s]*/i);
      if (pinMatch && pinMatch[0]) {
        return NextResponse.json({
          success: true,
          imageUrl: pinMatch[0],
          source: "pinterest_cdn",
        });
      }
    }

    return NextResponse.json(
      {
        error:
          "Halaman ini tidak menyediakan OpenGraph gambar publik. Cukup buka gambarnya, klik kanan pada foto baju/model, dan pilih 'Salin Alamat Gambar'.",
      },
      { status: 404 }
    );
  } catch (err: any) {
    return NextResponse.json(
      {
        error:
          err?.message ||
          "Koneksi ke website tersebut dibatasi. Gunakan cara klik kanan foto ➔ 'Salin Alamat Gambar'.",
      },
      { status: 400 }
    );
  }
}
