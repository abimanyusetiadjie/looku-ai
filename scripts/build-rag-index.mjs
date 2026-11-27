#!/usr/bin/env node
/**
 * LookU Offline RAG Vector Indexer (`npm run rag:index`)
 *
 * Resumable, rate-limit-aware 256-dim Matryoshka vector builder using `gemini-embedding-001`.
 * - Loads any existing checkpoint in `data/rag-index.json` so already-embedded SKUs are never re-billed.
 * - Saves atomic checkpoints after every batch.
 * - Automatically honors Gemini Free Tier per-minute rate limits (HTTP 429 retry backoff).
 * - Optionally syncs all vectors into Supabase `fashion_skus` (pgvector) when SUPABASE_SERVICE_ROLE_KEY is set.
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const CATALOG_PATH = path.join(ROOT, "data", "rag-catalog.json");
const INDEX_PATH = path.join(ROOT, "data", "rag-index.json");
const EMBED_MODEL = "gemini-embedding-001";
const EMBED_DIMS = 256;
const BATCH_SIZE = 90;
const MAX_RETRIES = 6;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loadEnvLocal() {
  const envPath = path.join(ROOT, ".env.local");
  if (!fs.existsSync(envPath)) return {};
  const out = {};
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.+?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
  }
  return out;
}

function l2NormalizeAndQuantize(vec) {
  let norm = 0;
  for (let i = 0; i < vec.length; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;
  const q = new Array(vec.length);
  for (let i = 0; i < vec.length; i++) {
    q[i] = Math.max(-127, Math.min(127, Math.round((vec[i] / norm) * 127)));
  }
  return q;
}

function saveCheckpoint(skus, vectorsMap) {
  const payload = {
    version: "looku_rag_v1",
    model: EMBED_MODEL,
    dims: EMBED_DIMS,
    quantization: "int8_l2_normalized",
    createdAt: new Date().toISOString(),
    skuCount: skus.length,
    embeddedCount: Object.keys(vectorsMap).length,
    vectors: vectorsMap,
  };
  const tmpPath = `${INDEX_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload), "utf8");
  fs.renameSync(tmpPath, INDEX_PATH);
}

async function embedBatchWithRetry(apiKey, texts) {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    let res;
    try {
      res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${EMBED_MODEL}:batchEmbedContents?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requests: texts.map((text) => ({
              model: `models/${EMBED_MODEL}`,
              taskType: "RETRIEVAL_DOCUMENT",
              content: { parts: [{ text }] },
              outputDimensionality: EMBED_DIMS,
            })),
          }),
        }
      );
    } catch (netErr) {
      if (attempt < MAX_RETRIES) {
        console.log(`⏳ Koneksi terputus (${netErr.message}), mencoba ulang dalam 5 detik (attempt ${attempt}/${MAX_RETRIES})...`);
        await sleep(5000);
        continue;
      }
      throw netErr;
    }

    if (res.ok) {
      const data = await res.json();
      return (data.embeddings || []).map((e) => e.values);
    }

    const errText = await res.text();
    if (res.status === 429 && attempt < MAX_RETRIES) {
      if (/PerDay/i.test(errText)) {
        throw new Error(`Daily embedding quota reached: ${errText.slice(0, 180)}`);
      }
      const delayMatch = errText.match(/"retryDelay"\s*:\s*"(\d+)s"/);
      const waitSec = delayMatch ? Math.min(75, parseInt(delayMatch[1], 10) + 2) : 62;
      console.log(`⏳ Rate limit Gemini (429), menunggu ${waitSec} detik sebelum lanjut batch berikutnya (attempt ${attempt}/${MAX_RETRIES})...`);
      await sleep(waitSec * 1000);
      continue;
    }

    throw new Error(`Gemini batchEmbedContents HTTP ${res.status}: ${errText.slice(0, 260)}`);
  }
  throw new Error("Melebihi batas retry embedding Gemini.");
}

async function syncToSupabaseIfConfigured(env, skus, vectorsMap) {
  const sbUrl = (env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, "");
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!sbUrl || !serviceKey) {
    console.log("ℹ Supabase cloud upsert dilewati (SUPABASE_SERVICE_ROLE_KEY belum diset). Local vector index tetap 100% aktif.");
    return;
  }

  console.log(`☁ Mengunggah ${skus.length} SKU + 256-dim vector ke Supabase pgvector...`);
  const chunkSize = 100;
  let uploaded = 0;

  for (let i = 0; i < skus.length; i += chunkSize) {
    const rows = skus
      .slice(i, i + chunkSize)
      .filter((s) => Array.isArray(vectorsMap[s.id]))
      .map((s) => ({
        id: s.id,
        name: s.name,
        brand: s.brand,
        category: s.category,
        sub_category: s.subCategory,
        gender: s.gender,
        hijab_friendly: s.hijabFriendly,
        color_name: s.colorName,
        color_hex: s.colorHex,
        color_family: s.colorFamily,
        material: s.material,
        price_rp: s.priceRp,
        occasions: s.occasions,
        vibes: s.vibes,
        skin_tones: s.skinTones,
        image_url: s.imageUrl,
        shopee_url: s.shopeeUrl,
        rating: s.rating,
        sold_count: s.soldCount,
        source: s.source,
        search_text: s.searchText,
        embedding: `[${vectorsMap[s.id].map((q) => (q / 127).toFixed(5)).join(",")}]`,
      }));

    if (rows.length === 0) continue;

    const res = await fetch(`${sbUrl}/rest/v1/fashion_skus?on_conflict=id`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates",
      },
      body: JSON.stringify(rows),
    });

    if (!res.ok) {
      const txt = await res.text();
      console.warn(`⚠ Supabase upsert batch ${i} gagal (${res.status}): ${txt.slice(0, 160)}`);
      return;
    }
    uploaded += rows.length;
  }
  console.log(`✔ Supabase pgvector sync sukses: ${uploaded} SKU tersimpan di tabel fashion_skus.`);
}

(async () => {
  if (!fs.existsSync(CATALOG_PATH)) {
    throw new Error("data/rag-catalog.json tidak ditemukan. Jalankan `npm run catalog:ingest` terlebih dahulu.");
  }

  const env = loadEnvLocal();
  const apiKey = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY || "";
  const skus = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));

  // Load existing checkpoint if available
  const vectorsMap = {};
  if (fs.existsSync(INDEX_PATH)) {
    try {
      const prev = JSON.parse(fs.readFileSync(INDEX_PATH, "utf8"));
      if (prev && prev.dims === EMBED_DIMS && prev.vectors) {
        for (const s of skus) {
          if (Array.isArray(prev.vectors[s.id]) && prev.vectors[s.id].length === EMBED_DIMS) {
            vectorsMap[s.id] = prev.vectors[s.id];
          }
        }
      }
    } catch {
      // Ignore corrupt checkpoint
    }
  }

  const missing = skus.filter((s) => !vectorsMap[s.id]);
  console.log(
    `=== LookU RAG Vector Indexer (${skus.length} SKUs | ${EMBED_MODEL} @ ${EMBED_DIMS}d) ===`
  );
  console.log(`Checkpoint dimuat: ${Object.keys(vectorsMap).length} sudah ter-embed, ${missing.length} tersisa.`);

  const t0 = Date.now();
  if (apiKey && missing.length > 0) {
    for (let i = 0; i < missing.length; i += BATCH_SIZE) {
      const slice = missing.slice(i, i + BATCH_SIZE);
      try {
        const batchVecs = await embedBatchWithRetry(
          apiKey,
          slice.map((s) => s.searchText)
        );
        for (let j = 0; j < slice.length; j++) {
          vectorsMap[slice[j].id] = l2NormalizeAndQuantize(batchVecs[j]);
        }
        saveCheckpoint(skus, vectorsMap);
        console.log(`✔ Batch tersimpan: ${Object.keys(vectorsMap).length}/${skus.length} SKUs ter-embed.`);
      } catch (err) {
        saveCheckpoint(skus, vectorsMap);
        console.warn(`⚠ Berhenti sementara di ${Object.keys(vectorsMap).length}/${skus.length} SKU: ${err.message}`);
        console.warn("   Checkpoint sudah disimpan aman. Jalankan `npm run rag:index` lagi nanti untuk melanjutkan.");
        break;
      }
    }
  } else {
    saveCheckpoint(skus, vectorsMap);
  }

  const sizeKb = (fs.statSync(INDEX_PATH).size / 1024).toFixed(1);
  console.log(
    `✔ Selesai (${((Date.now() - t0) / 1000).toFixed(1)} dtk) | ${Object.keys(vectorsMap).length}/${skus.length} SKU terindeks di data/rag-index.json (${sizeKb} KB)`
  );

  if (Object.keys(vectorsMap).length === skus.length) {
    await syncToSupabaseIfConfigured(env, skus, vectorsMap);
  }
})();
