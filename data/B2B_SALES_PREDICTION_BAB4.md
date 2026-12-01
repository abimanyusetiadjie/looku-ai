# Evaluasi Lengkap Machine Learning Tahap ML-1 (Zero Bias & Zero Leakage) — LookU B2B Fashion

**Tanggal Generasi:** `2026-12-01T15:51:26.508502+00:00`  
**Dataset Publik Terverifikasi (Sumber Tunggal):** `McAuley-Lab/Amazon-Reviews-2023` — Kategori **`Clothing_Shoes_and_Jewelry`** (Hou et al., 2024, *arXiv:2403.03952*, McAuley Lab, University of California San Diego).  
**Jaminan Anti-Bias & Anti-Leakage:** (1) `StoreFrequencyEncoder` & `TextTfidfSvdEncoder` (TF-IDF + SVD 20-d) di-fit murni di dalam `X_train` tiap fold CV; (2) Threshold kohort Top-25% dihitung murni pada Train set; (3) Pemilihan model & fitur pemenang ditentukan ketat berdasarkan **Train 5-Fold CV** (0% *test-set snooping*); (4) Optimasi threshold F1 dicari pada 5-Fold OOF Train; (5) Skor katalog web berasal dari **5-Fold Out-of-Fold** (0% *in-sample bias*).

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

## 2. Regresi Permintaan SKU (`log1p(rating_number)`): Ablation NLP, 6 Model State-of-the-Art, Uji Signifikansi & SHAP

Split: **`6,524` latih (80%) / `1,632` uji (20%)** · **Paket Fitur Terpilih (berdasar 5-Fold CV):** `Tabular + NLP TF-IDF/SVD (32 fitur)`.
> Tabular + NLP TF-IDF/SVD terpilih otomatis karena meningkatkan rata-rata 5-Fold CV R² sebesar +0.0088 secara konsisten pada Train CV.

### 2.1 Feature Ablation Study: Tabular-Only (12 fitur) vs Tabular + NLP (`TF-IDF + SVD 20-d`)
| Model | Tabular 5-Fold CV `R²` | Tabular Test `R²` | +NLP 5-Fold CV `R²` | +NLP Test `R²` | Δ CV `R²` | Δ Test `R²` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| LightGBM Regressor | `0.4767` | `0.49` | `0.4845` | `0.5099` | `+0.0078` | `+0.0199` |
| XGBoost Regressor | `0.4767` | `0.4874` | `0.4756` | `0.4984` | `-0.0011` | `+0.0110` |
| HistGradientBoosting Regressor | `0.4746` | `0.4856` | `0.4781` | `0.5069` | `+0.0035` | `+0.0213` |
| Ridge Regression | `0.264` | `0.2479` | `0.289` | `0.2718` | `+0.0250` | `+0.0239` |

### 2.2 Perbandingan 6 Model Regresi (Tuned `RandomizedSearchCV`, Diurutkan berdasar 5-Fold CV `R²`)
| Model Regresi (Tuned) | 5-Fold CV `R²` | Test `R²` | MAE (log) | RMSE (log) | MAPE (log %) | Median Abs Error (Ulasan) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **XGBoost Regressor** | `0.4856 ± 0.0141` | `0.5053` | `1.2375` | `1.5646` | `28.97%` | `404.0` |
| **LightGBM Regressor** | `0.4832 ± 0.0135` | `0.5063` | `1.2323` | `1.563` | `28.8%` | `401.1` |
| **HistGradientBoosting Regressor** | `0.4815 ± 0.0111` | `0.4994` | `1.2454` | `1.5739` | `29.14%` | `402.9` |
| **Gradient Boosting Regressor** | `0.4683 ± 0.0099` | `0.4843` | `1.2674` | `1.5974` | `30.27%` | `400.2` |
| **Random Forest Regressor** | `0.4583 ± 0.0128` | `0.4731` | `1.2857` | `1.6147` | `31.39%` | `385.0` |
| **Ridge Regression** | `0.2893 ± 0.0127` | `0.2728` | `1.5097` | `1.897` | `40.36%` | `454.9` |

