import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import {
  predictSingleSku,
  buildComparisonVerdict,
  type ForecastHorizonDays,
  type RetailMomentKey,
  type ServiceLevelPct,
} from "@/lib/b2b-analytics";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!verifyAdminRequest(req)) {
    return NextResponse.json(
      { ok: false, error: "Akses ditolak. Simulator ML khusus Administrator." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const skuIdA = typeof body.skuIdA === "string" ? body.skuIdA.trim() : "";
    const skuIdB = typeof body.skuIdB === "string" ? body.skuIdB.trim() : "";
    const rawHorizon = Number(body.horizonDays);
    const horizonDays: ForecastHorizonDays =
      rawHorizon === 30 || rawHorizon === 60 || rawHorizon === 90 ? rawHorizon : 90;
    const discountPct = Number.isFinite(Number(body.discountPct))
      ? Math.max(0, Math.min(30, Math.round(Number(body.discountPct))))
      : 0;

    // Accept both new clean moment keys and legacy aliases cleanly
    const aliasMap: Record<string, RetailMomentKey> = {
      normal: "normal",
      peak_holiday: "peak_holiday",
      mid_year: "mid_year",
      transition: "transition",
      harbolnas: "peak_holiday",
      lebaran: "peak_holiday",
      back_to_campus: "mid_year",
    };
    const moment: RetailMomentKey = aliasMap[String(body.moment || "normal")] || "normal";

    const rawStockA = body.stockA;
    const rawStockB = body.stockB;
    const stockA =
      rawStockA !== undefined && rawStockA !== null && rawStockA !== "" && Number.isFinite(Number(rawStockA))
        ? Math.max(0, Math.round(Number(rawStockA)))
        : null;
    const stockB =
      rawStockB !== undefined && rawStockB !== null && rawStockB !== "" && Number.isFinite(Number(rawStockB))
        ? Math.max(0, Math.round(Number(rawStockB)))
        : null;
    const leadTimeDays = Number.isFinite(Number(body.leadTimeDays))
      ? Math.max(1, Math.min(60, Math.round(Number(body.leadTimeDays))))
      : 14;
    const rawScale = Number(body.reviewToUnitScale);
    const reviewToUnitScale = rawScale === 5 || rawScale === 10 ? rawScale : 1;
    const rawSvc = Number(body.serviceLevelPct);
    const serviceLevelPct: ServiceLevelPct = rawSvc === 90 || rawSvc === 99 ? rawSvc : 95;

    if (!skuIdA) {
      return NextResponse.json(
        { ok: false, error: "skuIdA wajib diisi untuk menjalankan prediksi." },
        { status: 400 }
      );
    }

    const primary = predictSingleSku({
      skuId: skuIdA,
      horizonDays,
      discountPct,
      moment,
      currentStockUnits: stockA,
      leadTimeDays,
      reviewToUnitScale,
      serviceLevelPct,
    });

    if (!primary) {
      return NextResponse.json(
        { ok: false, error: `SKU '${skuIdA}' tidak ditemukan dalam katalog.` },
        { status: 404 }
      );
    }

    let comparison = null;
    let verdict = null;
    if (skuIdB && skuIdB !== skuIdA) {
      comparison = predictSingleSku({
        skuId: skuIdB,
        horizonDays,
        discountPct,
        moment,
        currentStockUnits: stockB,
        leadTimeDays,
        reviewToUnitScale,
        serviceLevelPct,
      });
      if (comparison) {
        verdict = buildComparisonVerdict(primary, comparison);
      }
    }

    return NextResponse.json({
      ok: true,
      primary,
      comparison,
      verdict,
    });
  } catch (err: any) {
    console.error("[/api/b2b/predict] error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal menjalankan simulasi prediksi SKU." },
      { status: 500 }
    );
  }
}
