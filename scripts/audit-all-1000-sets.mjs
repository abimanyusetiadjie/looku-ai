#!/usr/bin/env node
/**
 * Exhaustive 1,000-SKU Outfit Set-Matching & Compatibility Audit (`scripts/audit-all-1000-sets.mjs`)
 *
 * Verifies 100% of all 1,000 real UCSD Amazon 2023 SKUs across 3 complete suites:
 *   Part 1: ALL 1,000 / 1,000 SKUs anchored via `assembleUniversalSetForAnchor` (zero skipped!)
 *   Part 2: 60 Studio Smart Shuffle trials (Wanita, Hijab, Pria × bebas, kuliah, kantor, hangout, kondangan)
 *   Part 3: 12 Real-World Chatbot RAG set audits (including Old Money, Kuliah, Kantor, Hijab, Kondangan, Hangout, Gym)
 */

import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, ".next", "sets-audit-dist");

console.log("=========================================================================");
console.log(" Look.u EXHAUSTIVE 1,000-SKU OUTFIT SET-MATCHING AUDIT");
console.log("=========================================================================");

// 1. Compile TypeScript compatibility & RAG modules to CommonJS
fs.mkdirSync(OUT_DIR, { recursive: true });
execSync(
  `npx tsc src/lib/outfit-compatibility.ts src/lib/rag-engine.ts --module commonjs --target es2020 --esModuleInterop --resolveJsonModule --skipLibCheck --outDir "${OUT_DIR}"`,
  { cwd: ROOT, stdio: "inherit" }
);

const libBase = fs.existsSync(path.join(OUT_DIR, "src", "lib", "rag-engine.js"))
  ? path.join(OUT_DIR, "src", "lib")
  : OUT_DIR;
const compat = require(path.join(libBase, "outfit-compatibility.js"));
const rag = require(path.join(libBase, "rag-engine.js"));

const skus = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "rag-catalog.json"), "utf8"));
if (skus.length !== 1000) {
  console.error(`Expected 1,000 SKUs in data/rag-catalog.json, found ${skus.length}`);
  process.exit(1);
}

// =========================================================================
// PART 1: ALL 1,000 / 1,000 SKUs ANCHOR SET-MATCHING COVERAGE
// =========================================================================
console.log("\n[PART 1] Exhaustive Anchor Pairing Audit across ALL 1,000 / 1,000 SKUs...");

let p1Pass = 0;
let p1Fail = 0;
const p1Failures = [];
let sumCoherence = 0;
let minCoherence = 100;
const roleCoverage = {};
const slotCountDist = {};
let complementCleanChecks = 0;
let complementCleanViolations = 0;

for (const sku of skus) {
  const res = compat.assembleUniversalSetForAnchor(sku, skus, { deterministic: true });
  const role = res.anchorProfile.layerRole;
  roleCoverage[role] = (roleCoverage[role] || 0) + 1;
  slotCountDist[res.items.length] = (slotCountDist[res.items.length] || 0) + 1;
  sumCoherence += res.coherence.score;
  minCoherence = Math.min(minCoherence, res.coherence.score);

  const reasons = [...res.validation.reasons];
  if (res.items.length < 3 || res.items.length > 4) {
    reasons.push(`unexpected_item_count_${res.items.length}`);
  }
  if (!res.items.some((it) => it.id === sku.id)) {
    reasons.push("anchor_missing_from_set");
  }
  // Ensure every non-anchor complement is strictly eligible
  for (const it of res.items) {
    if (it.id === sku.id) continue;
    complementCleanChecks++;
    if (!compat.classifyGarmentProfile(it).isComplementEligible) {
      complementCleanViolations++;
      reasons.push(`dirty_complement:${it.id}`);
    }
  }

  if (reasons.length === 0) {
    p1Pass++;
  } else {
    p1Fail++;
    p1Failures.push({
      id: sku.id,
      category: sku.category,
      gender: sku.gender,
      name: sku.name.slice(0, 65),
      reasons,
    });
  }
}

console.log(
  `  -> Result: ${p1Pass}/${skus.length} PASS | ${p1Fail} FAIL | Avg Coherence: ${(sumCoherence / skus.length).toFixed(2)}% (min ${minCoherence}%)`
);
console.log(
  `  -> Complement Hygiene: ${complementCleanChecks - complementCleanViolations}/${complementCleanChecks} clean (${complementCleanViolations} violations)`
);
console.log(`  -> Item Counts Distribution:`, slotCountDist);
console.log(`  -> Garment Layer Roles Classified Across 1,000 SKUs:`, roleCoverage);
if (p1Failures.length > 0) {
  console.log("  -> Sample Part 1 Failures:");
  p1Failures.slice(0, 10).forEach((f) => console.log("    ", JSON.stringify(f)));
}

