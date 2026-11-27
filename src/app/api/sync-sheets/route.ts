import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { parseCsvToTrendingLooks } from "@/lib/cms-store";
import { getClientIp, rateLimitDistributed } from "@/lib/rate-limit";
import { safeExternalFetch } from "@/lib/server-ssrf";

const GOOGLE_SHEETS_ALLOWED_HOSTS = [
  /^docs\.google\.com$/i,
  /^[a-z0-9-]+\.googleusercontent\.com$/i,
];

export async function POST(req: NextRequest) {
  try {
    if (!verifyAdminRequest(req)) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Login ke Portal Admin terlebih dahulu." },
        { status: 401 }
      );
    }

    const ip = getClientIp(req);
    const limitResult = await rateLimitDistributed(`sync_sheets:${ip}`, {
      limit: 15,
      windowMs: 5 * 60 * 1000,
    });
    if (!limitResult.success) {
      return NextResponse.json(
        { success: false, error: "Batas sinkronisasi tercapai. Tunggu beberapa menit." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const sheetUrl = (body.url || "").trim();

    if (!sheetUrl) {
      return NextResponse.json(
        { success: false, error: "URL Google Sheets tidak boleh kosong." },
        { status: 400 }
      );
    }

    let parsedInput: URL;
    try {
      parsedInput = new URL(sheetUrl);
    } catch {
      return NextResponse.json(
        { success: false, error: "Format URL Google Sheets tidak valid." },
        { status: 400 }
      );
    }

    if (parsedInput.protocol !== "https:" || parsedInput.hostname !== "docs.google.com") {
      return NextResponse.json(
        {
          success: false,
          error: "Hanya URL resmi https://docs.google.com/spreadsheets/... yang diizinkan.",
        },
        { status: 400 }
      );
    }

    // Convert standard Google Sheets URL to CSV export URL
    const match = parsedInput.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (!match || !match[1]) {
      return NextResponse.json(
        { success: false, error: "ID Google Spreadsheet tidak ditemukan pada URL." },
        { status: 400 }
      );
    }

    const sheetId = match[1];
    const gidMatch = sheetUrl.match(/gid=([0-9]+)/);
    const gid = gidMatch ? gidMatch[1] : "0";
    const csvUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;

    const response = await safeExternalFetch(csvUrl, {
      allowedHosts: GOOGLE_SHEETS_ALLOWED_HOSTS,
      timeoutMs: 8000,
      maxRedirects: 3,
      headers: {
        "User-Agent": "Looku-AI-Agent/1.0",
      },
    });

    if (!response.ok) {
      return NextResponse.json(
        {
          success: false,
          error: `Gagal mengunduh spreadsheet dari Google (Status: ${response.status}). Pastikan Google Sheet disetel "Anyone with link can view".`,
        },
        { status: 400 }
      );
    }

    const csvText = await response.text();
    const parsedLooks = parseCsvToTrendingLooks(csvText);

    if (parsedLooks.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Spreadsheet berhasil diunduh namun tidak ada baris data valid yang terbaca. Pastikan header kolom sesuai template.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      count: parsedLooks.length,
      looks: parsedLooks,
      message: `${parsedLooks.length} outfit dari Google Sheet berhasil disinkronkan.`,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Terjadi kesalahan saat memproses sinkronisasi Google Sheets.",
      },
      { status: 500 }
    );
  }
}
