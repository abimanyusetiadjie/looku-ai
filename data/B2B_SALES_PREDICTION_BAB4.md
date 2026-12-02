# Evaluasi Lengkap Machine Learning Zero-Bias & Zero-Leakage (Optimized Stacking + Rich FE + Holt-Winters) — LookU B2B Fashion

**Tanggal Generasi:** `2026-12-02T02:30:46.049930+00:00`  
**Dataset Publik Terverifikasi (Sumber Tunggal):** `McAuley-Lab/Amazon-Reviews-2023` — Kategori **`Clothing_Shoes_and_Jewelry`** (Hou et al., 2024, *arXiv:2403.03952*, McAuley Lab, University of California San Diego).  
**Jaminan Anti-Bias & Anti-Leakage:** (1) `TrainOnlyGroupStatsEncoder`, `TargetEncoder(cv=5)`, & `LeakFreeTextMetaEncoder` (nested 5-Fold OOF word/char TF-IDF + SVD) di-fit murni di dalam `X_train` tiap fold CV; (2) Threshold kohort Top-25% dihitung murni pada Train set; (3) Pemilihan model pemenang ditentukan ketat berdasarkan **Train 5-Fold CV** (0% *test-set snooping*); (4) Optimasi threshold F1 dicari pada 5-Fold OOF Train; (5) Skor katalog web berasal dari **5-Fold Out-of-Fold** (0% *in-sample bias*).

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

---

## 2. Regresi Permintaan SKU (`log1p(rating_number)`): 3-Stage Feature Ablation, 5 Model Lintas Keluarga (incl. Stacking XGB+LGB+RF), Uji Signifikansi & SHAP

Split: **`6,524` latih (80%) / `1,632` uji (20%)** · **Paket Fitur Terpilih:** `Rich Leak-Free FE + OOF Brand & Word/Char NLP`.
> Rich Leak-Free FE (Brand/Subgroup Stats + OOF Target Encoding + Word/Char TF-IDF OOF + cat_l4 + Non-Linear Rating) meningkatkan rata-rata 5-Fold CV R² sebesar +0.0706 dibanding Tabular-Only (0% leakage).

### 2.1 Feature Ablation 3 Tahap: Tabular Dasar (12) → +NLP SVD → +Rich Leak-Free FE (OOF Brand/Text + Group Ratios + `cat_l4`)
| Model | Tabular Test `R²` | +SVD Test `R²` | +Rich FE CV `R²` | +Rich FE Test `R²` | Δ CV `R²` | Δ Test `R²` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| LightGBM Regressor | `0.4902` | `0.5044` | `0.5127` | `0.5437` | `+0.0329` | `+0.0535` |
| XGBoost Regressor | `0.4834` | `0.5029` | `0.5115` | `0.5402` | `+0.0338` | `+0.0568` |
| Random Forest Regressor | `0.4221` | `0.4055` | `0.4699` | `0.4952` | `+0.0547` | `+0.0731` |
| Ridge Regression | `0.2482` | `0.272` | `0.4252` | `0.4506` | `+0.1612` | `+0.2024` |

### 2.2 Perbandingan 5 Model Regresi Lintas Keluarga (Diurutkan Objektif berdasar 5-Fold CV `R²`)
| Model Regresi | 5-Fold CV `R²` | Test `R²` | MAE (log) | RMSE (log) | MAPE (log %) | Median Abs Error (Ulasan) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Stacking Ensemble (XGB+LGB+RF)** | `0.5205 ± 0.0138` | `0.5456` | `1.1766` | `1.4995` | `27.69%` | `395.3` |
| **XGBoost Regressor** | `0.5188 ± 0.0141` | `0.5471` | `1.176` | `1.4971` | `28.23%` | `380.7` |
| **LightGBM Regressor** | `0.5165 ± 0.0135` | `0.5402` | `1.1809` | `1.5085` | `27.93%` | `405.6` |
| **Random Forest Regressor** | `0.4913 ± 0.0175` | `0.5144` | `1.2322` | `1.5501` | `29.68%` | `398.0` |
| **Ridge Regression** | `0.4257 ± 0.0187` | `0.451` | `1.3156` | `1.6482` | `30.73%` | `419.3` |

