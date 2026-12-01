# Panduan Penempatan & Daftar Gambar Bab 4 Skripsi (300 DPI — 100% Sinkron ML-1)

Seluruh 10 grafik resolusi tinggi (**300 DPI PNG**) di folder ini dihasilkan secara deterministik oleh `scripts/generate_bab4_figures.py` dengan **uji asersi otomatis (0,00% selisih angka)** langsung dari `data/b2b-sales-analytics.json`, `data/amazon_2023_preprocessing_report.json`, dataset bersih `McAuley-Lab/Amazon-Reviews-2023` (`Clothing_Shoes_and_Jewelry`), dan model ter-serialisasi `data/models/*.joblib`.

> **Catatan Formatting Word / LaTeX:** Setiap gambar sengaja menggunakan judul analitik bersih *tanpa* nomor `"Gambar 4.X"` di dalam file PNG agar kamu dapat memakai fitur **Insert Caption** otomatis Microsoft Word (di bawah gambar) tanpa duplikasi nomor apabila dosen pembimbing meminta penambahan gambar lain di Bab 4.

---

## Peta Urutan Kronologis Bab 4 (CRISP-DM End-to-End)

| No. Gambar | Sub-Bab Rekomendasi | Nama File PNG (300 DPI) | Sinkronisasi Tabel & Metrik Terverifikasi |
| :---: | :--- | :--- | :--- |
| **Gambar 4.1** | `4.1` Data Preprocessing (CRISP-DM) | `Fig_4_01_CRISP_DM_Cleaning_Funnel.png` | `DATA_PREPROCESSING_BAB4.md` · `30.000 → 8.156` SKU (`27,2%`), `50.000 → 16.326` transaksi (`32,7%`), 5 kategori B2B |
| **Gambar 4.2** | `4.2` Exploratory Data Analysis (EDA) | `Fig_4_02_EDA_Log_Transform_Distributions.png` | `B2B_SALES_PREDICTION_BAB4.md` §1 · Skewness `rating_number` `8,106 → -0,247` & `price_usd` `2,588 → +0,467` |
| **Gambar 4.3** | `4.2` EDA & Uji Anti-Leakage | `Fig_4_03_EDA_Correlation_Heatmap.png` | `B2B_SALES_PREDICTION_BAB4.md` §1 · Max `\|r\|` antar-fitur `0,4123`, Max `\|r\|` target `0,2541` (`Guard: LOLOS`) |
| **Gambar 4.4** | `4.3` Regresi & Ablation NLP | `Fig_4_04_Regression_Ablation_and_6Models.png` | `B2B_SALES_PREDICTION_BAB4.md` §2.1–2.3 · Ablation `+NLP` (`Δ CV = +0,0088`) & 6 model tuned (`XGBoost` CV `0,4856`, Test `R² = 0,5053`) |
| **Gambar 4.5** | `4.3` Diagnostik Regresi & Residual | `Fig_4_05_Regression_Actual_Predicted_Residuals.png` | `B2B_SALES_PREDICTION_BAB4.md` §2.6 · Actual vs Predicted (`R² = 0,5053`), Mean Residual `+0,0559` (`67,8%` dalam `±1,5` log), kalibrasi 5 kuintil |
| **Gambar 4.6** | `4.3` Interpretabilitas SHAP & Permutation | `Fig_4_06_SHAP_and_Permutation_Explainability.png` | `B2B_SALES_PREDICTION_BAB4.md` §2.5 · SHAP Beeswarm (`base = 5,9863`) vs Permutation 10 repeats (Rating #1, Usia #2, Brand/NLP #3–4) |
| **Gambar 4.7** | `4.3` Error Analysis & Uji Signifikansi | `Fig_4_07_Error_Analysis_and_Significance.png` | `B2B_SALES_PREDICTION_BAB4.md` §2.4, §2.6, §3.3 · Stabilitas MAE/Sub-`R²` 5 kategori & 10-Fold Paired t-test/Wilcoxon (`α = 0,05`) |
| **Gambar 4.8** | `4.4` Klasifikasi High-Demand SKU | `Fig_4_08_Classification_ROC_PR_Confusion.png` | `B2B_SALES_PREDICTION_BAB4.md` §3.2 · Kurva ROC (`XGBoost AUC = 0,7689`), Kurva PR (`AP = 0,5371`, Th OOF `0,37`), CM (`TN=652, FP=552, FN=66, TP=362`) |
| **Gambar 4.9** | `4.5` Time-Series Forecasting 38 Bulan | `Fig_4_09_TimeSeries_Forecast_38Months.png` | `B2B_SALES_PREDICTION_BAB4.md` §4 · Exact ADF `-3,5851` (`p = 0,0061`), 5 model inkl. `SARIMA`, `Holt Damped` (`12,88%` Rolling CV), musiman Des–Jan |
| **Gambar 4.10** | `4.6` Segmentasi Portofolio K-Means | `Fig_4_10_KMeans_Elbow_Silhouette_Clusters.png` | `B2B_SALES_PREDICTION_BAB4.md` §5 · Sweep `k = 2..8` (Puncak global Silhouette `0,2440`, DBI `1,2793` di `k = 4`) & peta 4 klaster B2B |

---

## Caption Formal & Poin Pembahasan Siap Pakai untuk Naskah Word/LaTeX

### Gambar 4.1 — `Fig_4_01_CRISP_DM_Cleaning_Funnel.png`
- **Caption Word:** `Gambar 4.1 Funnel Pembersihan Data CRISP-DM (30.000 Produk Mentah menjadi 8.156 SKU Bersih dan 50.000 Ulasan Mentah menjadi 16.326 Transaksi Terverifikasi) serta Distribusi 5 Kategori Fashion B2B.`
- **Poin Analisis:** Menunjukkan eliminasi data kotor secara transparan (terutama `13.935` baris tanpa harga dan `7.713` item di luar ruang lingkup fashion dewasa siap pakai pada katalog, serta `17.560` ulasan non-terverifikasi pada log transaksi).

### Gambar 4.2 — `Fig_4_02_EDA_Log_Transform_Distributions.png`
- **Caption Word:** `Gambar 4.2 Perbandingan Distribusi Sebelum dan Sesudah Transformasi log1p pada Variabel Target (rating_number) dan Harga Produk (price_usd) pada 8.156 SKU Bersih.`
- **Poin Analisis:** Membuktikan transformasi `log1p` menekan kecondongan ekstrem (*skewness*) target dari `+8,106` menjadi `-0,247` dan harga dari `+2,588` menjadi `+0,467`, sehingga stabil untuk pemodelan regresi dan elastisitas harga.

### Gambar 4.3 — `Fig_4_03_EDA_Correlation_Heatmap.png`
- **Caption Word:** `Gambar 4.3 Matriks Korelasi Pearson Antar-Fitur Numerik (A) dan Perbandingan Korelasi Pearson vs Spearman terhadap Target log1p(rating_number) (B) sebagai Verifikasi Anti-Leakage.`
- **Poin Analisis:** Seluruh korelasi antar-prediktor (`|r| maks = 0,4123`) dan prediktor–target (`|r| maks = 0,2541`) jauh di bawah ambang batas `0,85`, membuktikan bebas multikolinearitas berat dan bebas *target leakage*.

### Gambar 4.4 — `Fig_4_04_Regression_Ablation_and_6Models.png`
- **Caption Word:** `Gambar 4.4 Hasil Feature Ablation Tabular-Only vs Tabular + NLP TF-IDF/SVD 20-d (A) dan Komparasi 6 Model Regresi Baseline vs Tuned RandomizedSearchCV pada 5-Fold CV dan Held-Out Test Set (B).`
- **Poin Analisis:** Penambahan sinyal teks NLP dalam pipeline CV tanpa kebocoran menaikkan rata-rata 5-Fold CV `R²` sebesar `+0,0088`. `XGBoost Regressor` terpilih secara objektif sebagai pemenang berdasar CV tertinggi (`0,4856 ± 0,0141`, Test `R² = 0,5053`, naik `+0,0423` setelah tuning).

### Gambar 4.5 — `Fig_4_05_Regression_Actual_Predicted_Residuals.png`
- **Caption Word:** `Gambar 4.5 Diagnostik Regresi XGBoost Regressor pada Held-Out Test Set (n = 1.632): Plot Aktual vs Prediksi (A), Distribusi Residual (B), dan Kalibrasi Monotonik 5 Kuintil Permintaan (C).`
- **Poin Analisis:** Residual terpusat mendekati nol (`Mean = +0,0559`) dengan `67,8%` prediksi berada dalam pita `±1,5` unit log, dan rata-rata aktual meningkat monoton sempurna dari Kuintil 1 (`3,69`) hingga Kuintil 5 (`8,05`).

### Gambar 4.6 — `Fig_4_06_SHAP_and_Permutation_Explainability.png`
- **Caption Word:** `Gambar 4.6 Interpretabilitas Global dan Arah Pengaruh Fitur XGBoost Regressor Menggunakan Exact SHAP TreeExplainer Beeswarm (A) dan Validasi Silang terhadap Unbiased Permutation Importance 10 Repeats (B).`
- **Poin Analisis:** Kedua metode independen menyepakati Rating Kualitas (`ρ = +0,78`), Usia Tayang (`ρ = +0,86`), Skala Brand (`ρ = +0,90`), dan Sinyal Teks NLP (`11,8%` SHAP / `9,9%` Permutation) sebagai penggerak dominan, sementara Harga berpengaruh negatif (`ρ = -0,29`, konsisten dengan elastisitas Ridge `β = -0,5605`).

### Gambar 4.7 — `Fig_4_07_Error_Analysis_and_Significance.png`
- **Caption Word:** `Gambar 4.7 Stabilitas Error (MAE) dan Sub-R² Lintas 5 Kategori B2B pada Test Set (A) serta Hasil Uji Signifikansi Statistik 10-Fold Paired CV antara XGBoost dan Model Pembanding (B).`
- **Poin Analisis:** Model konsisten di seluruh 5 kategori (Sub-`R²` `0,455`–`0,521`), dan uji 10-Fold Paired CV membuktikan keunggulan signifikan (`p < 0,05`) `XGBoost` atas `Gradient Boosting`, `Random Forest`, `Ridge`, `HistGB` (klasifikasi), `LightGBM` (regresi t-test `p = 0,0481`), serta `Logistic Regression`.

### Gambar 4.8 — `Fig_4_08_Classification_ROC_PR_Confusion.png`
- **Caption Word:** `Gambar 4.8 Evaluasi Klasifikasi High-Demand SKU (Top 25% per Kohort) dengan XGBoost Classifier: Kurva ROC 6 Model (A), Kurva Precision-Recall dengan Optimasi Threshold Train-OOF 0,37 (B), dan Confusion Matrix Test Set (C).`
- **Poin Analisis:** `XGBoost Classifier` mencapai `Test ROC-AUC = 0,7689` (`AP = 0,5371`). Penyesuaian threshold dari `0,50` ke `0,37` (dipilih murni di Train OOF) menaikkan `F1` Test menjadi `0,5395` dan menjaring `84,58%` SKU *High-Demand* (`TP = 362`, hanya `FN = 66` terlewat).

### Gambar 4.9 — `Fig_4_09_TimeSeries_Forecast_38Months.png`
- **Caption Word:** `Gambar 4.9 Pemodelan Deret Waktu 38 Bulan Penuh (2020-01 hingga 2023-02, Exact ADF p = 0,0061): Lintasan Historis, Validasi Hold-Out & Proyeksi 6 Bulan (A), Komparasi 5 Metode Forecasting termasuk SARIMA (B), serta Indeks Musiman 12 Bulan (C).`
- **Poin Analisis:** Pada deret pendek 38 bulan, `Holt Damped Exponential Smoothing` mencapai Rolling-Origin CV MAPE terendah (`12,88%`, Hold-Out `13,92%`), mengungguli `3-Month MA` (`14,27%`) maupun `SARIMA(1,0,1)x(1,0,0,12)` (`18,77%`), dengan puncak musiman konsisten di Januari (`1,26×`) dan Desember (`1,19×`).

### Gambar 4.10 — `Fig_4_10_KMeans_Elbow_Silhouette_Clusters.png`
- **Caption Word:** `Gambar 4.10 Validasi Jumlah Klaster Optimal K-Means (k = 2..8) melalui Kurva Elbow Inertia (A), Silhouette Score & Davies-Bouldin Index (B), serta Peta 4 Kuadran Strategi Portofolio B2B (C).`
- **Poin Analisis:** Nilai `k = 4` tervalidasi secara matematis sebagai puncak global Silhouette Score (`0,2440`, DBI `1,2793`) dan memisahkan katalog ke dalam 4 segmen taktis B2B: *Flagship Best-Sellers* (`43,6%`), *Value & Emerging Basics* (`26,2%`), *Premium Mid-High Ticket* (`20,3%`), dan *Quality-Risk Low-Rating* (`9,9%`).