### 2.3 Perbandingan *Before vs After* Hyperparameter Tuning (6 Model Regresi)
| Model | Baseline Test `R²` | Tuned Test `R²` | Δ Test `R²` | Baseline CV `R²` | Tuned CV `R²` | Δ CV `R²` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| XGBoost Regressor | `0.463` | `0.5053` | `+0.0423` | `0.42` | `0.4856` | `+0.0656` |
| LightGBM Regressor | `0.4967` | `0.5063` | `+0.0096` | `0.4761` | `0.4832` | `+0.0071` |
| HistGradientBoosting Regressor | `0.5029` | `0.4994` | `-0.0035` | `0.4763` | `0.4815` | `+0.0052` |
| Gradient Boosting Regressor | `0.433` | `0.4843` | `+0.0513` | `0.4247` | `0.4683` | `+0.0436` |
| Random Forest Regressor | `0.4214` | `0.4731` | `+0.0517` | `0.4118` | `0.4583` | `+0.0465` |
| Ridge Regression | `0.2714` | `0.2728` | `+0.0014` | `0.2888` | `0.2893` | `+0.0005` |

### 2.4 Uji Signifikansi Statistik 10-Fold Paired CV (`XGBoost Regressor` vs Pembanding)
| Model Pembanding | Mean 10-Fold Pemenang | Mean 10-Fold Pembanding | Δ Mean `R²` | Paired t-test `p` | Wilcoxon `p` | Keputusan (α = 0.05) |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| LightGBM Regressor | `0.49` | `0.4849` | `+0.0050` | `0.0481` | `0.0645` | Unggul Signifikan (p < 0.05) |
| HistGradientBoosting Regressor | `0.49` | `0.4847` | `+0.0052` | `0.0969` | `0.0645` | Lebih Tinggi Secara Numerik (Setara Statistik, p >= 0.05) |
| Gradient Boosting Regressor | `0.49` | `0.4697` | `+0.0203` | `0.0004231` | `0.002` | Unggul Signifikan (p < 0.05) |
| Random Forest Regressor | `0.49` | `0.4628` | `+0.0272` | `1.841e-07` | `0.002` | Unggul Signifikan (p < 0.05) |
| Ridge Regression | `0.49` | `0.2918` | `+0.1982` | `2.229e-09` | `0.002` | Unggul Signifikan (p < 0.05) |

### 2.5 Explainability: Exact SHAP TreeExplainer (`base_value = 5.9863`) & Unbiased Permutation Importance
| Peringkat | Variabel Katalog / Fitur | Mean \|SHAP\| (log) | Bobot SHAP (%) | Arah Pengaruh (Spearman ρ) |
| :---: | :--- | :---: | :---: | :--- |
| 1 | Rating Kualitas Produk (1–5) | `0.5831` | **22.52%** | `+0.7837` · Positif (Nilai Lebih Tinggi → Permintaan Naik) |
| 2 | Usia Tayang Produk (Hari) | `0.4985` | **19.25%** | `+0.8607` · Positif (Nilai Lebih Tinggi → Permintaan Naik) |
| 3 | Skala Katalog Brand (Store SKUs) | `0.3406` | **13.15%** | `+0.8978` · Positif (Nilai Lebih Tinggi → Permintaan Naik) |
| 4 | Sinyal Teks NLP (Judul & Fitur TF-IDF/SVD) | `0.3065` | **11.84%** | Multi-Dimensi (Kategorikal / Teks NLP) |
| 5 | Panjang Deskripsi Produk | `0.2496` | **9.64%** | `-0.8092` · Negatif (Nilai Lebih Tinggi → Permintaan Turun) |
| 6 | Harga Produk (log USD) | `0.2143` | **8.28%** | `-0.2871` · Negatif (Nilai Lebih Tinggi → Permintaan Turun) |
| 7 | Jumlah Foto Katalog Produk | `0.1287` | **4.97%** | `+0.6201` · Positif (Nilai Lebih Tinggi → Permintaan Naik) |
| 8 | Kelengkapan Poin Fitur Produk | `0.1253` | **4.84%** | `+0.9119` · Positif (Nilai Lebih Tinggi → Permintaan Naik) |
| 9 | Jumlah Kata Judul Produk | `0.0716` | **2.77%** | `+0.6403` · Positif (Nilai Lebih Tinggi → Permintaan Naik) |
| 10 | Sub-Kategori Jenis Pakaian | `0.0294` | **1.14%** | Multi-Dimensi (Kategorikal / Teks NLP) |
| 11 | Segmen Gender (Pria/Wanita) | `0.0216` | **0.83%** | Multi-Dimensi (Kategorikal / Teks NLP) |
| 12 | Kategori Utama Pakaian | `0.0197` | **0.76%** | Multi-Dimensi (Kategorikal / Teks NLP) |
| 13 | Ketersediaan Foto High-Res | `0.0006` | **0.02%** | `-0.1952` · Negatif (Nilai Lebih Tinggi → Permintaan Turun) |