### 2.3 Perbandingan *Before vs After* Hyperparameter Tuning (4 Model Dasar)
| Model | Baseline Test `R²` | Tuned Test `R²` | Δ Test `R²` | Baseline CV `R²` | Tuned CV `R²` | Δ CV `R²` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| XGBoost Regressor | `0.4755` | `0.5471` | `+0.0716` | `0.4466` | `0.5188` | `+0.0722` |
| LightGBM Regressor | `0.5338` | `0.5402` | `+0.0064` | `0.5025` | `0.5165` | `+0.0140` |
| Random Forest Regressor | `0.4991` | `0.5144` | `+0.0153` | `0.4765` | `0.4913` | `+0.0148` |
| Ridge Regression | `0.451` | `0.451` | `+0.0000` | `0.4257` | `0.4257` | `+0.0000` |

### 2.4 Uji Signifikansi Statistik 10-Fold Paired CV (`Stacking Ensemble (XGB+LGB+RF)` vs Pembanding)
| Model Pembanding | Mean 10-Fold Pemenang | Mean 10-Fold Pembanding | Δ Mean `R²` | Paired t-test `p` | Wilcoxon `p` | Keputusan (α = 0.05) |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| LightGBM Regressor | `0.5268` | `0.5236` | `+0.0032` | `0.1011` | `0.1934` | Lebih Tinggi Secara Numerik (Setara Statistik, p >= 0.05) |
| XGBoost Regressor | `0.5268` | `0.5229` | `+0.0039` | `0.0082` | `0.0098` | Unggul Signifikan (p < 0.05) |
| Random Forest Regressor | `0.5268` | `0.4995` | `+0.0273` | `3.758e-07` | `0.002` | Unggul Signifikan (p < 0.05) |
| Ridge Regression | `0.5268` | `0.4332` | `+0.0936` | `1.25e-08` | `0.002` | Unggul Signifikan (p < 0.05) |

### 2.5 Explainability: Exact SHAP TreeExplainer (`XGBoost Regressor`, `base_value = 5.9856`) & Permutation Importance
| Peringkat | Kelompok Variabel | Mean \|SHAP\| (log) | Bobot SHAP (%) | Arah Pengaruh (Spearman ρ) |
| :---: | :--- | :---: | :---: | :--- |
| 1 | Rating Kualitas & Non-Linearitas (1–5) | `0.5471` | **24.51%** | `+0.6307` · Positif (Nilai Lebih Tinggi → Permintaan Naik) |
| 2 | Sinyal Teks NLP (Word/Char TF-IDF OOF & SVD) | `0.4831` | **21.64%** | `+0.9385` · Positif (Nilai Lebih Tinggi → Permintaan Naik) |
| 3 | Usia Tayang & Musiman Rilis Produk | `0.3855` | **17.27%** | `+0.7730` · Positif (Nilai Lebih Tinggi → Permintaan Naik) |
| 4 | Reputasi & Skala Brand (Store OOF & Stats) | `0.3109` | **13.93%** | `+0.6377` · Positif (Nilai Lebih Tinggi → Permintaan Naik) |
| 5 | Kelengkapan Deskripsi Produk | `0.2057` | **9.21%** | `-0.8122` · Negatif (Nilai Lebih Tinggi → Permintaan Turun) |
| 6 | Harga Produk & Posisi Relatif (USD) | `0.1203` | **5.39%** | `-0.1270` · Non-Linear / Kontekstual |
| 7 | Kelengkapan Poin Fitur & Manufaktur | `0.0911` | **4.08%** | `+0.9167` · Positif (Nilai Lebih Tinggi → Permintaan Naik) |
| 8 | Struktur Judul Produk | `0.0611` | **2.74%** | `+0.4936` · Positif (Nilai Lebih Tinggi → Permintaan Naik) |
| 9 | Taksonomi & Segmen Kategori (cat_l4 / Subgroup) | `0.0276` | **1.24%** | Multi-Dimensi (Kategorikal) |
| 10 | Kelengkapan Foto Katalog | `0.0001` | **0.0%** | `-0.0355` · Non-Linear / Kontekstual |

