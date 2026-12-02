# Panduan Penempatan & Daftar Gambar Bab 4 Skripsi (300 DPI — 100% Sinkron ML-3)

Seluruh 10 grafik resolusi tinggi (**300 DPI PNG**) di folder ini dihasilkan secara deterministik oleh `scripts/generate_bab4_figures.py` dengan **uji asersi otomatis (0,00% selisih angka)** langsung dari `data/b2b-sales-analytics.json`, `data/amazon_2023_preprocessing_report.json`, dataset bersih `McAuley-Lab/Amazon-Reviews-2023` (`Clothing_Shoes_and_Jewelry`), dan pipeline ter-serialisasi `data/models/*.joblib`.

> **Catatan Formatting Word / LaTeX:** Setiap gambar sengaja menggunakan judul analitik bersih *tanpa* nomor `"Gambar 4.X"` di dalam PNG agar kamu dapat memakai fitur **Insert Caption** otomatis Microsoft Word di bawah gambar tanpa duplikasi nomor.

---

## Peta Urutan Kronologis Bab 4 (CRISP-DM End-to-End)

| No. Gambar | Sub-Bab Rekomendasi | Nama File PNG (300 DPI) | Sinkronisasi Tabel & Metrik Terverifikasi |
| :---: | :--- | :--- | :--- |
| **Gambar 4.1** | `4.1` Data Preprocessing (CRISP-DM) | `Fig_4_01_CRISP_DM_Cleaning_Funnel.png` | `DATA_PREPROCESSING_BAB4.md` · `30.000 → 8.156` SKU (`27,2%`), `50.000 → 16.326` transaksi (`32,7%`), 5 kategori B2B |
| **Gambar 4.2** | `4.2` Exploratory Data Analysis (EDA) | `Fig_4_02_EDA_Log_Transform_Distributions.png` | `B2B_SALES_PREDICTION_BAB4.md` §1 · Skewness `rating_number` `+8,106 → -0,247` & `price_usd` `+2,588 → +0,467` |
| **Gambar 4.3** | `4.2` EDA & Uji Anti-Leakage | `Fig_4_03_EDA_Correlation_Heatmap.png` | `B2B_SALES_PREDICTION_BAB4.md` §1 · Max `\|r\|` antar-fitur `0,4123`, Max `\|r\|` target `0,2541` (`Guard: LOLOS`) |
| **Gambar 4.4** | `4.3` Regresi, Ablation 3 Tahap & Stacking | `Fig_4_04_Regression_Ablation_and_6Models.png` | `B2B_SALES_PREDICTION_BAB4.md` §2.1–2.2 · Ablation 3 tahap (`Δ CV = +0,0652`) & 7 model (`Stacking Ensemble` CV `0,5217`, Test `R² = 0,5470`, `MAE = 1,1726`) |
| **Gambar 4.5** | `4.3` Diagnostik Regresi & Residual | `Fig_4_05_Regression_Actual_Predicted_Residuals.png` | `B2B_SALES_PREDICTION_BAB4.md` §2.6 · Actual vs Predicted (`R² = 0,5470`), Mean Residual `+0,0097` (`69,7%` dalam `±1,5` log), kalibrasi 5 kuintil |
| **Gambar 4.6** | `4.3` Interpretabilitas SHAP & Permutation | `Fig_4_06_SHAP_and_Permutation_Explainability.png` | `B2B_SALES_PREDICTION_BAB4.md` §2.5 · SHAP Beeswarm (`XGBoost`, `base = 5,9856`) vs Permutation (`Stacking`): Rating (`24,5%`), NLP (`21,6%`), Usia (`17,3%`), Brand (`13,9%`) |
| **Gambar 4.7** | `4.3` Error Analysis & Uji Signifikansi | `Fig_4_07_Error_Analysis_and_Significance.png` | `B2B_SALES_PREDICTION_BAB4.md` §2.4, §2.6, §3.3 · Sub-`R²` hingga `0,603` (Bawahan) & 10-Fold Paired CV (`Stacking` signifikan `p < 0,05` atas 5/6 model regresi & 5/6 klasifikasi) |
| **Gambar 4.8** | `4.4` Klasifikasi High-Demand SKU | `Fig_4_08_Classification_ROC_PR_Confusion.png` | `B2B_SALES_PREDICTION_BAB4.md` §3.2 · Kurva ROC 7 model (`Stacking AUC = 0,7833`), PR (`AP = 0,5731`, Th OOF `0,30`, `F1 = 0,5438`), CM (`Acc 72,24%`, `TN=909, FP=295, FN=158, TP=270`) |
| **Gambar 4.9** | `4.5` Time-Series Forecasting 38 Bulan | `Fig_4_09_TimeSeries_Forecast_38Months.png` | `B2B_SALES_PREDICTION_BAB4.md` §4 · Exact ADF `-3,5851` (`p = 0,0061`), 7 model, **`Holt-Winters Seasonal Add (s=12)`** (`6,93%` Rolling CV, `6,76%` Hold-Out — *Highly Accurate <10%*) |
| **Gambar 4.10** | `4.6` Segmentasi Portofolio K-Means | `Fig_4_10_KMeans_Elbow_Silhouette_Clusters.png` | `B2B_SALES_PREDICTION_BAB4.md` §5 · 3 Sumbu Inti B2B (`k = 2..8`: `Silhouette = 0,2849`, `DBI = 1,1204`, `Inertia = 11.356` di `k = 4`) & peta 4 klaster B2B |

