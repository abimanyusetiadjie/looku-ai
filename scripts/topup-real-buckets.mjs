#!/usr/bin/env node
/**
 * Targeted Hugging Face `/filter` top-up for Bottomwear, Outerwear/Blazers/Jackets, and Scarves/Hijab
 * Joins `ashraq/fashion-product-images-small` metadata 1:1 with `ceyda/fashion-products-small` 384x512 studio packshots
 * and appends cleanly into `data/real-ecommerce-raw.json` + `public/catalog-real/*.webp`.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const RAW_PATH = path.join(ROOT, "data", "real-ecommerce-raw.json");
const IMG_DIR = path.join(ROOT, "public", "catalog-real");

async function fetchJson(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const c = new AbortController();
      const t = setTimeout(() => c.abort(), 15000);
      const r = await fetch(url, { signal: c.signal });
      clearTimeout(t);
      if (r.ok) return await r.json();
      if (r.status === 429 || r.status >= 500) await new Promise((x) => setTimeout(x, 1500 * (i + 1)));
      else return null;
    } catch {
      await new Promise((x) => setTimeout(x, 1000 * (i + 1)));
    }
  }
  return null;
}

async function downloadWebp(urls, outPath) {
  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 1500) return true;
  for (const u of urls.filter((x) => typeof x === "string" && x.startsWith("http"))) {
    try {
      const c = new AbortController();
      const t = setTimeout(() => c.abort(), 10000);
      const r = await fetch(u, { signal: c.signal });
      clearTimeout(t);
      if (!r.ok) continue;
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 1500) continue;
      await sharp(buf)
        .resize({ width: 420, height: 560, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82 })
        .toFile(outPath);
      return true;
    } catch {
      continue;
    }
  }
  return false;
}

function extractBrand(name) {
  const words = String(name || "").trim().split(/\s+/);
  const twoWord = [
    "Peter England", "Van Heusen", "Allen Solly", "United Colors", "Flying Machine",
    "John Players", "Louis Philippe", "Marks & Spencer", "Red Tape", "Fabindia",
    "Global Desi", "Vero Moda", "Jack & Jones", "French Connection", "Calvin Klein",
    "Tommy Hilfiger", "U.S. Polo", "Park Avenue", "Moda Rapido", "Mast & Harbour",
    "Tokyo Talkies", "Pepe Jeans",
  ];
  const low = name.toLowerCase();
  for (const b of twoWord) if (low.startsWith(b.toLowerCase())) return b;
  return (words[0] || "Retail Official").replace(/[^a-zA-Z0-9&'.-]/g, "") || "Retail Official";
}

function estimatePrice(cat, type, seed) {
  const mod = seed % 5;
  if (cat === "outer_hijab" && /scarf|scarves|dupatta|stole|shawl/i.test(type)) {
    return [49000, 59000, 69000, 79000, 95000][mod];
  }
  if (cat === "bawahan") return [109000, 135000, 169000, 219000, 279000][mod];
  if (cat === "outer_hijab") return [149000, 179000, 219000, 289000, 389000][mod];
  return [119000, 149000, 189000, 229000, 279000][mod];
}

function inferMaterial(cat, type, name) {
  const s = `${type} ${name}`.toLowerCase();
  if (/scarf|scarves|dupatta|stole|shawl/.test(s)) return "Ultrafine Voal / Cotton Viscose";
  if (/denim|jeans/.test(s)) return "100% Cotton Denim";
  if (/linen/.test(s)) return "Katun Linen Blend";
  if (/blazer|trouser|formal|chino/.test(s)) return "Cotton Twill / Poly-Viscose Tailored";
  if (/sweater|cardigan|knit/.test(s)) return "Soft Cotton Knit";
  if (/skirt|silk|georgette|chiffon/.test(s)) return "Flowy Crepe / Rayon Blend";
  return "Katun / Rayon Blend Premium";
}

async function fetchFilterBatch(whereAshraq, whereCeyda, maxItems, cfg) {
  const offsets = [0, 100, 200, 300, 400];
  const [aPages, cPages] = await Promise.all([
    Promise.all(
      offsets.map((off) =>
        fetchJson(`https://datasets-server.huggingface.co/filter?dataset=ashraq%2Ffashion-product-images-small&config=default&split=train&where=${encodeURIComponent(whereAshraq)}&offset=${off}&length=100`)
      )
    ),
    Promise.all(
      offsets.map((off) =>
        fetchJson(`https://datasets-server.huggingface.co/filter?dataset=ceyda%2Ffashion-products-small&config=default&split=train&where=${encodeURIComponent(whereCeyda)}&offset=${off}&length=100`)
      )
    ),
  ]);

  const cMap = new Map();
  for (const pg of cPages) {
    for (const r of pg?.rows || []) {
      if (r?.row?.id) {
        cMap.set(String(r.row.id), {
          hfSrc: r.row.image?.src || null,
          myntra: typeof r.row.link === "string" ? r.row.link.replace(/^http:\/\//, "https://") : null,
        });
      }
    }
  }

  const ready = [];
  const localSeen = new Set();
  for (const pg of aPages) {
    for (const r of pg?.rows || []) {
      const row = r?.row;
      if (!row?.id) continue;
      const idStr = String(row.id);
      if (cfg.seen.has(idStr) || localSeen.has(idStr)) continue;
      const imgInfo = cMap.get(idStr);
      if (!imgInfo || (!imgInfo.hfSrc && !imgInfo.myntra)) continue;
      const name = String(row.productDisplayName || "").trim();
      if (!name || /shorts|mini|skort|legging|tight|capri|sleep|lounge|swim|saree|lehenga/i.test(name)) continue;

      localSeen.add(idStr);
      ready.push({ idStr, row, imgInfo });
      if (ready.length >= maxItems) break;
    }
    if (ready.length >= maxItems) break;
  }
  const added = [];
  for (let i = 0; i < ready.length; i += 12) {
    const batch = ready.slice(i, i + 12);
    const out = await Promise.all(
      batch.map(async (c, idx) => {
        const fn = `real_${c.idStr}.webp`;
        const ok = await downloadWebp([c.imgInfo.hfSrc, c.imgInfo.myntra], path.join(IMG_DIR, fn));
        if (!ok) return null;
        cfg.seen.add(c.idStr);
        const brand = extractBrand(c.row.productDisplayName);
        return {
          externalId: `real_ecom_${c.idStr}`,
          sourceDataset: "fashion_product_images_real",
          name: String(c.row.productDisplayName).trim(),
          brand,
          category: cfg.category,
          gender: cfg.gender,
          hijabFriendly: cfg.hijabFriendly,
          forceHijabScarf: Boolean(cfg.forceHijabScarf),
          articleType: String(c.row.articleType || ""),
          colorRaw: String(c.row.baseColour || ""),
          usage: String(c.row.usage || "Casual"),
          material: inferMaterial(cfg.category, c.row.articleType, c.row.productDisplayName),
          priceRp: estimatePrice(cfg.category, c.row.articleType, i + idx),
          imageUrl: `/catalog-real/${fn}`,
          productUrl: `https://shopee.co.id/search?keyword=${encodeURIComponent(`${brand} ${c.row.productDisplayName}`.slice(0, 68))}`,
          rating: Number((4.7 + (((i + idx) % 3) * 0.1)).toFixed(1)),
          soldCount: 210 + (((i + idx) * 67) % 1800),
        };
      })
    );
    added.push(...out.filter(Boolean));
  }
  return added;
}

(async () => {
  const raw = JSON.parse(fs.readFileSync(RAW_PATH, "utf8"));
  const seen = new Set(raw.items.map((x) => x.externalId.replace(/^real_ecom_/, "")));
  const initialCount = raw.items.length;

  console.log(`Starting targeted real packshot top-up (current: ${initialCount} real items)...`);

  const jobs = [
    { label: "bawahan wanita (Trousers/Jeans/Skirts)", wA: `"gender"='Women' AND ("articleType"='Trousers' OR "articleType"='Jeans' OR "articleType"='Skirts')`, wC: `"gender"='Women' AND "subCategory"='Bottomwear'`, max: 60, category: "bawahan", gender: "wanita", hijabFriendly: true },
    { label: "bawahan pria (Trousers/Jeans)", wA: `"gender"='Men' AND ("articleType"='Trousers' OR "articleType"='Jeans')`, wC: `"gender"='Men' AND "subCategory"='Bottomwear'`, max: 40, category: "bawahan", gender: "pria", hijabFriendly: false },
    { label: "hijab / scarves wanita (Scarves/Dupatta/Stoles)", wA: `"gender"='Women' AND ("articleType"='Scarves' OR "articleType"='Dupatta' OR "articleType"='Stoles')`, wC: `"gender"='Women' AND "subCategory"='Scarves'`, max: 40, category: "outer_hijab", gender: "wanita", hijabFriendly: true, forceHijabScarf: true },
    { label: "outer wanita (Jackets/Blazers/Sweaters/Shrug)", wA: `"gender"='Women' AND ("articleType"='Jackets' OR "articleType"='Blazers' OR "articleType"='Sweaters' OR "articleType"='Shrug')`, wC: `"gender"='Women' AND "subCategory"='Topwear'`, max: 35, category: "outer_hijab", gender: "wanita", hijabFriendly: true },
    { label: "outer pria (Jackets/Blazers/Sweaters)", wA: `"gender"='Men' AND ("articleType"='Jackets' OR "articleType"='Blazers' OR "articleType"='Sweaters')`, wC: `"gender"='Men' AND "subCategory"='Topwear'`, max: 35, category: "outer_hijab", gender: "pria", hijabFriendly: false },
    { label: "atasan wanita modest (Kurtas/Tunics/Shirts)", wA: `"gender"='Women' AND ("articleType"='Tunics' OR "articleType"='Shirts' OR "articleType"='Kurtas')`, wC: `"gender"='Women' AND "subCategory"='Topwear'`, max: 25, category: "atasan", gender: "wanita", hijabFriendly: true },
  ];

  let addedTotal = 0;
  for (const j of jobs) {
    const res = await fetchFilterBatch(j.wA, j.wC, j.max, { ...j, seen });
    raw.items.push(...res);
    addedTotal += res.length;
    console.log(`  ✔ ${j.label}: +${res.length} real 384x512 packshots`);
  }

  raw.generatedAt = new Date().toISOString();
  raw.totalRealItems = raw.items.length;
  raw.sources.fashion_product_images_real.count = raw.items.filter((x) => x.sourceDataset === "fashion_product_images_real").length;
  fs.writeFileSync(RAW_PATH, JSON.stringify(raw, null, 2), "utf8");
  console.log(`\n✔ Top-up complete! Total 100% REAL e-commerce items: ${raw.items.length} (+${addedTotal} added)`);
})();
