# look.u — Platform E-Commerce Fashion Intelligence Berbasis Analitik Prediktif Machine Learning, 3-Stage Hybrid RAG, dan UI/UX Terapan

<p align="center">
  <strong>Platform web <em>E-Commerce Fashion Intelligence</em> produksi aktif di <a href="https://looku.site">https://looku.site</a></strong><br/>
  Mengintegrasikan <strong>Analitik Prediktif Machine Learning Zero-Leakage &amp; Inventori Enterprise</strong>, <strong>3-Stage Hybrid RAG Berbasis Reciprocal Rank Fusion (RRF k=60)</strong>, serta <strong>Arsitektur UI/UX Dua Portal &amp; Dashboard Executive BI</strong> di atas satu dataset publik <em>peer-reviewed</em> resmi: <code>McAuley-Lab/Amazon-Reviews-2023</code> (UC San Diego).
</p>

<p align="center">
  <a href="https://looku.site"><img src="https://img.shields.io/badge/Live%20Production-looku.site-15803D?style=for-the-badge" alt="Live Production" /></a>
  <img src="https://img.shields.io/badge/Dataset-Amazon%20Reviews%202023%20(UCSD)-0F172A?style=for-the-badge" alt="Amazon Reviews 2023" />
  <img src="https://img.shields.io/badge/Hybrid%20RAG-NDCG@5%200.8984%20%7C%200%25%20Hallucination-2563EB?style=for-the-badge" alt="Hybrid RAG" />
  <img src="https://img.shields.io/badge/Accessibility-WCAG%202.1%208%2F8%20(17.85:1%20AAA)-15803D?style=for-the-badge" alt="WCAG 2.1" />
  <img src="https://img.shields.io/badge/Stack-Next.js%2014%20%7C%20TypeScript%20%7C%20Python%20ML-000000?style=for-the-badge" alt="Tech Stack" />
</p>

---

## 1. Informasi Akademik & Tim Pengembang

Proyek ini dikembangkan sebagai **Capstone Project** sekaligus fondasi tiga **Tugas Akhir (Skripsi)** pada **Program Studi Sistem Informasi, Fakultas Ilmu Komputer, Universitas Mercu Buana, Jakarta (2026)**.

- **Dosen Pembimbing:** Dr. Ruci Meiyanti, S.Kom, M.Kom (`NIDN: 0304056803`)
- **Dosen Pengampu Kelas:** Nur Ani, ST, MMSI (`NIDN: 0310117801`)

| Anggota | NIM | Fokus Pilar Riset & Tugas Akhir | Ruang Lingkup Utama |
| :--- | :---: | :--- | :--- |
| **Abimanyu Setiadjie** | `41823010115` | **Prediksi ML Pra-Peluncuran, Panel Pengulas & Inventori** | CRISP-DM ketat bebas *leakage* (0 fitur *rating*, 0 usia katalog, *Nested OOF TF-IDF*), 15 model ML (*Stacking Ensemble*, *Holt-Winters*, *SARIMA*, *K-Means*), *Brand-Grouped 0% Overlap Stress Test*, *Exact TreeSHAP*, *LightGBM Quantile + Split Conformal CQR*, Sensitivitas Harga *Cross-Sectional* per Kategori, Panel Pengulas *RFE-Tenure* (`2.738 user_id`, bebas *left-censoring*), *Apriori + Fisher Exact*, & *ABC–XYZ / EOQ / CSV Inventory Engine* (`/api/b2b/*`) |
| **Rafly Yogtavia Ramadhan** | `41823010057` | **UI/UX Terapan Dua Portal & Dashboard Executive BI** | Arsitektur Dua Portal terpisah (Portal Publik vs Portal Eksekutif BI `/admin`), *Master Design System* (Calm Royal Blue + Slate) & *Zero-Overlay Packshot*, 12+ grafik *Recharts*, Audit Matematis **W3C WCAG 2.1** pada token aktif, Estimasi Analitis **KLM-GOMS**, *Self-Audit* **10 Heuristik Jakob Nielsen**, & *Static Isolation Scan* |
| **Fauzan Nur Hidayat** | `41823010032` | **Pendalaman 3-Stage Hybrid RAG (RRF k=60) & Pengujian Black-Box** | *Stage 1 Query-Only NLP Parser + Hard Filter*, *Stage 2 RRF (`k=60`: 0,35 Dense 256-d + 0,25 BM25 + 0,40 Meta)*, *Stage 3 Budget Knapsack + Color Harmony + Grounding Sync*, *Ablation 7 Arsitektur Zero-Oracle-Leakage* (`n=36`, `36/36` *live query vectors*), *Paired Permutation Test*, *End-to-End LLM Faithfulness*, & *Black-Box Testing* (`TC-01`–`TC-10`) |