---

## Caption Formal & Poin Pembahasan Siap Pakai untuk Naskah Word/LaTeX

### Gambar 4.1 — `Fig_4_01_CRISP_DM_Cleaning_Funnel.png`
- **Caption Word:** `Gambar 4.1 Funnel Pembersihan Data CRISP-DM (30.000 Produk Mentah menjadi 8.156 SKU Bersih dan 50.000 Ulasan Mentah menjadi 16.326 Transaksi Terverifikasi) serta Distribusi 5 Kategori Fashion B2B.`

### Gambar 4.2 — `Fig_4_02_EDA_Log_Transform_Distributions.png`
- **Caption Word:** `Gambar 4.2 Perbandingan Distribusi Sebelum dan Sesudah Transformasi log1p pada Variabel Target (rating_number) dan Harga Produk (price_usd) pada 8.156 SKU Bersih.`

### Gambar 4.3 — `Fig_4_03_EDA_Correlation_Heatmap.png`
- **Caption Word:** `Gambar 4.3 Matriks Korelasi Pearson Antar-Fitur Numerik (A) dan Perbandingan Korelasi Pearson vs Spearman terhadap Target log1p(rating_number) (B) sebagai Verifikasi Anti-Leakage.`

### Gambar 4.4 — `Fig_4_04_Regression_Ablation_and_6Models.png`
- **Caption Word:** `Gambar 4.4 Hasil Feature Ablation 3 Tahap (Tabular Dasar → +NLP SVD → +Rich Leak-Free FE) (A) dan Komparasi 7 Model Regresi termasuk Stacking Ensemble pada 5-Fold CV dan Held-Out Test Set (B).`

### Gambar 4.5 — `Fig_4_05_Regression_Actual_Predicted_Residuals.png`
- **Caption Word:** `Gambar 4.5 Diagnostik Regresi Stacking Ensemble (XGBoost + LightGBM + HistGB → RidgeCV) pada Held-Out Test Set (n = 1.632): Plot Aktual vs Prediksi (A), Distribusi Residual (B), dan Kalibrasi Monotonik 5 Kuintil (C).`

### Gambar 4.6 — `Fig_4_06_SHAP_and_Permutation_Explainability.png`
- **Caption Word:** `Gambar 4.6 Interpretabilitas Global dan Arah Pengaruh Fitur Menggunakan Exact SHAP TreeExplainer Beeswarm (A) dan Validasi Silang terhadap Unbiased Permutation Importance 10 Repeats pada Stacking Ensemble (B).`

### Gambar 4.7 — `Fig_4_07_Error_Analysis_and_Significance.png`
- **Caption Word:** `Gambar 4.7 Stabilitas Error (MAE) dan Sub-R² Lintas 5 Kategori B2B pada Test Set (A) serta Uji Signifikansi Statistik 10-Fold Paired CV antara Stacking Ensemble dan 6 Model Dasar (B).`

### Gambar 4.8 — `Fig_4_08_Classification_ROC_PR_Confusion.png`
- **Caption Word:** `Gambar 4.8 Evaluasi Klasifikasi High-Demand SKU (Top 25% per Kohort) dengan Stacking Ensemble Classifier: Kurva ROC 7 Model (A), Kurva Precision-Recall dengan Optimasi Threshold Train-OOF 0,30 (B), dan Confusion Matrix Test Set (C).`

### Gambar 4.9 — `Fig_4_09_TimeSeries_Forecast_38Months.png`
- **Caption Word:** `Gambar 4.9 Pemodelan Deret Waktu 38 Bulan Penuh (2020-01 hingga 2023-02, Exact ADF p = 0,0061): Lintasan Historis, Validasi Hold-Out & Proyeksi 6 Bulan (A), Komparasi 7 Metode Forecasting termasuk Holt-Winters Seasonal dan SARIMA (B), serta Indeks Musiman 12 Bulan (C).`

### Gambar 4.10 — `Fig_4_10_KMeans_Elbow_Silhouette_Clusters.png`
- **Caption Word:** `Gambar 4.10 Validasi Jumlah Klaster Optimal K-Means 3-Sumbu Inti B2B (k = 2..8) melalui Kurva Elbow Inertia (A), Silhouette Score & Davies-Bouldin Index (B), serta Peta 4 Kuadran Strategi Portofolio B2B (C).`
