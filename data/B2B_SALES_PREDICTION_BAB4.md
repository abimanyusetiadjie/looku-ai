# Evaluasi Machine Learning Strictly Zero-Leakage (Pre-Launch Cold-Start + Brand-Grouped Audit) — LookU

**Tanggal Generasi:** `2026-12-05T08:28:20.284970+00:00`  
**Dataset Publik Terverifikasi:** `McAuley-Lab/Amazon-Reviews-2023` — Kategori **`Clothing_Shoes_and_Jewelry`** (Hou et al., 2024, *arXiv:2403.03952*, UC San Diego).  
**Keterbukaan Ruang Lingkup Data:** Pipeline memisahkan secara jujur dua subset domain yang sama: **(A) Cross-Section Katalog (`8.156` SKU bersih)** untuk prediksi kecepatan permintaan pra-peluncuran & segmentasi portofolio, serta **(B) Panel Pengulas Terverifikasi (`16.326` ulasan dari `2.738` user_id aktif, 38 bulan `2020-01`–`2023-02`, overlap ASIN langsung `6,09%`)** sebagai proksi musiman makro kategori.
**Jaminan Anti-Leakage Pasca-Audit Forensik:** (1) Seluruh fitur pasca-jual (`average_rating`, `product_age_days`, `rating_is_exact_int`, `rating_is_perfect_5`, `rating_dist_45`) dieksklusi penuh dari model utama karena pembulatan rata-rata membocorkan ukuran sampel `n` via Teorema Limit Pusat; (2) Target dinormalisasi menjadi kecepatan ulasan tahunan `log1p(demand_velocity_per_year)`; (3) TF-IDF + SVD & Target Encoding di-fit ketat di dalam tiap inner-fold CV (0% vocabulary snooping); (4) Divalidasi ganda pada Split Within-Brand dan Brand-Grouped (`GroupKFold` / `GroupShuffleSplit`, 0% overlap brand).

---

## 1. Exploratory Data Analysis (EDA) & Audit Forensik Kebocoran Rating (`n = 8,156` SKU Bersih)

- **Uji Multikolinearitas & Leakage Pra-Peluncuran:** Maks korelasi antar-fitur `|r| = 0.4489` · Maks korelasi fitur-target `|r| = 0.2494` · Status Guard: **`LOLOS`**.
- **Bukti Empiris Eksklusi Artefak Rating:** SKU dengan `average_rating = 5.0` memiliki median hanya **`2` ulasan** vs **`492` ulasan** untuk non-5.0; korelasi `|average_rating - 4.5|` terhadap `log(rating_number)` mencapai **`r = -0.3809`** (murni artefak CLT ukuran sampel).

| Fitur Numerik | Mean | Median | SD | Skewness | Kurtosis |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Harga Produk Raw (USD) | `40.273` | `29.99` | `32.915` | `2.588` | `8.581` |
| Harga Produk Transformasi log1p(USD) | `3.501` | `3.434` | `0.631` | `0.467` | `0.196` |
| Jumlah Ulasan Kumulatif (Proksi Historis) | `2531.107` | `469.0` | `6757.835` | `8.106` | `106.733` |
| Kecepatan Ulasan Tahunan (Ulasan/Tahun) | `877.965` | `137.0` | `5404.239` | `48.686` | `3294.779` |
| Target Regresi log1p(Kecepatan Ulasan/Tahun) | `4.819` | `4.927` | `2.104` | `-0.127` | `-0.419` |
| Rating Produk Post-Sale (Dieksklusi dari Model Utama) | `4.236` | `4.3` | `0.392` | `-2.441` | `13.053` |
| Usia Tayang Produk (Hari · Dinormalisasi ke Target) | `1627.191` | `1403.0` | `1160.344` | `1.357` | `2.303` |
| Jumlah Foto Katalog | `5.546` | `6.0` | `2.132` | `-0.285` | `0.342` |
| Jumlah Poin Fitur | `7.652` | `8.0` | `1.812` | `-0.723` | `3.708` |
| Jumlah Kata Judul | `11.943` | `12.0` | `4.642` | `0.295` | `0.115` |
| Panjang Deskripsi (Karakter) | `231.881` | `0.0` | `402.917` | `3.12` | `24.271` |

