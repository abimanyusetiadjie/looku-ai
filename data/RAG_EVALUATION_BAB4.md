# Laporan Evaluasi Kuantitatif LookU Hybrid RAG (Siap Bab 4 Skripsi)

- **Tanggal Pengujian**: 2026-11-28T05:53:14.205Z
- **Ukuran Katalog Terindeks**: 913 SKU 100% Real E-Commerce (17 Brand Nyata · 913 Foto Produk Asli WebP · 0% Gambar AI)
- **Model Embedding**: `gemini-embedding-001` (Matryoshka 256 dimensi, int8 L2-normalized)
- **Model Generatif Baseline 0**: `gemini-3.5-flash-lite` (Tanpa RAG / No-Catalog Grounding)
- **Jumlah Skenario Uji**: 36 skenario nyata (9 Pria, 9 Hijab/Modest, 9 Wanita, 9 Owned-Item Mix & Match); Baseline 0 Vanilla LLM diuji pada 12 skenario stratifikasi (3 per kohort, total 37 item digenerasi).

## Tabel Perbandingan 4 Arsitektur (Vanilla LLM vs Ablation RAG)

| Metrik Evaluasi | Baseline 0: Vanilla Gemini (No-RAG) | Baseline A: Naive Keyword | Baseline B: BM25 + Hard Filter | **LookU Proposed: 3-Stage Hybrid RAG (256-d)** |
| --- | :---: | :---: | :---: | :---: |
| **Catalog Groundedness (SKU Nyata)** | 0% (item: 0%) | 100% | 100% | **100%** |
| **Tingkat Halusinasi Produk (Lebih Rendah = Lebih Baik)** | **100%** | 0.0% | 0.0% | **0.0%** |
| **URL Produk Tidak Terverifikasi / Rekaan** | **100%** | 0.0% | 0.0% | **0.0%** |
| **Akurasi Constraint Gender & Hijab** | 91.7% | 72.2% | 100% | **100%** |
| **Kepatuhan Batas Budget Rupiah** | 90.9%* | 32% | 36% | **96%** |
| **Relevansi Acara (Occasion Precision)** | N/A (ungrounded) | 80.8% | 87.7% | **85%** |
| **Harmoni Kontras Warna (2–3 Tone)** | 100% | 69.4% | 63.9% | **94.4%** |
| **Rata-rata Latensi** | 1202.2 ms (LLM) | 0.71 ms | 0.37 ms | **0.47 ms** (P95: 0.95 ms) |

> *Catatan*: Kepatuhan budget pada Baseline 0 Vanilla LLM dihitung berdasarkan estimasi harga **rekaan model sendiri** (bukan harga riil SKU terindeks), sehingga tidak terjamin keberadaannya di e-commerce.

## Bukti Empiris Halusinasi pada Baseline 0 (Vanilla Gemini 2.5 Flash Tanpa RAG)
- **P01** (*"Outfit wawancara kerja pria rapi budget 600rb"*): 0/3 item cocok katalog nyata. Contoh output fiktif/tak terverifikasi: `M231 — Kemeja Kerja Formal Pria Lengan Panjang Slim Fit` (Rp 165.000, URL: `https://shopee.co.id/Kemeja-Kerja-Formal-Pria-Lengan-Panjang-Slim`); `Heymale — Celana Bahan Formal Pria Slacks Regular Fit` (Rp 219.000, URL: `https://shopee.co.id/Celana-Bahan-Formal-Pria-Slacks-Regular-Fit-`)
- **P02** (*"Cari baju kuliah cowok santai budget maksimal 450rb"*): 0/3 item cocok katalog nyata. Contoh output fiktif/tak terverifikasi: `Erigo — Kaos Polos Oversize Cotton Combed 24s` (Rp 95.000, URL: `https://shopee.co.id/Kaos-Polos-Oversize-Cotton-Combed-24s-i.4567`); `Roughneck — Celana Chino Panjang Pria Slim Fit Casual` (Rp 189.000, URL: `https://shopee.co.id/Celana-Chino-Panjang-Pria-Slim-Fit-Casual-i.`)
- **P03** (*"Outfit hangout kafe pria gaya streetwear budget 500rb"*): 0/3 item cocok katalog nyata. Contoh output fiktif/tak terverifikasi: `Sch — Graphic Tee Streetwear Oversize Pria` (Rp 135.000, URL: `https://shopee.co.id/Graphic-Tee-Streetwear-Oversize-Pria-i.78901`); `Cosmic — Cargo Pants Panjang Pria Streetwear Utility` (Rp 210.000, URL: `https://shopee.co.id/Cargo-Pants-Panjang-Pria-Streetwear-Utility-`)

## Kesimpulan Ilmiah Singkat untuk Bab 4
1. **Eliminasi Halusinasi (Vanilla LLM vs Hybrid RAG)**: Tanpa RAG, Vanilla Gemini 2.5 Flash menghasilkan tingkat halusinasi produk sebesar **100%** (dan **100%** URL produk tidak terverifikasi/rekaan). Dengan **LookU 3-Stage Hybrid RAG**, seluruh rekomendasi 100% terikat pada 913 SKU nyata (**0.0% halusinasi**).
2. **Hard Metadata Filter**: Meningkatkan akurasi kepatuhan gender & modest/hijab dari **72.2%** (Naive Keyword) menjadi **100%** (0% kebocoran lintas gender atau item non-hijab).
3. **Stage 3 Budget-Aware Knapsack Solver**: Menaikkan kepatuhan batas budget Rupiah secara riil dari **32%** (Naive) dan **36%** (BM25) menjadi **96%**.
4. **Cross-Slot Color Harmony Reranking + Gemini 256-d Vector**: Meningkatkan harmoni kontras warna setelan dari **63.9%** menjadi **94.4%** dengan relevansi acara **85%** pada latensi retrieval in-memory hanya **0.47 ms**.