#### Cross-Check Permutation Importance (10 Repeats pada Held-Out Test Set)
| Peringkat | Variabel | Penurunan `R²` (Mean ± SD) | Bobot Relatif (%) |
| :---: | :--- | :---: | :---: |
| 1 | Rating Kualitas Produk (1–5) | `0.369 ± 0.0205` | **38.86%** |
| 2 | Usia Tayang Produk (Hari) | `0.2241 ± 0.0125` | **23.6%** |
| 3 | Sinyal Teks NLP (Judul & Fitur TF-IDF/SVD) | `0.094 ± 0.0057` | **9.9%** |
| 4 | Skala Katalog Brand (Store SKUs) | `0.0902 ± 0.0058` | **9.5%** |
| 5 | Panjang Deskripsi Produk | `0.0534 ± 0.0047` | **5.62%** |
| 6 | Harga Produk (log USD) | `0.0527 ± 0.0051` | **5.55%** |
| 7 | Kelengkapan Poin Fitur Produk | `0.0242 ± 0.0023` | **2.54%** |
| 8 | Jumlah Foto Katalog Produk | `0.0225 ± 0.0022` | **2.37%** |
| 9 | Jumlah Kata Judul Produk | `0.0117 ± 0.0018` | **1.23%** |
| 10 | Sub-Kategori Jenis Pakaian | `0.0038 ± 0.0008` | **0.4%** |
| 11 | Kategori Utama Pakaian | `0.0022 ± 0.0008` | **0.23%** |
| 12 | Segmen Gender (Pria/Wanita) | `0.002 ± 0.0006` | **0.21%** |
| 13 | Ketersediaan Foto High-Res | `-0.0001 ± 0.0001` | **0.0%** |

### 2.6 Diagnostik Residual & Error Analysis (`n = 1,632` SKU Uji)
- **Kalibrasi Residual:** Mean = `0.0559` · Median = `0.078` · SD = `1.5636` · Dalam ±1.0 log = **`49.1%`** · Dalam ±1.5 log = **`67.8%`** · Elastisitas Harga Ridge `β = -0.5605`.
- **Temuan Error Analysis:** Error terbesar terjadi pada dua pola ekstrem: (1) produk niche/baru dengan rating 4.8–5.0 namun ulasan masih <20 (over-predicted), dan (2) produk mega-viral >10.000 ulasan yang didorong faktor eksternal di luar metadata katalog seperti kampanye iklan berbayar, stok Prime, dan tren media sosial (under-predicted).

| Kategori B2B | SKU Uji | MAE (log) | RMSE (log) | Bias Mean (log) | Sub-`R²` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Outerwear & Knitwear (Jackets, Sweaters, Scarves) | `214` | `1.1493` | `1.4917` | `+0.1070` | `0.4551` |
| Tas & Aksesoris (Bags, Wallets, Hats, Eyewear) | `179` | `1.2129` | `1.5483` | `+0.1316` | `0.5097` |
| Sepatu & Footwear (Sneakers, Sandals, Boots) | `457` | `1.2255` | `1.5405` | `+0.0156` | `0.4803` |
| Bawahan (Jeans, Pants, Shorts, Skirts) | `135` | `1.2527` | `1.5237` | `+0.0884` | `0.5214` |
| Atasan & Dress (Tops, Shirts, Dresses) | `647` | `1.2788` | `1.6172` | `+0.0398` | `0.5056` |