---

## 2. Regresi Kecepatan Permintaan Pra-Peluncuran (`log1p(demand_velocity_per_year)` — 0 Rating, 0 Usia)

Split: **`6,524` latih (80%) / `1,632` uji (20%)** · **Paket Fitur Terpilih:** `Pre-Launch Rich FE + Nested OOF Brand & Word/Char NLP (0 Rating, 0 Usia)`.
> Rich Pre-Launch FE (Reputasi Brand OOF + Nested OOF Word/Char TF-IDF + Rasio Harga Relatif + cat_l4, tanpa satupun fitur rating pasca-jual) meningkatkan rata-rata 5-Fold CV R² sebesar +0.0805 dibanding Tabular-Only.

### 2.0 Audit Forensik Leakage: Perbandingan Rezim Ditolak vs Produksi Pre-Launch vs Brand-Grouped
| Rezim Eksperimen | Target | Fitur Pasca-Jual | Test `R²` | Status | Keterangan Ilmiah |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **DITOLAK (Legacy CLT Leakage)** | `log1p(rating_number)` | average_rating + exact_int + perfect_5 + dist_45 + product_age_days | `0.5389` | `REJECTED` | Terdampak leakage matematis ukuran sampel (CLT rounding) & akumulasi usia tayang. |
| **DIAGNOSTIK (In-Catalog Post-Sale)** | `log1p(demand_velocity_per_year)` | raw average_rating saja (tanpa artefak pembulatan) | `0.4878` | `DIAGNOSTIC_ONLY` | Tidak tersedia saat pra-peluncuran SKU baru; pohon keputusan tetap dapat membelah rating ekstrem sampel kecil. |
| **UTAMA PRODUKSI (Pre-Launch Within-Brand)** | `log1p(demand_velocity_per_year)` | 0 fitur pasca-jual (100% atribut pra-peluncuran) | `0.359` | `PRODUCTION_PRIMARY` | Model utama jujur bebas leakage (Stacking 5-Fold CV R² = 0.3604; 62.5% brand eksis di train). |
| **STRESS TEST (Brand-Grouped Unseen Brands)** | `log1p(demand_velocity_per_year)` | 0 fitur pasca-jual & 0% overlap brand train–test | `0.2197` | `STRESS_TEST` | Generalisasi ketat pada brand baru yang belum pernah terlihat (5-Fold GroupKFold R² = 0.1822). |

### 2.1 Feature Ablation 3 Tahap (Murni Pra-Peluncuran): Tabular (10) → +NLP SVD → +Rich Nested OOF FE
| Model | Tabular Test `R²` | +SVD Test `R²` | +Rich FE CV `R²` | +Rich FE Test `R²` | Δ CV `R²` | Δ Test `R²` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| LightGBM Regressor | `0.2793` | `0.3` | `0.3511` | `0.3603` | `+0.0710` | `+0.0810` |
| XGBoost Regressor | `0.278` | `0.3019` | `0.353` | `0.3509` | `+0.0681` | `+0.0729` |
| Random Forest Regressor | `0.2592` | `0.2721` | `0.3359` | `0.3399` | `+0.0622` | `+0.0807` |
| Ridge Regression | `0.1791` | `0.2079` | `0.3149` | `0.326` | `+0.1208` | `+0.1469` |

### 2.2 Perbandingan 5 Model Regresi Lintas Keluarga (Diurutkan Objektif berdasar 5-Fold CV `R²`)
| Model Regresi | 5-Fold CV `R²` | Test `R²` | MAE (log) | RMSE (log) | Median Abs Error (Ulasan/Thn) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Stacking Ensemble (XGB+LGB+RF)** | `0.3604 ± 0.0199` | `0.359` | `1.3635` | `1.7068` | `135.8` |
| **LightGBM Regressor** | `0.3571 ± 0.0178` | `0.3563` | `1.3634` | `1.7105` | `142.5` |
| **XGBoost Regressor** | `0.3568 ± 0.0197` | `0.3523` | `1.3732` | `1.7158` | `138.6` |
| **Random Forest Regressor** | `0.3454 ± 0.0208` | `0.348` | `1.3768` | `1.7214` | `136.9` |
| **Ridge Regression** | `0.3149 ± 0.0195` | `0.3261` | `1.4114` | `1.7501` | `132.0` |

