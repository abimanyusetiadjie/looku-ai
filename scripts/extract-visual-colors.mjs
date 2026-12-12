#!/usr/bin/env node
/**
 * Look.u P1 — Offline Pixel-Level Visual Color & Pattern Extractor (`scripts/extract-visual-colors.mjs`)
 * ======================================================================================================
 * Analyzes ALL 1,000 real Amazon product thumbnail images in `data/rag-catalog.json` using `sharp`:
 *   1. Downloads each product image (with local cache & retry) and resizes to 96x96 RGB.
 *   2. Removes studio white/light-gray background via border-flood + luminance threshold.
 *   3. Filters likely human skin-tone pixels (when model skin is visible alongside garment) unless the entire garment is tan/beige.
 *   4. Computes dominant & secondary garment color clusters in HSV + Lab-inspired perceptual buckets,
 *      mapping every SKU to exact canonical fashion colors (`Burgundy / Red`, `Black`, `White / Ivory`,
 *      `Navy`, `Blue / Denim`, `Olive / Green`, `Beige / Sand`, `Brown / Earth`, `Charcoal / Gray`,
 *      `Rose / Pink`, `Terracotta / Orange`, `Mustard / Gold`, `Plum / Lavender`).
 *   5. Computes spatial color variance (`isPatterned`) for P2 pattern-clash prevention.
 *   6. Writes compact `data/rag-visual-colors.json` (never mutates raw `data/rag-catalog.json`).
 */

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const CATALOG_PATH = path.join(ROOT, "data", "rag-catalog.json");
const OUT_PATH = path.join(ROOT, "data", "rag-visual-colors.json");
const CONCURRENCY = 20;

function rgbToHsv(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  const v = max;
  return { h, s, v };
}

function rgbToHex(r, g, b) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

/**
 * Classifies a single garment RGB pixel into one of Look.u's 13 canonical fashion colors.
 */
function classifyPixelCanonical(r, g, b) {
  const { h, s, v } = rgbToHsv(r, g, b);

  // 1. Very dark achromatic -> Black
  if (v < 0.17 || (v < 0.23 && s < 0.24)) {
    return "Black";
  }

  // 2. Very bright & low saturation -> White / Ivory
  if (v > 0.84 && s < 0.12) {
    return "White / Ivory";
  }

  // 3. Low-saturation mid-tones -> Charcoal / Gray vs Beige / Sand
  if (s < 0.14) {
    if (v >= 0.68 && h >= 18 && h <= 58 && s >= 0.06) return "Beige / Sand";
    return "Charcoal / Gray";
  }

  // 4. Chromatic hues (calibrated carefully for fashion photography lighting!)
  // Red / Burgundy / Maroon / Crimson (hue wraps around 0/360)
  if (h >= 342 || h < 12) {
    // Light desaturated pastel pink vs true red/burgundy
    if (v > 0.72 && s < 0.48) return "Rose / Pink";
    if (s < 0.26 && v < 0.42) return "Brown / Earth";
    return "Burgundy / Red";
  }

  // Orange / Terracotta / Rust / Coral / Brown / Beige (12..46)
  if (h >= 12 && h < 46) {
    // Deep dark warm orange/red-brown -> Brown / Earth
    if (v < 0.46) return "Brown / Earth";
    if (h < 22 && s >= 0.56 && v >= 0.46) return "Terracotta / Orange";
    if (h >= 22 && h < 36 && s >= 0.54 && v >= 0.58) return "Terracotta / Orange";
    // Soft light tan / camel / sand / khaki / beige
    if (v >= 0.56 && s < 0.44) return "Beige / Sand";
    if (h < 32 && s >= 0.30 && v < 0.68) return "Brown / Earth";
    return v >= 0.62 ? "Beige / Sand" : "Brown / Earth";
  }

  // Yellow / Mustard / Gold / Khaki (46..72)
  if (h >= 46 && h < 72) {
    if (v < 0.45) return "Olive / Green";
    if (s < 0.34) return "Beige / Sand";
    return "Mustard / Gold";
  }

  // Green / Olive / Sage / Emerald / Teal (72..172)
  if (h >= 72 && h < 172) {
    if (s < 0.20 && v < 0.45) return "Charcoal / Gray";
    return "Olive / Green";
  }

  // Cyan / Blue / Denim / Navy (172..255)
  if (h >= 172 && h < 255) {
    if (v < 0.40 && h >= 200) return "Navy";
    if (v < 0.30) return "Navy";
    if (s < 0.22 && v < 0.55) return "Charcoal / Gray";
    return "Blue / Denim";
  }

  // Purple / Violet / Plum / Lavender (255..310)
  if (h >= 255 && h < 310) {
    if (v < 0.26 && s < 0.35) return "Black";
    return "Plum / Lavender";
  }

  // Magenta / Pink / Rose / Dusty Rose (310..342)
  if (v < 0.42 && s > 0.38) return "Burgundy / Red";
  return "Rose / Pink";
}