#### Cross-Check Permutation Importance (`Stacking Ensemble (XGB+LGB+RF)`, 10 Repeats pada Test Set)
| Peringkat | Kelompok Variabel | Penurunan `R²` (Mean ± SD) | Bobot Relatif (%) |
| :---: | :--- | :---: | :---: |
| 1 | Rating Kualitas & Non-Linearitas (1–5) | `0.2126 ± 0.0121` | **35.29%** |
| 2 | Sinyal Teks NLP (Word/Char TF-IDF OOF & SVD) | `0.1403 ± 0.0066` | **23.29%** |
| 3 | Usia Tayang & Musiman Rilis Produk | `0.114 ± 0.0075` | **18.92%** |
| 4 | Reputasi & Skala Brand (Store OOF & Stats) | `0.0668 ± 0.0053` | **11.09%** |
| 5 | Kelengkapan Deskripsi Produk | `0.0221 ± 0.0024` | **3.67%** |
| 6 | Harga Produk & Posisi Relatif (USD) | `0.015 ± 0.0031` | **2.49%** |
| 7 | Taksonomi & Segmen Kategori (cat_l4 / Subgroup) | `0.0128 ± 0.0026` | **2.12%** |
| 8 | Kelengkapan Poin Fitur & Manufaktur | `0.0107 ± 0.0016` | **1.78%** |
| 9 | Struktur Judul Produk | `0.008 ± 0.0012` | **1.33%** |
| 10 | cat_depth | `0.0001 ± 0.0001` | **0.02%** |
| 11 | Kelengkapan Foto Katalog | `0.0 ± 0.0` | **0.0%** |

### 2.6 Diagnostik Residual & Error Analysis (`n = 1,632` SKU Uji)
- **Kalibrasi Residual:** Mean = `-0.0023` · Median = `0.0169` · SD = `1.4995` · Dalam ±1.0 log = **`51.7%`** · Dalam ±1.5 log = **`69.6%`** · Elastisitas Harga Ridge `β = -0.5874`.
- **Temuan Error Analysis:** Batas atas alami R² (~0,55) pada metadata katalog statis disebabkan oleh variabel eksternal yang tidak tersedia di dataset publik — seperti anggaran iklan Amazon Ads, viralitas media sosial, histori stok/Buy-Box, dan potongan harga harian — yang paling terlihat pada produk niche (<20 ulasan) dan produk mega-viral (>10.000 ulasan).

| Kategori B2B | SKU Uji | MAE (log) | RMSE (log) | Bias Mean (log) | Sub-`R²` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Bawahan (Jeans, Pants, Shorts, Skirts) | `135` | `1.1173` | `1.3953` | `+0.0253` | `0.5987` |
| Outerwear & Knitwear (Jackets, Sweaters, Scarves) | `214` | `1.1375` | `1.4626` | `+0.0225` | `0.4761` |
| Tas & Aksesoris (Bags, Wallets, Hats, Eyewear) | `179` | `1.1462` | `1.4729` | `+0.1184` | `0.5563` |
| Sepatu & Footwear (Sneakers, Sandals, Boots) | `457` | `1.193` | `1.513` | `-0.0072` | `0.4987` |
| Atasan & Dress (Tops, Shirts, Dresses) | `647` | `1.1988` | `1.5299` | `-0.0462` | `0.5575` |

---

## 3. Klasifikasi *High-Demand SKU* (Top 25% per Kohort — 5 Model Lintas Keluarga incl. Stacking XGB+LGB+RF)