### 2.3 Stress Test Generalisasi Lintas-Brand (0% Overlap Brand Train–Test)
- Overlap brand pada split acak terstratifikasi: **`62.5%`** → diturunkan ke **`0.0%`** pada `GroupShuffleSplit` & `5-Fold GroupKFold` (`LightGBM Regressor`).
- **5-Fold GroupKFold `R²`:** `0.1822 ± 0.0438` · **Group Hold-Out Test `R²`:** `0.2197` · **MAE (log):** `1.5691`.
- Pada split terstratifikasi standar, 62.5% SKU uji berasal dari brand yang juga eksis di data latih (skenario peluncuran SKU baru oleh brand eksisting). Saat diuji ekstrem pada brand yang 100% belum pernah dilihat (0% overlap), R² turun ke 0.2197 (GroupKFold CV = 0.1822), membuktikan porsi riil kontribusi ekuitas brand historis vs atribut produk murni.

### 2.4 Uji Signifikansi Statistik 10-Fold Paired CV (`Stacking Ensemble (XGB+LGB+RF)` vs Pembanding)
| Model Pembanding | Mean 10-Fold Pemenang | Mean 10-Fold Pembanding | Δ Mean `R²` | Paired t-test `p` | Wilcoxon `p` | Keputusan (α = 0.05) |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| XGBoost Regressor | `0.3649` | `0.3618` | `+0.0031` | `0.0382` | `0.084` | Unggul Signifikan (p < 0.05) |
| LightGBM Regressor | `0.3649` | `0.3608` | `+0.0040` | `0.0192` | `0.0273` | Unggul Signifikan (p < 0.05) |
| Random Forest Regressor | `0.3649` | `0.3517` | `+0.0132` | `0.0001723` | `0.002` | Unggul Signifikan (p < 0.05) |
| Ridge Regression | `0.3649` | `0.3242` | `+0.0407` | `6.931e-07` | `0.002` | Unggul Signifikan (p < 0.05) |

### 2.5 Explainability: Exact SHAP TreeExplainer (`LightGBM Regressor`, 100% Pre-Launch, `base_value = 4.8129`)
| Peringkat | Kelompok Variabel Pra-Peluncuran | Mean \|SHAP\| (log) | Bobot SHAP (%) | Arah Pengaruh (Spearman ρ) |
| :---: | :--- | :---: | :---: | :--- |
| 1 | Sinyal Teks NLP (Nested OOF Word/Char TF-IDF & SVD) | `0.5559` | **31.72%** | `+0.9185` · Positif (Nilai Lebih Tinggi → Permintaan Naik) |
| 2 | Reputasi & Skala Brand (Store OOF & Stats) | `0.38` | **21.68%** | `+0.7170` · Positif (Nilai Lebih Tinggi → Permintaan Naik) |
| 3 | Kelengkapan Deskripsi Produk | `0.283` | **16.15%** | `-0.8220` · Negatif (Nilai Lebih Tinggi → Permintaan Turun) |
| 4 | Musiman Bulan Rilis Katalog (Sin/Cos) | `0.1691` | **9.65%** | `+0.3381` · Positif (Nilai Lebih Tinggi → Permintaan Naik) |
| 5 | Harga Produk & Posisi Relatif (USD) | `0.1302` | **7.43%** | `+0.0446` · Non-Linear / Kontekstual |
| 6 | Struktur Judul Produk | `0.0939` | **5.36%** | `+0.0708` · Non-Linear / Kontekstual |
| 7 | Kelengkapan Poin Fitur & Manufaktur | `0.0937` | **5.35%** | `+0.8457` · Positif (Nilai Lebih Tinggi → Permintaan Naik) |
| 8 | Taksonomi & Segmen Kategori (cat_l4 / Subgroup) | `0.0468` | **2.67%** | Multi-Dimensi (Kategorikal) |
| 9 | Kelengkapan Foto Katalog | `0.0001` | **0.01%** | `-0.0160` · Non-Linear / Kontekstual |

