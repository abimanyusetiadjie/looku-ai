# look.u — Platform E-Commerce Fashion Intelligence Berbasis Analitik Prediktif Machine Learning, 3-Stage Hybrid RAG, dan UI/UX Terapan

<p align="center">
  <strong>Platform web <em>E-Commerce Fashion Intelligence</em> produksi aktif di <a href="https://looku.site">https://looku.site</a></strong><br/>
  Mengintegrasikan <strong>Analitik Prediktif Machine Learning Zero-Leakage &amp; Inventori Enterprise</strong>, <strong>3-Stage Hybrid RAG Berbasis Reciprocal Rank Fusion (RRF k=60)</strong>, serta <strong>Arsitektur UI/UX Dua Portal &amp; Dashboard Executive BI</strong> di atas satu dataset publik <em>peer-reviewed</em> resmi: <code>McAuley-Lab/Amazon-Reviews-2023</code> (UC San Diego).
</p>

<p align="center">
  <a href="https://looku.site"><img src="https://img.shields.io/badge/Live%20Production-looku.site-1F5E3B?style=for-the-badge" alt="Live Production" /></a>
  <img src="https://img.shields.io/badge/Dataset-Amazon%20Reviews%202023%20(UCSD)-141414?style=for-the-badge" alt="Amazon Reviews 2023" />
  <img src="https://img.shields.io/badge/Hybrid%20RAG-NDCG@5%200.8440%20%7C%200%25%20Hallucination-B85D3B?style=for-the-badge" alt="Hybrid RAG" />
  <img src="https://img.shields.io/badge/Accessibility-WCAG%202.1%208%2F8%20(18.42:1%20AAA)-1F5E3B?style=for-the-badge" alt="WCAG 2.1" />
  <img src="https://img.shields.io/badge/Stack-Next.js%2014%20%7C%20TypeScript%20%7C%20Python%20ML-000000?style=for-the-badge" alt="Tech Stack" />
</p>

---

## 1. Informasi Akademik & Tim Pengembang

Proyek ini dikembangkan sebagai **Capstone Project** sekaligus fondasi tiga **Tugas Akhir (Skripsi)** pada **Program Studi Sistem Informasi, Fakultas Ilmu Komputer, Universitas Mercu Buana, Jakarta (2026)**.

- **Dosen Pembimbing:** Dr. Ruci Meiyanti, S.Kom, M.Kom (`NIDN: 0304056803`)
- **Dosen Pengampu Kelas:** Nur Ani, ST, MMSI (`NIDN: 0310117801`)

| Anggota | NIM | Fokus Pilar Riset & Tugas Akhir | Ruang Lingkup Utama |
| :--- | :---: | :--- | :--- |
| **Abimanyu Setiadjie** | `41823010115` | **Prediksi Machine Learning, Segmentasi Pembeli & Inventori Enterprise** | CRISP-DM *zero-leakage*, 15 model ML (*Stacking Ensemble*, *Holt-Winters*, *SARIMA*, *K-Means*), *Exact SHAP*, *LightGBM Quantile + Split Conformal CQR*, Elastisitas per Kategori, Pembeli *RFE-Tenure* (`2.738 user_id`), *Apriori Market Basket*, & *ABC–XYZ / EOQ / CSV Inventory Engine* (`/api/b2b/*`) |
| **Rafly Yogtavia Ramadhan** | `41823010057` | **UI/UX Terapan Dua Portal & Dashboard Executive BI** | Arsitektur Dua Portal terpisah (Portal Publik vs Portal Eksekutif BI `/admin`), *Master Design System* & *Zero-Overlay Packshot*, 12+ grafik *Recharts*, Audit Matematis **W3C WCAG 2.1**, **KLM-GOMS & Click-Depth**, **10 Heuristik Jakob Nielsen**, & *Static Isolation Scan* |
| **Fauzan Nur Hidayat** | `41823010032` | **Pendalaman 3-Stage Hybrid RAG (RRF k=60) & Pengujian Black-Box** | *Stage 1 Hard Filter*, *Stage 2 RRF (`k=60`: 0,35 Dense 256-d + 0,25 BM25 + 0,40 Meta)*, *Stage 3 Budget Knapsack + Color Harmony + Grounding Sync*, *Ablation 6 Arsitektur* (`n=36`, `36/36` *live query vectors*), *Alpha Sweep*, *End-to-End LLM Faithfulness*, & *Black-Box Testing* (`TC-01`–`TC-10`) |

