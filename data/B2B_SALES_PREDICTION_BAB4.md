# Evaluasi Lengkap Machine Learning Zero-Bias & Zero-Leakage (Optimized Stacking + Rich FE + Holt-Winters) — LookU B2B Fashion

**Tanggal Generasi:** `2026-12-02T01:12:11.349200+00:00`  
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

## 2. Regresi Permintaan SKU (`log1p(rating_number)`): 3-Stage Feature Ablation, 7 Model (incl. Stacking Ensemble), Uji Signifikansi & SHAP

Split: **`6,524` latih (80%) / `1,632` uji (20%)** · **Paket Fitur Terpilih:** `Rich Leak-Free FE + OOF Brand & Word/Char NLP`.
> Rich Leak-Free FE (Brand/Subgroup Stats + OOF Target Encoding + Word/Char TF-IDF OOF + cat_l4 + Non-Linear Rating) meningkatkan rata-rata 5-Fold CV R² sebesar +0.0652 dibanding Tabular-Only (0% leakage).

### 2.1 Feature Ablation 3 Tahap: Tabular Dasar (12) → +NLP SVD → +Rich Leak-Free FE (OOF Brand/Text + Group Ratios + `cat_l4`)
| Model | Tabular Test `R²` | +SVD Test `R²` | +Rich FE CV `R²` | +Rich FE Test `R²` | Δ CV `R²` | Δ Test `R²` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| LightGBM Regressor | `0.4902` | `0.5044` | `0.5127` | `0.5437` | `+0.0329` | `+0.0535` |
| XGBoost Regressor | `0.4834` | `0.5029` | `0.5115` | `0.5402` | `+0.0338` | `+0.0568` |
| HistGradientBoosting Regressor | `0.4862` | `0.5052` | `0.5091` | `0.538` | `+0.0330` | `+0.0518` |
| Ridge Regression | `0.2482` | `0.272` | `0.4252` | `0.4506` | `+0.1612` | `+0.2024` |

### 2.2 Perbandingan 7 Model Regresi (Diurutkan Objektif berdasar 5-Fold CV `R²`)
| Model Regresi | 5-Fold CV `R²` | Test `R²` | MAE (log) | RMSE (log) | MAPE (log %) | Median Abs Error (Ulasan) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Stacking Ensemble (XGB+LGB+HGB)** | `0.5217 ± 0.014` | `0.547` | `1.1726` | `1.4972` | `27.68%` | `391.2` |
| **XGBoost Regressor** | `0.5188 ± 0.0141` | `0.5471` | `1.176` | `1.4971` | `28.23%` | `380.7` |
| **LightGBM Regressor** | `0.5165 ± 0.0135` | `0.5402` | `1.1809` | `1.5085` | `27.93%` | `405.6` |
| **HistGradientBoosting Regressor** | `0.5134 ± 0.0144` | `0.5351` | `1.1841` | `1.5168` | `27.74%` | `409.9` |
| **Gradient Boosting Regressor** | `0.5111 ± 0.0143` | `0.5372` | `1.2002` | `1.5133` | `28.7%` | `398.6` |
| **Random Forest Regressor** | `0.4913 ± 0.0175` | `0.5144` | `1.2322` | `1.5501` | `29.68%` | `398.0` |
| **Ridge Regression** | `0.4257 ± 0.0187` | `0.451` | `1.3156` | `1.6482` | `30.73%` | `419.3` |

### 2.3 Perbandingan *Before vs After* Hyperparameter Tuning (6 Model Dasar)
| Model | Baseline Test `R²` | Tuned Test `R²` | Δ Test `R²` | Baseline CV `R²` | Tuned CV `R²` | Δ CV `R²` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| XGBoost Regressor | `0.4755` | `0.5471` | `+0.0716` | `0.4466` | `0.5188` | `+0.0722` |
| LightGBM Regressor | `0.5338` | `0.5402` | `+0.0064` | `0.5025` | `0.5165` | `+0.0140` |
| HistGradientBoosting Regressor | `0.5359` | `0.5351` | `-0.0008` | `0.5055` | `0.5134` | `+0.0079` |
| Gradient Boosting Regressor | `0.4948` | `0.5372` | `+0.0424` | `0.4727` | `0.5111` | `+0.0384` |
| Random Forest Regressor | `0.4991` | `0.5144` | `+0.0153` | `0.4765` | `0.4913` | `+0.0148` |
| Ridge Regression | `0.451` | `0.451` | `+0.0000` | `0.4257` | `0.4257` | `+0.0000` |

