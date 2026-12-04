#!/usr/bin/env node
/**
 * Automated CI/CD Verification & Live Security Smoke Test Suite — look.u
 * ======================================================================
 * Validates:
 * 1. Core ML, Hybrid RAG RRF, & Quantitative UX empirical data contracts (Waves 1–3)
 * 2. Static codebase hygiene (zero SUS routes/metadata, zero public B2B API leaks, zero README PIN leaks)
 * 3. Optional Live HTTP/API verification when BASE_URL is supplied (HTTP 401 enforcement & route health)
 *
 * Usage:
 *   npm run test:ci
 *   BASE_URL=https://looku.site npm run test:ci
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
let passed = 0;
let failed = 0;

function check(label, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  [PASS] ${label}${detail ? ` (${detail})` : ""}`);
  } else {
    failed += 1;
    console.error(`  [FAIL] ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

function readJson(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) return null;
  return JSON.parse(fs.readFileSync(full, "utf8"));
}

function walkFiles(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, exts));
    else if (exts.some((ext) => entry.name.endsWith(ext))) out.push(full);
  }
  return out;
}

async function runStaticAndDataSuite() {
  console.log("\n=== 1. Empirical ML, Hybrid RAG, & UX Data Contract Checks ===");

  const ml = readJson("data/b2b-sales-analytics.json");
  check("ML analytics artifact exists", Boolean(ml));
  if (ml) {
    const regWinner = ml.demandRegression?.modelComparison?.[0];
    check("ML regression test R2 >= 0.54 (zero-leakage)", Number(regWinner?.r2) >= 0.54, `R2=${regWinner?.r2}`);
    const cqrCov = ml.quantileConformalForecast?.testMetrics?.cqrCoveragePct;
    check("Split Conformal CQR coverage near 80% (>= 78%)", Number(cqrCov) >= 78, `coverage=${cqrCov}%`);
    const buyers = ml.buyerRfmSegmentation?.datasetScope?.uniqueVerifiedBuyers;
    check("RFE-Tenure verified buyers === 2738", Number(buyers) === 2738, `buyers=${buyers}`);
    const abcTotal = ml.abcXyzInventoryMatrix?.totalSkusClassified;
    check("ABC-XYZ matrix covers 8156 clean SKUs", Number(abcTotal) === 8156, `skus=${abcTotal}`);
  }

  const rag = readJson("data/rag-evaluation-report.json");
  check("Hybrid RAG evaluation report exists", Boolean(rag));
  if (rag) {
    check("Live 256-d query vectors 36/36", rag.queryEmbeddingsUsed === 36 && rag.scenariosEvaluated === 36, `${rag.queryEmbeddingsUsed}/${rag.scenariosEvaluated}`);
    check("RRF fusionMethod weight label aligned (0.35/0.25/0.40)", String(rag.fusionMethod || "").includes("0.35 Dense") && String(rag.fusionMethod || "").includes("0.25 BM25") && String(rag.fusionMethod || "").includes("0.40 Metadata"));
    const prop = rag.systems?.looku_hybrid_rag_256d;
    const dense = rag.systems?.baseline_dense_vector_only;
    check("Proposed RRF NDCG@5 >= 0.84", Number(prop?.ndcgAt5) >= 0.84, `NDCG@5=${prop?.ndcgAt5}`);
    check("Proposed RRF outperforms Pure Dense RAG", Number(prop?.ndcgAt5) > Number(dense?.ndcgAt5) + 0.2, `${prop?.ndcgAt5} vs ${dense?.ndcgAt5}`);
    check("Proposed RRF hallucination === 0%", Number(prop?.hallucinationRatePct) === 0);
    check("Proposed RRF budget & gender fit === 100%", Number(prop?.budgetCompliancePct) === 100 && Number(prop?.genderAccuracyPct) === 100);
    const faith = rag.endToEndFaithfulnessAudit;
    check("End-to-End LLM Faithfulness 100% ASIN & Price, 0 hallucinated", Number(faith?.asinFaithfulnessPct) === 100 && Number(faith?.priceFaithfulnessPct) === 100 && Number(faith?.hallucinatedAsinCount) === 0);
  }

  const ux = readJson("data/ux-quantitative-audit.json");
  check("Quantitative UX audit report exists", Boolean(ux));
  if (ux) {
    check("WCAG 2.1 8/8 pairs >= AA", ux.wcagContrastAudit?.aaOrHigherCount === 8 && ux.wcagContrastAudit?.pairsTested === 8);
    check("KLM-GOMS click reduction >= 65%", Number(ux.klmGomsAudit?.avgClickReductionPct) >= 65, `-${ux.klmGomsAudit?.avgClickReductionPct}%`);
    check("Two-portal separation passed & SUS routes removed", ux.codebaseAudit?.twoPortalSeparationPassed === true && ux.codebaseAudit?.susRoutesRemoved === true && ux.codebaseAudit?.publicB2bApiLeakCount === 0);
  }

  console.log("\n=== 2. Static Codebase Security, Portal Isolation & Hygiene Checks ===");
  check("No /sus page route exists", !fs.existsSync(path.join(ROOT, "src/app/sus")));
  check("No /api/sus API route exists", !fs.existsSync(path.join(ROOT, "src/app/api/sus")));

  const srcFiles = walkFiles(path.join(ROOT, "src"), [".ts", ".tsx"]);
  const susKeywordHits = [];
  const publicB2bLeaks = [];
  for (const f of srcFiles) {
    const rel = path.relative(ROOT, f).replace(/\\/g, "/");
    const txt = fs.readFileSync(f, "utf8");
    if (/System Usability Scale/i.test(txt)) susKeywordHits.push(rel);
    const isAdminOnlyComponent =
      rel.startsWith("src/components/admin/") || rel === "src/components/B2BSalesDashboard.tsx";
    const isPublicUi =
      (rel.startsWith("src/app/") && !rel.startsWith("src/app/admin") && !rel.startsWith("src/app/api")) ||
      (rel.startsWith("src/components/") && !isAdminOnlyComponent);
    if (isPublicUi && /fetch\s*\(\s*["'`]\/api\/b2b\//.test(txt)) {
      publicB2bLeaks.push(rel);
    }
  }
  check("Zero 'System Usability Scale' strings in src/", susKeywordHits.length === 0, susKeywordHits.join(", "));
  check("Zero /api/b2b/* fetch calls in Public Portal components", publicB2bLeaks.length === 0, publicB2bLeaks.join(", "));

  const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
  check("README.md has zero leaked admin PIN ('2408')", !/\b2408\b/.test(readme));
  check("README.md has zero obsolete Tropical/Shopee narrative", !/Tropical Personal Stylist|ISO 9920|Shopee/i.test(readme));
}

async function runLiveHttpSuite(baseUrl) {
  console.log(`\n=== 3. Live HTTP & HTTP 401 Security Smoke Tests (${baseUrl}) ===`);
  const cleanBase = baseUrl.replace(/\/$/, "");

  const publicRoutes = ["/", "/lookbook", "/studio", "/about", "/admin/login"];
  for (const r of publicRoutes) {
    const res = await fetch(`${cleanBase}${r}`, { redirect: "follow" });
    check(`GET ${r} returns HTTP 200`, res.status === 200, `status=${res.status}`);
  }

  const susRes = await fetch(`${cleanBase}/sus`, { redirect: "manual" });
  check("GET /sus returns HTTP 404 (permanently removed)", susRes.status === 404, `status=${susRes.status}`);

  const protectedApis = ["/api/b2b/analytics", "/api/b2b/inventory", "/api/b2b/rag-report"];
  for (const api of protectedApis) {
    const res = await fetch(`${cleanBase}${api}`, { redirect: "manual" });
    check(`Unauthenticated GET ${api} blocked with HTTP 401`, res.status === 401, `status=${res.status}`);
  }
}

async function main() {
  console.log("Running look.u Automated CI Verification Suite...");
  await runStaticAndDataSuite();
  if (process.env.BASE_URL) {
    await runLiveHttpSuite(process.env.BASE_URL);
  }
  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("CI verification error:", err);
  process.exit(1);
});
