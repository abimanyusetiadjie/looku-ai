# Evaluasi Model Machine Learning — LookU B2B Sales Prediction & Demographic Segmentation

**Tanggal Generasi:** `2026-12-01T07:09:36.786826+00:00`  
**Dataset Publik Terverifikasi:**
1. `ecommerce_sales_34500.csv` — subset Fashion bertanggal 2023–2025 (**6,254** pesanan nyata, 23 bulan penuh).
2. `fashion_shopping_trends.csv` — **3,900** transaksi ritel pakaian berkolom `Age`, `Gender`, 25 jenis item, warna, ukuran, diskon, & frekuensi belanja.
3. `rag-catalog.json` — **913** SKU packshot resmi dari **17** brand lokal Indonesia.

---

## 1. Komparasi 3 Model Prediksi Nilai Penjualan & Driver Pembelian

Split data: **5,003** latih (80%) / **1,251** uji (20%) + **5-Fold Cross-Validation**.

| Model | Test $R^2$ | 5-Fold CV $R^2$ | MAE (USD) | RMSE (USD) | MAPE (%) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Random Forest Regressor** | `0.9594` | `0.9789 ± 0.0146` | `1.79` | `15.95` | `1.45%` |
| **Gradient Boosting Regressor** | `0.9593` | `0.9913 ± 0.0059` | `1.49` | `15.96` | `1.55%` |
| **Ridge Regression** | `0.7965` | `0.7719 ± 0.0155` | `21.69` | `35.7` | `68.21%` |

**Model Terbaik:** `Random Forest Regressor` | **Tingkat Retur Fashion:** `8.28%` | **Margin Laba Rata-rata:** `27.32%`

### Variabel Pembelian Terkuat (Feature Importance)
| Peringkat | Variabel Pembelian | Bobot Pengaruh (%) |
| :---: | :--- | :---: |
| 1 | Harga Produk (Price) | **59.4%** |
| 2 | Kuantitas per Order (Qty) | **40.04%** |
| 3 | Persentase Diskon / Promo | **0.48%** |
| 4 | Wilayah Pembeli | **0.04%** |
| 5 | Durasi Pengiriman (Hari) | **0.02%** |
| 6 | Usia Pembeli (Age) | **0.01%** |
| 7 | Faktor Musiman / Bulan | **0.01%** |
| 8 | Metode Pembayaran | **0.01%** |

---

## 2. Komparasi 3 Model Time-Series Forecasting (Hold-Out 4 Bulan Terakhir)

| Metode Forecasting | MAE (Unit/Bln) | RMSE (Unit/Bln) | MAPE (%) |
| :--- | :---: | :---: | :---: |
| **Seasonal Lag Ridge Forecaster** | `22.01` | `28.72` | `5.73%` |
| **3-Month Moving Average** | `23.26` | `27.43` | `5.8%` |
| **Holt Damped Exponential Smoothing** | `26.57` | `30.56` | `6.57%` |

**Metode Forecasting Terpilih:** `Seasonal Lag Ridge Forecaster`

---

## 3. Segmentasi Pembeli (K-Means Clustering, k=4) & Demografi Rentang Usia

**Silhouette Score (k=4):** `0.4118`

| Segmen Pembeli | Porsi (%) | Rata-rata Usia | Order/Tahun | Sensitif Diskon | Kategori Dominan |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **VIP High-Frequency Repeaters** | `10.7%` | `44.7 thn` | `52.0x` | `42.7%` | Knitwear & Hoodie |
| **Active Bi-Weekly Trend Buyers** | `26.4%` | `43.0 thn` | `29.0x` | `43.0%` | Knitwear & Hoodie |
| **Mature Classic & Quality Shoppers** | `31.6%` | `58.1 thn` | `6.9x` | `42.1%` | Jaket & Outer |
| **Gen-Z & Young Style Explorers** | `31.3%` | `30.5 thn` | `6.6x` | `44.1%` | Celana Panjang & Chino |