### 2.4 Uji Signifikansi Statistik 10-Fold Paired CV (`Stacking Ensemble (XGB+LGB+HGB)` vs Pembanding)
| Model Pembanding | Mean 10-Fold Pemenang | Mean 10-Fold Pembanding | Δ Mean `R²` | Paired t-test `p` | Wilcoxon `p` | Keputusan (α = 0.05) |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| LightGBM Regressor | `0.5264` | `0.5236` | `+0.0028` | `0.0816` | `0.1309` | Lebih Tinggi Secara Numerik (Setara Statistik, p >= 0.05) |
| XGBoost Regressor | `0.5264` | `0.5229` | `+0.0035` | `0.0385` | `0.0371` | Unggul Signifikan (p < 0.05) |
| HistGradientBoosting Regressor | `0.5264` | `0.5144` | `+0.0120` | `0.0002239` | `0.002` | Unggul Signifikan (p < 0.05) |
| Gradient Boosting Regressor | `0.5264` | `0.5144` | `+0.0120` | `6.427e-05` | `0.002` | Unggul Signifikan (p < 0.05) |
| Random Forest Regressor | `0.5264` | `0.4995` | `+0.0269` | `2.229e-06` | `0.002` | Unggul Signifikan (p < 0.05) |
| Ridge Regression | `0.5264` | `0.4332` | `+0.0932` | `1.403e-08` | `0.002` | Unggul Signifikan (p < 0.05) |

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

#### Cross-Check Permutation Importance (`Stacking Ensemble (XGB+LGB+HGB)`, 10 Repeats pada Test Set)
| Peringkat | Kelompok Variabel | Penurunan `R²` (Mean ± SD) | Bobot Relatif (%) |
| :---: | :--- | :---: | :---: |
| 1 | Rating Kualitas & Non-Linearitas (1–5) | `0.2401 ± 0.0129` | **37.12%** |
| 2 | Sinyal Teks NLP (Word/Char TF-IDF OOF & SVD) | `0.1351 ± 0.0065` | **20.88%** |
| 3 | Usia Tayang & Musiman Rilis Produk | `0.1222 ± 0.0081` | **18.89%** |
| 4 | Reputasi & Skala Brand (Store OOF & Stats) | `0.0754 ± 0.0051` | **11.66%** |
| 5 | Kelengkapan Deskripsi Produk | `0.0234 ± 0.0024` | **3.62%** |
| 6 | Harga Produk & Posisi Relatif (USD) | `0.0156 ± 0.0033` | **2.41%** |
| 7 | Taksonomi & Segmen Kategori (cat_l4 / Subgroup) | `0.0139 ± 0.0027` | **2.15%** |
| 8 | Kelengkapan Poin Fitur & Manufaktur | `0.0136 ± 0.0021` | **2.1%** |
| 9 | Struktur Judul Produk | `0.0075 ± 0.0013` | **1.16%** |
| 10 | cat_depth | `0.0001 ± 0.0001` | **0.02%** |
| 11 | Kelengkapan Foto Katalog | `0.0 ± 0.0` | **0.0%** |

### 2.6 Diagnostik Residual & Error Analysis (`n = 1,632` SKU Uji)
- **Kalibrasi Residual:** Mean = `0.0097` · Median = `0.0558` · SD = `1.4972` · Dalam ±1.0 log = **`52.0%`** · Dalam ±1.5 log = **`69.7%`** · Elastisitas Harga Ridge `β = -0.5874`.
- **Temuan Error Analysis:** Batas atas alami R² (~0,55) pada metadata katalog statis disebabkan oleh variabel eksternal yang tidak tersedia di dataset publik — seperti anggaran iklan Amazon Ads, viralitas media sosial, histori stok/Buy-Box, dan potongan harga harian — yang paling terlihat pada produk niche (<20 ulasan) dan produk mega-viral (>10.000 ulasan).