---

## 2. Sumber Dataset Tunggal Terverifikasi (Zero Synthetic Data & Zero PII)

Seluruh pelatihan *Machine Learning*, katalog etalase, dan evaluasi *Hybrid RAG* bersumber dari satu dataset terbuka internasional bereputasi:
- **Sumber:** `McAuley-Lab/Amazon-Reviews-2023` — Kategori `Clothing_Shoes_and_Jewelry` (Hou et al., 2024, *arXiv:2403.03952*, McAuley Lab, UC San Diego).
- **CRISP-DM Cleaning Funnel & Keterbukaan Ruang Lingkup:** `30.000` baris metadata mentah + `50.000` baris ulasan mentah → **`8.156` SKU bersih** (`4.093` merek, 5 kategori) dan **`16.326` ulasan terverifikasi (*verified purchase*)** dari **`2.738` panel pengulas unik teranonimisasi (`user_id`)** lintas `38` bulan (`2020-01` s.d. `2023-02`), dengan **`1.000` SKU terkurasi stratifikasi** (`732` merek) untuk katalog web dan indeks *Hybrid RAG*. Irisan ASIN langsung antara himpunan ulasan makro dan katalog produk sebesar `6,09%` (`692` ASIN) serta sifat *panel clustering* `user_id` diungkap secara transparan pada antarmuka analitik.
- **Kepatuhan Privasi & Non-Sintetis:** Tidak memuat data pribadi sensitif (*zero PII*) dan tidak memfabrikasi kolom stok/omzet kasir ERP sintetis; analisis permintaan terhadap stok menerima input stok gudang aktual atau unggah CSV pengguna.

---

## 3. Ringkasan Capaian Empiris Terverifikasi (Audit Anti-Leakage Penuh)

### Pilar 1 — Analitik Prediktif Machine Learning Pra-Peluncuran, Panel Pengulas & Inventori
- **Regresi Kecepatan Ulasan Pra-Peluncuran (`log1p(demand_velocity_per_year)` — 0 Rating, 0 Usia):**
  - *Audit Forensik Leakage:* Pendekatan lama dengan fitur *rating rounding* (efek *Central Limit Theorem* $1/\sqrt{n}$) menghasilkan `Test R² = 0,5389` semu dan **ditolak secara resmi**.
  - **Model Utama Produksi (Within-Brand Pre-Launch):** Dimenangkan oleh **Stacking Ensemble (`XGBoost + LightGBM + Random Forest → RidgeCV`)** dengan `5-Fold CV R² = 0,3604`, **`Test R² = 0,3590`**, `MAE = 1,3635` (selisih CV–Test hanya `0,0014`).
  - **Stress Test Brand-Grouped (0% Brand Overlap):** Pada uji ekstrem merek baru yang belum pernah dilihat (`GroupShuffleSplit` & `5-Fold GroupKFold` pada `store`), `Test R² = 0,2197` (`GroupKFold CV = 0,1822 ± 0,0438`), mengungkap proporsi riil kontribusi ekuitas merek (`62,5%` *overlap* pada *split* standar) vs atribut katalog murni.
  - **Exact TreeSHAP Pra-Peluncuran:** Sinyal Teks NLP `31,72%`, Reputasi & Skala Brand `21,68%`, Kelengkapan Deskripsi `16,15%`, Musiman Bulan Rilis `9,65%`, dan Harga Relatif `7,43%`.
