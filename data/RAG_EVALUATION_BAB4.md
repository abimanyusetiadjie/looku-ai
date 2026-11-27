# Laporan Evaluasi Kuantitatif LookU Hybrid RAG (Siap Bab 4 Skripsi)

- **Tanggal Pengujian**: 2026-11-27T10:46:47.556Z
- **Ukuran Katalog Terindeks**: 888 SKU 100% Real E-Commerce (24 Brand Nyata · 888 Foto Produk Asli WebP · 0% Gambar AI)
- **Model Embedding**: `gemini-embedding-001` (Matryoshka 256 dimensi, int8 L2-normalized)
- **Model Generatif Baseline 0**: `gemini-3.5-flash-lite` (Tanpa RAG / No-Catalog Grounding)
- **Jumlah Skenario Uji**: 36 skenario nyata (9 Pria, 9 Hijab/Modest, 9 Wanita, 9 Owned-Item Mix & Match); Baseline 0 Vanilla LLM diuji pada 12 skenario stratifikasi (3 per kohort, total 36 item digenerasi).

## Tabel Perbandingan 4 Arsitektur (Vanilla LLM vs Ablation RAG)

| Metrik Evaluasi | Baseline 0: Vanilla Gemini (No-RAG) | Baseline A: Naive Keyword | Baseline B: BM25 + Hard Filter | **LookU Proposed: 3-Stage Hybrid RAG (256-d)** |
| --- | :---: | :---: | :---: | :---: |
| **Catalog Groundedness (SKU Nyata)** | 0% (item: 0%) | 100% | 100% | **100%** |
| **Tingkat Halusinasi Produk (Lebih Rendah = Lebih Baik)** | **100%** | 0.0% | 0.0% | **0.0%** |
| **URL Produk Tidak Terverifikasi / Rekaan** | **100%** | 0.0% | 0.0% | **0.0%** |
| **Akurasi Constraint Gender & Hijab** | 91.7% | 72.2% | 100% | **100%** |
| **Kepatuhan Batas Budget Rupiah** | 100%* | 16% | 16% | **100%** |
| **Relevansi Acara (Occasion Precision)** | N/A (ungrounded) | 82.2% | 86.3% | **87%** |
| **Harmoni Kontras Warna (2–3 Tone)** | 100% | 55.6% | 55.6% | **100%** |
| **Rata-rata Latensi** | 1495.2 ms (LLM) | 0.59 ms | 0.3 ms | **0.38 ms** (P95: 0.66 ms) |

> *Catatan*: Kepatuhan budget pada Baseline 0 Vanilla LLM dihitung berdasarkan estimasi harga **rekaan model sendiri** (bukan harga riil SKU terindeks), sehingga tidak terjamin keberadaannya di e-commerce.

## Bukti Empiris Halusinasi pada Baseline 0 (Vanilla Gemini 2.5 Flash Tanpa RAG)
- **P01** (*"Outfit wawancara kerja pria rapi budget 600rb"*): 0/3 item cocok katalog nyata. Contoh output fiktif/tak terverifikasi: `M231 — Kemeja Kerja Formal Pria Lengan Panjang Slim Fit` (Rp 165.000, URL: `https://shopee.co.id/Kemeja-Kerja-Formal-Pria-Lengan-Panjang-Slim`); `Hody — Celana Bahan Formal Pria Slacks Regular Fit` (Rp 185.000, URL: `https://shopee.co.id/Celana-Bahan-Formal-Pria-Slacks-Regular-Fit-`)
- **P02** (*"Cari baju kuliah cowok santai budget maksimal 450rb"*): 0/3 item cocok katalog nyata. Contoh output fiktif/tak terverifikasi: `Erigo — Kaos Polos Oversize Cotton Combed 24s` (Rp 120.000, URL: `https://shopee.co.id/Kaos-Polos-Oversize-Cotton-Combed-24s-i.1234`); `Heymale — Celana Chino Panjang Pria Casual Slim Fit` (Rp 180.000, URL: `https://shopee.co.id/Celana-Chino-Panjang-Pria-Casual-Slim-Fit-i.`)
- **P03** (*"Outfit hangout kafe pria gaya streetwear budget 500rb"*): 0/3 item cocok katalog nyata. Contoh output fiktif/tak terverifikasi: `Cosmic — Graphic T-Shirt Streetwear Boxy Fit` (Rp 150.000, URL: `https://shopee.co.id/Graphic-T-Shirt-Streetwear-Boxy-Fit-i.123456`); `Roughneck — Cargo Pants Panjang Pria Multiple Pocket` (Rp 210.000, URL: `https://shopee.co.id/Cargo-Pants-Panjang-Pria-Multiple-Pocket-i.1`)

## Kesimpulan Ilmiah Singkat untuk Bab 4
1. **Eliminasi Halusinasi (Vanilla LLM vs Hybrid RAG)**: Tanpa RAG, Vanilla Gemini 2.5 Flash menghasilkan tingkat halusinasi produk sebesar **100%** (dan **100%** URL produk tidak terverifikasi/rekaan). Dengan **LookU 3-Stage Hybrid RAG**, seluruh rekomendasi 100% terikat pada 594 SKU nyata (**0.0% halusinasi**).
2. **Hard Metadata Filter**: Meningkatkan akurasi kepatuhan gender & modest/hijab dari **72.2%** (Naive Keyword) menjadi **100%** (0% kebocoran lintas gender atau item non-hijab).
3. **Stage 3 Budget-Aware Knapsack Solver**: Menaikkan kepatuhan batas budget Rupiah secara riil dari **16%** (Naive) dan **16%** (BM25) menjadi **100%**.
4. **Cross-Slot Color Harmony Reranking + Gemini 256-d Vector**: Meningkatkan harmoni kontras warna setelan dari **55.6%** menjadi **100%** dengan relevansi acara **87%** pada latensi retrieval in-memory hanya **0.38 ms**.