| Kategori B2B | SKU Uji | MAE (log) | RMSE (log) | Bias Mean (log) | Sub-`R²` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Bawahan (Jeans, Pants, Shorts, Skirts) | `135` | `1.1106` | `1.3882` | `+0.0489` | `0.6028` |
| Outerwear & Knitwear (Jackets, Sweaters, Scarves) | `214` | `1.1372` | `1.465` | `+0.0299` | `0.4744` |
| Tas & Aksesoris (Bags, Wallets, Hats, Eyewear) | `179` | `1.1422` | `1.4738` | `+0.1193` | `0.5557` |
| Sepatu & Footwear (Sneakers, Sandals, Boots) | `457` | `1.1919` | `1.5121` | `+0.0008` | `0.4993` |
| Atasan & Dress (Tops, Shirts, Dresses) | `647` | `1.1921` | `1.5252` | `-0.0291` | `0.5602` |

---

## 3. Klasifikasi *High-Demand SKU* (Top 25% per Kohort — 7 Model incl. Stacking Ensemble)

### 3.1 Feature Ablation Klasifikasi (Tabular 11 vs Rich Age-Free Leak-Free FE)
| Model | Tabular CV AUC | Tabular Test AUC | Rich FE CV AUC | Rich FE Test AUC | Δ CV AUC |
| :--- | :---: | :---: | :---: | :---: | :---: |
| XGBoost Classifier | `0.7537` | `0.7566` | `0.7802` | `0.7824` | `+0.0265` |
| LightGBM Classifier | `0.7557` | `0.7624` | `0.7757` | `0.78` | `+0.0200` |
| HistGradientBoosting Classifier | `0.7498` | `0.7571` | `0.7723` | `0.7795` | `+0.0225` |
| Logistic Regression | `0.7089` | `0.6919` | `0.7661` | `0.7588` | `+0.0572` |

### 3.2 Perbandingan 7 Model Klasifikasi (Diurutkan berdasar 5-Fold Stratified CV ROC-AUC)
| Model Klasifikasi | 5-Fold CV AUC | Test ROC-AUC | Accuracy | Precision | Recall | F1-Score |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Stacking Ensemble (XGB+LGB+HGB)** | `0.7837 ± 0.0138` | `0.7833` | `77.63%` | `63.18%` | `35.28%` | `0.4528` |
| **LightGBM Classifier** | `0.7822 ± 0.0141` | `0.781` | `70.65%` | `45.93%` | `67.29%` | `0.546` |
| **XGBoost Classifier** | `0.7821 ± 0.0132` | `0.7822` | `70.4%` | `45.61%` | `66.82%` | `0.5422` |
| **Gradient Boosting Classifier** | `0.7792 ± 0.0144` | `0.7797` | `69.42%` | `44.74%` | `70.56%` | `0.5476` |
| **HistGradientBoosting Classifier** | `0.7787 ± 0.0135` | `0.7815` | `73.65%` | `49.81%` | `60.98%` | `0.5483` |
| **Random Forest Classifier** | `0.778 ± 0.0156` | `0.7754` | `71.45%` | `46.86%` | `66.36%` | `0.5493` |
| **Logistic Regression** | `0.7666 ± 0.0092` | `0.7597` | `68.63%` | `43.71%` | `68.22%` | `0.5328` |

**Model Terbaik:** `Stacking Ensemble (XGB+LGB+HGB)` · **Confusion Matrix (Threshold 0.50, Test `n=1,632`):** `TN = 1116`, `FP = 88`, `FN = 277`, `TP = 151`.
**Optimasi Threshold (Train-OOF F1-Optimal = `0.3`):** Test F1 berubah dari `0.4528` → **`0.5438`** (Accuracy `72.24%`, Precision `47.79%`, Recall `63.08%`).

