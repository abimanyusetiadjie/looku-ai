/**
 * Promote 100% Visually Audited Zero-Human Packshots (`scripts/promote-verified-packshots.mjs`)
 *
 * Applies the exact manual visual audit decisions across all 16 contact sheets (964 tiles),
 * purges all legacy on-model WebP files from `public/catalog-id/`, promotes ONLY verified
 * zero-human product packshots, cleans staging temp folders, and writes `data/indonesian-brands-raw.json`.
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const KEPT_JSON = path.join(ROOT, "data", "packshot-local-kept.json");
const OUT_IMG_DIR = path.join(ROOT, "public", "catalog-id");
const STAGING_IMG_DIR = path.join(ROOT, "public", "catalog-id-staging");
const OUT_RAW_JSON = path.join(ROOT, "data", "indonesian-brands-raw.json");

// Visually audited rejects across sheets 1-16:
// - Infographic text cards, promo banners, multi-item collages, non-outfit junk, clogs, shorts
const REJECT_AUDIT_IDS = new Set([
  // Infographic / promo / collage / junk
  7, 21, 34, 66, 76, 84, 87, 92, 216, 252, 434, 456, 460, 463, 465, 466, 496,
  506, 509, 512, 515, 518, 521, 527, 528, 556, 562, 568, 574, 592, 600, 887,
  935, 942, 943, 948,
  // Short pants (keep full-length versatile bottoms only)
  5, 15, 31, 41, 50, 58, 65, 71, 77, 200, 204, 213, 219, 229, 233,
]);

// Category corrections spotted during visual audit
const FIX_TO_MEN_SHIRT = new Set([9, 17]);
const FIX_TO_UNISEX_CREWNECK = new Set([951, 954]);

// Women's flats, heels, mules, and handbags in Hush Puppies / Obermain that were tagged unisex
const FIX_TO_WOMEN_ONLY = new Set([
  762, 770, 774, 781, 793, 795, 799, 801, 805, 811, 817, 820, 822, 831, 838,
  843, 848, 852, 853, 858, 859, 861, 864, 867, 870, 873, 874, 876, 877, 879,
  880, 882, 883, 885, 886,
]);

// Short-sleeve tees, polos, sleeveless vests, and mini skirts -> strictly hijabFriendly = false
const FIX_NOT_HIJAB_FRIENDLY = new Set([
  261, 262, 265, 267, 269, 270, 275, 282, 293, 304, 353, 359, 383, 384, 393,
  394, 400, 404, 405, 410, 411, 413, 415, 417, 436, 437,
]);

const kept = JSON.parse(fs.readFileSync(KEPT_JSON, "utf8"));
const promoted = [];

// Wipe legacy on-model images from public/catalog-id/
fs.mkdirSync(OUT_IMG_DIR, { recursive: true });
for (const f of fs.readdirSync(OUT_IMG_DIR)) {
  if (f.endsWith(".webp")) fs.unlinkSync(path.join(OUT_IMG_DIR, f));
}

for (const it of kept) {
  const aid = it.auditId;
  if (REJECT_AUDIT_IDS.has(aid)) continue;
  if (!fs.existsSync(it.stagingFile)) continue;

  const item = { ...it };
  if (FIX_TO_MEN_SHIRT.has(aid)) {
    item.category = "atasan";
    item.subCategory = "shirt";
    item.gender = "pria";
    item.hijabFriendly = false;
  }
  if (FIX_TO_UNISEX_CREWNECK.has(aid)) {
    item.category = "outer_hijab";
    item.subCategory = "knit_outer";
    item.gender = "unisex";
    item.hijabFriendly = true;
  }
  if (FIX_TO_WOMEN_ONLY.has(aid)) {
    item.gender = "wanita";
    item.hijabFriendly = true;
  }
  if (FIX_NOT_HIJAB_FRIENDLY.has(aid)) {
    item.hijabFriendly = false;
  }

  // Copy verified zero-human WebP into public/catalog-id/
  const dest = path.join(OUT_IMG_DIR, item.fileName);
  fs.copyFileSync(item.stagingFile, dest);

  delete item.stagingFile;
  delete item.fileName;
  delete item.auditId;
  promoted.push(item);
}

promoted.sort((a, b) => a.sourceId.localeCompare(b.sourceId));
fs.writeFileSync(OUT_RAW_JSON, JSON.stringify(promoted, null, 2), "utf8");

// Clean up temporary staging files & directories so repo stays spotless
fs.rmSync(STAGING_IMG_DIR, { recursive: true, force: true });
for (const tmp of [
  "packshot-staging.json",
  "packshot-opencv-report.json",
  "packshot-local-kept.json",
  "packshot-vision-cache.json",
]) {
  const p = path.join(ROOT, "data", tmp);
  if (fs.existsSync(p)) fs.unlinkSync(p);
}

const byCat = {};
const byGen = {};
const byBrand = {};
let hijabCount = 0;
let hijabScarves = 0;
for (const x of promoted) {
  byCat[x.category] = (byCat[x.category] || 0) + 1;
  byGen[x.gender] = (byGen[x.gender] || 0) + 1;
  byBrand[x.brand] = (byBrand[x.brand] || 0) + 1;
  if (x.hijabFriendly) hijabCount++;
  if (x.subCategory === "hijab") hijabScarves++;
}
console.log(`✅ PROMOTED ${promoted.length} VERIFIED ZERO-HUMAN PACKSHOTS across ${Object.keys(byBrand).length} Official Indonesian Brands!`);
console.log("   Kategori:", byCat);
console.log("   Gender  :", byGen);
console.log("   Hijab-friendly SKUs:", hijabCount, "| Floating Draped Scarves:", hijabScarves);
console.log("   Brands  :", Object.keys(byBrand).join(", "));