### 2.6 Diagnostik Residual & Error Analysis (`n = 1,632` SKU Uji)
- **Kalibrasi Residual:** Mean = `-0.0228` · Median = `0.009` · SD = `1.7067` · Dalam ±1.0 log = **`44.1%`** · Dalam ±1.5 log = **`61.3%`** · Sensitivitas Harga Cross-Sectional Ridge `β = -0.4726` (proksi observasional, bukan uji kausal A/B).
- **Temuan Error Analysis:** Pada setelan murni Pre-Launch (tanpa rating pasca-jual maupun usia tayang), R² jujur sebesar 0.3590 mencerminkan batas informatif alami dari metadata katalog statis. Sisa variansi (~60–65%) berasal dari faktor eksogen pasca-peluncuran yang tidak tersedia pada dataset publik (iklan berbayar, stok/Buy-Box, promosi harian, dan viralitas sosial).

| Kategori | SKU Uji | MAE (log) | RMSE (log) | Bias Mean (log) | Sub-`R²` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Bawahan (Jeans, Pants, Shorts, Skirts) | `135` | `1.2087` | `1.5022` | `+0.0529` | `0.5239` |
| Outerwear & Knitwear (Jackets, Sweaters, Scarves) | `214` | `1.3358` | `1.6555` | `-0.1359` | `0.2903` |
| Sepatu & Footwear (Sneakers, Sandals, Boots) | `457` | `1.3624` | `1.7189` | `+0.0561` | `0.2392` |
| Atasan & Dress (Tops, Shirts, Dresses) | `647` | `1.3838` | `1.7447` | `-0.1054` | `0.37` |
| Tas & Aksesoris (Bags, Wallets, Hats, Eyewear) | `179` | `1.4427` | `1.7425` | `+0.1522` | `0.3715` |

---

## 3. Klasifikasi *High-Velocity SKU* Pra-Peluncuran (Top 25% Kecepatan Ulasan/Tahun — 0 Rating, 0 Usia)

| Model Klasifikasi | 5-Fold CV AUC | Test ROC-AUC | PR-AUC ↑ (Base 0.25) | Brier ↓ | Precision | Recall | F1-Score |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Stacking Ensemble (XGB+LGB+RF)** | `0.7698 ± 0.0075` | `0.7736` | `0.5814` | `0.1563` | `62.2%` | `35.58%` | `0.4527` |
| **XGBoost Classifier** | `0.7682 ± 0.0068` | `0.7726` | `0.5816` | `0.1882` | `45.77%` | `67.91%` | `0.5468` |
| **Random Forest Classifier** | `0.7668 ± 0.0071` | `0.7703` | `0.5743` | `0.1864` | `46.88%` | `64.65%` | `0.5435` |
| **LightGBM Classifier** | `0.7658 ± 0.0084` | `0.7707` | `0.5703` | `0.1897` | `45.25%` | `68.6%` | `0.5453` |
| **Logistic Regression** | `0.754 ± 0.0099` | `0.763` | `0.5355` | `0.196` | `45.04%` | `68.6%` | `0.5438` |

- **Brand-Grouped 5-Fold `GroupKFold` (0% overlap brand):** ROC-AUC = **`0.7058 ± 0.0142`** · PR-AUC = **`0.4281 ± 0.021`**.
- **Optimasi Threshold (Train-OOF F1-Optimal = `0.26`):** Test F1 = **`0.5325`** (Accuracy `68.26%`, Precision `43.51%`, Recall `68.6%`).

---

## 4. Time-Series Forecasting Aktivitas Ulasan Makro (`38` Bulan `2020-01`–`2023-02`)