---

## 2. Sumber Dataset Tunggal Terverifikasi (Zero Synthetic Data & Zero PII)

Seluruh pelatihan *Machine Learning*, katalog etalase, dan evaluasi *Hybrid RAG* bersumber dari satu dataset terbuka internasional bereputasi:
- **Sumber:** `McAuley-Lab/Amazon-Reviews-2023` — Kategori `Clothing_Shoes_and_Jewelry` (Hou et al., 2024, *arXiv:2403.03952*, McAuley Lab, UC San Diego).
- **CRISP-DM Cleaning Funnel:** `30.000` baris metadata mentah + `50.000` baris ulasan mentah → **`8.156` SKU bersih** (`4.093` merek, 5 kategori) dan **`16.326` transaksi *verified purchase*** dari **`2.738` pembeli unik teranonimisasi (`user_id`)** lintas `38` bulan (`2020-01` s.d. `2023-02`), dengan **`1.000` SKU terkurasi stratifikasi** (`732` merek) untuk katalog web dan indeks *Hybrid RAG*.
- **Kepatuhan Privasi & Non-Sintetis:** Tidak memuat data pribadi sensitif (*zero PII*) dan tidak memfabrikasi kolom stok sintetis pada dataset pelatihan; analisis pembelian/permintaan terhadap stok menerima input stok gudang aktual atau unggah CSV pengguna.

---

## 3. Ringkasan Capaian Empiris Terverifikasi (Waves 1–3)

### Pilar 1 — Analitik Prediktif Machine Learning, Pembeli & Inventori Enterprise
- **Regresi Permintaan SKU (*Zero-Leakage*):** Dimenangkan oleh **Stacking Ensemble (`XGBoost + LightGBM + Random Forest → RidgeCV`)** dengan `5-Fold CV R² = 0,5205 ± 0,0138`, `Test R² = 0,5456`, `MAE = 1,1766`, unggul signifikan (`p < 0,05` pada *10-Fold Paired t-test & Wilcoxon*) vs XGBoost, Random Forest, dan Ridge.
- **Ketidakpastian Per-SKU (Split Conformal CQR):** *LightGBM Quantile* (`P10/P50/P90`) + *Split Conformalized Quantile Regression* mengkalibrasi cakupan uji dari `71,69%` → **`79,78%`** (target nominal `80,0%`, $\hat{q} = 0{,}3139$).
- **Elastisitas Harga per Kategori (5/5 Signifikan 95% CI):** Bawahan (`β = -0,7693`) dan Sepatu (`-0,7250`) paling elastis terhadap diskon dibanding Atasan (`-0,2708`).
- **Klasifikasi High-Demand & Time-Series:** *Stacking Classifier* (`Test ROC-AUC = 0,7821`, `F1 = 0,5493`); **Holt-Winters Damped Seasonal** (`Rolling-Origin CV MAPE = 6,93%`, `Hold-Out MAPE = 6,76%`, *ADF* `p = 0,0061`).
- **Segmentasi Pembeli RFE-Tenure & Market Basket Apriori:** `2.738` `user_id` terverifikasi (`Silhouette = 0,3445`, `DBI = 0,9476`; `71,1%` *repeat rate*; `13,0%` *Power Buyers* menyumbang `52,2%` transaksi) + `1.468` keranjang ter-join (`Carhartt → Levi's Lift = 3,661×`, `Men Accessories → Men Shoes Lift = 1,914×`).
- **Enterprise Inventory Engine:** Matriks **ABC–XYZ** (`AX = 22,8%` SKU → `57,1%` omzet; `CZ = 25,7%` SKU → `2,3%` omzet), **EOQ**, *Safety Stock* berbasis volatilitas CQR ($\sigma_i$), *Service Level* dinamis `90%/95%/99%`, *ROP*, *DOI*, dan **Upload CSV stok gudang** (`≤ 250` SKU/batch).

