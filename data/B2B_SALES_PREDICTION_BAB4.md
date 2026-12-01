# Evaluasi Lengkap Machine Learning (Zero Bias & Zero Leakage) — LookU B2B Fashion

**Tanggal Generasi:** `2026-12-01T14:18:41.250964+00:00`  
**Dataset Publik Terverifikasi (Sumber Tunggal):** `McAuley-Lab/Amazon-Reviews-2023` — Kategori **`Clothing_Shoes_and_Jewelry`** (Hou et al., 2024, *arXiv:2403.03952*, McAuley Lab, University of California San Diego).  
**Jaminan Anti-Bias & Anti-Leakage:** (1) `StoreFrequencyEncoder` di-fit murni pada `X_train` tiap fold CV; (2) Threshold kohort Top-25% dihitung murni pada Train set; (3) Threshold optimal F1 dicari pada 5-Fold OOF Train; (4) Skor katalog disajikan dari **5-Fold Out-of-Fold** (0% *in-sample bias*).

---

## 1. Exploratory Data Analysis (EDA) & Uji Anti-Leakage Korelasi (`n = 8,156` SKU Bersih)

- **Uji Multikolinearitas & Leakage:** Maks korelasi antar-fitur `|r| = 0.4123` · Maks korelasi fitur-target `|r| = 0.2541` · Status Guard: **`LOLOS`**.

| Fitur Numerik | Mean | Median | SD | Skewness | Kurtosis |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Harga Produk Raw (USD) | `40.273` | `29.99` | `32.915` | `2.588` | `8.581` |
| Harga Produk Transformasi log1p(USD) | `3.501` | `3.434` | `0.631` | `0.467` | `0.196` |
| Jumlah Ulasan Raw (Target Proxy) | `2531.107` | `469.0` | `6757.835` | `8.106` | `106.733` |
| Target Regresi log1p(rating_number) | `5.994` | `6.153` | `2.198` | `-0.247` | `-0.492` |
| Rating Kualitas Produk (1–5) | `4.236` | `4.3` | `0.392` | `-2.441` | `13.053` |
| Usia Tayang Produk (Hari) | `1627.191` | `1403.0` | `1160.344` | `1.357` | `2.303` |
| Jumlah Foto Katalog | `5.546` | `6.0` | `2.132` | `-0.285` | `0.342` |
| Jumlah Poin Fitur | `7.652` | `8.0` | `1.812` | `-0.723` | `3.708` |
| Jumlah Kata Judul | `11.943` | `12.0` | `4.642` | `0.295` | `0.115` |
| Panjang Deskripsi (Karakter) | `231.881` | `0.0` | `402.917` | `3.12` | `24.271` |

### Korelasi Fitur terhadap Target `log1p(rating_number)`
| Fitur Input `X` | Pearson `r` | Spearman `ρ` | p-value (Spearman) |
| :--- | :---: | :---: | :---: |
| Rating Kualitas Produk (1–5) | `0.2541` | `0.1881` | `7.18e-66` |
| Usia Tayang Produk (log Hari) | `0.1738` | `0.1774` | `1.16e-58` |
| Panjang Deskripsi (log) | `-0.1567` | `-0.1465` | `2.18e-40` |
| Jumlah Poin Fitur | `0.1264` | `0.1071` | `2.97e-22` |
| Jumlah Foto Katalog | `0.1533` | `0.1049` | `2.19e-21` |
| Ketersediaan Foto High-Res | `0.046` | `0.0435` | `8.59e-05` |
| Harga Produk (log USD) | `-0.0543` | `-0.03` | `0.00673` |
| Jumlah Kata Judul | `0.019` | `0.0201` | `0.0699` |

---

## 2. Regresi Permintaan SKU (`log1p(rating_number)`): 4 Model & *Before vs After* Hyperparameter Tuning

Split: **`6,524` latih (80%) / `1,632` uji (20%)** + **5-Fold CV (`RandomizedSearchCV`)**.

