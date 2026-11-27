# Laporan Evaluasi Kuantitatif LookU Hybrid RAG (Siap Bab 4 Skripsi)

- **Tanggal Pengujian**: 2026-11-27T09:16:00.552Z
- **Ukuran Katalog Terindeks**: 610 SKU 100% Real E-Commerce (151 Brand Nyata · 575 Foto Produk Asli WebP · 0% Gambar AI)
- **Model Embedding**: `gemini-embedding-001` (Matryoshka 256 dimensi, int8 L2-normalized)
- **Model Generatif Baseline 0**: `gemini-2.5-flash` (Tanpa RAG / No-Catalog Grounding)
- **Jumlah Skenario Uji**: 36 skenario nyata (9 Pria, 9 Hijab/Modest, 9 Wanita, 9 Owned-Item Mix & Match); Baseline 0 Vanilla LLM diuji pada 12 skenario stratifikasi (3 per kohort, total 33 item digenerasi).

## Tabel Perbandingan 4 Arsitektur (Vanilla LLM vs Ablation RAG)

| Metrik Evaluasi | Baseline 0: Vanilla Gemini (No-RAG) | Baseline A: Naive Keyword | Baseline B: BM25 + Hard Filter | **LookU Proposed: 3-Stage Hybrid RAG (256-d)** |
| --- | :---: | :---: | :---: | :---: |
| **Catalog Groundedness (SKU Nyata)** | 0% (item: 0%) | 100% | 100% | **100%** |
| **Tingkat Halusinasi Produk (Lebih Rendah = Lebih Baik)** | **100%** | 0.0% | 0.0% | **0.0%** |
| **URL Produk Tidak Terverifikasi / Rekaan** | **100%** | 0.0% | 0.0% | **0.0%** |
| **Akurasi Constraint Gender & Hijab** | 91.7% | 55.6% | 100% | **100%** |
| **Kepatuhan Batas Budget Rupiah** | 100%* | 32% | 28% | **100%** |
| **Relevansi Acara (Occasion Precision)** | N/A (ungrounded) | 87% | 88.9% | **88.7%** |
| **Harmoni Kontras Warna (2–3 Tone)** | 100% | 75% | 83.3% | **97.2%** |
| **Rata-rata Latensi** | 1611.1 ms (LLM) | 0.55 ms | 0.36 ms | **0.58 ms** (P95: 1.29 ms) |

> *Catatan*: Kepatuhan budget pada Baseline 0 Vanilla LLM dihitung berdasarkan estimasi harga **rekaan model sendiri** (bukan harga riil SKU terindeks), sehingga tidak terjamin keberadaannya di e-commerce.

## Bukti Empiris Halusinasi pada Baseline 0 (Vanilla Gemini 2.5 Flash Tanpa RAG)
- **P01** (*"Outfit wawancara kerja pria rapi budget 600rb"*): 0/3 item cocok katalog nyata. Contoh output fiktif/tak terverifikasi: `Cardinal — Kemeja Pria Lengan Panjang Slim Fit` (Rp 189.000, URL: `https://shopee.co.id/Kemeja-Pria-Lengan-Panjang-Slim-Fit-Cardinal`); `Jobb — Celana Panjang Formal Pria Slim Fit` (Rp 249.000, URL: `https://shopee.co.id/Celana-Panjang-Formal-Pria-Slim-Fit-Jobb-i.8`)
- **P02** (*"Cari baju kuliah cowok santai budget maksimal 450rb"*): 0/3 item cocok katalog nyata. Contoh output fiktif/tak terverifikasi: `Erigo — Kaos Polos Oversize Cotton Combed 30s` (Rp 85.000, URL: `https://shopee.co.id/Kaos-Polos-Oversize-Cotton-Combed-30s-Erigo-`); `Watchout! — Celana Chino Pria Slim Fit` (Rp 199.000, URL: `https://shopee.co.id/Celana-Chino-Pria-Slim-Fit-Watchout!-i.99887`)
- **P03** (*"Outfit hangout kafe pria gaya streetwear budget 500rb"*): 0/3 item cocok katalog nyata. Contoh output fiktif/tak terverifikasi: `Thanksinsomnia — T-Shirt Oversize Grafis Distro` (Rp 125.000, URL: `https://shopee.co.id/T-Shirt-Oversize-Grafis-Distro-Thanksinsomni`); `Roughneck 1991 — Cargo Pants Pria Ripstop` (Rp 189.000, URL: `https://shopee.co.id/Cargo-Pants-Pria-Ripstop-Roughneck-1991-i.24`)

## Kesimpulan Ilmiah Singkat untuk Bab 4
1. **Eliminasi Halusinasi (Vanilla LLM vs Hybrid RAG)**: Tanpa RAG, Vanilla Gemini 2.5 Flash menghasilkan tingkat halusinasi produk sebesar **100%** (dan **100%** URL produk tidak terverifikasi/rekaan). Dengan **LookU 3-Stage Hybrid RAG**, seluruh rekomendasi 100% terikat pada 594 SKU nyata (**0.0% halusinasi**).
2. **Hard Metadata Filter**: Meningkatkan akurasi kepatuhan gender & modest/hijab dari **55.6%** (Naive Keyword) menjadi **100%** (0% kebocoran lintas gender atau item non-hijab).
3. **Stage 3 Budget-Aware Knapsack Solver**: Menaikkan kepatuhan batas budget Rupiah secara riil dari **32%** (Naive) dan **28%** (BM25) menjadi **100%**.
4. **Cross-Slot Color Harmony Reranking + Gemini 256-d Vector**: Meningkatkan harmoni kontras warna setelan dari **83.3%** menjadi **97.2%** dengan relevansi acara **88.7%** pada latensi retrieval in-memory hanya **0.58 ms**.