### 3.1 Feature Ablation Klasifikasi (Tabular 11 vs Rich Age-Free Leak-Free FE)
| Model | Tabular CV AUC | Tabular Test AUC | Rich FE CV AUC | Rich FE Test AUC | Δ CV AUC |
| :--- | :---: | :---: | :---: | :---: | :---: |
| XGBoost Classifier | `0.7537` | `0.7566` | `0.7802` | `0.7824` | `+0.0265` |
| LightGBM Classifier | `0.7557` | `0.7624` | `0.7757` | `0.78` | `+0.0200` |
| Random Forest Classifier | `0.752` | `0.7497` | `0.7774` | `0.7706` | `+0.0254` |
| Logistic Regression | `0.7089` | `0.6919` | `0.7661` | `0.7588` | `+0.0572` |

### 3.2 Perbandingan 5 Model Klasifikasi Lintas Keluarga (Diurutkan berdasar 5-Fold Stratified CV ROC-AUC)
| Model Klasifikasi | 5-Fold CV AUC | Test ROC-AUC | Accuracy | Precision | Recall | F1-Score |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Stacking Ensemble (XGB+LGB+RF)** | `0.7831 ± 0.0146` | `0.7821` | `77.39%` | `62.88%` | `33.64%` | `0.4384` |
| **LightGBM Classifier** | `0.7822 ± 0.0141` | `0.781` | `70.65%` | `45.93%` | `67.29%` | `0.546` |
| **XGBoost Classifier** | `0.7821 ± 0.0132` | `0.7822` | `70.4%` | `45.61%` | `66.82%` | `0.5422` |
| **Random Forest Classifier** | `0.778 ± 0.0156` | `0.7754` | `71.45%` | `46.86%` | `66.36%` | `0.5493` |
| **Logistic Regression** | `0.7666 ± 0.0092` | `0.7597` | `68.63%` | `43.71%` | `68.22%` | `0.5328` |

**Model Terbaik:** `Stacking Ensemble (XGB+LGB+RF)` · **Confusion Matrix (Threshold 0.50, Test `n=1,632`):** `TN = 1119`, `FP = 85`, `FN = 284`, `TP = 144`.
**Optimasi Threshold (Train-OOF F1-Optimal = `0.26`):** Test F1 berubah dari `0.4384` → **`0.5493`** (Accuracy `70.04%`, Precision `45.36%`, Recall `69.63%`).

### 3.3 Uji Signifikansi Statistik 10-Fold Stratified CV (`Stacking Ensemble (XGB+LGB+RF)` vs Pembanding)
| Model Pembanding | Mean 10-Fold Pemenang | Mean 10-Fold Pembanding | Δ Mean AUC | Paired t-test `p` | Wilcoxon `p` | Keputusan (α = 0.05) |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| LightGBM Classifier | `0.7835` | `0.7845` | `-0.0010` | `0.4369` | `0.4316` | Setara Secara Statistik (p >= 0.05) |
| XGBoost Classifier | `0.7835` | `0.7815` | `+0.0019` | `0.1249` | `0.1934` | Lebih Tinggi Secara Numerik (Setara Statistik, p >= 0.05) |
| Random Forest Classifier | `0.7835` | `0.7787` | `+0.0047` | `0.0012` | `0.0039` | Unggul Signifikan (p < 0.05) |
| Logistic Regression | `0.7835` | `0.7695` | `+0.0140` | `0.0007361` | `0.002` | Unggul Signifikan (p < 0.05) |

---

## 4. Time-Series Forecasting (`38` Bulan Penuh `2020-01`–`2023-02`): Exact ADF, 4 Model Lintas Keluarga (Holt-Winters Seasonal, SARIMA, MA, Seasonal Naive) & Rolling-Origin CV

- **Uji Stasioneritas ADF (Statsmodels):** `t-stat = -3.5851`, **`exact p-value = 0.0061`** (nilai kritis 5% = `-2.95`) — Deret waktu stasioner pada taraf signifikansi 1–5% (ADF = -3.5851, exact p = 0.0061 < 0.01; tolak H0 unit root).