- **Ketidakpastian Per-SKU (Pre-Launch Split Conformal CQR):** *LightGBM Quantile* (`P10/P50/P90`, 0 *rating*/usia) + *Split Conformalized Quantile Regression* mengkalibrasi cakupan uji dari `71,14%` → **`78,92%`** (target nominal `80,0%`, $\hat{q} = 0{,}3478$).
- **Sensitivitas Harga Cross-Sectional per Kategori (Observasional, 200× Bootstrap 95% CI):** 3 dari 5 kategori signifikan negatif pada kecepatan ulasan tahunan — **Sepatu** (`β = -0,6446`), **Tas & Aksesoris** (`-0,4025`), dan **Outerwear** (`-0,3091`) — sedangkan **Bawahan** (`-0,4205`, CI melintasi 0) dan **Atasan & Dress** (`-0,1560`, CI melintasi 0) tidak signifikan secara statistik (asosiasi katalog *hedonic*, bukan elastisitas kausal A/B).
- **Klasifikasi High-Velocity (Top 25% Train-P75) & Time-Series Makro:** *Stacking Classifier* (`5-Fold CV ROC-AUC = 0,7698`, **`Test ROC-AUC = 0,7736`**, **`PR-AUC = 0,5814`** vs *baseline* `0,2500`, `Brier = 0,1563`, `Test F1 = 0,5325` pada *threshold* Train-OOF `0,26`; *Brand-Grouped 0% Overlap* `ROC-AUC = 0,7058`, `PR-AUC = 0,4281`). Deret waktu ulasan makro 38 bulan: **Holt-Winters Damped Seasonal** (`Rolling-Origin CV MAPE = 6,93%` vs Seasonal Naive `23,90%`, `6-mo Holdout MAPE = 6,76%`, **`MASE = 0,235`**, *95% Empirical Residual Prediction Interval*).
- **Segmentasi Portofolio K-Means (`k=4`), Panel Pengulas RFE-Tenure & Afinitas Co-Review:** Portofolio 8.156 SKU (`Silhouette = 0,2824`, `DBI = 1,1314`, struktur moderat alami katalog kontinu per Kaufman & Rousseeuw 1990). Panel pengulas `2.738` `user_id` (`Silhouette = 0,3445`, `DBI = 0,9476`; koreksi *left-censoring* pra-2020 mengeliminasi bias **−87,2 pp** pada kohort Jan 2020). *Apriori + Fisher's Exact Test* (`p < 0,05`, menyingkirkan *negative-lift* `0,898` & merek *spam*): `Men · Accessories → Men · Shoes` (`Lift = 1,654×`, `p = 0,0334`, `n = 14`) dan `Reebok → Amazon Essentials` (`Lift = 3,149×`, `p = 0,0135`, `n = 5`).
- **Inventory Decision Engine (Indeks Potensi Nilai):** Matriks **ABC–XYZ** (`AX = 25,7%` SKU → `66,0%` indeks nilai; `CZ = 27,5%` SKU → `3,2%` indeks nilai), **EOQ** (asumsi biaya parametrik eksplisit), *Safety Stock* berbasis volatilitas CQR ($\sigma_i$), *ROP*, *DOI*, dan **Upload CSV stok gudang** (`≤ 250` SKU/batch).

### Pilar 2 — Pendalaman 3-Stage Hybrid RAG (`RRF k=60`, Zero-Oracle-Leakage)
Hasil eksperimen *ablation* **7 arsitektur** (`n = 36` skenario lintas 4 kohort, **`36/36` vektor kueri live 256-d** `gemini-embedding-001`, parser kueri murni `100%` akurat tanpa menyontek label *ground-truth*):

