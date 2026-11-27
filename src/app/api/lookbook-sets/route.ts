import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const setsPath = path.join(process.cwd(), "data", "real-lookbook-sets.json");
    if (!fs.existsSync(setsPath)) {
      return NextResponse.json({ totalSets: 0, sets: [] });
    }
    const sets = JSON.parse(fs.readFileSync(setsPath, "utf8"));
    return NextResponse.json(
      {
        totalSets: Array.isArray(sets) ? sets.length : 0,
        zeroAiImages: true,
        sets: Array.isArray(sets) ? sets : [],
      },
      { headers: { "Cache-Control": "public, max-age=120" } }
    );
  } catch (err) {
    console.error("Lookbook sets API error:", err);
    return NextResponse.json({ totalSets: 0, sets: [] }, { status: 500 });
  }
}
