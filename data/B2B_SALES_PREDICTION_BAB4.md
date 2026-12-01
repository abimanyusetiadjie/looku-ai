# Evaluasi Model Machine Learning (Zero Target Leakage) — LookU B2B Fashion

**Tanggal Generasi:** `2026-12-01T12:41:10.469938+00:00`  
**Dataset Publik Terverifikasi (Sumber Tunggal):** `McAuley-Lab/Amazon-Reviews-2023` — Kategori **`Clothing_Shoes_and_Jewelry`** (Hou et al., 2024, *arXiv:2403.03952*, McAuley Lab, University of California San Diego).  
**Ringkasan CRISP-DM Preprocessing:** `30,000` produk mentah → **`8,156` SKU bersih** (`4,093` brand) · `50,000` ulasan mentah → **`16,326` transaksi `verified_purchase`** (`38` bulan penuh `2020-01` s.d. `2023-02`).

---

## 1. Komparasi 3 Model Regresi Prediksi Permintaan SKU (`log1p(rating_number)`)

Split data: **`6,524` latih (80%) / `1,632` uji (20%)** + **5-Fold Cross-Validation**.  
Seluruh fitur input `X` murni berupa atribut katalog & usia tayang (tanpa `rating_number` atau turunan target di `X` — **0% target leakage**).

| Model Regresi | Test `R²` | 5-Fold CV `R²` | MAE (log) | RMSE (log) | MAPE (log %) | Median Abs Error (Ulasan) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Gradient Boosting Regressor** | `0.4942` | `0.4646 ± 0.0128` | `1.2281` | `1.5746` | `29.22%` | `416.1` |
| **Random Forest Regressor** | `0.4837` | `0.4499 ± 0.0102` | `1.2477` | `1.5909` | `29.03%` | `432.3` |
| **Ridge Regression** | `0.2694` | `0.263 ± 0.0126` | `1.5` | `1.8925` | `41.69%` | `425.0` |

**Model Terbaik:** `Gradient Boosting Regressor` · **Elastisitas Harga Empiris (Ridge `β`):** `-0.5922`

### Peringkat Variabel Pengaruh Permintaan (Feature Importance)
| Peringkat | Variabel Katalog / Produk | Bobot Pengaruh (%) |
| :---: | :--- | :---: |
| 1 | Rating Kualitas Produk (1–5) | **35.44%** |
| 2 | Usia Tayang Produk (Hari) | **17.65%** |
| 3 | Skala Katalog Brand (Store SKUs) | **9.81%** |
| 4 | Harga Produk (log USD) | **9.21%** |
| 5 | Panjang Deskripsi Produk | **7.66%** |
| 6 | Jumlah Foto Katalog Produk | **4.96%** |
| 7 | Jumlah Kata Judul Produk | **4.11%** |
| 8 | Kelengkapan Poin Fitur Produk | **3.88%** |
| 9 | Sub-Kategori Jenis Pakaian | **3.4%** |
| 10 | Kategori Utama Pakaian | **2.94%** |

---

## 2. Komparasi 3 Model Klasifikasi *High-Demand SKU* (Top 25% per Kohort Tahun Rilis)

Proporsi kelas positif (*High-Demand*): **`25.05%`** (Stratified 80/20 Split + 5-Fold Stratified CV, tanpa kolom usia produk di `X`).

| Model Klasifikasi | Test ROC-AUC | 5-Fold CV AUC | Accuracy | Precision | Recall | F1-Score |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Gradient Boosting Classifier** | `0.757` | `0.7525 ± 0.0145` | `66.12%` | `39.94%` | `69.93%` | `0.5084` |
| **Random Forest Classifier** | `0.7503` | `0.7524 ± 0.0142` | `67.34%` | `40.91%` | `68.22%` | `0.5115` |
| **Logistic Regression** | `0.7169` | `0.707 ± 0.0156` | `64.03%` | `38.32%` | `71.39%` | `0.4987` |

**Model Klasifikasi Terbaik:** `Gradient Boosting Classifier`

---

## 3. Komparasi 3 Model Time-Series Forecasting (Hold-Out `6` Bulan Terakhir: `2022-09` s.d. `2023-02`)

Data latih temporal: **`32` bulan** (`2020-01`–`2022-08`) · Data uji hold-out: **`6` bulan** (`2022-09`–`2023-02`).

| Metode Forecasting | MAE (Transaksi/Bln) | RMSE (Transaksi/Bln) | MAPE (%) |
| :--- | :---: | :---: | :---: |
| **Holt Damped Exponential Smoothing** | `56.17` | `63.23` | `13.92%` |
| **Seasonal Lag Ridge Forecaster** | `67.28` | `85.51` | `15.33%` |
| **3-Month Moving Average** | `60.3` | `65.45` | `15.51%` |

**Metode Forecasting Terbaik:** `Holt Damped Exponential Smoothing`

---

## 4. Segmentasi Portofolio Produk B2B (K-Means `k = 4`, Silhouette Score = `0.244`)

| Segmen Portofolio B2B | Jumlah SKU | Porsi (%) | Median Harga (USD) | Median Ulasan | Rata Rating | Top Sub-Kategori |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Flagship High-Volume Best-Sellers** | `3,555` | `43.6%` | `25.98` | `1966` | `4.3` | T-Shirt, Tops & Blouses, Activewear & Athleisure |
| **Premium Mid-High Ticket Brands** | `1,656` | `20.3%` | `74.97` | `216` | `4.36` | Sneakers & Athletic Shoes, Sandals, Flats & Mules |
| **Value & Emerging Everyday Basics** | `2,135` | `26.2%` | `27.99` | `139` | `4.32` | Activewear & Athleisure, T-Shirt, Tops & Blouses |
| **Quality-Risk & Low-Rating Assortment** | `810` | `9.9%` | `22.99` | `31` | `3.46` | T-Shirt, Tops & Blouses, Dresses & Jumpsuits |

> **Catatan Privasi & Metodologi:** Sesuai kebijakan privasi data global & UU PDP, dataset McAuley-Lab/Amazon-Reviews-2023 tidak memuat kolom usia pembeli. Segmentasi ML pada dashboard ini berfokus pada portofolio produk B2B nyata, sedangkan data demografi rentang usia konsumen Indonesia dihimpun secara jujur melalui survei primer di halaman /kuesioner.