| Model Regresi (Tuned) | Test `R²` | 5-Fold CV `R²` | MAE (log) | RMSE (log) | MAPE (log %) | Median Abs Error (Ulasan) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Gradient Boosting Regressor** | `0.4835` | `0.4712 ± 0.0196` | `1.2485` | `1.5987` | `28.74%` | `432.6` |
| **HistGradientBoosting Regressor** | `0.4824` | `0.4786 ± 0.0155` | `1.2594` | `1.6005` | `28.96%` | `424.1` |
| **Random Forest Regressor** | `0.4733` | `0.4619 ± 0.0196` | `1.2705` | `1.6145` | `30.37%` | `417.0` |
| **Ridge Regression** | `0.2482` | `0.264 ± 0.0151` | `1.5359` | `1.9289` | `41.17%` | `460.9` |

### Perbandingan *Before vs After* Hyperparameter Tuning (Regresi)
| Model | Baseline Test `R²` | Tuned Test `R²` | Δ Test `R²` | Baseline CV `R²` | Tuned CV `R²` | Δ CV `R²` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| HistGradientBoosting Regressor | `0.4806` | `0.4824` | `+0.0018` | `0.4755` | `0.4786` | `+0.0031` |
| Gradient Boosting Regressor | `0.4642` | `0.4835` | `+0.0193` | `0.4499` | `0.4712` | `+0.0213` |
| Random Forest Regressor | `0.4638` | `0.4733` | `+0.0095` | `0.4535` | `0.4619` | `+0.0084` |
| Ridge Regression | `0.2475` | `0.2482` | `+0.0007` | `0.2639` | `0.264` | `+0.0001` |

**Model Terbaik:** `Gradient Boosting Regressor` · **Elastisitas Harga Empiris (Tuned Ridge `β`):** `-0.5784`

### Unbiased Permutation Importance (10 Repeats pada Held-Out Test Set)
| Peringkat | Variabel Katalog / Produk | Penurunan `R²` (Mean ± SD) | Bobot Relatif (%) |
| :---: | :--- | :---: | :---: |
| 1 | Rating Kualitas Produk (1–5) | `0.4167 ± 0.0271` | **40.41%** |
| 2 | Usia Tayang Produk (Hari) | `0.2185 ± 0.0132` | **21.19%** |
| 3 | Skala Katalog Brand (Store SKUs) | `0.1181 ± 0.0074` | **11.45%** |
| 4 | Harga Produk (log USD) | `0.0767 ± 0.0076` | **7.44%** |
| 5 | Panjang Deskripsi Produk | `0.069 ± 0.0056` | **6.69%** |
| 6 | Jumlah Foto Katalog Produk | `0.028 ± 0.004` | **2.71%** |
| 7 | Jumlah Kata Judul Produk | `0.0273 ± 0.0053` | **2.65%** |
| 8 | Kelengkapan Poin Fitur Produk | `0.0258 ± 0.0039` | **2.5%** |
| 9 | Sub-Kategori Jenis Pakaian | `0.0226 ± 0.0034` | **2.19%** |
| 10 | Kategori Utama Pakaian | `0.0209 ± 0.0043` | **2.03%** |
| 11 | Segmen Gender (Pria/Wanita) | `0.0076 ± 0.0014` | **0.74%** |
| 12 | Ketersediaan Foto High-Res | `-0.0002 ± 0.0006` | **0.0%** |

**Diagnostik Residual Test Set:** Mean Residual = `0.0484` · Median = `0.06` · SD = `1.598` · Prediksi dalam ±1.0 log = **`50.6%`** · dalam ±1.5 log = **`66.5%`**.

---

## 3. Klasifikasi *High-Demand SKU* (Top 25% per Kohort — Threshold Train-Only)

| Model Klasifikasi (Tuned) | Test ROC-AUC | 5-Fold CV AUC | Accuracy | Precision | Recall | F1-Score |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Gradient Boosting Classifier** | `0.7605` | `0.7514 ± 0.0126` | `69.24%` | `44.15%` | `65.19%` | `0.5264` |
| **HistGradientBoosting Classifier** | `0.7529` | `0.7513 ± 0.0139` | `66.48%` | `41.88%` | `71.73%` | `0.5289` |
| **Random Forest Classifier** | `0.7503` | `0.7536 ± 0.0181` | `71.63%` | `46.84%` | `60.51%` | `0.528` |
| **Logistic Regression** | `0.6922` | `0.709 ± 0.0168` | `62.75%` | `37.8%` | `65.19%` | `0.4786` |

