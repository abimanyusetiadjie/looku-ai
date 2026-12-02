# Product Requirements Document (PRD) — look.u B2B E-Commerce Fashion Intelligence

**Domain Produksi:** [https://looku.site](https://looku.site)  
**Target Platform:** Next.js 14.2.15 App Router · React 18 · TypeScript 5 · Tailwind CSS 3 · Supabase PostgreSQL · Python ML (`scikit-learn`, `xgboost`, `lightgbm`, `statsmodels`, `shap`)  
**Tim Pengembang (Universitas Mercu Buana, 2026):**
- **Anggota 1 — Abimanyu Setiadjie (`41823010115`):** Analitik Prediktif Machine Learning (15 Model Zero-Leakage), 3-Stage Hybrid RAG & Arsitektur Backend (`/analytics`, `/`, `/api/*`)
- **Anggota 2 — Rafly Yogtavia Ramadhan (`41823010057`):** Perancangan UI/UX Minimalis (*Indyx × COS × Alta*), Design System WCAG AAA & Audit 10 Heuristik Jakob Nielsen (`/ux`, `/lookbook`, `/studio`)
- **Anggota 3 — Fauzan Nur Hidayat (`41823010032`):** Sistem Evaluasi Usability System Usability Scale (SUS), 5 Skenario Tugas ISO 9241-11 & Quality Assurance (`/sus`, `/kuesioner`)

---

## 1. Visi Produk & Dataset Sumber Tunggal

**look.u** adalah **Platform B2B E-Commerce Fashion Intelligence** yang menyatukan analitik prediktif *Machine Learning* bebas kebocoran data (*zero-leakage*), rekomendasi *3-Stage Hybrid RAG* bebas halusinasi, galeri katalog minimalis *zero-overlay*, dan evaluasi kebergunaan standar industri di atas satu sumber dataset publik akademik terverifikasi: **`McAuley-Lab/Amazon-Reviews-2023`** kategori `Clothing_Shoes_and_Jewelry` (Hou et al., 2024, *arXiv:2403.03952*, UC San Diego).

- **Pool Pelatihan ML (CRISP-DM):** `30.000` metadata mentah → **`8.156` SKU bersih (`4.093` merek)** & `50.000` ulasan mentah → **`16.326` transaksi *verified purchase*** lintas `38` bulan penuh (`2020-01` s.d. `2023-02`).
- **Indeks Serving Web & Hybrid RAG:** **`1.000` SKU terkurasi stratifikasi (`732` merek nyata)**, 100% foto produk asli tanpa model manusia, dilengkapi skor prediksi *5-Fold Out-of-Fold* (`mlPredictedReviews`, `mlHighDemandProb`, `mlSegmentName`).

---

## 2. Daftar Modul & Status Produksi

| Rute / Modul | Pemilik Resmi | Status | Deskripsi Fungsional |
| :--- | :---: | :---: | :--- |
| **`/` & `/api/chat`** | Anggota 1 | Live | Gerbang B2B Fashion Intelligence + **3-Stage Multimodal Hybrid RAG** (`0,0%` halusinasi, `0,95 ms` retrieval, `100%` budget fit & color harmony). |
| **`/analytics` & `/api/b2b/*`** | Anggota 1 | Live | **Dashboard ML B2B 15 Model Zero-Leakage**: Simulator `Produk A vs B` (elastisitas Ridge `β = -0,5874`, deep-link `?skuA=`), 5 Regresi (`Stacking Test R² 0,5456`), 5 Klasifikasi (`Stacking Test AUC 0,7821`, OOF Th `0,26` → `F1 0,5493`), 4 Time-Series (`Holt-Winters MAPE 6,76%`, Rolling CV `6,93%`, ADF `p = 0,0061`), K-Means `k = 4` (`Silhouette 0,2849`, `DBI 1,1204`), SHAP & Permutation Importance. |
| **`/lookbook` & `/api/catalog`** | Anggota 2 | Live | Galeri katalog B2B **1.000 SKU (`732` merek)** dengan aturan *Zero-Overlay Packshot*, filter kategori, gender/hijab, **4 Klaster K-Means**, sortir skor High-Demand ML, & tautan langsung ke `/studio` dan `/analytics`. |
| **`/studio` & `/api/studio/shuffle`** | Anggota 2 | Live | **Studio Bundling Flat-Lay 4-Slot** dengan panel *B2B Bundle Intelligence* (total USD/IDR, komposisi klaster K-Means, peringatan *Quality-Risk*), kunci slot, *Acak Serasi AI*, Personal Color 5 rona Nusantara, & ekspor kartu PNG. |
| **`/ux`** | Anggota 2 | Live | **Hub UI/UX Anggota 2**: Studi kasus *Before vs After* (`-758` baris), Design System WCAG AAA (`Inter` + `JetBrains Mono`), 3 Persona B2B, Sitemap, & Audit Interaktif **10 Heuristik Jakob Nielsen** (`mean severity 0,20/4,00`) + Ekspor Bab IV. |
| **`/kuesioner`, `/sus`, `/api/kuesioner`** | Anggota 3 | Live | Instrumen daring 5 tugas **ISO 9241-11** + 10 butir **SUS (Brooke, 1996)** + 4 validasi B2B; dashboard statistik otomatis (Sauro–Lewis Grade, *Cronbach's Alpha*, *Welch t-test*, *Cohen's d*, impor/ekspor CSV, & generator Bab IV). |
| **`/about`** | Tim 3 Orang | Live | Pusat riset terpadu menampilkan profil 3 anggota tim, tabel benchmark 4 arsitektur Hybrid RAG, dan telemetri dinamis 15 model ML. |
| **`/profile`, `/admin`, `/privacy`, `/terms`** | Core | Live | Shortlist & Koleksi Bundling B2B (`/profile`), Portal Admin audit 1.000 SKU & telemetri ML terproteksi HMAC-SHA256 (`/admin`), serta kepatuhan privasi UU PDP & dataset UCSD (`/privacy`, `/terms`). |
