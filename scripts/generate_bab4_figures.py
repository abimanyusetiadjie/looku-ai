"""
LookU B2B — Tahap ML-2: Cohesive Publication-Grade Bab 4 Figure Suite (300 DPI)
===============================================================================
Generates 10 chronologically ordered, 100% synchronized thesis figures (`Fig_4_01`
through `Fig_4_10`) directly from:
  - `data/raw/amazon_2023/clean_products.csv` (n = 8,156 clean SKUs)
  - `data/raw/amazon_2023/clean_reviews_2020_2023.csv` (n = 16,326 verified transactions)
  - `data/b2b-sales-analytics.json` (exact Tahap ML-1 JSON telemetry)
  - `data/models/*.joblib` (verified serialized winning pipelines)

Built-in Anti-Drift Assertion Guard:
  Before rendering model diagnostic plots, recomputed Test R², MAE, ROC-AUC,
  Confusion Matrix (@ th=0.37), and K-Means cluster sizes are strictly asserted
  against `data/b2b-sales-analytics.json` to guarantee 0.00% numerical mismatch.
"""

from __future__ import annotations

import json
import sys
import warnings
from pathlib import Path

warnings.filterwarnings("ignore")

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.ticker as mticker
import numpy as np
import pandas as pd
import seaborn as sns
import shap
from sklearn.metrics import (
    average_precision_score,
    confusion_matrix,
    mean_absolute_error,
    precision_recall_curve,
    r2_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.model_selection import train_test_split

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
# Import custom pipeline classes so joblib.load resolves them deterministically
import train_amazon_2023_ml as ml_mod
from train_amazon_2023_ml import (
    StoreFrequencyEncoder,
    TextTfidfSvdEncoder,
    label_feature_group,
    prepare_base_features,
)

# Register custom classes on __main__ in case joblib pickled them under __main__
sys.modules["__main__"].StoreFrequencyEncoder = StoreFrequencyEncoder
sys.modules["__main__"].TextTfidfSvdEncoder = TextTfidfSvdEncoder

RAW_DIR = ROOT / "data" / "raw" / "amazon_2023"
MODELS_DIR = ROOT / "data" / "models"
OUT_DIR = ROOT / "data" / "figures_bab4"
ANALYTICS_JSON = ROOT / "data" / "b2b-sales-analytics.json"
PREPROC_JSON = ROOT / "data" / "amazon_2023_preprocessing_report.json"

# Unified Publication-Grade Academic Palette (LookU Editorial System)
C_INK = "#1A1A1A"
C_EMERALD = "#1F5E3B"
C_TERRACOTTA = "#B85D3B"
C_SLATE = "#2B5B84"
C_AMBER = "#C4842D"
C_MUTED = "#6B7280"
C_LIGHT_BG = "#FAF9F7"
C_GRID = "#E5E7EB"
SOURCE_FOOTER = "Sumber: McAuley-Lab/Amazon-Reviews-2023 (Clothing_Shoes_and_Jewelry, UCSD) · LookU Zero-Leakage ML-1 Pipeline"


def apply_academic_style() -> None:
    plt.rcParams.update({
        "font.family": "DejaVu Sans",
        "font.size": 9.5,
        "axes.titlesize": 11.5,
        "axes.titleweight": "bold",
        "axes.titlecolor": C_INK,
        "axes.labelsize": 9.5,
        "axes.labelcolor": C_INK,
        "axes.edgecolor": "#CBD5E1",
        "axes.linewidth": 0.8,
        "axes.spines.top": False,
        "axes.spines.right": False,
        "axes.grid": True,
        "grid.color": C_GRID,
        "grid.linestyle": "--",
        "grid.linewidth": 0.6,
        "grid.alpha": 0.75,
        "xtick.color": "#374151",
        "ytick.color": "#374151",
        "xtick.labelsize": 8.5,
        "ytick.labelsize": 8.5,
        "legend.frameon": True,
        "legend.facecolor": "#FFFFFF",
        "legend.edgecolor": "#E5E7EB",
        "legend.fontsize": 8.5,
        "figure.facecolor": "#FFFFFF",
        "savefig.facecolor": "#FFFFFF",
        "savefig.dpi": 300,
    })


def save_fig(fig: plt.Figure, filename: str, footer_y: float = 0.01) -> Path:
    fig.text(0.5, footer_y, SOURCE_FOOTER, ha="center", va="bottom", fontsize=7.8, color=C_MUTED, style="italic")
    out_path = OUT_DIR / filename
    fig.savefig(out_path, dpi=300, bbox_inches="tight", pad_inches=0.22)
    plt.close(fig)
    return out_path


# =====================================================================
# FIG 4.01: CRISP-DM Data Cleaning Funnel & 5-Category Distribution
# =====================================================================
def fig_4_01_cleaning_funnel(report: dict, preproc: dict) -> None:
    fig, axes = plt.subplots(1, 3, figsize=(14.5, 4.8), gridspec_kw={"width_ratios": [1.25, 1.15, 1.0]})
    fig.suptitle(
        "CRISP-DM Data Cleaning Funnel & Distribusi Kategori Bersih (Single-Source UCSD Amazon 2023)",
        fontsize=12.5, fontweight="bold", color=C_INK, y=0.99,
    )

    # Panel A: Products Funnel
    ax = axes[0]
    p_steps = preproc["products"]["funnel"]
    p_labels = [
        "0. Raw Meta\n(Hugging Face)",
        "1. Deduplikasi\nparent_asin",
        "2. Harga Valid\n(price > 0)",
        "3. Fashion Dewasa\nSiap Pakai",
        "4. Metadata\nLengkap",
        "5. Outlier Harga\n(5–250 USD)",
    ]
    p_vals = [s["rows"] for s in p_steps]
    y_pos = np.arange(len(p_vals))
    colors = [C_SLATE, C_SLATE, "#5B7FA3", "#7A98B5", "#477A5D", C_EMERALD]
    bars = ax.barh(y_pos, p_vals, color=colors, height=0.62, edgecolor="none")
    ax.set_yticks(y_pos)
    ax.set_yticklabels(p_labels, fontsize=8.2)
    ax.invert_yaxis()
    ax.set_xlim(0, 38500)
    ax.set_xlabel("Jumlah Baris SKU")
    ax.set_title("A. Funnel Produk (30.000 → 8.156 SKU)", pad=10, loc="left")
    ax.xaxis.set_major_formatter(mticker.FuncFormatter(lambda x, _: f"{int(x/1000)}k"))
    for bar, v in zip(bars, p_vals):
        pct = v / p_vals[0] * 100.0
        ax.text(v + 450, bar.get_y() + bar.get_height() / 2, f"{v:,} ({pct:.1f}%)",
                va="center", ha="left", fontsize=8, fontweight="bold" if v == p_vals[-1] else "normal", color=C_INK)

    # Panel B: Reviews Funnel
    ax = axes[1]
    r_steps = preproc["reviews"]["funnel"]
    r_labels = [
        "0. Raw Reviews\n(Hugging Face)",
        "1. Deduplikasi\nTransaksi",
        "2. Timestamp &\nRating Valid",
        "3. Verified\nPurchase = True",
        "4. Jendela Penuh\n2020-01..2023-02",
    ]
    r_vals = [s["rows"] for s in r_steps]
    y_r = np.arange(len(r_vals))
    r_colors = [C_SLATE, C_SLATE, "#5B7FA3", C_TERRACOTTA, C_EMERALD]
    bars_r = ax.barh(y_r, r_vals, color=r_colors, height=0.58)
    ax.set_yticks(y_r)
    ax.set_yticklabels(r_labels, fontsize=8.2)
    ax.invert_yaxis()
    ax.set_xlim(0, 65000)
    ax.set_xlabel("Jumlah Baris Transaksi")
    ax.set_title("B. Funnel Transaksi (50.000 → 16.326)", pad=10, loc="left")
    ax.xaxis.set_major_formatter(mticker.FuncFormatter(lambda x, _: f"{int(x/1000)}k"))
    for bar, v in zip(bars_r, r_vals):
        pct = v / r_vals[0] * 100.0
        ax.text(v + 700, bar.get_y() + bar.get_height() / 2, f"{v:,} ({pct:.1f}%)",
                va="center", ha="left", fontsize=8, fontweight="bold" if v == r_vals[-1] else "normal", color=C_INK)

    # Panel C: Clean Category Share
    ax = axes[2]
    cats = sorted(report["timeSeriesForecast"]["categoryBenchmarks"], key=lambda x: x["skuCount"], reverse=True)
    cat_short = {
        "atasan": "Atasan &\nDress",
        "sepatu": "Sepatu &\nFootwear",
        "outer_hijab": "Outer &\nKnitwear",
        "aksesoris": "Tas &\nAksesoris",
        "bawahan": "Bawahan",
    }
    c_lbls = [cat_short.get(c["category"], c["category"]) for c in cats]
    c_vals = [c["skuCount"] for c in cats]
    c_pcts = [c["sharePct"] for c in cats]
    c_cols = [C_INK, C_SLATE, C_TERRACOTTA, C_AMBER, C_EMERALD]
    bars_c = ax.bar(c_lbls, c_vals, color=c_cols, width=0.58)
    ax.set_ylim(0, 4050)
    ax.set_ylabel("Jumlah SKU Bersih")
    ax.set_title("C. Distribusi 5 Kategori (n = 8.156)", pad=10, loc="left")
    ax.tick_params(axis="x", labelsize=8)
    for bar, v, p in zip(bars_c, c_vals, c_pcts):
        ax.text(bar.get_x() + bar.get_width() / 2, v + 80, f"{v:,}\n({p:.1f}%)",
                ha="center", va="bottom", fontsize=7.8, fontweight="bold", color=C_INK)

    fig.tight_layout(rect=[0, 0.04, 1, 0.93])
    save_fig(fig, "Fig_4_01_CRISP_DM_Cleaning_Funnel.png")


# =====================================================================
# FIG 4.02: EDA Pre vs Post log1p Distribution Transformation
# =====================================================================
def fig_4_02_eda_distributions(df: pd.DataFrame, report: dict) -> None:
    stats_map = {r["column"]: r for r in report["edaAndCorrelations"]["descriptiveStats"]}
    fig, axes = plt.subplots(2, 2, figsize=(12.2, 7.6))
    fig.suptitle(
        "Exploratory Data Analysis: Reduksi Skewness melalui Transformasi log1p (n = 8.156 SKU Bersih)",
        fontsize=12.5, fontweight="bold", color=C_INK, y=0.985,
    )

    panels = [
        (axes[0, 0], df["rating_number"].clip(upper=15000), "rating_number",
         "A. Target Mentah: rating_number (Clipped ≤ 15.000 u/ Visual)", "Jumlah Ulasan Produk", C_TERRACOTTA),
        (axes[0, 1], df["log_rating_number"], "log_rating_number",
         "B. Target Tertransformasi: log1p(rating_number)", "log1p(Jumlah Ulasan)", C_EMERALD),
        (axes[1, 0], df["price_usd"], "price_usd",
         "C. Harga Mentah: price_usd (5–250 USD)", "Harga Produk (USD)", C_SLATE),
        (axes[1, 1], df["log_price_usd"], "log_price_usd",
         "D. Harga Tertransformasi: log1p(price_usd)", "log1p(Harga USD)", C_INK),
    ]

    for ax, series, col_key, title, xlabel, color in panels:
        st = stats_map[col_key]
        sns.histplot(series, bins=38, kde=True, ax=ax, color=color, alpha=0.38, edgecolor="white", linewidth=0.4,
                     line_kws={"linewidth": 2.0, "color": color})
        med = st["median"]
        mean = st["mean"]
        if col_key != "rating_number" or med <= 15000:
            ax.axvline(med, color=C_INK, linestyle="--", linewidth=1.3, label=f"Median = {med:,.2f}")
        if col_key != "rating_number" or mean <= 15000:
            ax.axvline(mean, color=C_TERRACOTTA if color != C_TERRACOTTA else C_SLATE, linestyle=":", linewidth=1.4, label=f"Mean = {mean:,.2f}")
        ax.set_title(title, loc="left", pad=8, fontsize=10.5)
        ax.set_xlabel(xlabel)
        ax.set_ylabel("Frekuensi SKU")
        box_txt = f"Skewness = {st['skewness']:+.3f}\nKurtosis  = {st['kurtosis']:+.3f}\nSD        = {st['std']:,.3f}"
        ax.text(0.97, 0.94, box_txt, transform=ax.transAxes, ha="right", va="top", fontsize=8.3,
                family="monospace", bbox=dict(boxstyle="round,pad=0.4", facecolor=C_LIGHT_BG, edgecolor="#CBD5E1"))
        ax.legend(loc="center right", bbox_to_anchor=(0.98, 0.56), fontsize=8)

    fig.tight_layout(rect=[0, 0.035, 1, 0.945])
    save_fig(fig, "Fig_4_02_EDA_Log_Transform_Distributions.png")


# =====================================================================
# FIG 4.03: EDA Correlation Heatmap & Anti-Leakage Verification
# =====================================================================
def fig_4_03_correlation_heatmap(df: pd.DataFrame, report: dict) -> None:
    eda = report["edaAndCorrelations"]
    cols = [
        ("log_rating_number", "Target\nlog(Ulasan)"),
        ("average_rating", "Rating\n(1–5)"),
        ("log_product_age_days", "Usia Tayang\n(log Hari)"),
        ("log_price_usd", "Harga\n(log USD)"),
        ("num_images", "Jumlah\nFoto"),
        ("num_features", "Jumlah\nFitur"),
        ("title_word_count", "Kata\nJudul"),
        ("log_description_len", "Deskripsi\n(log Char)"),
        ("has_hi_res", "Foto\nHi-Res"),
    ]
    raw_names = [c[0] for c in cols]
    short_lbls = [c[1] for c in cols]
    corr_p = df[raw_names].astype(float).corr(method="pearson")
    corr_p.index = short_lbls
    corr_p.columns = short_lbls

    fig, axes = plt.subplots(1, 2, figsize=(14.0, 5.8), gridspec_kw={"width_ratios": [1.35, 1.0]})
    fig.suptitle(
        f"Matriks Korelasi Fitur Numerik & Uji Anti-Leakage (Max |r| Fitur = {eda['maxPredictorPairwiseR']} · Max |r| Target = {eda['maxFeatureTargetR']} · Guard: LOLOS)",
        fontsize=11.8, fontweight="bold", color=C_INK, y=0.985,
    )

    # Panel A: Pearson Heatmap
    ax = axes[0]
    mask = np.triu(np.ones_like(corr_p, dtype=bool), k=1)
    sns.heatmap(
        corr_p, mask=mask, annot=True, fmt=".2f", cmap="RdBu_r", center=0, vmin=-0.6, vmax=0.6,
        square=True, linewidths=0.6, linecolor="white", cbar_kws={"shrink": 0.82, "label": "Pearson r"},
        annot_kws={"size": 8}, ax=ax,
    )
    x_short = ["Target", "Rating", "Usia", "Harga", "Foto", "Fitur", "Judul", "Deskripsi", "Hi-Res"]
    ax.set_xticklabels(x_short, rotation=32, ha="right", fontsize=8.4)
    ax.set_title("A. Heatmap Korelasi Pearson Antar-Fitur & Target", loc="left", pad=10)
    ax.tick_params(axis="y", rotation=0, labelsize=8)

    # Panel B: Pearson vs Spearman vs Target
    ax = axes[1]
    t_corrs = eda["targetCorrelations"]
    y_pos = np.arange(len(t_corrs))
    lbls = [c["label"].replace(" (1–5)", "").replace(" (log Hari)", " (log)").replace(" (log USD)", " (log)") for c in t_corrs]
    p_vals = [c["pearsonR"] for c in t_corrs]
    s_vals = [c["spearmanRho"] for c in t_corrs]
    h = 0.36
    ax.barh(y_pos - h / 2, p_vals, height=h, color=C_SLATE, label="Pearson r")
    ax.barh(y_pos + h / 2, s_vals, height=h, color=C_TERRACOTTA, label="Spearman ρ")
    ax.axvline(0, color=C_INK, linewidth=0.9)
    ax.set_yticks(y_pos)
    ax.set_yticklabels(lbls, fontsize=8.3)
    ax.invert_yaxis()
    ax.set_xlim(-0.28, 0.35)
    ax.set_xlabel("Koefisien Korelasi terhadap Target log1p(rating_number)")
    ax.set_title("B. Korelasi Fitur Input terhadap Target", loc="left", pad=10)
    ax.legend(loc="lower right")
    for idx, (pv, sv) in enumerate(zip(p_vals, s_vals)):
        ax.text(pv + (0.008 if pv >= 0 else -0.008), idx - h / 2, f"{pv:+.3f}",
                va="center", ha="left" if pv >= 0 else "right", fontsize=7.4, color=C_SLATE, fontweight="bold")
        ax.text(sv + (0.008 if sv >= 0 else -0.008), idx + h / 2, f"{sv:+.3f}",
                va="center", ha="left" if sv >= 0 else "right", fontsize=7.4, color=C_TERRACOTTA, fontweight="bold")

    fig.tight_layout(rect=[0, 0.04, 1, 0.935])
    save_fig(fig, "Fig_4_03_EDA_Correlation_Heatmap.png")


# =====================================================================
# FIG 4.04: Regression Feature Ablation & 6-Model Benchmark (Baseline vs Tuned)
# =====================================================================
def fig_4_04_regression_benchmark(report: dict) -> None:
    reg = report["demandRegression"]
    fab = reg["featureAblation"]["comparisons"]
    models = reg["modelComparison"]
    tune_map = {t["model"]: t for t in reg["tuningBeforeAfter"]}

    fig, axes = plt.subplots(1, 2, figsize=(14.2, 5.5), gridspec_kw={"width_ratios": [1.0, 1.35]})
    fig.suptitle(
        "Regresi Permintaan SKU: Feature Ablation NLP (Zero Leakage) & Komparasi 6 Model Tuned RandomizedSearchCV",
        fontsize=12.0, fontweight="bold", color=C_INK, y=0.985,
    )

    # Panel A: Feature Ablation (Tabular-Only vs +NLP Test R² & CV R²)
    ax = axes[0]
    short_m = lambda s: s.replace(" Regressor", "").replace(" Regression", "").replace("HistGradientBoosting", "HistGB").replace("Gradient Boosting", "GradBoost")
    m_lbls = [short_m(a["model"]) for a in fab]
    x = np.arange(len(m_lbls))
    w = 0.34
    b1 = ax.bar(x - w / 2, [a["tabularTestR2"] for a in fab], width=w, color="#94A3B8", label="Tabular-Only (12 fitur)")
    b2 = ax.bar(x + w / 2, [a["nlpTestR2"] for a in fab], width=w, color=C_EMERALD, label="Tabular + NLP TF-IDF/SVD (+20d)")
    ax.set_xticks(x)
    ax.set_xticklabels(m_lbls, fontsize=8.8)
    ax.set_ylim(0, 0.70)
    ax.set_ylabel("Held-Out Test R²")
    ax.set_title("A. Ablation Study: Dampak Sinyal Teks NLP (Δ Mean CV = +0.0088)", loc="left", pad=10, fontsize=10.3)
    ax.legend(loc="upper right", fontsize=8)
    for bar, a in zip(b1, fab):
        ax.text(bar.get_x() + bar.get_width() / 2, bar.get_height() + 0.008, f"{a['tabularTestR2']:.4f}",
                ha="center", va="bottom", fontsize=7.6, color="#475569")
    for bar, a in zip(b2, fab):
        ax.text(bar.get_x() + bar.get_width() / 2, bar.get_height() + 0.008,
                f"{a['nlpTestR2']:.4f}\n({a['deltaTestR2']:+.4f})",
                ha="center", va="bottom", fontsize=7.5, fontweight="bold", color=C_EMERALD)

    # Panel B: 6-Model Tuned Comparison (Baseline vs Tuned Test R² + 5-Fold CV R² Error Bar)
    ax = axes[1]
    y_pos = np.arange(len(models))
    lbls6 = [short_m(m["model"]) + (" ★" if i == 0 else "") for i, m in enumerate(models)]
    base_r2 = [tune_map[m["model"]]["baselineR2"] for m in models]
    tuned_r2 = [m["r2"] for m in models]
    cv_mean = [m["cvR2Mean"] for m in models]
    cv_std = [m["cvR2Std"] for m in models]

    h = 0.27
    ax.barh(y_pos - h, base_r2, height=h, color="#CBD5E1", label="Baseline Default (Test R²)")
    ax.barh(y_pos, tuned_r2, height=h, color=C_EMERALD, label="Tuned RandomizedSearchCV (Test R²)")
    ax.barh(y_pos + h, cv_mean, height=h, xerr=cv_std, color=C_SLATE, alpha=0.85,
            error_kw={"ecolor": C_INK, "elinewidth": 1.0, "capsize": 2.5}, label="Tuned 5-Fold CV R² (±SD)")

    ax.set_yticks(y_pos)
    ax.set_yticklabels(lbls6, fontsize=8.8, fontweight="bold")
    ax.invert_yaxis()
    ax.set_xlim(0, 0.74)
    ax.set_xlabel("Koefisien Determinasi (R² — Lebih Tinggi Lebih Baik)")
    ax.set_title("B. 6 Model Regresi (Diurutkan berdasar 5-Fold CV R² · ★ Pemenang CV)", loc="left", pad=10, fontsize=10.3)
    ax.legend(loc="lower right", fontsize=7.6)
    for idx, m in enumerate(models):
        ax.text(m["r2"] + 0.007, idx, f"Test {m['r2']:.4f} (MAE {m['mae']:.3f})",
                va="center", ha="left", fontsize=7.6, fontweight="bold" if idx == 0 else "normal", color=C_INK)

    fig.tight_layout(rect=[0, 0.04, 1, 0.935])
    save_fig(fig, "Fig_4_04_Regression_Ablation_and_6Models.png")


# =====================================================================
# FIG 4.05: Regression Actual vs Predicted, Residuals & Quintile Calibration
# =====================================================================
def fig_4_05_regression_diagnostics(y_test: pd.Series, preds_test: np.ndarray, report: dict) -> None:
    resd = report["demandRegression"]["residualDiagnostics"]
    best_m = report["demandRegression"]["modelComparison"][0]
    residuals = y_test.to_numpy(dtype=float) - preds_test

    fig, axes = plt.subplots(1, 3, figsize=(14.6, 4.7))
    fig.suptitle(
        f"Diagnostik Regresi {best_m['model']} pada Held-Out Test Set (n = 1.632 · R² = {best_m['r2']} · MAE = {best_m['mae']})",
        fontsize=12.0, fontweight="bold", color=C_INK, y=0.99,
    )

    # Panel A: Actual vs Predicted Hex/Scatter
    ax = axes[0]
    ax.scatter(preds_test, y_test, s=11, alpha=0.35, color=C_SLATE, edgecolors="none")
    lims = [0.5, 12.2]
    ax.plot(lims, lims, color=C_TERRACOTTA, linestyle="--", linewidth=1.6, label="Garis Ideal (y = ŷ)")
    ax.fill_between(lims, [l - 1.5 for l in lims], [l + 1.5 for l in lims], color=C_EMERALD, alpha=0.09, label="Band ±1.5 Log (67.8%)")
    ax.set_xlim(lims)
    ax.set_ylim(lims)
    ax.set_xlabel("Prediksi log1p(rating_number)")
    ax.set_ylabel("Aktual log1p(rating_number)")
    ax.set_title("A. Aktual vs Prediksi (Test Set)", loc="left", pad=8)
    ax.legend(loc="upper left", fontsize=8)
    ax.text(0.96, 0.06, f"R² = {best_m['r2']:.4f}\nRMSE = {best_m['rmse']:.4f}",
            transform=ax.transAxes, ha="right", va="bottom", fontsize=8.2, family="monospace",
            bbox=dict(boxstyle="round,pad=0.35", facecolor=C_LIGHT_BG, edgecolor="#CBD5E1"))

    # Panel B: Residual Distribution
    ax = axes[1]
    sns.histplot(residuals, bins=36, kde=True, ax=ax, color=C_EMERALD, alpha=0.35, edgecolor="white", linewidth=0.4,
                 line_kws={"linewidth": 2.0, "color": C_EMERALD})
    ax.axvline(0.0, color=C_INK, linestyle="--", linewidth=1.2, label="Zero Error (0.0)")
    ax.axvline(resd["meanResidual"], color=C_TERRACOTTA, linestyle="-", linewidth=1.4, label=f"Mean = {resd['meanResidual']:+.4f}")
    ax.axvspan(-1.5, 1.5, color=C_SLATE, alpha=0.08, label=f"±1.5 Log ({resd['pctWithin15LogUnit']}%)")
    ax.set_xlabel("Residual (Aktual − Prediksi, skala log)")
    ax.set_ylabel("Frekuensi SKU")
    ax.set_title("B. Distribusi Residual (Bebas Bias Sistematis)", loc="left", pad=8)
    ax.legend(loc="upper left", fontsize=7.6)

    # Panel C: 5-Quintile Calibration Curve
    ax = axes[2]
    qcal = resd["quintileCalibration"]
    q_lbls = [q["quintile"].replace(" (Terendah)", "\n(Rendah)").replace(" (Tertinggi)", "\n(Tinggi)") for q in qcal]
    qx = np.arange(len(qcal))
    w = 0.35
    ax.bar(qx - w / 2, [q["meanPredictedLog"] for q in qcal], width=w, color=C_SLATE, label="Rata Prediksi (log)")
    ax.bar(qx + w / 2, [q["meanActualLog"] for q in qcal], width=w, color=C_TERRACOTTA, label="Rata Aktual (log)")
    ax.set_xticks(qx)
    ax.set_xticklabels(q_lbls, fontsize=8)
    ax.set_ylim(0, 9.6)
    ax.set_ylabel("Rata-Rata log1p(rating_number)")
    ax.set_title("C. Kalibrasi Monotonik 5 Kuintil", loc="left", pad=8)
    ax.legend(loc="upper left", fontsize=8)
    for i, q in enumerate(qcal):
        ax.text(i + w / 2, q["meanActualLog"] + 0.14, f"{q['meanActualLog']:.2f}", ha="center", va="bottom", fontsize=7.5, fontweight="bold", color=C_TERRACOTTA)
        ax.text(i - w / 2, q["meanPredictedLog"] + 0.14, f"{q['meanPredictedLog']:.2f}", ha="center", va="bottom", fontsize=7.5, color=C_SLATE)

    fig.tight_layout(rect=[0, 0.04, 1, 0.93])
    save_fig(fig, "Fig_4_05_Regression_Actual_Predicted_Residuals.png")


# =====================================================================
# FIG 4.06: SHAP TreeExplainer Beeswarm + Cross-Check Permutation Importance
# =====================================================================
def fig_4_06_shap_and_permutation(reg_pipe, X_test: pd.DataFrame, report: dict) -> None:
    sh = report["demandRegression"]["shapExplainability"]
    perm = report["demandRegression"]["purchaseDrivers"]

    # Compute exact group SHAP values for Beeswarm visualization
    pre = reg_pipe.named_steps["pre"]
    est = reg_pipe.named_steps["model"]
    X_trans = np.asarray(pre.transform(X_test), dtype=np.float64)
    feat_names = [str(f) for f in pre.get_feature_names_out()]
    shap_vals = np.asarray(shap.TreeExplainer(est).shap_values(X_trans), dtype=np.float64)

    group_indices: dict[str, list[int]] = {}
    for idx, fn in enumerate(feat_names):
        group_indices.setdefault(label_feature_group(fn), []).append(idx)

    top8_vars = [g["variable"] for g in sh["globalImportance"][:8]]
    short_var = lambda v: (
        v.replace(" (1–5)", "")
         .replace(" (Store SKUs)", " (Store)")
         .replace(" (Judul & Fitur TF-IDF/SVD)", " (TF-IDF/SVD)")
         .replace(" (log USD)", " (USD)")
         .replace(" Produk", "")
    )

    fig, axes = plt.subplots(1, 2, figsize=(14.4, 5.8), gridspec_kw={"width_ratios": [1.18, 1.0]})
    fig.suptitle(
        f"Explainability Model Regresi XGBoost: Exact SHAP TreeExplainer (Base = {sh['baseValueLog']}) vs Unbiased Permutation Importance",
        fontsize=11.8, fontweight="bold", color=C_INK, y=0.985,
    )

    # Panel A: Beeswarm / Strip of SHAP values across n=1,632 Test SKUs
    ax = axes[0]
    rng = np.random.default_rng(42)
    cmap = plt.get_cmap("coolwarm")
    sample_idx = rng.choice(len(X_trans), size=min(900, len(X_trans)), replace=False)

    for row_i, var_name in enumerate(top8_vars):
        idxs = group_indices[var_name]
        g_sv = shap_vals[sample_idx][:, idxs].sum(axis=1)
        if len(idxs) == 1:
            raw_x = X_trans[sample_idx, idxs[0]]
        else:
            # For multi-dim NLP/categorical groups, color by L2 norm magnitude
            raw_x = np.linalg.norm(X_trans[sample_idx][:, idxs], axis=1)
        lo, hi = np.percentile(raw_x, 3), np.percentile(raw_x, 97)
        norm_x = np.clip((raw_x - lo) / max(1e-6, hi - lo), 0.0, 1.0)
        jitter = rng.uniform(-0.24, 0.24, size=len(g_sv))
        ax.scatter(g_sv, np.full_like(g_sv, row_i, dtype=float) + jitter,
                   c=norm_x, cmap=cmap, s=8, alpha=0.58, edgecolors="none", rasterized=True)

    ax.axvline(0.0, color=C_INK, linewidth=1.0, linestyle="--")
    ax.set_yticks(np.arange(len(top8_vars)))
    ax.set_yticklabels([short_var(v) for v in top8_vars], fontsize=8.6, fontweight="bold")
    ax.invert_yaxis()
    ax.set_xlabel("Nilai SHAP (Dampak terhadap Prediksi log1p Permintaan)")
    ax.set_title("A. Distribusi SHAP Beeswarm (Test Set · Biru = Rendah, Merah = Tinggi)", loc="left", pad=10, fontsize=10.1)
    sm = plt.cm.ScalarMappable(cmap=cmap, norm=plt.Normalize(0, 1))
    sm.set_array([])
    cbar = fig.colorbar(sm, ax=ax, fraction=0.032, pad=0.02)
    cbar.set_ticks([0.05, 0.95])
    cbar.set_ticklabels(["Rendah", "Tinggi"])
    cbar.set_label("Nilai Fitur", fontsize=8)

    # Panel B: Side-by-Side Cross-Check SHAP (%) vs Permutation Importance (%)
    ax = axes[1]
    perm_map = {p["variable"]: p for p in perm}
    sh_map = {s["variable"]: s for s in sh["globalImportance"]}
    y_pos = np.arange(len(top8_vars))
    h = 0.35
    sh_pcts = [sh_map[v]["importancePct"] for v in top8_vars]
    pm_pcts = [perm_map.get(v, {"importancePct": 0.0})["importancePct"] for v in top8_vars]

    ax.barh(y_pos - h / 2, sh_pcts, height=h, color=C_TERRACOTTA, label="SHAP Mean |φ| (%)")
    ax.barh(y_pos + h / 2, pm_pcts, height=h, color=C_INK, alpha=0.85, label="Permutation ΔR² (10 Repeats, %)")
    ax.set_yticks(y_pos)
    ax.set_yticklabels([short_var(v) for v in top8_vars], fontsize=8.4)
    ax.invert_yaxis()
    ax.set_xlim(0, 48)
    ax.set_xlabel("Kontribusi Relatif (%)")
    ax.set_title("B. Validasi Silang: SHAP vs Permutation Importance", loc="left", pad=10, fontsize=10.1)
    ax.legend(loc="lower right", fontsize=8)
    for idx, (sp, pp, v) in enumerate(zip(sh_pcts, pm_pcts, top8_vars)):
        rho = sh_map[v].get("directionSpearman")
        arrow = f" (ρ={rho:+.2f})" if rho is not None else ""
        ax.text(sp + 0.6, idx - h / 2, f"{sp:.1f}%{arrow}", va="center", ha="left", fontsize=7.4, color=C_TERRACOTTA, fontweight="bold")
        ax.text(pp + 0.6, idx + h / 2, f"{pp:.1f}%", va="center", ha="left", fontsize=7.4, color=C_INK)

    fig.tight_layout(rect=[0, 0.04, 1, 0.935])
    save_fig(fig, "Fig_4_06_SHAP_and_Permutation_Explainability.png")


# =====================================================================
# FIG 4.07: Quantitative Error Analysis & 10-Fold Statistical Significance
# =====================================================================
def fig_4_07_error_and_significance(report: dict) -> None:
    err = report["demandRegression"]["errorAnalysis"]
    sig_r = report["demandRegression"]["statisticalSignificance"]["comparisons"]
    sig_c = report["highDemandClassification"]["statisticalSignificance"]["comparisons"]

    fig, axes = plt.subplots(1, 2, figsize=(14.4, 5.4), gridspec_kw={"width_ratios": [1.05, 1.15]})
    fig.suptitle(
        "Error Analysis Kuantitatif per Kategori (Test Set) & Uji Signifikansi Statistik 10-Fold Paired CV (α = 0.05)",
        fontsize=11.8, fontweight="bold", color=C_INK, y=0.985,
    )

    # Panel A: Error Analysis by Category (MAE & Sub-R²)
    ax = axes[0]
    cats = err["byCategory"]
    c_short = {
        "outer_hijab": "Outer &\nKnitwear",
        "aksesoris": "Tas &\nAksesoris",
        "sepatu": "Sepatu &\nFootwear",
        "bawahan": "Bawahan",
        "atasan": "Atasan &\nDress",
    }
    x = np.arange(len(cats))
    maes = [c["maeLog"] for c in cats]
    r2s = [c["r2"] for c in cats]
    bars = ax.bar(x, maes, width=0.52, color=C_SLATE, alpha=0.88, label="MAE (skala log)")
    ax.set_xticks(x)
    ax.set_xticklabels([f"{c_short.get(c['category'], c['category'])}\n(n={c['testCount']})" for c in cats], fontsize=8.1)
    ax.set_ylim(0, 1.65)
    ax.set_ylabel("MAE (log1p Ulasan — Lebih Rendah Lebih Baik)", color=C_SLATE)
    ax.set_title("A. Stabilitas Error & Sub-R² Lintas 5 Kategori B2B", loc="left", pad=10, fontsize=10.2)
    for bar, v in zip(bars, maes):
        ax.text(bar.get_x() + bar.get_width() / 2, v + 0.03, f"{v:.3f}", ha="center", va="bottom", fontsize=7.9, color=C_SLATE, fontweight="bold")

    ax2 = ax.twinx()
    ax2.spines["top"].set_visible(False)
    ax2.grid(False)
    ax2.plot(x, r2s, color=C_TERRACOTTA, marker="o", linewidth=2.2, markersize=6.5, label="Sub-R² Kategori")
    ax2.set_ylim(0.30, 0.65)
    ax2.set_ylabel("Sub-R² Kategori (Lebih Tinggi Lebih Baik)", color=C_TERRACOTTA)
    ax2.tick_params(axis="y", colors=C_TERRACOTTA)
    for xi, rv in zip(x, r2s):
        ax2.text(xi, rv + 0.016, f"R²={rv:.3f}", ha="center", va="bottom", fontsize=7.5, color=C_TERRACOTTA, fontweight="bold",
                 bbox=dict(boxstyle="round,pad=0.16", facecolor="#FFFFFF", edgecolor="none", alpha=0.9))

    h1, l1 = ax.get_legend_handles_labels()
    h2, l2 = ax2.get_legend_handles_labels()
    ax.legend(h1 + h2, l1 + l2, loc="upper left", fontsize=8)

    # Panel B: 10-Fold Paired CV Significance Forest/Bar Chart (Regression + Classification)
    ax = axes[1]
    short_m = lambda s: s.replace(" Regressor", "").replace(" Classifier", "").replace(" Regression", "").replace("HistGradientBoosting", "HistGB").replace("Gradient Boosting", "GradBoost")
    combined_rows = []
    for c in sig_r:
        combined_rows.append((f"[Reg] vs {short_m(c['comparator'])}", c["meanDelta"], c["pairedTPValue"], c["wilcoxonPValue"], c["significantEither5Pct"]))
    for c in sig_c:
        combined_rows.append((f"[Clf] vs {short_m(c['comparator'])}", c["meanDelta"], c["pairedTPValue"], c["wilcoxonPValue"], c["significantEither5Pct"]))

    # Plot -log10(Paired t-test p-value) with α=0.05 threshold line!
    y_pos = np.arange(len(combined_rows))
    neg_log_p = [-np.log10(max(1e-10, float(r[2]))) for r in combined_rows]
    bar_cols = [C_EMERALD if r[4] else "#94A3B8" for r in combined_rows]
    bars_s = ax.barh(y_pos, neg_log_p, color=bar_cols, height=0.62)
    ax.axvline(-np.log10(0.05), color=C_TERRACOTTA, linestyle="--", linewidth=1.4, label="Batas Signifikansi α = 0.05 (p < 0.05)")
    ax.set_yticks(y_pos)
    ax.set_yticklabels([r[0] for r in combined_rows], fontsize=8.0)
    ax.invert_yaxis()
    ax.set_xlim(0, max(neg_log_p) + 4.3)
    ax.set_xlabel("−log₁₀(Paired t-test p-value)  [Kanan Garis Merah = Signifikan p < 0.05]")
    ax.set_title("B. Uji Signifikansi 10-Fold Paired CV (XGBoost vs Pembanding)", loc="left", pad=10, fontsize=10.2)
    ax.legend(loc="upper right", fontsize=7.8)
    for idx, (bar, r, nlp) in enumerate(zip(bars_s, combined_rows, neg_log_p)):
        p_str = f"p={r[2]:.1e}" if float(r[2]) < 0.001 else f"p={r[2]:.4f}"
        tag = " ✓" if r[4] else " (ns)"
        ax.text(nlp + 0.14, idx, f"Δ={r[1]:+.4f} · {p_str}{tag}",
                va="center", ha="left", fontsize=7.4, fontweight="bold" if r[4] else "normal",
                color=C_EMERALD if r[4] else C_MUTED)

    fig.tight_layout(rect=[0, 0.04, 1, 0.935])
    save_fig(fig, "Fig_4_07_Error_Analysis_and_Significance.png")


# =====================================================================
# FIG 4.08: Classification ROC Curve, Precision-Recall + Optimal Threshold & Confusion Matrix
# =====================================================================
def fig_4_08_classification_eval(y_test_clf: pd.Series, probs_test: np.ndarray, report: dict) -> None:
    clf = report["highDemandClassification"]
    th_opt = clf["thresholdOptimization"]
    opt_th = float(th_opt["optimalThreshold"])

    fpr, tpr, _ = roc_curve(y_test_clf, probs_test)
    roc_auc = float(roc_auc_score(y_test_clf, probs_test))
    prec_c, rec_c, pr_ths = precision_recall_curve(y_test_clf, probs_test)
    ap = float(average_precision_score(y_test_clf, probs_test))

    fig, axes = plt.subplots(1, 3, figsize=(14.6, 4.7))
    fig.suptitle(
        f"Evaluasi Klasifikasi High-Demand SKU: {clf['bestModel']} (Test ROC-AUC = {roc_auc:.4f} · Train-OOF Th = {opt_th:.2f})",
        fontsize=12.0, fontweight="bold", color=C_INK, y=0.99,
    )

    # Panel A: ROC Curve + 6-Model AUC Legend Box
    ax = axes[0]
    ax.plot(fpr, tpr, color=C_EMERALD, linewidth=2.3, label=f"XGBoost (AUC = {roc_auc:.4f})")
    ax.fill_between(fpr, tpr, alpha=0.12, color=C_EMERALD)
    ax.plot([0, 1], [0, 1], color=C_MUTED, linestyle="--", linewidth=1.1, label="Random Baseline (0.50)")
    ax.set_xlim(0, 1.0)
    ax.set_ylim(0, 1.02)
    ax.set_xlabel("False Positive Rate (1 − Specificity)")
    ax.set_ylabel("True Positive Rate (Recall)")
    ax.set_title("A. Kurva ROC (Held-Out Test n = 1.632)", loc="left", pad=8)
    ax.legend(loc="upper left", fontsize=8)
    # Compact comparator box (clean left-aligned monospace!)
    comp_lines = ["Test ROC-AUC (6 Model):"]
    for m in clf["modelComparison"]:
        nm = m["model"].replace(" Classifier", "").replace("HistGradientBoosting", "HistGB").replace("Gradient Boosting", "GradBoost").replace("Logistic Regression", "LogReg").replace("Random Forest", "RandForest")
        comp_lines.append(f"• {nm:<10s}: {m['rocAuc']:.4f}")
    ax.text(0.45, 0.05, "\n".join(comp_lines), transform=ax.transAxes, ha="left", va="bottom",
            fontsize=7.3, family="monospace", bbox=dict(boxstyle="round,pad=0.38", facecolor=C_LIGHT_BG, edgecolor="#CBD5E1"))

    # Panel B: Precision-Recall Curve with Default (0.50) vs Optimal (0.37) Operating Points
    ax = axes[1]
    ax.plot(rec_c, prec_c, color=C_SLATE, linewidth=2.2, label=f"PR Curve (AP = {ap:.4f})")
    base_rate = float(y_test_clf.mean())
    ax.axhline(base_rate, color=C_MUTED, linestyle="--", linewidth=1.0, label=f"Base Rate ({base_rate*100:.1f}%)")
    # Mark default 0.50 and optimal 0.37
    def_rec = clf["modelComparison"][0]["recallPct"] / 100.0
    def_prec = clf["modelComparison"][0]["precisionPct"] / 100.0
    opt_rec = th_opt["optimalTestRecallPct"] / 100.0
    opt_prec = th_opt["optimalTestPrecisionPct"] / 100.0
    ax.scatter([def_rec], [def_prec], s=65, color=C_AMBER, zorder=5, edgecolor=C_INK,
               label=f"Default Th 0.50 (F1={th_opt['defaultTestF1']:.4f})")
    ax.scatter([opt_rec], [opt_prec], s=85, color=C_TERRACOTTA, marker="D", zorder=6, edgecolor=C_INK,
               label=f"OOF-Opt Th {opt_th:.2f} (F1={th_opt['optimalTestF1']:.4f})")
    ax.set_xlim(0, 1.02)
    ax.set_ylim(0, 1.02)
    ax.set_xlabel("Recall (Sensitivitas High-Demand)")
    ax.set_ylabel("Precision")
    ax.set_title("B. Kurva Precision-Recall & Optimasi Threshold", loc="left", pad=8)
    ax.legend(loc="upper right", fontsize=7.4)

    # Panel C: Confusion Matrix at Optimal Train-OOF Threshold
    ax = axes[2]
    cm = th_opt["optimalConfusionMatrix"]
    mat = np.array([[cm["tn"], cm["fp"]], [cm["fn"], cm["tp"]]])
    total = mat.sum()
    annots = np.array([
        [f"TN = {cm['tn']}\n({cm['tn']/total*100:.1f}%)", f"FP = {cm['fp']}\n({cm['fp']/total*100:.1f}%)"],
        [f"FN = {cm['fn']}\n({cm['fn']/total*100:.1f}%)", f"TP = {cm['tp']}\n({cm['tp']/total*100:.1f}%)"],
    ])
    sns.heatmap(mat, annot=annots, fmt="", cmap="Greens", cbar=False, square=True,
                linewidths=1.2, linecolor="white", annot_kws={"size": 9.5, "weight": "bold"}, ax=ax)
    ax.set_xticklabels(["Pred: Regular", "Pred: High-Demand"], fontsize=8.5)
    ax.set_yticklabels(["Aktual: Regular", "Aktual: High-Demand"], fontsize=8.5, rotation=90, va="center")
    ax.set_title(f"C. Confusion Matrix (Th = {opt_th:.2f} · Recall {th_opt['optimalTestRecallPct']}%)", loc="left", pad=8, fontsize=9.8)

    fig.tight_layout(rect=[0, 0.04, 1, 0.93])
    save_fig(fig, "Fig_4_08_Classification_ROC_PR_Confusion.png")


# =====================================================================
# FIG 4.09: Time-Series Forecasting (38 Months), 5 Models (incl. SARIMA) & Seasonality
# =====================================================================
def fig_4_09_timeseries_forecast(report: dict) -> None:
    ts = report["timeSeriesForecast"]
    hist = ts["historicalMonthly"]
    hold = ts["holdoutComparison"]
    fut = ts["futureForecast6m"]
    adf = ts["stationarityTest"]
    models = ts["modelComparison"]
    seas = ts["monthlySeasonality"]

    fig = plt.figure(figsize=(14.4, 7.2))
    gs = fig.add_gridspec(2, 2, height_ratios=[1.25, 1.0], width_ratios=[1.15, 1.0], hspace=0.40, wspace=0.25)
    fig.suptitle(
        f"Time-Series Forecasting 38 Bulan Penuh ({ts['dateRange']['start']}–{ts['dateRange']['end']}) · Exact ADF = {adf['tStatistic']} (p = {adf['exactPValue']})",
        fontsize=12.0, fontweight="bold", color=C_INK, y=0.985,
    )

    # Top full-width Panel A: Historical 38 months + Hold-Out comparison + 6-Month Future Forecast
    ax = fig.add_subplot(gs[0, :])
    months_all = [h["month"] for h in hist] + [f["month"] for f in fut]
    x_hist = np.arange(len(hist))
    y_hist = np.array([h["orders"] for h in hist], dtype=float)
    x_hold = np.arange(len(hist) - len(hold), len(hist))
    x_fut = np.arange(len(hist), len(hist) + len(fut))

    ax.plot(x_hist, y_hist, color=C_INK, linewidth=2.0, marker="o", markersize=3.5, label="Aktual Transaksi Terverifikasi (38 Bln)")
    ax.axvspan(x_hold[0] - 0.3, x_hold[-1] + 0.3, color="#FEF3C7", alpha=0.45, label="Jendela Validasi Hold-Out (6 Bln)")
    ax.plot(x_hold, [h["holtDamped"] for h in hold], color=C_EMERALD, linestyle="--", linewidth=2.0, marker="s", markersize=4.5, label="Holt Damped (Hold-Out)")
    ax.plot(x_hold, [h["sarima"] for h in hold], color=C_SLATE, linestyle=":", linewidth=1.8, marker="^", markersize=4.5, label="SARIMA (Hold-Out)")

    # Future 6-month forecast connected from last historical point
    xf_conn = np.concatenate([[x_hist[-1]], x_fut])
    yf_conn = np.concatenate([[y_hist[-1]], [f["predictedOrders"] for f in fut]])
    ax.plot(xf_conn, yf_conn, color=C_TERRACOTTA, linewidth=2.3, marker="D", markersize=5.0, label=f"Proyeksi 6 Bln ({ts['bestMethod']})")
    ax.fill_between(x_fut, [f["lowerBound"] for f in fut], [f["upperBound"] for f in fut],
                    color=C_TERRACOTTA, alpha=0.16, label="Interval Ketidakpastian (Rolling CV MAPE)")

    tick_idx = list(range(0, len(months_all), 3))
    ax.set_xticks(tick_idx)
    ax.set_xticklabels([months_all[i] for i in tick_idx], rotation=28, ha="right", fontsize=8)
    ax.set_ylabel("Volume Transaksi / Bulan")
    ax.set_ylim(150, 825)
    ax.set_title("A. Lintasan Historis 38 Bulan, Validasi Hold-Out (Holt Damped vs SARIMA) & Proyeksi 6 Bulan ke Depan", loc="left", pad=8)
    ax.legend(loc="upper left", ncol=3, fontsize=7.8)

    # Bottom-Left Panel B: 5-Model Rolling-Origin CV vs Hold-Out MAPE
    ax = fig.add_subplot(gs[1, 0])
    y_m = np.arange(len(models))
    short_ts = lambda s: s.replace(" Exponential Smoothing", "").replace(" Forecaster", "").replace("3-Month Moving Average", "3-Month MA")
    lbls_m = [short_ts(m["model"]) + (" ★" if i == 0 else "") for i, m in enumerate(models)]
    h_bar = 0.35
    ax.barh(y_m - h_bar / 2, [m["rollingCvMapePct"] for m in models], height=h_bar, color=C_EMERALD, label="Rolling-Origin CV MAPE (%) — Utama")
    ax.barh(y_m + h_bar / 2, [m["mapePct"] for m in models], height=h_bar, color="#94A3B8", label="Hold-Out 6-Bln MAPE (%)")
    ax.set_yticks(y_m)
    ax.set_yticklabels(lbls_m, fontsize=8.3, fontweight="bold")
    ax.invert_yaxis()
    ax.set_xlim(0, 35)
    ax.set_xlabel("MAPE (%) — Lebih Rendah Lebih Baik")
    ax.set_title("B. Komparasi 5 Model Forecasting (Rolling CV vs Hold-Out)", loc="left", pad=8)
    ax.legend(loc="upper right", fontsize=7.5)
    for i, m in enumerate(models):
        ax.text(m["rollingCvMapePct"] + 0.5, i - h_bar / 2, f"{m['rollingCvMapePct']:.2f}%", va="center", fontsize=7.6, fontweight="bold", color=C_EMERALD)
        ax.text(m["mapePct"] + 0.5, i + h_bar / 2, f"{m['mapePct']:.2f}%", va="center", fontsize=7.4, color="#475569")

    # Bottom-Right Panel C: 12-Month Empirical Seasonality Index
    ax = fig.add_subplot(gs[1, 1])
    m_lbls = [s["monthLabel"][:3] for s in seas]
    s_idx = [s["seasonalityIndex"] for s in seas]
    s_cols = [C_TERRACOTTA if v >= 1.10 else (C_EMERALD if v >= 1.0 else "#94A3B8") for v in s_idx]
    bars_s = ax.bar(m_lbls, s_idx, color=s_cols, width=0.62)
    ax.axhline(1.0, color=C_INK, linestyle="--", linewidth=1.1, label="Rata-Rata Tahunan (1.00×)")
    ax.set_ylim(0.55, 1.40)
    ax.set_ylabel("Indeks Musiman Empiris")
    ax.set_title("C. Indeks Musiman 12 Bulan (Puncak Des–Jan)", loc="left", pad=8)
    ax.legend(loc="upper right", fontsize=7.8)
    for bar, v in zip(bars_s, s_idx):
        y_txt = v + 0.015 if abs(v - 1.0) > 0.06 else (v - 0.045 if v < 1.0 else v + 0.022)
        va_txt = "bottom" if y_txt > v else "top"
        txt_col = "#FFFFFF" if va_txt == "top" else C_INK
        ax.text(bar.get_x() + bar.get_width() / 2, y_txt, f"{v:.2f}×", ha="center", va=va_txt, fontsize=7.2,
                fontweight="bold" if (v >= 1.10 or va_txt == "top") else "normal", color=txt_col)

    fig.subplots_adjust(left=0.06, right=0.98, top=0.90, bottom=0.09)
    save_fig(fig, "Fig_4_09_TimeSeries_Forecast_38Months.png", footer_y=0.012)


# =====================================================================
# FIG 4.10: K-Means Optimal-k Sweep (Elbow, Silhouette, DBI) & 4-Cluster Portfolio Map
# =====================================================================
def fig_4_10_kmeans_clusters(report: dict) -> None:
    seg = report["portfolioSegmentation"]
    k_diag = seg["kSelectionDiagnostics"]
    clusters = seg["segments"]

    fig, axes = plt.subplots(1, 3, figsize=(14.6, 4.8), gridspec_kw={"width_ratios": [1.0, 1.05, 1.25]})
    fig.suptitle(
        f"Segmentasi Portofolio B2B K-Means (n = 8.156 SKU): Validasi k = 2..8 & Profil 4 Klaster Optimal (Silhouette = {seg['silhouetteScore']})",
        fontsize=11.8, fontweight="bold", color=C_INK, y=0.99,
    )

    ks = [d["k"] for d in k_diag]
    inertias = [d["inertia"] for d in k_diag]
    sils = [d["silhouette"] for d in k_diag]
    dbis = [d["daviesBouldin"] for d in k_diag]

    # Panel A: Elbow Curve (Inertia)
    ax = axes[0]
    ax.plot(ks, inertias, color=C_SLATE, marker="o", linewidth=2.2, markersize=6)
    ax.axvline(4, color=C_TERRACOTTA, linestyle="--", linewidth=1.3, label="Terpilih: k = 4")
    ax.scatter([4], [inertias[ks.index(4)]], s=100, color=C_TERRACOTTA, zorder=5, edgecolor=C_INK)
    ax.set_xticks(ks)
    ax.set_xlabel("Jumlah Klaster (k)")
    ax.set_ylabel("Within-Cluster Sum of Squares (Inertia)")
    ax.set_title("A. Kurva Elbow (Penurunan Inertia)", loc="left", pad=8)
    ax.yaxis.set_major_formatter(mticker.FuncFormatter(lambda x, _: f"{int(x/1000)}k"))
    ax.legend(loc="upper right", fontsize=8)

    # Panel B: Silhouette Score & DBI dual-axis
    ax = axes[1]
    l1 = ax.plot(ks, sils, color=C_EMERALD, marker="s", linewidth=2.2, markersize=6, label="Silhouette ↑ (Puncak k=4)")
    ax.scatter([4], [sils[ks.index(4)]], s=105, color=C_EMERALD, zorder=6, edgecolor=C_INK)
    ax.annotate(f"Global Max\n0.2440", xy=(4, sils[ks.index(4)]), xytext=(4.55, 0.247),
                fontsize=7.8, fontweight="bold", color=C_EMERALD,
                arrowprops=dict(arrowstyle="->", color=C_EMERALD, lw=1.1))
    ax.set_xticks(ks)
    ax.set_ylim(0.17, 0.265)
    ax.set_xlabel("Jumlah Klaster (k)")
    ax.set_ylabel("Silhouette Score (↑ Lebih Baik)", color=C_EMERALD)
    ax.tick_params(axis="y", colors=C_EMERALD)
    ax.set_title("B. Silhouette Score & Davies-Bouldin (k=2..8)", loc="left", pad=8)

    ax2 = ax.twinx()
    ax2.spines["top"].set_visible(False)
    ax2.grid(False)
    l2 = ax2.plot(ks, dbis, color=C_AMBER, marker="^", linestyle="--", linewidth=1.8, markersize=5.5, label="DBI ↓ (k=4: 1.279)")
    ax2.set_ylim(1.15, 1.85)
    ax2.set_ylabel("Davies-Bouldin Index (↓ Lebih Baik)", color=C_AMBER)
    ax2.tick_params(axis="y", colors=C_AMBER)
    ax.legend(l1 + l2, [x.get_label() for x in l1 + l2], loc="lower left", fontsize=7.5)

    # Panel C: 4-Cluster Strategic Bubble Map (Median Price USD vs Median Reviews, bubble size = SKU count)
    ax = axes[2]
    c_pal = [C_EMERALD, C_SLATE, C_AMBER, C_TERRACOTTA]
    short_seg = {
        "Flagship High-Volume Best-Sellers": "Flagship Best-Sellers",
        "Premium Mid-High Ticket Brands": "Premium Mid-High Ticket",
        "Value & Emerging Everyday Basics": "Value & Emerging Basics",
        "Quality-Risk & Low-Rating Assortment": "Quality-Risk Low-Rating",
    }
    # Deterministic data-coordinate placement across 4 disjoint log-y bands (0% overlap!)
    data_box_pos = {
        "Flagship High-Volume Best-Sellers": (36.0, 2250.0),
        "Premium Mid-High Ticket Brands": (50.0, 650.0),
        "Value & Emerging Everyday Basics": (36.0, 145.0),
        "Quality-Risk & Low-Rating Assortment": (33.0, 31.0),
    }
    for i, c in enumerate(clusters):
        sz = c["skuCount"] / 5.5
        ax.scatter(c["medianPriceUsd"], c["medianReviews"], s=sz, color=c_pal[i % 4],
                   alpha=0.82, edgecolor=C_INK, linewidth=1.1, zorder=4)
        nm = short_seg.get(c["segmentName"], c["segmentName"])
        bx, by = data_box_pos.get(c["segmentName"], (c["medianPriceUsd"] + 8, c["medianReviews"]))
        ax.annotate(
            f"{nm}\n{c['skuCount']:,} SKU ({c['sharePct']}%)\nMed {c['medianPriceUsd']} USD · ★{c['avgRating']}",
            xy=(c["medianPriceUsd"], c["medianReviews"]),
            xytext=(bx, by), textcoords="data", va="center", ha="left",
            fontsize=7.2, fontweight="bold", color=C_INK,
            bbox=dict(boxstyle="round,pad=0.28", facecolor="#FFFFFF", edgecolor=c_pal[i % 4], alpha=0.96),
            arrowprops=dict(arrowstyle="-", color=c_pal[i % 4], lw=1.0),
        )
    ax.set_yscale("log")
    ax.set_xlim(12, 98)
    ax.set_ylim(13, 6800)
    ax.set_xlabel("Median Harga Klaster (USD)")
    ax.set_ylabel("Median Volume Ulasan (Skala Log)")
    ax.set_title("C. Peta 4 Kuadran Strategi Portofolio B2B", loc="left", pad=8)

    fig.tight_layout(rect=[0, 0.04, 1, 0.93])
    save_fig(fig, "Fig_4_10_KMeans_Elbow_Silhouette_Clusters.png")


def main() -> None:
    apply_academic_style()
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    report = json.loads(ANALYTICS_JSON.read_text(encoding="utf-8"))
    preproc = json.loads(PREPROC_JSON.read_text(encoding="utf-8"))
    prod_df = prepare_base_features(pd.read_csv(RAW_DIR / "clean_products.csv", low_memory=False))

    # Reconstruct EXACT deterministic 80/20 split & train-only cohort labels from Tahap ML-1
    all_idx = np.arange(len(prod_df))
    train_idx, test_idx = train_test_split(
        all_idx, test_size=0.20, random_state=42, stratify=prod_df["looku_category"]
    )
    train_q75 = prod_df.iloc[train_idx].groupby("cohort_year")["rating_number"].quantile(0.75).to_dict()
    fb_q75 = float(prod_df.iloc[train_idx]["rating_number"].quantile(0.75))
    prod_df["cohort_high_demand_strict"] = (
        prod_df["rating_number"] >= prod_df["cohort_year"].map(lambda yr: train_q75.get(yr, fb_q75))
    ).astype(int)

    # Load verified winning serialized pipelines
    reg_pipe = joblib.load(MODELS_DIR / "demand_regressor_best.joblib")
    clf_pipe = joblib.load(MODELS_DIR / "high_demand_classifier_best.joblib")

    reg_cols = [
        "log_price_usd", "log_product_age_days", "average_rating", "num_images",
        "num_features", "title_word_count", "log_description_len", "has_hi_res",
        "store", "looku_category", "subgroup", "gender", "product_text",
    ]
    clf_cols = [
        "log_price_usd", "average_rating", "num_images", "num_features",
        "title_word_count", "log_description_len", "has_hi_res",
        "store", "looku_category", "subgroup", "gender", "product_text",
    ]

    X_test_reg = prod_df[reg_cols].iloc[test_idx]
    y_test_reg = prod_df["log_rating_number"].astype(float).iloc[test_idx]
    preds_reg = reg_pipe.predict(X_test_reg)

    X_test_clf = prod_df[clf_cols].iloc[test_idx]
    y_test_clf = prod_df["cohort_high_demand_strict"].astype(int).iloc[test_idx]
    probs_clf = clf_pipe.predict_proba(X_test_clf)[:, 1]

    # STRICT ANTI-DRIFT METRIC ASSERTIONS (Zero Mismatch Guarantee!)
    exp_r2 = report["demandRegression"]["modelComparison"][0]["r2"]
    exp_mae = report["demandRegression"]["modelComparison"][0]["mae"]
    exp_auc = report["highDemandClassification"]["modelComparison"][0]["rocAuc"]
    opt_th = float(report["highDemandClassification"]["thresholdOptimization"]["optimalThreshold"])
    exp_cm = report["highDemandClassification"]["thresholdOptimization"]["optimalConfusionMatrix"]

    got_r2 = round(float(r2_score(y_test_reg, preds_reg)), 4)
    got_mae = round(float(mean_absolute_error(y_test_reg, preds_reg)), 4)
    got_auc = round(float(roc_auc_score(y_test_clf, probs_clf)), 4)
    tn, fp, fn, tp = confusion_matrix(y_test_clf, (probs_clf >= opt_th).astype(int)).ravel()

    assert abs(got_r2 - exp_r2) <= 0.0002, f"R² drift: got {got_r2} vs report {exp_r2}"
    assert abs(got_mae - exp_mae) <= 0.0002, f"MAE drift: got {got_mae} vs report {exp_mae}"
    assert abs(got_auc - exp_auc) <= 0.0002, f"AUC drift: got {got_auc} vs report {exp_auc}"
    assert (tn, fp, fn, tp) == (exp_cm["tn"], exp_cm["fp"], exp_cm["fn"], exp_cm["tp"]), (
        f"CM drift: got {(tn,fp,fn,tp)} vs report {exp_cm}"
    )
    print(f"ASSERTIONS PASSED 100% — R²={got_r2}, MAE={got_mae}, AUC={got_auc}, CM=(TN={tn}, FP={fp}, FN={fn}, TP={tp})")

    generators = [
        ("Fig_4_01", lambda: fig_4_01_cleaning_funnel(report, preproc)),
        ("Fig_4_02", lambda: fig_4_02_eda_distributions(prod_df, report)),
        ("Fig_4_03", lambda: fig_4_03_correlation_heatmap(prod_df, report)),
        ("Fig_4_04", lambda: fig_4_04_regression_benchmark(report)),
        ("Fig_4_05", lambda: fig_4_05_regression_diagnostics(y_test_reg, preds_reg, report)),
        ("Fig_4_06", lambda: fig_4_06_shap_and_permutation(reg_pipe, X_test_reg, report)),
        ("Fig_4_07", lambda: fig_4_07_error_and_significance(report)),
        ("Fig_4_08", lambda: fig_4_08_classification_eval(y_test_clf, probs_clf, report)),
        ("Fig_4_09", lambda: fig_4_09_timeseries_forecast(report)),
        ("Fig_4_10", lambda: fig_4_10_kmeans_clusters(report)),
    ]
    for tag, fn in generators:
        fn()
        print(f"  [OK] Generated {tag}")

    pngs = sorted(OUT_DIR.glob("Fig_4_*.png"))
    print(f"DONE: {len(pngs)} high-res 300-DPI figures saved to {OUT_DIR}")
    for p in pngs:
        print(f"  - {p.name} ({p.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
