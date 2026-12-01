# Laporan CRISP-DM Data Understanding & Data Preprocessing — LookU B2B Fashion

**Tanggal Generasi:** `2026-12-01T12:35:47.108721+00:00`  
**Sumber Dataset Resmi:** `McAuley-Lab/Amazon-Reviews-2023` — Kategori **`Clothing_Shoes_and_Jewelry`** (Hou et al., 2024, *Bridging Language and Items for Retrieval and Recommendation*, `arXiv:2403.03952`, McAuley Lab, University of California San Diego).  
**Metode Pengambilan Sampel:** *Deterministic Streaming Sampling* mengambil 30.000 baris metadata produk mentah dan 50.000 baris catatan transaksi/ulasan mentah tanpa mengubah nilai *null*, *outlier*, maupun kategori luar ruang lingkup.

---

## 1. Profil Data Mentah (Kotor) & Funnel Pembersihan Produk (`raw_meta_30k.csv` → `clean_products.csv`)

- **Total Data Mentah (Kotor):** `30,000` baris
- **Total Data Bersih Final:** **`8,156` SKU** (`27.19%` lolos standar kualitas) dari **`4,093` brand unik**
- **Nilai Hilang (*Missing Values*) pada Data Mentah:** `price_raw` kosong **`13,935`** baris, `department_raw` kosong `2,092`, `cat_l4` kosong `1,724`, `date_first_available_raw` kosong `635`, `store` kosong `73`, `image_large` kosong `6`.

| Tahap Pembersihan (Data Cleaning Funnel) | Sisa Baris | Baris Dihapus | Alasan Penghapusan |
| :--- | :---: | :---: | :--- |
| 0. Data Mentah (Raw Hugging Face) | `30,000` | `-0` | Sampel awal meta_Clothing_Shoes_and_Jewelry.jsonl |
| 1. Hapus Duplikat parent_asin | `30,000` | `-0` | Duplikasi identitas SKU unik |
| 2. Filter Harga Valid (price > 0) | `16,065` | `-13,935` | Harga kosong (None) atau non-numerik |
| 3. Filter Ruang Lingkup Fashion Dewasa Siap Pakai | `8,352` | `-7,713` | Mengeluarkan kategori luar ruang lingkup (Jewelry, Watches, Baby/Kids, Costumes/Novelty, Lingerie/Swimwear) |
| 4. Filter Kelengkapan Metadata Wajib | `8,215` | `-137` | Brand (store), URL gambar, atau tanggal rilis (Date First Available) kosong/tidak valid |
| 5. Penanganan Outlier Harga ($5–$250 USD) | `8,156` | `-59` | Menghapus outlier harga ekstrem di bawah $5 atau di atas $250 USD |

### Distribusi 5 Kategori Utama & Harga Data Bersih (`clean_products.csv`)
- **Rentang Harga (USD):** Min `5.0 USD` · Median `29.99 USD` · Rata-rata `40.27 USD` · Maks `250.0 USD`
- **Sebaran Gender:** Wanita `5,610` SKU · Pria `2,546` SKU

| Kategori B2B LookU | Jumlah SKU Bersih | Porsi (%) |
| :--- | :---: | :---: |
| `atasan` | `3,231` | `39.6%` |
| `sepatu` | `2,284` | `28.0%` |
| `outer_hijab` | `1,070` | `13.1%` |
| `aksesoris` | `894` | `11.0%` |
| `bawahan` | `677` | `8.3%` |

---

## 2. Profil Data Mentah (Kotor) & Funnel Pembersihan Transaksi (`raw_reviews_50k.csv` → `clean_reviews_2020_2023.csv`)

- **Total Data Mentah (Kotor):** `50,000` baris
- **Total Data Bersih Final:** **`16,326` transaksi terverifikasi** (`32.65%`) pada **`38` bulan penuh** (`2020-01` s.d. `2023-02`)
- **Statistik Volume Bulanan:** Min `228` · Median `408.0` · Rata-rata `429.6` · Maks `660` transaksi/bulan

| Tahap Pembersihan (Data Cleaning Funnel) | Sisa Baris | Baris Dihapus | Alasan Penghapusan |
| :--- | :---: | :---: | :--- |
| 0. Data Mentah (Raw Hugging Face) | `50,000` | `-0` | Sampel awal review_Clothing_Shoes_and_Jewelry.jsonl |
| 1. Hapus Duplikat Transaksi (user+asin+timestamp) | `49,985` | `-15` | Duplikasi log ulasan/pembelian |
| 2. Filter Timestamp & Rating Valid (1–5) | `49,985` | `-0` | Timestamp rusak atau rating di luar skala 1–5 |
| 3. Filter Pembelian Terverifikasi (verified_purchase = True) | `32,425` | `-17,560` | Membuang ulasan non-terverifikasi agar hanya mencerminkan transaksi pembelian nyata |
| 4. Filter Jendela Waktu Terbaru (Jan 2020 – Feb 2023 · 38 Bulan Penuh) | `16,326` | `-16,099` | Mengeluarkan data pra-2020 dan bulan parsial Mar 2023 (177 baris) agar deret waktu bulanan konsisten |