### 3.3 Uji Signifikansi Statistik 10-Fold Stratified CV (`Stacking Ensemble (XGB+LGB+HGB)` vs Pembanding)
| Model Pembanding | Mean 10-Fold Pemenang | Mean 10-Fold Pembanding | Δ Mean AUC | Paired t-test `p` | Wilcoxon `p` | Keputusan (α = 0.05) |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| LightGBM Classifier | `0.784` | `0.7845` | `-0.0005` | `0.5548` | `0.8457` | Setara Secara Statistik (p >= 0.05) |
| XGBoost Classifier | `0.784` | `0.7815` | `+0.0025` | `0.0258` | `0.0371` | Unggul Signifikan (p < 0.05) |
| Gradient Boosting Classifier | `0.784` | `0.78` | `+0.0040` | `0.0476` | `0.0645` | Unggul Signifikan (p < 0.05) |
| Random Forest Classifier | `0.784` | `0.7787` | `+0.0053` | `0.0228` | `0.0371` | Unggul Signifikan (p < 0.05) |
| HistGradientBoosting Classifier | `0.784` | `0.7784` | `+0.0056` | `0.0004412` | `0.0059` | Unggul Signifikan (p < 0.05) |
| Logistic Regression | `0.784` | `0.7695` | `+0.0145` | `0.0008799` | `0.0039` | Unggul Signifikan (p < 0.05) |

---

## 4. Time-Series Forecasting (`38` Bulan Penuh `2020-01`–`2023-02`): Exact ADF, 7 Model (incl. Holt-Winters Seasonal & SARIMA) & Rolling-Origin CV

- **Uji Stasioneritas ADF (Statsmodels):** `t-stat = -3.5851`, **`exact p-value = 0.0061`** (nilai kritis 5% = `-2.95`) — Deret waktu stasioner pada taraf signifikansi 1–5% (ADF = -3.5851, exact p = 0.0061 < 0.01; tolak H0 unit root).

| Metode Forecasting | Hold-Out MAE (6 Bln) | Hold-Out RMSE | Hold-Out MAPE (%) | Rolling-Origin CV MAPE (%) | Kategori Akurasi (Lewis, 1982) |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Holt-Winters Damped Seasonal (Add, s=12)** | `26.79` | `34.32` | `6.76%` | `6.93%` | Highly Accurate (<10%) |
| **Holt-Winters Damped Seasonal (Mul, s=12)** | `38.7` | `47.31` | `9.73%` | `8.1%` | Highly Accurate (<10%) |
| **Holt Damped Exponential Smoothing** | `56.17` | `63.23` | `13.92%` | `12.88%` | Good (10–20%) |
| **3-Month Moving Average** | `60.3` | `65.45` | `15.51%` | `14.27%` | Good (10–20%) |
| **SARIMA(1, 0, 1)x(1, 0, 0, 12)** | `101.79` | `110.43` | `27.41%` | `18.77%` | Good (10–20%) |
| **Seasonal Lag Ridge Forecaster** | `67.28` | `85.51` | `15.33%` | `20.06%` | Reasonable (20–50%) |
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
- `demandRegressor`: `data/models/demand_regressor_best.joblib` (`4018.6 KB`, SHA256: `92213d0877b26399`)
- `demandTreeForShap`: `data/models/demand_tree_shap.joblib` (`2562.9 KB`, SHA256: `574c5dc90f1fbc60`)
- `ridgeElasticity`: `data/models/ridge_elasticity.joblib` (`29.1 KB`, SHA256: `26427be59e567e95`)
- `highDemandClassifier`: `data/models/high_demand_classifier_best.joblib` (`2725.3 KB`, SHA256: `7e695929090c67d7`)
- `kmeansPortfolio`: `data/models/kmeans_portfolio_k4.joblib` (`5.0 KB`, SHA256: `531fbcf8b4d1c80f`)
- **Paket Visualisasi Bab 4 (300 DPI PNG):** `data/figures_bab4/Fig_4_01` s.d. `Fig_4_10` (panduan lengkap di `data/figures_bab4/DAFTAR_GAMBAR_BAB4.md`).

> **Catatan Privasi:** Sesuai kebijakan privasi data global & UU PDP, dataset McAuley-Lab/Amazon-Reviews-2023 tidak memuat kolom usia pembeli. Segmentasi ML pada dashboard ini berfokus pada portofolio produk B2B nyata, sedangkan data demografi rentang usia konsumen Indonesia dihimpun secara jujur melalui survei primer di halaman /kuesioner.