---

## 3. Klasifikasi *High-Demand SKU* (Top 25% per Kohort — 6 Model, Paket Fitur: `Tabular + NLP TF-IDF/SVD (31 fitur)`)

### 3.1 Feature Ablation Klasifikasi (Tabular vs Tabular + NLP TF-IDF/SVD)
| Model | Tabular 5-Fold CV AUC | Tabular Test AUC | +NLP 5-Fold CV AUC | +NLP Test AUC | Δ CV AUC |
| :--- | :---: | :---: | :---: | :---: | :---: |
| LightGBM Classifier | `0.751` | `0.7648` | `0.7511` | `0.7687` | `+0.0001` |
| XGBoost Classifier | `0.7508` | `0.7606` | `0.7469` | `0.7632` | `-0.0039` |
| HistGradientBoosting Classifier | `0.7504` | `0.7572` | `0.7499` | `0.7622` | `-0.0005` |
| Logistic Regression | `0.7089` | `0.6919` | `0.7235` | `0.7078` | `+0.0146` |

### 3.2 Perbandingan 6 Model Klasifikasi (Tuned, Diurutkan berdasar 5-Fold Stratified CV ROC-AUC)
| Model Klasifikasi (Tuned) | 5-Fold CV AUC | Test ROC-AUC | Accuracy | Precision | Recall | F1-Score |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **XGBoost Classifier** | `0.759 ± 0.0122` | `0.7689` | `70.59%` | `45.64%` | `63.55%` | `0.5312` |
| **LightGBM Classifier** | `0.7568 ± 0.0095` | `0.7637` | `70.71%` | `45.72%` | `62.38%` | `0.5277` |
| **Gradient Boosting Classifier** | `0.755 ± 0.0109` | `0.7599` | `71.2%` | `46.24%` | `60.28%` | `0.5233` |
| **HistGradientBoosting Classifier** | `0.7546 ± 0.0129` | `0.7675` | `70.16%` | `45.17%` | `64.49%` | `0.5313` |
| **Random Forest Classifier** | `0.7537 ± 0.0147` | `0.7478` | `72.18%` | `47.47%` | `57.01%` | `0.518` |
| **Logistic Regression** | `0.7244 ± 0.016` | `0.7088` | `64.58%` | `39.35%` | `64.72%` | `0.4894` |

**Model Terbaik:** `XGBoost Classifier` · **Confusion Matrix (Threshold 0.50, Test `n=1,632`):** `TN = 880`, `FP = 324`, `FN = 156`, `TP = 272`.
**Optimasi Threshold (Train-OOF F1-Optimal = `0.37`):** Test F1 berubah dari `0.5312` → **`0.5395`** (Accuracy `62.13%`, Precision `39.61%`, Recall `84.58%`).

### 3.3 Uji Signifikansi Statistik 10-Fold Stratified CV (`XGBoost Classifier` vs Pembanding)
| Model Pembanding | Mean 10-Fold Pemenang | Mean 10-Fold Pembanding | Δ Mean AUC | Paired t-test `p` | Wilcoxon `p` | Keputusan (α = 0.05) |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| LightGBM Classifier | `0.7596` | `0.7573` | `+0.0023` | `0.314` | `0.625` | Lebih Tinggi Secara Numerik (Setara Statistik, p >= 0.05) |
| Gradient Boosting Classifier | `0.7596` | `0.7559` | `+0.0036` | `0.1858` | `0.3223` | Lebih Tinggi Secara Numerik (Setara Statistik, p >= 0.05) |
| Random Forest Classifier | `0.7596` | `0.753` | `+0.0066` | `0.0078` | `0.0098` | Unggul Signifikan (p < 0.05) |
| HistGradientBoosting Classifier | `0.7596` | `0.7529` | `+0.0066` | `0.0038` | `0.002` | Unggul Signifikan (p < 0.05) |
| Logistic Regression | `0.7596` | `0.7284` | `+0.0312` | `2.335e-05` | `0.002` | Unggul Signifikan (p < 0.05) |