| Metode Forecasting | Hold-Out MAE (6 Bln) | Hold-Out RMSE | Hold-Out MAPE (%) | Rolling-Origin CV MAPE (%) | Kategori Akurasi (Lewis, 1982) |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Holt-Winters Damped Seasonal (Add, s=12)** | `26.79` | `34.32` | `6.76%` | `6.93%` | Highly Accurate (<10%) |
| **3-Month Moving Average** | `60.3` | `65.45` | `15.51%` | `14.27%` | Good (10–20%) |
| **SARIMA(1, 0, 1)x(1, 0, 0, 12)** | `101.79` | `110.43` | `27.41%` | `18.77%` | Good (10–20%) |
| **Seasonal Naive (Lag-12)** | `22.33` | `32.32` | `5.42%` | `23.9%` | Reasonable (20–50%) |

---

## 5. Validasi K-Means Optimal (`k = 2..8`, 3 Sumbu Inti B2B) & 4 Klaster Portofolio (`Silhouette = 0.2849`, `DBI = 1.1204`)

| Jumlah Klaster (`k`) | Inertia (WCSS) | Silhouette Score | Davies-Bouldin Index (DBI) | Keterangan |
| :---: | :---: | :---: | :---: | :--- |
| `k = 2` | `18,389.1` | `0.2677` | `1.5195` | Pembanding |
| `k = 3` | `14,221.9` | `0.2874` | `1.2257` | Pembanding |
| `k = 4` | `11,356.0` | `0.2849` | `1.1204` | **Terpilih (Elbow & 4 Kuadran B2B)** |
| `k = 5` | `10,057.3` | `0.2766` | `1.1361` | Pembanding |
| `k = 6` | `8,922.1` | `0.2381` | `1.1854` | Pembanding |
| `k = 7` | `8,164.1` | `0.2289` | `1.1394` | Pembanding |
| `k = 8` | `7,423.1` | `0.2355` | `1.0816` | Pembanding |

| Segmen Portofolio B2B (`k = 4`) | Jumlah SKU | Porsi (%) | Median Harga (USD) | Median Ulasan | Rata Rating |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Flagship High-Volume Best-Sellers** | `3,475` | `42.6%` | `27.99` | `2491` | `4.3` |
| **Premium Mid-High Ticket Brands** | `1,716` | `21.0%` | `74.99` | `202` | `4.34` |
| **Value & Emerging Everyday Basics** | `2,415` | `29.6%` | `21.99` | `103` | `4.29` |
| **Quality-Risk & Low-Rating Assortment** | `550` | `6.7%` | `24.99` | `22` | `3.25` |

---

## 6. Artefak Model Ter-Serialisasi (`.joblib`) & Paket Visualisasi 300 DPI
- **Versi Pustaka:** `scikit-learn 1.9.0`, `xgboost 3.4.1`, `lightgbm 4.7.0`, `statsmodels 0.15.0`, `shap 0.54.1` · `random_state = 42`.
- `demandRegressor`: `data/models/demand_regressor_best.joblib` (`21668.5 KB`, SHA256: `652d6261c65df396`)
- `demandTreeForShap`: `data/models/demand_tree_shap.joblib` (`2562.9 KB`, SHA256: `5d6bb1f31c20e891`)
- `ridgeElasticity`: `data/models/ridge_elasticity.joblib` (`29.1 KB`, SHA256: `26427be59e567e95`)
- `highDemandClassifier`: `data/models/high_demand_classifier_best.joblib` (`3976.8 KB`, SHA256: `89e82805c7c6d46f`)
- `kmeansPortfolio`: `data/models/kmeans_portfolio_k4.joblib` (`5.0 KB`, SHA256: `b6c0c45c8b5bcfe7`)
- **Paket Visualisasi Bab 4 (300 DPI PNG):** `data/figures_bab4/Fig_4_01` s.d. `Fig_4_10` (panduan lengkap di `data/figures_bab4/DAFTAR_GAMBAR_BAB4.md`).

> **Catatan Privasi:** Sesuai kebijakan privasi data global & UU PDP, dataset McAuley-Lab/Amazon-Reviews-2023 tidak memuat kolom usia pembeli. Segmentasi ML pada dashboard ini berfokus pada portofolio produk B2B nyata, sedangkan data demografi rentang usia konsumen Indonesia dihimpun secara jujur melalui survei primer di halaman /kuesioner.
