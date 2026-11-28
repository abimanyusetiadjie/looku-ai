/**
 * Stage 2B Strict Zero-Human Vision Auditor (`scripts/verify-zero-human.mjs`)
 *
 * 1. Reads `data/packshot-staging.json` & `data/packshot-opencv-report.json`
 * 2. Tiles ALL surviving candidate images into 4x4 numbered contact sheets (16 tiles/sheet)
 * 3. Sends EVERY sheet to Gemini 2.5 Flash Vision with an ultra-strict Zero-Human prompt
 *    (rejects ANY face, head, neck, hands, arms, legs, ankles, feet, mannequin head,
 *     size chart, promo poster, collage, or box)
 * 4. Promotes ONLY verified 100% standalone product packshots to:
 *      - `public/catalog-id/*.webp` (wiping all legacy on-model files!)
 *      - `data/indonesian-brands-raw.json`
 * 5. Generates 4 final visual inspection sheets across all categories for human review.
 */

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const STAGING_JSON = path.join(ROOT, "data", "packshot-staging.json");
const OPENCV_JSON = path.join(ROOT, "data", "packshot-opencv-report.json");
const CACHE_JSON = path.join(ROOT, "data", "packshot-vision-cache.json");
const OUT_IMG_DIR = path.join(ROOT, "public", "catalog-id");
const OUT_RAW_JSON = path.join(ROOT, "data", "indonesian-brands-raw.json");
const AUDIT_DIR = "C:/Users/abima/.gemini/antigravity/brain/3db5677e-d66d-4fed-b5b7-23f4a1d4a07a/scratch";

function loadApiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();
  const envPath = path.join(ROOT, ".env.local");
  if (fs.existsSync(envPath)) {
    const raw = fs.readFileSync(envPath, "utf8");
    const m = raw.match(/^GEMINI_API_KEY\s*=\s*(.+)$/m);
    if (m) return m[1].trim().replace(/^["']|["']$/g, "");
  }
  throw new Error("GEMINI_API_KEY not found in environment or .env.local");
}

const API_KEY = loadApiKey();

const STRICT_VISION_PROMPT = `You are an ULTRA-STRICT fashion e-commerce QA auditor filtering a 4x4 grid of numbered product tiles (1 to N).

Your mission: KEEP ONLY 100% PURE STANDALONE PRODUCT-ONLY PACKSHOTS (ZERO HUMAN PARTS!).

MARK "keep" ONLY IF the tile shows:
- Standalone flat-lay clothing (shirt, t-shirt, blouse, dress, pants, skirt, jacket, cardigan, hoodie, vest) with ZERO human body parts
- Invisible ghost-mannequin clothing (clean floating garment showing ONLY the fabric/collar/hem) with ZERO human skin, ZERO neck, ZERO head, ZERO hands, ZERO legs
- Standalone folded or floating draped hijab/scarf with ZERO human head/face/neck/ears/shoulders
- Standalone shoes/sandals/heels/loafers with ZERO human feet, legs, ankles, or socks
- Standalone bag/backpack/tote/sling with ZERO human hands, arms, shoulders, or body holding it

MARK "reject" IMMEDIATELY IF ANY OF THESE APPEAR (EVEN SLIGHTLY OR CROPPED!):
1. ANY human body part whatsoever: face, head, hair, chin, neck, shoulders, chest skin, hands/fingers (including hands near pockets!), arms, wrists, waist, legs, knees, ankles, or feet wearing shoes/sandals!
2. A visible model wearing the clothing, hijab, shoes, or holding the bag (even headless/cropped waist-down or torso-only models!).
3. A visible plastic/wood mannequin head or mannequin limbs.
4. Size charts, measurement tables, infographic/text-heavy promo banners, multi-item promo collages, or gift boxes.
5. Non-outfit junk items (keychains, wallets, cardholders, stickers, notebooks, socks, underwear, brooches, umbrellas, patches).

When in doubt about whether there is a human neck, hand, leg, or ankle, REJECT IT! Zero false positives allowed.

Return ONLY valid JSON with this exact structure:
{"keep": [1, 2, 5], "reject": [3, 4, 6]}`;

async function buildContactSheet(batch) {
  const COLS = 4;
  const ROWS = Math.ceil(batch.length / COLS);
  const TILE_W = 240;
  const TILE_H = 300;
  const GAP = 10;
  const W = COLS * TILE_W + (COLS + 1) * GAP;
  const H = ROWS * TILE_H + (ROWS + 1) * GAP;

  const composites = [];
  for (let i = 0; i < batch.length; i++) {
    const it = batch[i];
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const left = GAP + col * (TILE_W + GAP);
    const top = GAP + row * (TILE_H + GAP);

    const tileBuf = await sharp(it.stagingFile)
      .resize(TILE_W, TILE_H, { fit: "contain", background: { r: 248, g: 248, b: 248, alpha: 1 } })
      .jpeg({ quality: 82 })
      .toBuffer();

    const num = i + 1;
    const badgeSvg = `<svg width="46" height="32" xmlns="http://www.w3.org/2000/svg">
      <rect width="46" height="32" rx="6" fill="#FFD400" stroke="#000000" stroke-width="2"/>
      <text x="23" y="23" text-anchor="middle" fill="#000000" font-size="18" font-family="sans-serif" font-weight="900">${num}</text>
    </svg>`;

    composites.push({ input: tileBuf, left, top });
    composites.push({ input: Buffer.from(badgeSvg), left: left + 6, top: top + 6 });
  }

  return await sharp({
    create: { width: W, height: H, channels: 3, background: { r: 30, g: 30, b: 30 } },
  })
    .composite(composites)
    .jpeg({ quality: 84 })
    .toBuffer();
}

async function auditSheetWithGemini(jpegBuf, count, sheetIdx) {
  const b64 = jpegBuf.toString("base64");
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`;

  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 45000);
      const res = await fetch(url, {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: `${STRICT_VISION_PROMPT}\n\nThis grid has exactly ${count} numbered tiles (1 through ${count}). Classify EVERY number from 1 to ${count}.` },
                { inlineData: { mimeType: "image/jpeg", data: b64 } },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.0,
            responseMimeType: "application/json",
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
      });
      clearTimeout(t);

      if (res.status === 429 || res.status === 503 || res.status >= 500) {
        const waitMs = Math.min(25000, 2500 * attempt);
        console.warn(`  [Sheet ${sheetIdx}] HTTP ${res.status}, retrying in ${waitMs}ms...`);
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`HTTP ${res.status}: ${errText.slice(0, 200)}`);
      }

      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
      const parsed = JSON.parse(rawText);
      const keepSet = new Set(
        (Array.isArray(parsed.keep) ? parsed.keep : []).map(Number).filter((n) => n >= 1 && n <= count)
      );
      const rejectSet = new Set(
        (Array.isArray(parsed.reject) ? parsed.reject : []).map(Number).filter((n) => n >= 1 && n <= count)
      );
      // Conservative: only keep numbers explicitly in keep AND NOT in reject!
      const finalKeep = [...keepSet].filter((n) => !rejectSet.has(n));
      return { ok: true, keep: finalKeep };
    } catch (e) {
      if (attempt === 5) {
        console.error(`  [Sheet ${sheetIdx}] FAILED after 5 attempts:`, e.message);
        return { ok: false, keep: [] };
      }
      await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
  }
  return { ok: false, keep: [] };
}

async function renderFinalAuditSheet(items, outFile, title) {
  const sample = items.slice(0, 24);
  if (sample.length === 0) return;
  const COLS = 6;
  const ROWS = Math.ceil(sample.length / COLS);
  const TW = 180;
  const TH = 225;
  const GAP = 8;
  const HEADER = 44;
  const W = COLS * TW + (COLS + 1) * GAP;
  const H = HEADER + ROWS * TH + (ROWS + 1) * GAP;
  const composites = [];
  const headerSvg = `<svg width="${W}" height="${HEADER}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${HEADER}" fill="#181A18"/>
    <text x="16" y="28" fill="#FFFFFF" font-size="16" font-family="sans-serif" font-weight="bold">${title.replace(/&/g, "&amp;")}</text>
  </svg>`;
  composites.push({ input: Buffer.from(headerSvg), left: 0, top: 0 });

  for (let i = 0; i < sample.length; i++) {
    const it = sample[i];
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const left = GAP + col * (TW + GAP);
    const top = HEADER + GAP + row * (TH + GAP);
    const imgPath = path.join(OUT_IMG_DIR, path.basename(it.imageUrl));
    if (!fs.existsSync(imgPath)) continue;
    const tile = await sharp(imgPath)
      .resize(TW, TH - 24, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .png()
      .toBuffer();
    const capSvg = `<svg width="${TW}" height="24" xmlns="http://www.w3.org/2000/svg">
      <rect width="${TW}" height="24" fill="#F2EFEA"/>
      <text x="6" y="16" fill="#181A18" font-size="10" font-family="monospace">${it.brand.slice(0, 12)} · ${it.gender}</text>
    </svg>`;
    composites.push({ input: tile, left, top });
    composites.push({ input: Buffer.from(capSvg), left, top: top + TH - 24 });
  }
  await sharp({ create: { width: W, height: H, channels: 4, background: { r: 230, g: 226, b: 220, alpha: 1 } } })
    .composite(composites)
    .png()
    .toFile(outFile);
}

async function main() {
  const staged = JSON.parse(fs.readFileSync(STAGING_JSON, "utf8"));
  const opencv = fs.existsSync(OPENCV_JSON) ? JSON.parse(fs.readFileSync(OPENCV_JSON, "utf8")) : { rejected: {} };
  const cvRejected = opencv.rejected || {};

  const afterCv = staged.filter((it) => !cvRejected[it.fileName]);
  console.log(`Stage 2B Gemini Vision Audit: ${afterCv.length} candidates (OpenCV pre-rejected ${staged.length - afterCv.length})`);

  let cache = {};
  if (fs.existsSync(CACHE_JSON)) {
    try {
      cache = JSON.parse(fs.readFileSync(CACHE_JSON, "utf8"));
    } catch {}
  }

  const needAudit = afterCv.filter((it) => cache[it.fileName] === undefined);
  console.log(`  Cached decisions: ${afterCv.length - needAudit.length} | Remaining to audit: ${needAudit.length}`);

  const BATCH_SIZE = 16;
  const sheets = [];
  for (let i = 0; i < needAudit.length; i += BATCH_SIZE) {
    sheets.push(needAudit.slice(i, i + BATCH_SIZE));
  }

  let sheetCursor = 0;
  let completedSheets = 0;
  const CONCURRENCY = 3;

  async function worker() {
    while (sheetCursor < sheets.length) {
      const sIdx = sheetCursor++;
      const batch = sheets[sIdx];
      const jpegBuf = await buildContactSheet(batch);
      const res = await auditSheetWithGemini(jpegBuf, batch.length, sIdx + 1);
      if (res.ok) {
        const keepSet = new Set(res.keep);
        for (let i = 0; i < batch.length; i++) {
          cache[batch[i].fileName] = keepSet.has(i + 1) ? "keep" : "reject";
        }
        fs.writeFileSync(CACHE_JSON, JSON.stringify(cache, null, 2), "utf8");
      }
      completedSheets++;
      const keptSoFar = Object.values(cache).filter((v) => v === "keep").length;
      if (completedSheets % 5 === 0 || completedSheets === sheets.length) {
        console.log(`  ✔ Audited ${completedSheets}/${sheets.length} sheets | verified KEEP so far: ${keptSoFar}`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  const verified = afterCv.filter((it) => cache[it.fileName] === "keep");
  console.log(`\n✅ VISION VERIFICATION COMPLETE: ${verified.length}/${staged.length} passed 100% Zero-Human check!`);

  if (verified.length < 250) {
    throw new Error(`Too few verified items (${verified.length}); aborting promotion to protect existing catalog!`);
  }

  // Promote verified packshots to public/catalog-id/ (wiping old on-model WebPs cleanly!)
  fs.mkdirSync(OUT_IMG_DIR, { recursive: true });
  for (const f of fs.readdirSync(OUT_IMG_DIR)) {
    if (f.endsWith(".webp")) fs.unlinkSync(path.join(OUT_IMG_DIR, f));
  }

  const promoted = [];
  for (const it of verified) {
    const dest = path.join(OUT_IMG_DIR, it.fileName);
    fs.copyFileSync(it.stagingFile, dest);
    const { stagingFile, fileName, ...cleanItem } = it;
    promoted.push(cleanItem);
  }

  promoted.sort((a, b) => a.sourceId.localeCompare(b.sourceId));
  fs.writeFileSync(OUT_RAW_JSON, JSON.stringify(promoted, null, 2), "utf8");

  // Print thorough breakdown by category, gender, hijab, brand
  const byCat = {};
  const byGen = {};
  const byBrand = {};
  const byBucket = {};
  for (const it of promoted) {
    byCat[it.category] = (byCat[it.category] || 0) + 1;
    byGen[it.gender] = (byGen[it.gender] || 0) + 1;
    byBrand[it.brand] = (byBrand[it.brand] || 0) + 1;
    const bk = `${it.gender}:${it.category}${it.hijabFriendly ? ":hijab" : ""}`;
    byBucket[bk] = (byBucket[bk] || 0) + 1;
  }
  console.log("   Kategori:", byCat);
  console.log("   Gender  :", byGen);
  console.log("   Brands  :", Object.keys(byBrand).length, byBrand);
  console.log("   Buckets :", byBucket);

  // Render 4 final stratified visual audit sheets for manual inspection!
  fs.mkdirSync(AUDIT_DIR, { recursive: true });
  const shuffleSample = (arr) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  await renderFinalAuditSheet(
    shuffleSample(promoted.filter((x) => x.category === "atasan")),
    path.join(AUDIT_DIR, "final_audit_tops.png"),
    `FINAL VERIFIED PACKSHOTS — ATASAN (24 random of ${byCat.atasan || 0})`
  );
  await renderFinalAuditSheet(
    shuffleSample(promoted.filter((x) => x.category === "bawahan")),
    path.join(AUDIT_DIR, "final_audit_bottoms.png"),
    `FINAL VERIFIED PACKSHOTS — BAWAHAN (24 random of ${byCat.bawahan || 0})`
  );
  await renderFinalAuditSheet(
    shuffleSample(promoted.filter((x) => x.category === "outer_hijab")),
    path.join(AUDIT_DIR, "final_audit_outer_hijab.png"),
    `FINAL VERIFIED PACKSHOTS — OUTER & HIJAB (24 random of ${byCat.outer_hijab || 0})`
  );
  await renderFinalAuditSheet(
    shuffleSample(promoted.filter((x) => x.category === "sepatu" || x.category === "aksesoris")),
    path.join(AUDIT_DIR, "final_audit_shoes_bags.png"),
    `FINAL VERIFIED PACKSHOTS — SEPATU & TAS (24 random of ${(byCat.sepatu || 0) + (byCat.aksesoris || 0)})`
  );
  console.log("📸 Wrote 4 final visual audit sheets to", AUDIT_DIR);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