// =========================================================================
// PART 2: 60 STUDIO SMART SHUFFLE TRIALS (3 GENDERS x 5 OCCASIONS x 4 RUNS)
// =========================================================================
console.log("\n[PART 2] 60 Studio Smart Shuffle Trials (Wanita / Hijab / Pria x 5 Occasions x 4 runs)...");

const GENDERS = ["wanita", "hijab", "pria"];
const OCCASIONS = ["bebas", "kuliah", "kantor", "hangout", "kondangan"];
const SLOT_ORDER = ["atasan", "bawahan", "outer_hijab", "sepatu"];

let p2Pass = 0;
let p2Fail = 0;
const p2Failures = [];

function simulateStudioShuffle(gender, occasion) {
  const hijabRequired = gender === "hijab";
  const mappedOccasions =
    occasion === "kantor"
      ? ["kantor", "smart_casual"]
      : occasion === "kondangan"
      ? ["kondangan", "formal"]
      : occasion === "bebas"
      ? ["hangout", "santai"]
      : [occasion];

  const eligiblePool = skus.filter(
    (s) => compat.classifyGarmentProfile(s).isComplementEligible && compat.passesStrictGender(s, gender)
  );
  const chosen = {};
  for (const slot of SLOT_ORDER) {
    let pool = eligiblePool.filter((s) => s.category === slot);
    if (slot === "atasan") {
      const nonDress = pool.filter((s) => compat.classifyGarmentProfile(s).layerRole !== "dress_onepiece");
      if (nonDress.length >= 4) pool = nonDress;
    }
    if (slot === "outer_hijab" && !hijabRequired) {
      const outerOnly = pool.filter((s) => compat.classifyGarmentProfile(s).layerRole !== "hijab_scarf");
      if (outerOnly.length >= 3) pool = outerOnly;
    }
    const occPool = pool.filter((s) => compat.isEditorialForOccasion(s, mappedOccasions));
    if (occPool.length >= 2) pool = occPool;

    const anchors = Object.values(chosen);
    if (anchors.length > 0) {
      const valid = pool.filter(
        (cand) =>
          compat.validateOutfitCombination([...anchors, cand], {
            occasion,
            hijabRequired,
            strictFormality: true,
          }).valid
      );
      if (valid.length >= 1) pool = valid;
    }

    const scored = pool.map((sku) => {
      const p = compat.classifyGarmentProfile(sku);
      let score = 0.5 + Math.random() * 0.18;
      if (slot === "outer_hijab" && p.layerRole === "open_outer") score += 0.14;
      if (anchors.length > 0) {
        score +=
          (anchors.reduce((a, b) => a + compat.pairHonestColorCompatibility(sku, b), 0) / anchors.length) * 0.36;
        const spread =
          anchors.reduce((a, b) => a + Math.abs(p.formality - compat.classifyGarmentProfile(b).formality), 0) /
          anchors.length;
        score += spread === 0 ? 0.22 : spread <= 1 ? 0.14 : -0.32;
      }
      return { sku, score };
    });
    scored.sort((a, b) => b.score - a.score);
    const top = scored.slice(0, Math.min(5, scored.length));
    chosen[slot] = top[Math.floor(Math.random() * top.length)].sku;
  }

  const items = SLOT_ORDER.map((s) => chosen[s]).filter(Boolean);
  const val = compat.validateOutfitCombination(items, {
    occasion,
    hijabRequired,
    strictFormality: true,
  });
  const coh = compat.computeHonestOutfitCoherence(items, undefined, false, { hijabRequired });
  const occOk = items.every((it) => compat.isEditorialForOccasion(it, mappedOccasions));
  return { items, val, coh, occOk };
}

for (const g of GENDERS) {
  for (const occ of OCCASIONS) {
    for (let run = 1; run <= 4; run++) {
      const r = simulateStudioShuffle(g, occ);
      if (r.items.length === 4 && r.val.valid && r.occOk && r.coh.score >= 84) {
        p2Pass++;
      } else {
        p2Fail++;
        p2Failures.push({
          gender: g,
          occasion: occ,
          run,
          score: r.coh.score,
          occOk: r.occOk,
          reasons: r.val.reasons,
          items: r.items.map((x) => `${x.category}:${x.id}:${x.name.slice(0, 35)}`),
        });
      }
    }
  }
}