**Model Terbaik:** `Gradient Boosting Classifier` · **Confusion Matrix (Threshold 0.50, Test `n=1,632`):** `TN = 851`, `FP = 353`, `FN = 149`, `TP = 279`.
**Optimasi Threshold (Train-OOF F1-Optimal = `0.41`):** Test F1 meningkat dari `0.5264` → **`0.5419`** (Accuracy `65.2%`, Precision `41.38%`, Recall `78.5%`).

---

## 4. Time-Series Forecasting (`38` Bulan Penuh `2020-01`–`2023-02`), Uji ADF & Rolling-Origin CV

- **Uji Stasioneritas ADF (`lag = 1`):** `t-stat = -3.5851` (nilai kritis 5% = `-2.94`, `p-value 0.01 – 0.05`) — Deret waktu stasioner pada taraf signifikansi 5% (tolak H0 unit root).

| Metode Forecasting | Hold-Out MAE (6 Bln) | Hold-Out RMSE | Hold-Out MAPE (%) | Rolling-Origin CV MAPE (%) |
| :--- | :---: | :---: | :---: | :---: |
| **Holt Damped Exponential Smoothing** | `56.17` | `63.23` | `13.92%` | `12.88%` |
| **3-Month Moving Average** | `60.3` | `65.45` | `15.51%` | `14.27%` |
| **Seasonal Lag Ridge Forecaster** | `67.28` | `85.51` | `15.33%` | `20.06%` |
| **Seasonal Naive (Lag-12)** | `22.33` | `32.32` | `5.42%` | `23.9%` |

---

## 5. Validasi K-Means Optimal (`k = 2..8`) & 4 Klaster Portofolio B2B (`Silhouette = 0.244`, `DBI = 1.2793`)

| Jumlah Klaster (`k`) | Inertia (WCSS) | Silhouette Score | Davies-Bouldin Index (DBI) | Keterangan |
| :---: | :---: | :---: | :---: | :--- |
| `k = 2` | `25,753.0` | `0.2286` | `1.7382` | Pembanding |
| `k = 3` | `21,266.7` | `0.2289` | `1.4298` | Pembanding |
| `k = 4` | `17,719.4` | `0.244` | `1.2793` | **Terpilih (Elbow & 4 Kuadran B2B)** |
| `k = 5` | `15,715.3` | `0.231` | `1.2688` | Pembanding |
| `k = 6` | `14,560.0` | `0.1971` | `1.3112` | Pembanding |
| `k = 7` | `13,615.6` | `0.1972` | `1.327` | Pembanding |
| `k = 8` | `12,721.0` | `0.1873` | `1.3667` | Pembanding |

| Segmen Portofolio B2B (`k = 4`) | Jumlah SKU | Porsi (%) | Median Harga (USD) | Median Ulasan | Rata Rating |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Flagship High-Volume Best-Sellers** | `3,555` | `43.6%` | `25.98` | `1966` | `4.3` |
| **Premium Mid-High Ticket Brands** | `1,656` | `20.3%` | `74.97` | `216` | `4.36` |
| **Value & Emerging Everyday Basics** | `2,135` | `26.2%` | `27.99` | `139` | `4.32` |
| **Quality-Risk & Low-Rating Assortment** | `810` | `9.9%` | `22.99` | `31` | `3.46` |

> **Catatan Privasi:** Sesuai kebijakan privasi data global & UU PDP, dataset McAuley-Lab/Amazon-Reviews-2023 tidak memuat kolom usia pembeli. Segmentasi ML pada dashboard ini berfokus pada portofolio produk B2B nyata, sedangkan data demografi rentang usia konsumen Indonesia dihimpun secara jujur melalui survei primer di halaman /kuesioner.
