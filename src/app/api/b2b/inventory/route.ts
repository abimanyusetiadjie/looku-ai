import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import {
  evaluateBatchInventory,
  getAllCompactCatalogSummaries,
  type B2BBatchInventoryInputRow,
  type ForecastHorizonDays,
  type RetailMomentKey,
  type ServiceLevelPct,
} from "@/lib/b2b-analytics";

export const dynamic = "force-dynamic";

function parseInventoryCsv(csvText: string): B2BBatchInventoryInputRow[] {
  const cleaned = csvText.replace(/^\uFEFF/, "").trim();
  if (!cleaned) return [];

  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("#"));
  if (lines.length === 0) return [];

  const sep = lines[0].includes(";") && !lines[0].includes(",") ? ";" : ",";
  const splitLine = (line: string) =>
    line.split(sep).map((cell) => cell.trim().replace(/^"(.*)"$/, "$1").trim());

  const firstCells = splitLine(lines[0]).map((c) => c.toLowerCase());
  const hasHeader = firstCells.some((c) =>
    ["sku_id", "sku", "asin", "parent_asin", "id", "current_stock", "stok", "stock"].includes(c)
  );

  let skuIdx = 0;
  let stockIdx = 1;
  let leadIdx = 2;
  let startLine = 0;

  if (hasHeader) {
    startLine = 1;
    const foundSku = firstCells.findIndex((c) =>
      ["sku_id", "sku", "asin", "parent_asin", "id"].includes(c)
    );
    const foundStock = firstCells.findIndex((c) =>
      ["current_stock", "stok", "stock", "stock_on_hand", "qty", "stok_saat_ini"].includes(c)
    );
    const foundLead = firstCells.findIndex((c) =>
      ["lead_time_days", "lead_time", "leadtime", "hari_pengiriman"].includes(c)
    );
    if (foundSku >= 0) skuIdx = foundSku;
    if (foundStock >= 0) stockIdx = foundStock;
    leadIdx = foundLead >= 0 ? foundLead : -1;
  }

  const rows: B2BBatchInventoryInputRow[] = [];
  for (let i = startLine; i < lines.length; i++) {
    const cells = splitLine(lines[i]);
    const skuId = (cells[skuIdx] || "").trim();
    if (!skuId) continue;
    const rawStock = Number(String(cells[stockIdx] ?? "").replace(/[^\d.-]/g, ""));
    const rawLead =
      leadIdx >= 0 && cells[leadIdx] !== undefined
        ? Number(String(cells[leadIdx]).replace(/[^\d.-]/g, ""))
        : undefined;
    rows.push({
      skuId,
      currentStock: Number.isFinite(rawStock) ? Math.max(0, Math.round(rawStock)) : 0,
      leadTimeDays:
        rawLead !== undefined && Number.isFinite(rawLead) && rawLead > 0
          ? Math.round(rawLead)
          : undefined,
    });
  }
  return rows;
}

/**
 * GET /api/b2b/inventory
 * Returns a clean 10-SKU CSV template using real ASINs from the 1,000-SKU catalog
 * so merchants can immediately fill in their own warehouse stock levels.
 */
export async function GET(req: NextRequest) {
  if (!verifyAdminRequest(req)) {
    return NextResponse.json(
      { ok: false, error: "Akses ditolak. Template inventori khusus Administrator." },
      { status: 401 }
    );
  }

  try {
    const catalog = getAllCompactCatalogSummaries();
    const cats = ["atasan", "bawahan", "outer_hijab", "sepatu", "aksesoris"];
    const sample: typeof catalog = [];
    for (const c of cats) {
      const picks = catalog
        .filter((x) => x.category === c)
        .sort((a, b) => b.mlHighDemandProbPct - a.mlHighDemandProbPct)
        .slice(0, 2);
      sample.push(...picks);
    }

    // Varied starter example quantities (low, balanced, high) clearly intended as editable template values
    const starterStocks = [18, 85, 25, 160, 12, 95, 22, 180, 15, 110];
    const header = "sku_id,current_stock,lead_time_days,product_name_reference";
    const body = sample.slice(0, 10).map((s, idx) => {
      const safeName = `${s.brand} - ${s.name}`.replace(/"/g, "'").slice(0, 65);
      return `${s.id},${starterStocks[idx] ?? 50},14,"${safeName}"`;
    });

    const csv = [header, ...body].join("\n");
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="LOOKU_TEMPLATE_STOK_TOKO.csv"',
      },
    });
  } catch (err) {
    console.error("[GET /api/b2b/inventory] error:", err);
    return NextResponse.json({ ok: false, error: "Gagal membuat template CSV stok." }, { status: 500 });
  }
}

/**
 * POST /api/b2b/inventory
 * Evaluates user-provided store stock levels (JSON array or CSV upload) against ML demand predictions.
 */
export async function POST(req: NextRequest) {
  if (!verifyAdminRequest(req)) {
    return NextResponse.json(
      { ok: false, error: "Akses ditolak. Audit inventori khusus Administrator." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const rawHorizon = Number(body.horizonDays);
    const horizonDays: ForecastHorizonDays =
      rawHorizon === 30 || rawHorizon === 60 || rawHorizon === 90 ? rawHorizon : 90;
    const discountPct = Number.isFinite(Number(body.discountPct))
      ? Math.max(0, Math.min(30, Math.round(Number(body.discountPct))))
      : 0;
    const momentMap: Record<string, RetailMomentKey> = {
      normal: "normal",
      peak_holiday: "peak_holiday",
      mid_year: "mid_year",
      transition: "transition",
    };
    const moment: RetailMomentKey = momentMap[String(body.moment || "peak_holiday")] || "peak_holiday";
    const defaultLeadTimeDays = Number.isFinite(Number(body.defaultLeadTimeDays))
      ? Math.max(1, Math.min(60, Math.round(Number(body.defaultLeadTimeDays))))
      : 14;
    const rawScale = Number(body.reviewToUnitScale);
    const reviewToUnitScale = rawScale === 5 || rawScale === 10 ? rawScale : 1;
    const rawSvc = Number(body.serviceLevelPct);
    const serviceLevelPct: ServiceLevelPct = rawSvc === 90 || rawSvc === 99 ? rawSvc : 95;

    let items: B2BBatchInventoryInputRow[] = [];
    if (typeof body.csvText === "string" && body.csvText.trim()) {
      items = parseInventoryCsv(body.csvText);
    } else if (Array.isArray(body.items)) {
      items = body.items
        .filter((x: any) => x && typeof x.skuId === "string" && x.skuId.trim())
        .map((x: any) => ({
          skuId: String(x.skuId).trim(),
          currentStock: Math.max(0, Math.round(Number(x.currentStock) || 0)),
          leadTimeDays:
            x.leadTimeDays && Number.isFinite(Number(x.leadTimeDays))
              ? Math.max(1, Math.min(60, Math.round(Number(x.leadTimeDays))))
              : undefined,
        }));
    }

    if (items.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Tidak ada baris SKU valid. Pastikan CSV memuat kolom `sku_id,current_stock` (opsional `lead_time_days`).",
        },
        { status: 400 }
      );
    }

    const result = evaluateBatchInventory({
      items,
      horizonDays,
      discountPct,
      moment,
      defaultLeadTimeDays,
      reviewToUnitScale,
      serviceLevelPct,
    });

    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (err) {
    console.error("[POST /api/b2b/inventory] error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal menganalisis perbandingan permintaan vs stok." },
      { status: 500 }
    );
  }
}