console.log(`  -> Result: ${p2Pass}/60 PASS | ${p2Fail} FAIL`);
if (p2Failures.length > 0) {
  p2Failures.slice(0, 10).forEach((f) => console.log("    ", JSON.stringify(f)));
}

// =========================================================================
// PART 3: 12 REAL CHATBOT RAG SET AUDITS (ALL PREVIOUSLY BUGGY SCENARIOS)
// =========================================================================
console.log("\n[PART 3] 12 Real-World Chatbot RAG Outfit Set Audits...");

const RAG_CASES = [
  { q: "Outfit old money all black pria", gender: "pria", minFormality: 2 },
  { q: "Outfit kuliah pria", gender: "pria", noShorts: true, noSandals: true },
  { q: "Outfit kuliah wanita", gender: "wanita", noShorts: true, noSandals: true },
  { q: "Outfit kantor pria rapi", gender: "pria", minFormality: 1 },
  { q: "Outfit kantor wanita elegan", gender: "wanita", minFormality: 1 },
  { q: "Outfit hijab kantor elegan", gender: "hijab", hijab: true, minFormality: 1 },
  { q: "Outfit hijab kuliah santai", gender: "hijab", hijab: true, noShorts: true, noSandals: true },
  { q: "Outfit kondangan pria rapi", gender: "pria", minFormality: 2 },
  { q: "Outfit kondangan wanita elegan", gender: "wanita", minFormality: 2 },
  { q: "Outfit hangout pria kasual", gender: "pria", noShorts: true, noSandals: true },
  { q: "Outfit hangout wanita santai", gender: "wanita", noShorts: true, noSandals: true },
  { q: "Outfit olahraga gym pria", gender: "pria", sport: true },
];

let p3Pass = 0;
let p3Fail = 0;

for (const tc of RAG_CASES) {
  const res = await rag.runHybridRagRetrieval(tc.q, {});
  const items = res.assembledOutfit;
  const val = compat.validateOutfitCombination(items, {
    hijabRequired: Boolean(tc.hijab),
    strictFormality: true,
  });

  const errs = [...val.reasons];
  if (items.length < 3) errs.push(`too_few_items_${items.length}`);
  for (const it of items) {
    const p = compat.classifyGarmentProfile(it);
    if (!p.isComplementEligible) errs.push(`ineligible:${it.id}`);
    if (!compat.passesStrictGender(it, tc.gender)) errs.push(`gender_leak:${it.id}`);
    if (tc.minFormality !== undefined && it.category !== "aksesoris" && p.formality < tc.minFormality) {
      errs.push(`low_formality:${it.id}:F=${p.formality}`);
    }
    if (tc.noShorts && p.layerRole === "bottom_short") errs.push(`shorts_leaked:${it.id}`);
    if (tc.noSandals && p.layerRole === "shoe_sandal") errs.push(`sandal_leaked:${it.id}`);
  }

  const ok = errs.length === 0;
  if (ok) p3Pass++;
  else p3Fail++;

  console.log(
    `  ${ok ? "[PASS]" : "[FAIL]"} "${tc.q}" -> ${items.length} items | Rp${res.totalPriceRp.toLocaleString("id-ID")} | Coherence ${res.telemetry.coherenceScore}%${errs.length ? " | ERRORS: " + errs.join(", ") : ""}`
  );
  for (const it of items) {
    const p = compat.classifyGarmentProfile(it);
    console.log(
      `         [${it.category.padEnd(11)}|${p.layerRole.padEnd(14)}|F=${p.formality}|${(p.honestColor.canonical || "-").padEnd(14)}] ${it.brand} — ${it.name.slice(0, 56)}`
    );
  }
}

console.log("\n=========================================================================");
const allPassed = p1Fail === 0 && p2Fail === 0 && p3Fail === 0;
console.log(
  `SUMMARY: Part 1 (1,000 SKUs): ${p1Pass}/1000 | Part 2 (60 Studio): ${p2Pass}/60 | Part 3 (12 RAG Sets): ${p3Pass}/12`
);
console.log(`OVERALL VERDICT: ${allPassed ? "100% PASS — ZERO SET MISMATCHES ACROSS ALL 1,000 SKUs!" : "NEEDS FIX"}`);
console.log("=========================================================================");

if (!allPassed) process.exit(1);