### Pilar 2 — Pendalaman 3-Stage Hybrid RAG (`RRF k=60`) & Mitigasi Halusinasi
Hasil eksperimen *ablation* **6 arsitektur** (`n = 36` skenario lintas 4 kohort: `Pria`, `Outer & Layering`, `Wanita`, `Mix & Match`, menggunakan **`36/36` vektor kueri live 256-d** `gemini-embedding-001`):

| Arsitektur | Hallucination | Gender Fit | Budget Fit | Color Harmony | NDCG@5 | Precision@5 | MRR | Mean Latency |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Baseline 0: Vanilla Gemini (No-RAG) | **`100,0%`** | `91,7%` | `90,9%`* | `100,0%`* | N/A | N/A | N/A | `1.319,7 ms` |
| Baseline A: Naive Keyword | `0,0%` | `55,6%` | `3,8%` | `41,7%` | `0,4908` | `74,57%` | `0,4128` | `1,83 ms` |
| Baseline B: Sparse BM25 + Filter | `0,0%` | `100,0%` | `11,5%` | `50,0%` | `0,5897` | `89,92%` | `0,4877` | `1,23 ms` |
| Baseline C: Pure Dense 256-d Only | `0,0%` | `100,0%` | **`0,0%`** | `55,6%` | `0,5769` | `87,60%` | `0,4500` | `1,37 ms` |
| Baseline D: Linear Hybrid + Knapsack | `0,0%` | `100,0%` | `100,0%` | `50,0%` | `0,7713` | `98,29%` | `0,7457` | `1,35 ms` |
| **LookU Proposed: RRF (`k=60`) + Knapsack + Harmony** | **`0,0%`** | **`100,0%`** | **`100,0%`** | **`88,9%`** | **`0,8440`** | **`99,69%`** | **`0,8415`** | **`1,49 ms`** |

*\*Catatan: Vanilla LLM menghasilkan 100% produk dan tautan fiktif.*  
**Audit End-to-End LLM Faithfulness (`gemini-2.5-flash`, `n = 8`, `18` item tersitasi):** **`100%` ASIN Faithfulness**, **`100%` Price Faithfulness**, **`0` halusinasi ASIN**.

### Pilar 3 — UI/UX Terapan Dua Portal & Audit HCI Objektif (Tanpa Kuesioner Subjektif)
- **Role-Segregated Two-Portal Architecture:** Pemisahan penuh antara **Portal Publik** (`/`, `/lookbook`, `/studio`, `/about`) dan **Portal Eksekutif BI Admin** (`/admin` 7 tab analitik multi-chart terproteksi sesi `HMAC-SHA256 HttpOnly` + `HTTP 401 Unauthorized` pada seluruh `/api/b2b/*`).
- **Verifikasi W3C WCAG 2.1:** **`8/8` pasangan warna** lulus minimal AA ($\ge 4{,}5:1$), **`4/8` lulus AAA** ($\ge 7{,}0:1$, rasio tertinggi **`18,42:1`**).
- **KLM-GOMS & Click-Depth (`T1–T6`):** Reduksi jumlah klik **`−68,7%`** (`43 → 13` klik) dan reduksi waktu tempuh tugas **`−64,8%`**.
- **10 Prinsip Heuristik Jakob Nielsen & Static Codebase Audit:** Rata-rata *severity* `0,20 / 4,00` (`0` isu mayor/katastrofik), `38` atribut WAI-ARIA, `70` marka semantik HTML5, dan `0` kebocoran API internal pada komponen publik (`72` berkas dipindai).

---

## 4. Arsitektur Rute & Struktur Repositori