| Arsitektur | Hallucination | Gender Fit | Budget Fit | Color Harmony | NDCG@5 | Precision@5 | MRR | Latensi |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Baseline 0: Vanilla Gemini (No-RAG) | **`100,0%`** | `91,7%` | `90,9%`* | `100,0%`* | N/A | N/A | N/A | `1.319,7 ms` (LLM) |
| Baseline A: Naive Keyword | `0,0%` | `55,6%` | `3,8%` | `41,7%` | `0,6289` | `78,60%` | `0,5851` | `2,24 ms` (lokal) |
| Baseline B: Sparse BM25 + Parsed Filter | `0,0%` | `100,0%` | `11,5%` | `50,0%` | `0,7502` | `94,73%` | `0,6748` | `1,23 ms` (lokal) |
| Baseline C: Pure Dense 256-d + Parsed Filter | `0,0%` | `100,0%` | **`0,0%`** | `55,6%` | `0,6813` | `89,30%` | `0,5468` | `1,46 ms` (lokal) |
| Baseline D1: 2-Signal RRF (Dense + BM25, No Meta) | `0,0%` | `100,0%` | `7,7%` | `47,2%` | `0,7561` | `97,05%` | `0,6556` | `1,57 ms` (lokal) |
| Baseline D2: Linear Hybrid + Knapsack | `0,0%` | `100,0%` | `100,0%` | `50,0%` | `0,8959` | `98,14%` | `0,8875` | `1,48 ms` (lokal) |
| **LookU Proposed: RRF (`k=60`) + Knapsack + Harmony** | **`0,0%`** | **`100,0%`** | **`100,0%`** | **`94,4%`** | **`0,8984`** | **`98,45%`** | **`0,8668`** | **`1,63 ms` (lokal)** |

*\*Catatan: Vanilla LLM menghasilkan 100% produk dan tautan fiktif. Uji Paired Permutation Test (n=36): LookU RRF unggul signifikan (`p = 0,0005`) atas Naive, BM25, Pure Dense (+0,2181, menang 36/36), dan 2-Signal RRF; setara secara statistik dengan Linear Hybrid pada single-slot NDCG@5 (`p = 0,7056`), namun mendominasi pada Harmoni Warna lintas-slot (**`94,4%` vs `50,0%`**, +44,4 pp).*  
**Audit End-to-End Live LLM Faithfulness (`gemini-2.5-flash`, `n = 8`, `18` item tersitasi):** **`100%` ASIN Faithfulness**, **`100%` Price Faithfulness**, **`0` halusinasi ASIN**, **Latensi End-to-End Live LLM = `849,2 ms`**.

### Pilar 3 — UI/UX Terapan Dua Portal & Audit HCI Objektif (Tanpa Kuesioner Subjektif)
- **Role-Segregated Two-Portal Architecture:** Pemisahan penuh antara **Portal Publik** (`/`, `/lookbook`, `/studio`, `/about`) dan **Portal Eksekutif BI Admin** (`/admin` 5 menu terfokus dengan palet Calm Royal Blue `#2563EB` + Slate `#0F172A`, terproteksi sesi `HMAC-SHA256 HttpOnly` + `HTTP 401 Unauthorized` pada seluruh `/api/b2b/*`).
- **Verifikasi Otomatis W3C WCAG 2.1 (Token Produksi Aktif):** **`8/8` pasangan warna aktif** lulus minimal AA ($\ge 4{,}5:1$), **`3/8` lulus AAA** ($\ge 7{,}0:1$, rasio tertinggi **`17,85:1`** pada `#0F172A` di atas `#F8FAFC`).
- **Estimasi Analitis KLM-GOMS (`T1–T6`, Card et al. 1980):** Reduksi teoritis jumlah klik **`−68,7%`** (`43 → 13` klik) dan waktu tempuh **`−64,8%`** (estimasi model analitis, bukan *stopwatch lab*).
- **Self-Audit Internal 10 Prinsip Heuristik Jakob Nielsen & Static Codebase Audit:** Rata-rata *severity* `0,20 / 4,00`, `121` atribut WAI-ARIA, `68` marka semantik HTML5, dan `0` kebocoran API internal pada komponen publik.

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