- **Ruang Lingkup Data:** Deret waktu makro aktivitas ulasan terverifikasi kategori Clothing_Shoes_and_Jewelry (n = 16,326 ulasan dari 2,738 pengulas aktif; overlap ASIN langsung dengan 8.156 SKU katalog bersih sebesar 6.09% / 995 ulasan). Digunakan sebagai proksi musiman makro pasar, bukan buku besar penjualan ERP tiap SKU.
- **Interval Prediksi:** 95% Empirical Residual Prediction Interval (±1.96 × σ_resid × √h; σ_resid = 51.17 ulasan/bln).
- **Uji Stasioneritas ADF (Statsmodels):** `t-stat = -3.5851`, **`exact p-value = 0.0061`** — Deret waktu stasioner pada taraf signifikansi 1–5% (ADF = -3.5851, exact p = 0.0061 < 0.01; tolak H0 unit root).
- **Catatan Rolling CV:** Expanding-Window Rolling CV pada 4 titik asal (t=24, 27, 30, 33; horizon 3 bln). Catatan jujur: Seasonal Naive unggul tipis pada holdout tunggal 6 bln terakhir (5,42% vs 6,76%), tetapi Holt-Winters jauh lebih stabil lintas rezim pada 4-origin Rolling CV (6,93% vs 23,90%).

| Metode Forecasting | Hold-Out MAE | Hold-Out RMSE | MASE ↓ | Hold-Out MAPE (%) | Rolling-Origin CV MAPE (%) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Holt-Winters Damped Seasonal (Add, s=12)** | `26.79` | `34.32` | `0.235` | `6.76%` | `6.93%` |
| **3-Month Moving Average** | `60.3` | `65.45` | `0.53` | `15.51%` | `14.27%` |
| **SARIMA(1, 0, 1)x(1, 0, 0, 12)** | `101.79` | `110.43` | `0.894` | `27.41%` | `18.77%` |
| **Seasonal Naive (Lag-12)** | `22.33` | `32.32` | `0.196` | `5.42%` | `23.9%` |

---

## 5. Validasi K-Means Portofolio (`k = 2..8`, 3 Sumbu: Harga, Kecepatan Ulasan/Thn, Rating · `Silhouette = 0.2824`, `DBI = 1.1314`)

> Berdasarkan klasifikasi Kaufman & Rousseeuw (1990), Silhouette k=4 sebesar 0.2824 (DBI = 1.1314) menunjukkan struktur klaster moderat/tumpang-tindih alami pada distribusi katalog ritel kontinu. k = 4 dipilih pada siku Elbow karena menurunkan DBI secara tajam dibanding k = 2–3 sekaligus memisahkan 4 kuadran operasional katalog.

| Segmen Portofolio (`k = 4`) | Jumlah SKU | Porsi (%) | Median Harga (USD) | Med. Ulasan/Thn | Rata Rating |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Flagship High-Volume Best-Sellers** | `3,375` | `41.4%` | `28.99` | `722.2` | `4.3` |
| **Premium Mid-High Ticket Brands** | `1,784` | `21.9%` | `72.0` | `45.2` | `4.35` |
| **Value & Emerging Everyday Basics** | `2,415` | `29.6%` | `20.99` | `43.5` | `4.29` |
| **Quality-Risk & Low-Rating Assortment** | `582` | `7.1%` | `24.99` | `7.5` | `3.28` |

---

## 6. Artefak Model Ter-Serialisasi (`.joblib`)
- **Versi Pustaka:** `scikit-learn 1.9.0`, `xgboost 3.4.1`, `lightgbm 4.7.0`, `statsmodels 0.15.0`, `shap 0.54.1` · `random_state = 42`.
- `demandRegressor`: `data/models/demand_regressor_best.joblib` (`9786.7 KB`, SHA256: `cbe2f31e90018644`)
- `demandTreeForShap`: `data/models/demand_tree_shap.joblib` (`2126.8 KB`, SHA256: `e0e1999f5d91b9c6`)
- `ridgeElasticity`: `data/models/ridge_elasticity.joblib` (`29.0 KB`, SHA256: `d691932b55f5414f`)
- `highDemandClassifier`: `data/models/high_demand_classifier_best.joblib` (`3574.9 KB`, SHA256: `b0b7fcaea5a7270e`)
- `kmeansPortfolio`: `data/models/kmeans_portfolio_k4.joblib` (`5.1 KB`, SHA256: `cea746da5cbcced1`)

> **Catatan Privasi:** Sesuai prinsip minimisasi data & UU PDP, dataset publik McAuley-Lab/Amazon-Reviews-2023 tidak memuat PII (usia, alamat, identitas pembeli). Segmentasi ini murni memetakan portofolio 8.156 SKU publik.