---

## 4. Time-Series Forecasting (`38` Bulan Penuh `2020-01`–`2023-02`): Exact ADF, 5 Model (termasuk SARIMA) & Rolling-Origin CV

- **Uji Stasioneritas ADF (Statsmodels):** `t-stat = -3.5851`, **`exact p-value = 0.0061`** (nilai kritis 5% = `-2.95`) — Deret waktu stasioner pada taraf signifikansi 5% (ADF = -3.5851, exact p = 0.0061 < 0.05; tolak H0 unit root).

| Metode Forecasting | Hold-Out MAE (6 Bln) | Hold-Out RMSE | Hold-Out MAPE (%) | Rolling-Origin CV MAPE (%) |
| :--- | :---: | :---: | :---: | :---: |
| **Holt Damped Exponential Smoothing** | `56.17` | `63.23` | `13.92%` | `12.88%` |
| **3-Month Moving Average** | `60.3` | `65.45` | `15.51%` | `14.27%` |
| **SARIMA(1, 0, 1)x(1, 0, 0, 12)** | `101.79` | `110.43` | `27.41%` | `18.77%` |
| **Seasonal Lag Ridge Forecaster** | `67.28` | `85.51` | `15.33%` | `20.06%` |
| **Seasonal Naive (Lag-12)** | `22.33` | `32.32` | `5.42%` | `23.9%` |

---

## 5. Validasi K-Means Optimal (`k = 2..8`) & 4 Klaster Portofolio B2B (`Silhouette = 0.244`, `DBI = 1.2793`)

| Jumlah Klaster (`k`) | Inertia (WCSS) | Silhouette Score | Davies-Bouldin Index (DBI) | Keterangan |
| :---: | :---: | :---: | :---: | :--- |
| `k = 2` | `25,753.0` | `0.2286` | `1.7382` | Pembanding |
| `k = 3` | `21,266.7` | `0.2289` | `1.4298` | Pembanding |
| `k = 4` | `17,719.4` | `0.244` | `1.2793` | **Terpilih (Puncak Global Silhouette & Elbow)** |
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

---

## 6. Artefak Model Ter-Serialisasi (`.joblib`) & Reproduksibilitas
- **Versi Pustaka:** `scikit-learn 1.9.0`, `xgboost 3.4.1`, `lightgbm 4.7.0`, `statsmodels 0.15.0`, `shap 0.54.1` · `random_state = 42`.
- `demandRegressor`: `data/models/demand_regressor_best.joblib` (`1025.0 KB`, SHA256: `0350c993ca4fe44b`)
- `ridgeElasticity`: `data/models/ridge_elasticity.joblib` (`29.1 KB`, SHA256: `9c8aab9d23d24975`)
- `highDemandClassifier`: `data/models/high_demand_classifier_best.joblib` (`641.8 KB`, SHA256: `7ad1a236b5954243`)
- `kmeansPortfolio`: `data/models/kmeans_portfolio_k4.joblib` (`5.2 KB`, SHA256: `bda777b3cdb99ebb`)

---

## 7. Paket Visualisasi Statis Siap Bab 4 (300 DPI PNG — 100% Sinkron)
Seluruh 10 gambar berurutan kronologis (`Fig_4_01` s.d. `Fig_4_10`, diverifikasi anti-drift terhadap metrik di atas) beserta caption formal Word/LaTeX tersimpan di `data/figures_bab4/` dengan panduan lengkap pada `data/figures_bab4/DAFTAR_GAMBAR_BAB4.md`.

> **Catatan Privasi:** Sesuai kebijakan privasi data global & UU PDP, dataset McAuley-Lab/Amazon-Reviews-2023 tidak memuat kolom usia pembeli. Segmentasi ML pada dashboard ini berfokus pada portofolio produk B2B nyata, sedangkan data demografi rentang usia konsumen Indonesia dihimpun secara jujur melalui survei primer di halaman /kuesioner.
