# Blueprint Arsitektur Skalabilitas: PostgreSQL + `pgvector` & Integrasi ERP Stok Real-Time (`look.u`)

Dokumen ini menjabarkan jalur migrasi terstruktur dari arsitektur **MVP Akademik/Serverless *In-Memory*** saat ini (`1.000` SKU di `data/rag-index.json`, latensi `< 2 ms`, berjalan di Vercel *Free Tier*) menuju arsitektur **Produksi Skala Industri (`100.000+` SKU & Multi-Tenant ERP Gudang Real-Time)**.

---

## 1. Perbandingan Arsitektur Saat Ini vs Target Skala Industri

| Dimensi Arsitektur | Implementasi Produksi Saat Ini (`https://looku.site`) | Target Skala Industri (Pasca-TA / Komersialisasi) |
| :--- | :--- | :--- |
| **Penyimpanan Katalog & Vektor** | JSON *In-Memory* terkuantisasi `int8` (`data/rag-index.json`, `672 KB`, `1.000` SKU) | **PostgreSQL 16 + `pgvector`** (`HNSW vector_cosine_ops` + `GIN tsvector`, `100.000+` SKU) |
| **Mesin Hybrid Retrieval** | `src/lib/rag-engine.ts` (*Stage 1–3*, RRF `k=60`, `1,49 ms`) | SQL RPC `public.hybrid_rrf_search_skus()` (Stage 1–2 di DB) + Stage 3 *Budget Knapsack & Color Harmony* di API Edge/Node |
| **Stok Gudang & Inventori** | Input manual & *Upload Batch CSV* (`≤ 250` SKU) pada `/api/b2b/inventory` | Tabel *Live Ledger* `warehouse_inventory_live` + `inventory_stock_movements` + *webhook* sinkronisasi ERP/WMS (SAP/Odoo/Jubelio) |
| **Otomatisasi PO & CQR** | Rekomendasi *EOQ*, *ROP*, *Safety Stock* berbasis CQR ($\sigma_i$) & ABC–XYZ | Pembuatan otomatis *Draft Purchase Order* (`purchase_orders`) setiap stok menembus `ROP`, didukung *re-training* berkala Python ML |
| **Autentikasi & Keamanan** | Sesi Admin `HMAC-SHA256 HttpOnly` + penolakan `HTTP 401` | Multi-Tenant **RBAC** (`owner`, `analyst`, `warehouse_manager`, `viewer`) + **PostgreSQL Row-Level Security (RLS)** |

---

## 2. Peta Jalan Migrasi 3 Fase (Zero-Downtime Cutover)

1. **Fase 1 — Aktivasi Skema Database & Indeks Vektor:**
   - Jalankan migrasi [20261204_enterprise_pgvector_inventory_erp.sql](file:///c:/Users/abima/.gemini/antigravity/scratch/AI-OOTD/supabase/migrations/20261204_enterprise_pgvector_inventory_erp.sql) pada Supabase/Neon PostgreSQL.
   - Unggah `8.156` SKU bersih beserta vektor `256-d` (`gemini-embedding-001`) dan parameter CQR (`cqr_p10_log`, `cqr_p50_log`, `cqr_p90_log`, `cqr_sigma_uncertainty`, `abc_class`, `xyz_class`) melalui skrip *batch upsert*.
2. **Fase 2 — Sinkronisasi ERP Gudang Real-Time & Webhook:**
   - Hubungkan *webhook* transaksi penjualan dan penerimaan barang dari ERP/WMS mitra ke tabel `inventory_stock_movements`.
   - Setiap pergerakan stok memicu kalkulasi ulang `days_of_inventory`, `safety_stock_qty`, `reorder_point_qty`, dan `stock_status` (`UNDERSTOCK` / `WATCH` / `OPTIMAL` / `OVERSTOCK`) dengan formula persediaan CQR yang sama seperti `src/lib/b2b-analytics.ts`.
3. **Fase 3 — Dual-Read Cutover & Observabilitas:**
   - Aktifkan *feature flag* `USE_PGVECTOR_LIVE=true` pada `src/lib/rag-engine.ts` agar Stage 1–2 melakukan kueri ke `hybrid_rrf_search_skus()`, sementara *Stage 3 Budget Knapsack, Color Harmony Reranking, dan Grounding Sync* tetap beroperasi identik dengan *fallback* otomatis ke indeks *in-memory* jika koneksi basis data mengalami gangguan.