```text
AI-OOTD/
├── src/
│   ├── app/
│   │   ├── page.tsx                  # Portal Publik: AI Stylist & Hybrid RAG Chat (/)
│   │   ├── lookbook/page.tsx         # Portal Publik: Katalog 1.000 SKU Zero-Overlay Packshot
│   │   ├── studio/page.tsx           # Portal Publik: Flat-Lay Mix & Match Studio 4-Slot
│   │   ├── about/page.tsx            # Portal Publik: Metodologi, Dataset & Ringkasan Riset
│   │   ├── admin/                    # Portal Eksekutif BI (/admin & /admin/login, 7 Tab)
│   │   └── api/                      # /api/chat (RAG), /api/b2b/* (HMAC-SHA256 401 Protected)
│   ├── components/                   # Komponen UI Publik & Dashboard BI (Recharts)
│   └── lib/                          # rag-engine.ts (RRF k=60), b2b-analytics.ts, admin-auth.ts
├── scripts/
│   ├── preprocess_amazon_2023.py     # CRISP-DM Cleaning Funnel
│   ├── train_b2b_sales_analytics.py  # 15 Model ML Zero-Leakage + SHAP + Time-Series
│   ├── train_wave1_deep_analytics.py # CQR, Elastisitas, Pembeli RFE, Apriori, ABC-XYZ
│   ├── evaluate-rag.mjs              # Ablation 6 Arsitektur + Alpha Sweep + LLM Faithfulness
│   ├── audit_ux_quantitative.mjs     # Audit Matematis WCAG 2.1, KLM-GOMS, & Isolasi Kode
│   ├── ci-verify.mjs                 # Automated CI/CD Verification & Live HTTP 401 Suite
│   └── generate_*_figures.py         # Generator 14 Grafik Ilmiah 300-DPI
├── data/                             # Artefak JSON terverifikasi, model_card.json, figures_bab4/
├── supabase/migrations/              # Schema PostgreSQL + pgvector + Live Warehouse ERP
├── docs/                             # Blueprint Skalabilitas Live DB & ERP Stok Real-Time
└── .github/workflows/ci.yml          # GitHub Actions CI (Verify + Typecheck + Next Build)
```

---

## 5. Cara Menjalankan & Mereproduksi Eksperimen

### Prasyarat & Konfigurasi Lingkungan
Salin `.env.local.example` menjadi `.env.local` dan atur variabel rahasia Anda (jangan pernah meng-*commit* `.env.local` ke Git):
```env
GEMINI_API_KEY=your_google_gemini_api_key
ADMIN_PIN=your_private_admin_pin
ADMIN_SESSION_SECRET=your_random_hmac_secret
```

### Jalankan Aplikasi Web Lokal & Verifikasi CI
```bash
npm ci
npm run test:ci      # Verifikasi metrik ML/RAG/UX, kebersihan rute, & keamanan statis
npx tsc --noEmit     # Pemeriksaan tipe TypeScript ketat
npm run build        # Build produksi Next.js 14
npm run dev          # Jalankan server lokal di http://localhost:3000
```

### Reproduksi Eksperimen ML, Hybrid RAG, & Audit UX
```bash
# 1. Pipeline ML & Analitik Mendalam (Python 3.12)
python scripts/train_b2b_sales_analytics.py
python scripts/train_wave1_deep_analytics.py

# 2. Benchmark 6 Arsitektur Hybrid RAG RRF + LLM Faithfulness
node scripts/evaluate-rag.mjs

# 3. Audit Matematis W3C WCAG 2.1, KLM-GOMS, & Static Codebase Isolation
node scripts/audit_ux_quantitative.mjs

# 4. Verifikasi Live Endpoint & Keamanan HTTP 401 pada domain produksi
BASE_URL=https://looku.site npm run test:ci
```

---

## 6. Lisensi & Referensi Ilmiah Utama

- Hou, Y., et al. (2024). *Bridging Language and Items for Retrieval and Recommendation (Amazon Reviews 2023)*. arXiv:2403.03952.
- Romano, Y., Patterson, E., & Candès, E. J. (2019). *Conformalized Quantile Regression*. NeurIPS 32.
- Cormack, G. V., Clarke, C. L. A., & Buettcher, S. (2009). *Reciprocal Rank Fusion Outperforms Condorcet and Individual Rank Learning Methods*. ACM SIGIR '09.
- Lewis, P., et al. (2020). *Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks*. NeurIPS 33.
- Card, S. K., Moran, T. P., & Newell, A. (1980). *The Keystroke-Level Model for User Performance Time with Interactive Systems*. CACM 23(7).
- Kirkpatrick, A., et al. (2018). *Web Content Accessibility Guidelines (WCAG) 2.1*. W3C Recommendation.