function isLikelySkinTone(r, g, b) {
  // Standard YCbCr skin-tone detector (conservative so tan/camel fabric isn't over-removed)
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  return y > 85 && y < 235 && cb >= 80 && cb <= 122 && cr >= 136 && cr <= 168;
}

async function fetchImageBuffer(url, attempt = 1) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    // Use faster Amazon _AC_UL320_ thumbnail when possible (same exact image, 10x smaller & faster!)
    const fastUrl = url.replace(/_AC_UL\d+_/i, "_AC_UL320_").replace(/_AC_UX\d+_/i, "_AC_UX320_");
    const res = await fetch(fastUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) LookU-VisualIndex/1.0",
        Accept: "image/jpeg,image/png,image/webp,image/*;q=0.8",
      },
    });
    if (!res.ok) {
      if (fastUrl !== url && attempt === 1) return fetchImageBuffer(url, 2);
      return null;
    }
    const arr = await res.arrayBuffer();
    return Buffer.from(arr);
  } catch {
    if (attempt < 2) return fetchImageBuffer(url, attempt + 1);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function analyzeGarmentImage(sku) {
  const buf = await fetchImageBuffer(sku.imageUrl);
  if (!buf) return null;

  try {
    const size = 96;
    const { data, info } = await sharp(buf)
      .resize(size, size, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const w = info.width;
    const h = info.height;

    // 1. Estimate corner/border background RGB (most Amazon images have pure white or light studio gray bg)
    let bgR = 0, bgG = 0, bgB = 0, bgN = 0;
    for (let x = 0; x < w; x++) {
      for (const y of [0, 1, h - 2, h - 1]) {
        const idx = (y * w + x) * 3;
        bgR += data[idx];
        bgG += data[idx + 1];
        bgB += data[idx + 2];
        bgN++;
      }
    }
    bgR /= bgN;
    bgG /= bgN;
    bgB /= bgN;
    const bgIsLightStudio = bgR > 225 && bgG > 225 && bgB > 225;

    // 2. Flood-fill from borders to mark exact exterior background pixels (so white garments inside stay intact!)
    const isBg = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let qHead = 0;
    let qTail = 0;

    const closeToBg = (idx3) => {
      const r = data[idx3], g = data[idx3 + 1], b = data[idx3 + 2];
      const dr = Math.abs(r - bgR), dg = Math.abs(g - bgG), db = Math.abs(b - bgB);
      if (bgIsLightStudio) {
        return r > 236 && g > 236 && b > 236 && Math.max(dr, dg, db) < 28;
      }
      return dr + dg + db < 36;
    };

    const enqueue = (x, y) => {
      const pos = y * w + x;
      if (isBg[pos]) return;
      if (closeToBg(pos * 3)) {
        isBg[pos] = 1;
        queue[qTail++] = pos;
      }
    };

    for (let x = 0; x < w; x++) {
      enqueue(x, 0);
      enqueue(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      enqueue(0, y);
      enqueue(w - 1, y);
    }

    while (qHead < qTail) {
      const pos = queue[qHead++];
      const x = pos % w;
      const y = (pos - x) / w;
      if (x > 0) enqueue(x - 1, y);
      if (x + 1 < w) enqueue(x + 1, y);
      if (y > 0) enqueue(x, y - 1);
      if (y + 1 < h) enqueue(x, y + 1);
    }

    // 3. Collect foreground garment pixels (weighted higher toward center where garment sits; exclude head/face top 12% for human model tops)
    const isTopOrOuter = sku.category === "atasan" || sku.category === "outer_hijab";
    const yStart = isTopOrOuter ? Math.floor(h * 0.14) : Math.floor(h * 0.08);
    const yEnd = Math.floor(h * 0.92);
    const xStart = Math.floor(w * 0.10);
    const xEnd = Math.floor(w * 0.90);

    const bucketStats = new Map();
    const bucketStatsNoSkin = new Map();
    let totalWeight = 0;
    let totalWeightNoSkin = 0;

    // For pattern detection: compute local pixel color transitions inside foreground
    let fgTransitions = 0;
    let fgPairs = 0;

    const addToBucket = (map, label, r, g, b, weight) => {
      let entry = map.get(label);
      if (!entry) {
        entry = { weight: 0, sumR: 0, sumG: 0, sumB: 0, sumS: 0, sumV: 0 };
        map.set(label, entry);
      }
      const { s, v } = rgbToHsv(r, g, b);
      entry.weight += weight;
      entry.sumR += r * weight;
      entry.sumG += g * weight;
      entry.sumB += b * weight;
      entry.sumS += s * weight;
      entry.sumV += v * weight;
    };

    for (let y = yStart; y < yEnd; y++) {
      for (let x = xStart; x < xEnd; x++) {
        const pos = y * w + x;
        if (isBg[pos]) continue;
        const idx = pos * 3;
        const r = data[idx], g = data[idx + 1], b = data[idx + 2];

        // Skip stray interior white studio gaps (e.g. between legs/sleeves) if pure white on non-white-titled item?
        // Actually flood-fill already handles outer bg; only skip pure #FEFEFE-#FFFFFF pixels with 0 saturation if tiny, keep genuine off-white garments!
        const cx = (x - w / 2) / (w / 2);
        const cy = (y - h / 2) / (h / 2);
        const centerWeight = Math.max(0.35, 1.25 - 0.55 * (cx * cx + cy * cy));
        const label = classifyPixelCanonical(r, g, b);

        addToBucket(bucketStats, label, r, g, b, centerWeight);
        totalWeight += centerWeight;

        const skin = isLikelySkinTone(r, g, b);
        if (!skin) {
          addToBucket(bucketStatsNoSkin, label, r, g, b, centerWeight);
          totalWeightNoSkin += centerWeight;
        }

        // Measure local visual color texture / pattern transitions (step 2px)
        if (x + 2 < xEnd && !isBg[pos + 2]) {
          const idx2 = (pos + 2) * 3;
          const diff =
            Math.abs(r - data[idx2]) +
            Math.abs(g - data[idx2 + 1]) +
            Math.abs(b - data[idx2 + 2]);
          fgPairs++;
          if (diff > 68) fgTransitions++;
        }
      }
    }

    if (totalWeight < 10) return null;

    // Decide whether to use skin-filtered stats:
    // If removing skin leaves >= 58% of foreground pixels, it's a model wearing clothing -> use skin-filtered stats!
    // Otherwise the garment itself is tan/beige/camel/peach -> keep full foreground stats!
    const useNoSkin = totalWeightNoSkin >= totalWeight * 0.58;
    const activeMap = useNoSkin ? bucketStatsNoSkin : bucketStats;
    const activeTotal = useNoSkin ? totalWeightNoSkin : totalWeight;

    // Sort buckets by weight; also gently discount residual interior pure-white background gaps when a strong chromatic garment exists (>30%)
    const entries = Array.from(activeMap.entries()).map(([canonical, st]) => ({
      canonical,
      ratio: st.weight / activeTotal,
      r: st.sumR / st.weight,
      g: st.sumG / st.weight,
      b: st.sumB / st.weight,
      s: st.sumS / st.weight,
      v: st.sumV / st.weight,
    }));
    entries.sort((a, b) => b.ratio - a.ratio);

    // If #1 is "White / Ivory" due to interior background gaps between legs/arms, while a vibrant non-white garment covers >= 28%,
    // check whether title says white/ivory/cream; if NOT white-titled and #2 is chromatic/dark >= 28%, promote #2!
    const titleSaysWhite = /\b(white|ivory|cream|off[- ]?white|ecru|snow|alabaster)\b/i.test(sku.name || "");
    let primary = entries[0];
    let secondary = entries[1] || null;

    if (
      primary.canonical === "White / Ivory" &&
      !titleSaysWhite &&
      secondary &&
      secondary.ratio >= 0.26 &&
      primary.v > 0.94 &&
      primary.s < 0.04
    ) {
      // Interior pure-white studio gap behind garment!
      primary = secondary;
      secondary = entries[2] || null;
    }

    // Special check for vivid red/burgundy/pink/yellow/green accents on dark/white backgrounds:
    // If primary is White/Gray/Black ONLY because of studio shadow/background AND chromatic color is >= 32%
    if (
      (primary.canonical === "Charcoal / Gray" || primary.canonical === "White / Ivory") &&
      secondary &&
      !["White / Ivory", "Charcoal / Gray", "Black"].includes(secondary.canonical) &&
      secondary.ratio >= 0.30 &&
      primary.ratio < 0.48
    ) {
      const tmp = primary;
      primary = secondary;
      secondary = tmp;
    }

    const transitionRate = fgPairs > 20 ? fgTransitions / fgPairs : 0;
    const chromaticMajorColors = entries.filter(
      (e) => e.ratio >= 0.14 && !["White / Ivory", "Black", "Charcoal / Gray"].includes(e.canonical)
    ).length;
    const titlePatterned =
      /\b(plaid|striped|stripes|floral|leopard|snake\s*print|polka\s*dot|camo|camouflage|houndstooth|paisley|tie[- ]?dye|color\s*block|cheetah|zebra|tropical|hawaiian|printed|graphic|argyle|gingham|checkered|allover\s*print|pattern\s+printed)\b/i.test(
        sku.name || ""
      );
    const visualPatterned =
      sku.category !== "sepatu" &&
      sku.category !== "aksesoris" &&
      ((transitionRate > 0.38 && entries.filter((e) => e.ratio >= 0.14).length >= 3) ||
        chromaticMajorColors >= 3);
    const isPatterned = titlePatterned || visualPatterned;

    return {
      c: primary.canonical,
      h: rgbToHex(primary.r, primary.g, primary.b),
      r: Number(primary.ratio.toFixed(3)),
      ...(secondary && secondary.ratio >= 0.18 ? { s: secondary.canonical } : {}),
      ...(isPatterned ? { p: 1 } : {}),
    };
  } catch {
    return null;
  }
}

async function main() {
  const t0 = Date.now();
  const skus = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));
  console.log(`Extracting pixel-level visual colors for ${skus.length} real Amazon SKUs (concurrency=${CONCURRENCY})...`);

  const results = {};
  let done = 0;
  let ok = 0;
  let failed = 0;

  let cursor = 0;
  async function worker() {
    while (cursor < skus.length) {
      const idx = cursor++;
      const sku = skus[idx];
      const info = await analyzeGarmentImage(sku);
      if (info) {
        results[sku.id] = info;
        ok++;
      } else {
        failed++;
      }
      done++;
      if (done % 100 === 0 || done === skus.length) {
        const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
        console.log(`  Progress: ${done}/${skus.length} (ok=${ok}, failed=${failed}, ${elapsed}s)`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  // Compute distribution stats
  const byColor = {};
  let patternedCount = 0;
  for (const val of Object.values(results)) {
    byColor[val.c] = (byColor[val.c] || 0) + 1;
    if (val.p) patternedCount++;
  }

  const output = {
    version: "1.0.0",
    generatedAt: new Date().toISOString(),
    totalCatalog: skus.length,
    extractedCount: ok,
    failedCount: failed,
    patternedCount,
    distribution: byColor,
    colors: results,
  };

  fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2), "utf8");
  console.log("\n=== Visual Color Extraction Complete ===");
  console.log(`Saved: ${OUT_PATH}`);
  console.log(`Extracted: ${ok}/${skus.length} (failed=${failed}, patterned=${patternedCount})`);
  console.log("Color Distribution:", byColor);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
