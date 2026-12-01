# Laporan Evaluasi Kuantitatif LookU Hybrid RAG (Siap Bab 4 Skripsi)

- **Tanggal Pengujian**: 2026-12-01T14:46:06.509Z
- **Dataset Sumber Tunggal**: `McAuley-Lab/Amazon-Reviews-2023` (`Clothing_Shoes_and_Jewelry` — Hou et al., 2024, UC San Diego)
- **Ukuran Katalog Terindeks (Serving Subset)**: 1000 SKU Terkurasi Stratifikasi (dari 8.156 SKU Bersih · 732 Brand Nyata · 1000 Foto Produk Asli CDN Amazon · 0% Gambar AI)
- **Model Embedding**: `gemini-embedding-001` (Matryoshka 256 dimensi, int8 L2-normalized · 1000/1000 SKU terindeks di `data/rag-index.json`; query run ini menggunakan graceful BM25 + Stage-3 Knapsack fallback karena kuota harian Free Tier `gemini-embedding-001` (1.000 req/hari) terpakai untuk membangun indeks 1.000 SKU di hari yang sama)
- **Model Generatif Baseline 0**: `gemini-2.5-flash` (Tanpa RAG / No-Catalog Grounding)
- **Jumlah Skenario Uji**: 36 skenario nyata terkalibrasi harga USD→IDR Rp 16.000/USD (9 Pria, 9 Hijab/Modest, 9 Wanita, 9 Owned-Item Mix & Match); Baseline 0 Vanilla LLM diuji pada 12 skenario stratifikasi (3 per kohort, total 36 item digenerasi).

## Tabel Perbandingan 4 Arsitektur (Vanilla LLM vs Ablation RAG)

| Metrik Evaluasi | Baseline 0: Vanilla Gemini (No-RAG) | Baseline A: Naive Keyword | Baseline B: BM25 + Hard Filter | **LookU Proposed: 3-Stage Hybrid RAG (BM25 Fallback · 256-d Index Ready)** |
| --- | :---: | :---: | :---: | :---: |
| **Catalog Groundedness (SKU Nyata)** | 0% (item: 0%) | 100% | 100% | **100%** |
| **Tingkat Halusinasi Produk (Lebih Rendah = Lebih Baik)** | **100%** | 0.0% | 0.0% | **0.0%** |
| **URL Produk Tidak Terverifikasi / Rekaan** | **100%** | 0.0% | 0.0% | **0.0%** |
| **Akurasi Constraint Gender & Hijab** | 100% | 47.2% | 100% | **100%** |
| **Kepatuhan Batas Budget Rupiah** | 72.7%* | 8% | 8% | **100%** |
| **Relevansi Acara (Occasion Precision)** | N/A (ungrounded) | 91.4% | 91.2% | **90.3%** |
| **Harmoni Kontras Warna (2–3 Tone)** | 83.3% | 44.4% | 50% | **100%** |
| **Rata-rata Latensi** | 1501 ms (LLM) | 1.63 ms | 0.75 ms | **0.95 ms** (P95: 1.66 ms) |

> *Catatan*: Kepatuhan budget pada Baseline 0 Vanilla LLM dihitung berdasarkan estimasi harga **rekaan model sendiri** (bukan harga riil SKU terindeks), sehingga tidak terjamin keberadaannya di e-commerce Amazon. Seluruh 4 model Machine Learning analitik B2B (`/analytics`) tetap dilatih pada **keseluruhan 8.156 SKU bersih & 16.326 transaksi terverifikasi**; katalog 1000 SKU di atas merupakan *stratified online serving index* yang mematuhi batas kuota harian Free Tier `gemini-embedding-001` (1.000 req/hari), payload serverless Vercel (<4,5 MB), dan latensi in-memory Hybrid RAG (<2 ms).

## Bukti Empiris Halusinasi pada Baseline 0 (`gemini-2.5-flash` Tanpa RAG)
- **P01** (*"Outfit wawancara kerja pria rapi kemeja formal budget 1.6jt"*): 0/3 item cocok katalog nyata. Contoh output fiktif/tak terverifikasi: `Amazon Essentials — Men's Slim-Fit Dress Shirt` (Rp 320.000, URL: `https://www.amazon.com/dp/B07L5D2Q1F`); `Dockers — Men's Straight-Fit Flat-Front Pant` (Rp 640.000, URL: `https://www.amazon.com/dp/B07PH9J33D`)
- **P02** (*"Cari baju kuliah cowok santai kaos dan jeans budget maksimal 1.2jt"*): 0/3 item cocok katalog nyata. Contoh output fiktif/tak terverifikasi: `Hanes — Men's Crewneck T-Shirt (2-Pack)` (Rp 160.000, URL: `https://www.amazon.com/dp/B07P82R4R5`); `Levi's — Men's Athletic-Fit Jeans` (Rp 800.000, URL: `https://www.amazon.com/dp/B07535R1X6`)
- **P03** (*"Outfit hangout kafe pria gaya streetwear hoodie dan sneakers budget 1.4jt"*): 0/3 item cocok katalog nyata. Contoh output fiktif/tak terverifikasi: `Champion — Men's Fleece Pullover Hoodie` (Rp 480.000, URL: `https://www.amazon.com/dp/B077Z8Q7J8`); `Adidas — Men's Slim Tapered Jogger Pants` (Rp 640.000, URL: `https://www.amazon.com/dp/B07D38R1QG`)

## Kesimpulan Ilmiah Singkat untuk Bab 4
1. **Eliminasi Halusinasi (Vanilla LLM vs Hybrid RAG)**: Tanpa RAG, Vanilla Gemini (`gemini-2.5-flash`) menghasilkan tingkat halusinasi produk sebesar **100%** (dan **100%** URL produk Amazon `/dp/...` yang tidak terverifikasi di katalog). Dengan **LookU 3-Stage Hybrid RAG**, seluruh rekomendasi 100% terikat pada 1000 SKU nyata `McAuley-Lab/Amazon-Reviews-2023` (**0.0% halusinasi**).
2. **Hard Metadata Filter**: Meningkatkan akurasi kepatuhan gender & modest/hijab dari **47.2%** (Naive Keyword) menjadi **100%** (0% kebocoran lintas gender atau item non-hijab).
3. **Stage 3 Budget-Aware Knapsack Solver**: Menaikkan kepatuhan batas budget Rupiah secara riil dari **8%** (Naive) dan **8%** (BM25) menjadi **100%**.
4. **Cross-Slot Color Harmony Reranking (dengan Zero-Downtime BM25 Fallback)**: Meningkatkan harmoni kontras warna setelan dari **50%** menjadi **100%** dengan relevansi acara **90.3%** pada latensi retrieval in-memory hanya **0.95 ms** (seluruh 1000/1000 vektor 256-d SKU telah tersimpan di `data/rag-index.json` dan aktif otomatis begitu kuota harian embedding tersedia).
