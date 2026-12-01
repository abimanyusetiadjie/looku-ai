# Product Requirements Document (PRD) — LookU B2B Fashion E-Commerce Intelligence

**Domain Produksi:** [https://looku.site](https://looku.site)  
**Target Platform:** Next.js 14 App Router · TypeScript · Tailwind CSS · Supabase PostgreSQL · Python ML (`scikit-learn`)  
**Fokus Capstone & Tugas Akhir:** Tim 3 Orang (Anggota 1 UI/UX · Anggota 2 SUS Usability · Anggota 3 Prediksi Penjualan & Segmentasi Usia B2B)

---

## 1. Visi Produk B2B E-Commerce Fashion

**LookU** berevolusi dari aplikasi asisten gaya pribadi menjadi **Platform B2B E-Commerce Fashion Intelligence** berbasis **913 SKU packshot murni tanpa model manusia** dari **17 brand resmi Indonesia** (*Benang Jarum, Buttonscarves, Tenue de Attire, Screamous, Cardinal, Prabu, Nappa Milano, Cloxvox, Zyta Delia, Hush Puppies ID, Obermain ID, Povilo, Russ & Co, Ageless Galaxy, Mills, Torch, Hijack Sandals*).  

Platform ini membantu pemilik brand, penjual marketplace, dan merchandiser merencanakan stok, harga, diskon, serta komposisi produk melalui sinergi **3 Divisi Capstone**:
1. **Divisi 1 (Anggota 1 — UI/UX Engineering):** Perancangan ulang antarmuka minimalis (*Indyx × COS × Alta*), *Design System*, *Information Architecture*, dan **Evaluasi 10 Heuristik Jakob Nielsen**.
2. **Divisi 2 (Anggota 2 — Usability & Satisfaction):** Sistem pengumpulan & analitik **System Usability Scale (SUS)**, **ISO 9241-11 Task Completion**, **Cronbach's Alpha**, serta perbandingan **Pra vs Pasca Redesign** (`Welch t-test & Cohen's d`).
3. **Divisi 3 (Anggota 3 — Predictive B2B Analytics):** Mesin **Prediksi Penjualan per SKU (`Produk A vs B`)**, **Time-Series Forecasting Kategori**, **Feature Importance Variabel Pembelian**, dan **Segmentasi Rentang Usia Pembeli (`18–24` s.d. `55+` + K-Means 4 Persona)** menggunakan dataset publik terverifikasi.

---

## 2. Daftar Modul & Status Produksi

| Rute / Modul | Pemilik | Status | Deskripsi Fungsional |
| :--- | :---: | :---: | :--- |
| **`/` & `/api/chat`** | Core AI | Live | AI Fashion Assistant berbasis **3-Stage Multimodal Hybrid RAG** (`0.0%` halusinasi, `0.47 ms` retrieval, Vision foto upload). |
| **`/lookbook` & `/api/catalog`** | Anggota 1 | Live | Galeri COS **913 SKU packshot murni** dari 17 brand Indonesia lengkap filter kategori, gender/hijab, brand, harga, & tautan toko resmi/Shopee. |
| **`/studio` & `/api/studio/shuffle`** | Anggota 1 | Live | Papan **Flat-Lay 4-Slot**, Kunci Slot, **Acak Serasi AI**, Personal Color 5 rona kulit Nusantara, & Export Kartu PNG. |
| **`/ux`** | Anggota 1 | Live | **Hub UI/UX Anggota 1**: Studi kasus *Before vs After*, palet token WCAG AAA + UI Kit, 3 Persona B2B, Sitemap, & Audit Interaktif **10 Heuristik Nielsen** + Ekspor Bab 4. |
| **`/kuesioner` & `/api/kuesioner`** | Anggota 2 | Live | Kuesioner multi-langkah: profil responden, **5 Skenario Tugas ISO 9241-11**, 10 butir **SUS (Brooke, 1996)**, & 4 dimensi validasi B2B. |
| **`/sus`** | Anggota 2 | Live | **Hub Evaluasi SUS**: Benchmark gauge `68,0`, Sauro–Lewis CGS Grade (`A+..F`), Cronbach's $\alpha$, diagnostik `Q1–Q10`, Import/Ekspor CSV, & Generator Laporan Bab 4. |
| **`/analytics` & `/api/b2b/*`** | Anggota 3 | Live | **Dashboard B2B Prediksi Penjualan & Segmentasi Usia**: Simulator `Baju A vs Celana B` (horizon 30/60/90h, diskon, momen), Forecasting 3 metode (**MAPE 5,73%**), Regresi (**R² 0,9594**), Matriks Usia × Kategori, K-Means 4 Persona (**Silhouette 0,4118**), & Peringkat 913 SKU. |
| **`/about`** | Tim 3 Orang | Live | Pusat riset terpadu yang merangkum kontribusi 3 Divisi Capstone dan **Benchmark 4 Arsitektur Hybrid RAG**. |
| **`/profile`, `/privacy`, `/terms`** | Core | Live | Lemari digital tersimpan (localStorage/cloud) serta kepatuhan privasi & afiliasi. |
