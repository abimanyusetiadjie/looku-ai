"""
LookU B2B — Step 3: Zero-Leakage Machine Learning Training & Evaluation Pipeline
=================================================================================
Dataset: McAuley-Lab/Amazon-Reviews-2023 (Clothing_Shoes_and_Jewelry)
         Hou et al. (2024), arXiv:2403.03952 — UC San Diego.

Inputs (produced by scripts/preprocess_amazon_2023.py):
  - data/raw/amazon_2023/clean_products.csv            (8,156 clean ready-to-wear SKUs)
  - data/raw/amazon_2023/clean_reviews_2020_2023.csv   (16,326 verified purchases, 38 full months)
  - data/amazon_2023_preprocessing_report.json         (CRISP-DM cleaning funnel)

Models Trained (100% Zero Target Leakage):
  1. SKU Demand Level Regression: predicts log1p(rating_number) using strictly catalog/listing
     attributes + product age (NO rating_number or derived velocity in X).
     Compares Ridge vs Random Forest vs Gradient Boosting (80/20 split + 5-Fold CV).
  2. High-Demand Tier Classification: predicts whether an SKU is in the Top 25% of rating_number
     WITHIN its own release_year cohort (eliminates age bias & leakage).
     Compares Logistic Regression vs Random Forest vs Gradient Boosting (ROC-AUC, F1, Accuracy).
  3. Monthly Demand Time-Series Forecasting: 38 full months (2020-01..2023-02), temporal hold-out
     on last 6 months (2022-09..2023-02). Compares Seasonal Lag Ridge vs Holt Damped vs 3-Month MA.
  4. B2B Portfolio Segmentation (K-Means, k=4): clusters 8,156 real SKUs by price, demand volume,
     customer rating, and product age (evaluated with Silhouette Score).

Outputs:
  - data/b2b-sales-analytics.json          (full ML report + real serialized inference coefficients)
  - data/B2B_SALES_PREDICTION_BAB4.md      (honest academic Bab 4 report)
  - data/raw/amazon_2023/sku_ml_predictions.csv (per-SKU genuine ML predictions for unified catalog)
"""

from __future__ import annotations

import json
import math
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import (
    GradientBoostingClassifier,
    GradientBoostingRegressor,
    RandomForestClassifier,
    RandomForestRegressor,
)
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import (
    accuracy_score,
    f1_score,
    mean_absolute_error,
    mean_absolute_percentage_error,
    mean_squared_error,
    precision_score,
    r2_score,
    recall_score,
    roc_auc_score,
    silhouette_score,
)
from sklearn.model_selection import KFold, StratifiedKFold, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.utils.class_weight import compute_sample_weight

ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = ROOT / "data" / "raw" / "amazon_2023"
CLEAN_PRODUCTS = RAW_DIR / "clean_products.csv"
CLEAN_REVIEWS = RAW_DIR / "clean_reviews_2020_2023.csv"
PREPROC_REPORT = ROOT / "data" / "amazon_2023_preprocessing_report.json"

OUT_JSON = ROOT / "data" / "b2b-sales-analytics.json"
OUT_MD = ROOT / "data" / "B2B_SALES_PREDICTION_BAB4.md"
OUT_SKU_PREDS = RAW_DIR / "sku_ml_predictions.csv"

CAT_LABELS_ID = {
    "atasan": "Atasan & Dress (Tops, Shirts, Dresses)",
    "bawahan": "Bawahan (Jeans, Pants, Shorts, Skirts)",
    "outer_hijab": "Outerwear & Knitwear (Jackets, Sweaters, Scarves)",
    "sepatu": "Sepatu & Footwear (Sneakers, Sandals, Boots)",
    "aksesoris": "Tas & Aksesoris (Bags, Wallets, Hats, Eyewear)",
}

MONTH_LABELS_ID = {
    1: "Januari",
    2: "Februari",
    3: "Maret",
    4: "April",
    5: "Mei",
    6: "Juni",
    7: "Juli",
    8: "Agustus",
    9: "September",
    10: "Oktober",
    11: "November",
    12: "Desember",
}


def engineer_ml_features(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()
    out["log_price_usd"] = np.log1p(out["price_usd"])
    out["log_product_age_days"] = np.log1p(out["product_age_days"])
    out["log_store_sku_count"] = np.log1p(out["store_sku_count"])
    out["log_description_len"] = np.log1p(out["description_len"])
    out["has_rating_gt_45"] = (out["average_rating"] >= 4.5).astype(int)

    # Cohort-normalized high-demand label: Top 25% rating_number within each release_year cohort
    # (for very sparse older years < 2014, pool as <=2013 so every cohort has adequate support)
    out["cohort_year"] = out["release_year"].clip(lower=2013)
    cohort_q75 = out.groupby("cohort_year")["rating_number"].transform(lambda s: s.quantile(0.75))
    out["cohort_high_demand"] = (out["rating_number"] >= cohort_q75).astype(int)
    return out


def clean_feature_name(raw: str) -> str:
    mapping = {
        "num__log_price_usd": "Harga Produk (log USD)",
        "num__price_usd": "Harga Produk (USD)",
        "num__log_product_age_days": "Usia Tayang Produk (Hari)",
        "num__average_rating": "Rating Kualitas Produk (1–5)",
        "num__num_images": "Jumlah Foto Katalog Produk",
        "num__num_features": "Kelengkapan Poin Fitur Produk",
        "num__title_word_count": "Jumlah Kata Judul Produk",
        "num__log_description_len": "Panjang Deskripsi Produk",
        "num__log_store_sku_count": "Skala Katalog Brand (Store SKUs)",
        "num__has_hi_res": "Ketersediaan Foto High-Res",
    }
    if raw in mapping:
        return mapping[raw]
    if raw.startswith("cat__looku_category_"):
        return "Kategori Utama Pakaian"
    if raw.startswith("cat__subgroup_"):
        return "Sub-Kategori Jenis Pakaian"
    if raw.startswith("cat__gender_"):
        return "Segmen Gender (Pria/Wanita)"
    return raw


def train_demand_regression(df: pd.DataFrame) -> tuple[dict[str, Any], np.ndarray, dict[str, Any]]:
    """
    Model 1: Predict log1p(rating_number) (standard academic demand proxy in Amazon Reviews)
    using strictly non-leaking catalog & listing features.
    """
    num_cols = [
        "log_price_usd",
        "log_product_age_days",
        "average_rating",
        "num_images",
        "num_features",
        "title_word_count",
        "log_description_len",
        "log_store_sku_count",
        "has_hi_res",
    ]
    cat_cols = ["looku_category", "subgroup", "gender"]

    X = df[num_cols + cat_cols]
    y = df["log_rating_number"].astype(float)

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.20, random_state=42)

    pre = ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), num_cols),
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), cat_cols),
        ]
    )

    models = {
        "Ridge Regression": Ridge(alpha=5.0),
        "Random Forest Regressor": RandomForestRegressor(
            n_estimators=220, max_depth=14, min_samples_leaf=4, random_state=42, n_jobs=-1
        ),
        "Gradient Boosting Regressor": GradientBoostingRegressor(
            n_estimators=220, learning_rate=0.05, max_depth=5, subsample=0.85, random_state=42
        ),
    }

    kf = KFold(n_splits=5, shuffle=True, random_state=42)
    comparison = []
    fitted: dict[str, Pipeline] = {}

    for name, est in models.items():
        pipe = Pipeline([("pre", pre), ("model", est)])
        pipe.fit(X_train, y_train)
        preds = pipe.predict(X_test)
        cv_r2 = cross_val_score(pipe, X_train, y_train, cv=kf, scoring="r2", n_jobs=-1)

        r2 = float(r2_score(y_test, preds))
        mae_log = float(mean_absolute_error(y_test, preds))
        rmse_log = float(math.sqrt(mean_squared_error(y_test, preds)))
        # Relative error on log scale (avoid div-by-zero since log1p(>=1) >= 0.693)
        mape_log = float(mean_absolute_percentage_error(y_test, preds) * 100.0)
        # Median absolute error back-transformed to original rating_number units
        med_ae_units = float(np.median(np.abs(np.expm1(y_test) - np.expm1(preds))))

        comparison.append({
            "model": name,
            "r2": round(r2, 4),
            "cvR2Mean": round(float(cv_r2.mean()), 4),
            "cvR2Std": round(float(cv_r2.std()), 4),
            "mae": round(mae_log, 4),
            "rmse": round(rmse_log, 4),
            "mapePct": round(mape_log, 2),
            "medianAbsErrorReviews": round(med_ae_units, 1),
        })
        fitted[name] = pipe

    comparison.sort(key=lambda x: x["r2"], reverse=True)
    best_name = comparison[0]["model"]
    best_pipe = fitted[best_name]

    # Refit best model & Ridge on full 8,156 clean SKUs ONLY AFTER test evaluation, to serve genuine inference
    full_best = Pipeline([("pre", pre), ("model", models[best_name])])
    full_best.fit(X, y)
    full_pred_log = full_best.predict(X)

    # Extract grouped feature importances from best tree model (from held-out trained pipe)
    tree_pipe = fitted["Gradient Boosting Regressor"] if best_name == "Ridge Regression" else best_pipe
    fnames = list(tree_pipe.named_steps["pre"].get_feature_names_out())
    raw_imp = tree_pipe.named_steps["model"].feature_importances_

    grouped: dict[str, float] = {}
    for fn, val in zip(fnames, raw_imp):
        gk = clean_feature_name(fn)
        grouped[gk] = grouped.get(gk, 0.0) + float(val)
    tot_imp = sum(grouped.values()) or 1.0
    drivers = [
        {"variable": k, "importancePct": round(v / tot_imp * 100.0, 2)}
        for k, v in sorted(grouped.items(), key=lambda kv: kv[1], reverse=True)
    ]

    # Export real trained Ridge linear coefficients so TypeScript simulator computes genuine
    # scenario elasticity (price change, image count, rating) from the fitted model — ZERO hardcoded constants!
    ridge_pipe = fitted["Ridge Regression"]
    ridge_pre = ridge_pipe.named_steps["pre"]
    ridge_est = ridge_pipe.named_steps["model"]
    scaler = ridge_pre.named_transformers_["num"]
    ohe = ridge_pre.named_transformers_["cat"]
    all_r_names = list(ridge_pre.get_feature_names_out())
    coefs = ridge_est.coef_.tolist()

    num_coef_map = {}
    for i, col in enumerate(num_cols):
        num_coef_map[col] = {
            "coef": round(float(coefs[i]), 6),
            "mean": round(float(scaler.mean_[i]), 6),
            "scale": round(float(scaler.scale_[i]), 6),
        }

    # Exact empirical log-price elasticity beta = d(log_demand)/d(log_price) from trained Ridge model
    log_price_beta = float(coefs[0]) / float(scaler.scale_[0])

    # Price band empirical performance table from real clean_products
    bins = [0, 15, 25, 40, 65, 110, 251]
    labels = ["$5–$15", "$15–$25", "$25–$40", "$40–$65", "$65–$110", "$110–$250"]
    df_tmp = df.copy()
    df_tmp["price_band"] = pd.cut(df_tmp["price_usd"], bins=bins, labels=labels, right=True)
    price_bands = []
    for lbl, grp in df_tmp.groupby("price_band", observed=False):
        if len(grp) == 0:
            continue
        price_bands.append({
            "band": str(lbl),
            "skuCount": int(len(grp)),
            "avgPriceUsd": round(float(grp["price_usd"].mean()), 2),
            "medianReviews": int(grp["rating_number"].median()),
            "meanReviews": round(float(grp["rating_number"].mean()), 1),
            "avgRating": round(float(grp["average_rating"].mean()), 2),
            "highDemandSharePct": round(float(grp["cohort_high_demand"].mean() * 100.0), 1),
        })

    serialized_inference = {
        "modelType": "Trained Ridge Elasticity + Best Tree Baseline",
        "intercept": round(float(ridge_est.intercept_), 6),
        "logPriceElasticityBeta": round(log_price_beta, 5),
        "numericFeatureWeights": num_coef_map,
        "oheCategories": {
            cat_cols[i]: [str(c) for c in ohe.categories_[i]] for i in range(len(cat_cols))
        },
        "oheWeights": {
            all_r_names[len(num_cols) + j]: round(float(coefs[len(num_cols) + j]), 6)
            for j in range(len(all_r_names) - len(num_cols))
        },
    }

    report = {
        "datasetName": "McAuley-Lab/Amazon-Reviews-2023 (Clothing_Shoes_and_Jewelry)",
        "targetVariable": "log1p(rating_number) — Proksi Standar Volume Permintaan SKU",
        "totalSkus": int(len(df)),
        "trainSize": int(len(X_train)),
        "testSize": int(len(X_test)),
        "bestModel": best_name,
        "modelComparison": comparison,
        "purchaseDrivers": drivers,
        "priceBandAnalysis": price_bands,
        "avgCatalogRating": round(float(df["average_rating"].mean()), 3),
        "medianCatalogPriceUsd": round(float(df["price_usd"].median()), 2),
        "medianRatingNumber": int(df["rating_number"].median()),
        "logPriceElasticityBeta": round(log_price_beta, 4),
    }
    return report, full_pred_log, serialized_inference


def train_high_demand_classifier(df: pd.DataFrame) -> tuple[dict[str, Any], np.ndarray]:
    """
    Model 2: Binary Classification of High-Demand SKU (Top 25% rating_number within
    same release_year cohort) using strictly non-leaking catalog attributes (NO age in X).
    """
    num_cols = [
        "log_price_usd",
        "average_rating",
        "num_images",
        "num_features",
        "title_word_count",
        "log_description_len",
        "log_store_sku_count",
        "has_hi_res",
    ]
    cat_cols = ["looku_category", "subgroup", "gender"]

    X = df[num_cols + cat_cols]
    y = df["cohort_high_demand"].astype(int)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )

    pre = ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), num_cols),
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), cat_cols),
        ]
    )

    models = {
        "Logistic Regression": LogisticRegression(max_iter=1000, class_weight="balanced", random_state=42),
        "Random Forest Classifier": RandomForestClassifier(
            n_estimators=220, max_depth=12, min_samples_leaf=5, class_weight="balanced", random_state=42, n_jobs=-1
        ),
        "Gradient Boosting Classifier": GradientBoostingClassifier(
            n_estimators=180, learning_rate=0.05, max_depth=4, subsample=0.85, random_state=42
        ),
    }

    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    comparison = []
    fitted: dict[str, Pipeline] = {}

    sw_train = compute_sample_weight("balanced", y_train)
    sw_all = compute_sample_weight("balanced", y)

    for name, est in models.items():
        pipe = Pipeline([("pre", pre), ("model", est)])
        if name == "Gradient Boosting Classifier":
            pipe.fit(X_train, y_train, model__sample_weight=sw_train)
            cv_auc = cross_val_score(
                pipe, X_train, y_train, cv=skf, scoring="roc_auc",
                params={"model__sample_weight": sw_train}, n_jobs=-1
            )
        else:
            pipe.fit(X_train, y_train)
            cv_auc = cross_val_score(pipe, X_train, y_train, cv=skf, scoring="roc_auc", n_jobs=-1)
        probs = pipe.predict_proba(X_test)[:, 1]
        preds = (probs >= 0.5).astype(int)

        comparison.append({
            "model": name,
            "rocAuc": round(float(roc_auc_score(y_test, probs)), 4),
            "cvAucMean": round(float(cv_auc.mean()), 4),
            "cvAucStd": round(float(cv_auc.std()), 4),
            "accuracyPct": round(float(accuracy_score(y_test, preds) * 100.0), 2),
            "precisionPct": round(float(precision_score(y_test, preds, zero_division=0) * 100.0), 2),
            "recallPct": round(float(recall_score(y_test, preds, zero_division=0) * 100.0), 2),
            "f1Score": round(float(f1_score(y_test, preds, zero_division=0)), 4),
        })
        fitted[name] = pipe

    comparison.sort(key=lambda x: x["rocAuc"], reverse=True)
    best_name = comparison[0]["model"]

    full_best = Pipeline([("pre", pre), ("model", models[best_name])])
    if best_name == "Gradient Boosting Classifier":
        full_best.fit(X, y, model__sample_weight=sw_all)
    else:
        full_best.fit(X, y)
    full_probs = full_best.predict_proba(X)[:, 1]

    report = {
        "targetDefinition": "Top 25% Jumlah Ulasan (rating_number) dalam Kohort Tahun Rilis yang Sama",
        "positiveClassSharePct": round(float(y.mean() * 100.0), 2),
        "bestModel": best_name,
        "modelComparison": comparison,
    }
    return report, full_probs


def holt_damped_forecast(series: np.ndarray, steps: int, alpha=0.35, beta=0.10, phi=0.85) -> np.ndarray:
    level = float(series[0])
    trend = float(series[1] - series[0]) if len(series) > 1 else 0.0
    for val in series[1:]:
        prev_level = level
        level = alpha * float(val) + (1.0 - alpha) * (level + phi * trend)
        trend = beta * (level - prev_level) + (1.0 - beta) * phi * trend
    preds = []
    damp_sum = 0.0
    for h in range(1, steps + 1):
        damp_sum += phi ** h
        preds.append(max(1.0, level + damp_sum * trend))
    return np.array(preds, dtype=float)


def train_timeseries_forecasting(reviews_df: pd.DataFrame, products_df: pd.DataFrame) -> dict[str, Any]:
    """
    Model 3: 38 Full Months (2020-01 to 2023-02) verified_purchase demand time-series.
    Strict temporal split: Train on first 32 months (2020-01..2022-08), Hold-Out Test on last 6 months (2022-09..2023-02).
    """
    monthly = (
        reviews_df.groupby("year_month")
        .agg(orders=("parent_asin", "count"), uniqueProducts=("parent_asin", "nunique"), avgRating=("rating", "mean"))
        .reset_index()
        .sort_values("year_month")
        .reset_index(drop=True)
    )
    monthly["month_num"] = monthly["year_month"].str.slice(5, 7).astype(int)
    monthly["t"] = np.arange(len(monthly))

    y_all = monthly["orders"].to_numpy(dtype=float)
    n_total = len(monthly)
    holdout = 6
    split_idx = n_total - holdout

    train_y = y_all[:split_idx]
    test_y = y_all[split_idx:]

    # Method 1: 3-Month Moving Average (recursive)
    ma_hist = list(train_y)
    ma_preds = []
    for _ in range(holdout):
        p = float(np.mean(ma_hist[-3:]))
        ma_preds.append(p)
        ma_hist.append(p)
    ma_preds = np.array(ma_preds)

    # Method 2: Holt Damped Exponential Smoothing
    holt_preds = holt_damped_forecast(train_y, holdout)

    # Method 3: Seasonal Lag Ridge Forecaster (uses lag_1, lag_2, lag_3, lag_12 + sin/cos month)
    def build_lag_row(hist: list[float], idx: int, m_num: int) -> list[float]:
        return [
            hist[idx - 1],
            hist[idx - 2],
            hist[idx - 3],
            hist[idx - 12],
            math.sin(2 * math.pi * m_num / 12.0),
            math.cos(2 * math.pi * m_num / 12.0),
            float(idx) / 38.0,
        ]

    X_lag_train, y_lag_train = [], []
    for i in range(12, split_idx):
        X_lag_train.append(build_lag_row(list(y_all), i, int(monthly.loc[i, "month_num"])))
        y_lag_train.append(y_all[i])

    lag_pipe = Pipeline([("scaler", StandardScaler()), ("ridge", Ridge(alpha=6.0))])
    lag_pipe.fit(np.array(X_lag_train), np.array(y_lag_train))

    lag_hist = list(train_y)
    lag_preds = []
    for step in range(holdout):
        idx = split_idx + step
        m_num = int(monthly.loc[idx, "month_num"])
        row = np.array([build_lag_row(lag_hist, idx, m_num)])
        p = max(10.0, float(lag_pipe.predict(row)[0]))
        lag_preds.append(p)
        lag_hist.append(p)
    lag_preds = np.array(lag_preds)

    def eval_ts(name: str, preds: np.ndarray) -> dict[str, Any]:
        return {
            "model": name,
            "mae": round(float(mean_absolute_error(test_y, preds)), 2),
            "rmse": round(float(math.sqrt(mean_squared_error(test_y, preds))), 2),
            "mapePct": round(float(mean_absolute_percentage_error(test_y, preds) * 100.0), 2),
        }

    ts_comparison = sorted(
        [
            eval_ts("Seasonal Lag Ridge Forecaster", lag_preds),
            eval_ts("Holt Damped Exponential Smoothing", holt_preds),
            eval_ts("3-Month Moving Average", ma_preds),
        ],
        key=lambda x: x["mapePct"],
    )
    best_ts = ts_comparison[0]["model"]

    # Refit best model on all 38 months & project next 6 months (2023-03 to 2023-08)
    X_lag_full, y_lag_full = [], []
    for i in range(12, n_total):
        X_lag_full.append(build_lag_row(list(y_all), i, int(monthly.loc[i, "month_num"])))
        y_lag_full.append(y_all[i])
    lag_full = Pipeline([("scaler", StandardScaler()), ("ridge", Ridge(alpha=6.0))])
    lag_full.fit(np.array(X_lag_full), np.array(y_lag_full))

    best_mape_frac = ts_comparison[0]["mapePct"] / 100.0
    future_months = ["2023-03", "2023-04", "2023-05", "2023-06", "2023-07", "2023-08"]
    full_hist = list(y_all)
    future_forecast = []
    if best_ts == "Seasonal Lag Ridge Forecaster":
        for step, ym in enumerate(future_months):
            idx = n_total + step
            m_num = int(ym[5:7])
            p = max(10.0, float(lag_full.predict(np.array([build_lag_row(full_hist, idx, m_num)]))[0]))
            full_hist.append(p)
            band = best_mape_frac * (1.0 + step * 0.12)
            future_forecast.append({
                "month": ym,
                "predictedOrders": int(round(p)),
                "lowerBound": int(round(p * (1 - band))),
                "upperBound": int(round(p * (1 + band))),
            })
    elif best_ts == "Holt Damped Exponential Smoothing":
        fp = holt_damped_forecast(y_all, len(future_months))
        for step, (ym, p) in enumerate(zip(future_months, fp)):
            band = best_mape_frac * (1.0 + step * 0.12)
            future_forecast.append({
                "month": ym,
                "predictedOrders": int(round(p)),
                "lowerBound": int(round(p * (1 - band))),
                "upperBound": int(round(p * (1 + band))),
            })
    else:
        for step, ym in enumerate(future_months):
            p = float(np.mean(full_hist[-3:]))
            full_hist.append(p)
            band = best_mape_frac * (1.0 + step * 0.12)
            future_forecast.append({
                "month": ym,
                "predictedOrders": int(round(p)),
                "lowerBound": int(round(p * (1 - band))),
                "upperBound": int(round(p * (1 + band))),
            })

    # Empirical monthly seasonality index (Jan..Dec) directly from real 38-month verified purchases
    overall_mean = float(monthly["orders"].mean())
    month_seasonality = []
    for m_num in range(1, 13):
        m_avg = float(monthly.loc[monthly["month_num"] == m_num, "orders"].mean())
        month_seasonality.append({
            "monthNum": m_num,
            "monthLabel": MONTH_LABELS_ID[m_num],
            "avgOrders": round(m_avg, 1),
            "seasonalityIndex": round(m_avg / overall_mean, 3),
        })

    # Category & Subgroup catalog demand benchmark directly from clean_products (8,156 real SKUs)
    category_summary = []
    for cat, grp in products_df.groupby("looku_category"):
        category_summary.append({
            "category": str(cat),
            "label": CAT_LABELS_ID.get(str(cat), str(cat)),
            "skuCount": int(len(grp)),
            "sharePct": round(len(grp) / len(products_df) * 100.0, 1),
            "medianPriceUsd": round(float(grp["price_usd"].median()), 2),
            "avgPriceUsd": round(float(grp["price_usd"].mean()), 2),
            "medianReviews": int(grp["rating_number"].median()),
            "meanReviews": round(float(grp["rating_number"].mean()), 1),
            "medianVelocityPerYear": round(float(grp["demand_velocity_per_year"].median()), 1),
            "avgRating": round(float(grp["average_rating"].mean()), 2),
            "highDemandSharePct": round(float(grp["cohort_high_demand"].mean() * 100.0), 1),
        })
    category_summary.sort(key=lambda x: x["medianVelocityPerYear"], reverse=True)

    subgroup_summary = []
    for sg, grp in products_df.groupby("subgroup"):
        dom_cat = str(grp["looku_category"].mode().iloc[0])
        wanita_pct = round(float((grp["gender"] == "wanita").mean() * 100.0), 1)
        subgroup_summary.append({
            "subgroup": str(sg),
            "category": dom_cat,
            "skuCount": int(len(grp)),
            "medianPriceUsd": round(float(grp["price_usd"].median()), 2),
            "avgPriceUsd": round(float(grp["price_usd"].mean()), 2),
            "medianReviews": int(grp["rating_number"].median()),
            "meanReviews": round(float(grp["rating_number"].mean()), 1),
            "medianVelocityPerYear": round(float(grp["demand_velocity_per_year"].median()), 1),
            "avgRating": round(float(grp["average_rating"].mean()), 2),
            "wanitaSharePct": wanita_pct,
            "priaSharePct": round(100.0 - wanita_pct, 1),
            "highDemandSharePct": round(float(grp["cohort_high_demand"].mean() * 100.0), 1),
        })
    subgroup_summary.sort(key=lambda x: x["medianVelocityPerYear"], reverse=True)

    historical_rows = [
        {
            "month": str(row["year_month"]),
            "orders": int(row["orders"]),
            "uniqueProducts": int(row["uniqueProducts"]),
            "avgRating": round(float(row["avgRating"]), 2),
        }
        for _, row in monthly.iterrows()
    ]

    holdout_comparison = [
        {
            "month": str(monthly.loc[split_idx + i, "year_month"]),
            "actual": int(test_y[i]),
            "seasonalLagRidge": int(round(lag_preds[i])),
            "holtDamped": int(round(holt_preds[i])),
            "movingAvg3m": int(round(ma_preds[i])),
        }
        for i in range(holdout)
    ]

    return {
        "fullMonthsCount": n_total,
        "trainMonthsCount": split_idx,
        "holdoutMonthsCount": holdout,
        "dateRange": {"start": str(monthly["year_month"].iloc[0]), "end": str(monthly["year_month"].iloc[-1])},
        "bestMethod": best_ts,
        "modelComparison": ts_comparison,
        "historicalMonthly": historical_rows,
        "holdoutComparison": holdout_comparison,
        "futureForecast6m": future_forecast,
        "monthlySeasonality": month_seasonality,
        "categoryBenchmarks": category_summary,
        "subgroupBenchmarks": subgroup_summary,
    }


def train_portfolio_segmentation(df: pd.DataFrame) -> tuple[dict[str, Any], np.ndarray]:
    """
    Model 4: K-Means B2B SKU Portfolio Segmentation (k=4) on 8,156 real products.
    Honest product-level features: log_price_usd, log_rating_number, average_rating, log_product_age_days.
    (No fabricated customer age — privacy-compliant & 100% grounded in real data.)
    """
    feat_cols = ["log_price_usd", "log_rating_number", "average_rating", "log_product_age_days"]
    X = StandardScaler().fit_transform(df[feat_cols].to_numpy(dtype=float))

    km = KMeans(n_clusters=4, n_init=20, random_state=42)
    labels = km.fit_predict(X)
    sil = float(silhouette_score(X, labels, sample_size=min(4000, len(df)), random_state=42))

    df_c = df.copy()
    df_c["cluster"] = labels

    raw_clusters = []
    for cid, grp in df_c.groupby("cluster"):
        raw_clusters.append({
            "cid": int(cid),
            "skuCount": int(len(grp)),
            "sharePct": round(len(grp) / len(df_c) * 100.0, 1),
            "medianPriceUsd": round(float(grp["price_usd"].median()), 2),
            "avgPriceUsd": round(float(grp["price_usd"].mean()), 2),
            "medianReviews": int(grp["rating_number"].median()),
            "meanReviews": round(float(grp["rating_number"].mean()), 1),
            "avgRating": round(float(grp["average_rating"].mean()), 2),
            "medianAgeYears": round(float(grp["product_age_years"].median()), 2),
            "topSubgroups": [str(k) for k in grp["subgroup"].value_counts().head(3).index],
            "topCategory": str(grp["looku_category"].mode().iloc[0]),
            "highDemandSharePct": round(float(grp["cohort_high_demand"].mean() * 100.0), 1),
        })

    # Assign meaningful, data-driven B2B segment names by cluster characteristics
    # Sort by medianReviews descending first to identify Flagship vs Niche vs Long-Tail
    used_names = set()
    # Identify highest demand volume cluster -> Volume Flagship Best-Sellers
    by_rev = sorted(raw_clusters, key=lambda c: c["medianReviews"], reverse=True)
    # Identify highest price cluster among remaining -> Premium High-Ticket Specialty
    # Identify lowest rating cluster among remaining -> Quality-Risk / Low-Rating Turnaround
    # Remaining -> Emerging / Mid-Tier Steady Assortment
    name_map: dict[int, tuple[str, str]] = {}
    flagship = by_rev[0]
    name_map[flagship["cid"]] = (
        "Flagship High-Volume Best-Sellers",
        "Pertahankan ketersediaan stok penuh, lindungi margin dari diskon agresif, dan jadikan jangkar bundling katalog.",
    )
    rem = [c for c in raw_clusters if c["cid"] != flagship["cid"]]
    low_rat = min(rem, key=lambda c: c["avgRating"])
    name_map[low_rat["cid"]] = (
        "Quality-Risk & Low-Rating Assortment",
        "Evaluasi kualitas bahan/sizing dari ulasan negatif sebelum restock; hindari alokasi modal besar sebelum rating >= 4.2.",
    )
    rem = [c for c in rem if c["cid"] != low_rat["cid"]]
    premium = max(rem, key=lambda c: c["medianPriceUsd"])
    name_map[premium["cid"]] = (
        "Premium Mid-High Ticket Brands",
        "Tonjolkan detail foto high-res dan keunggulan material; tawarkan promo musiman terukur pada puncak Desember–Januari.",
    )
    rem = [c for c in rem if c["cid"] != premium["cid"]]
    if rem:
        steady = rem[0]
        name_map[steady["cid"]] = (
            "Value & Emerging Everyday Basics",
            "Dorong volume melalui paket hemat/bundling lintas kategori (Atasan + Bawahan/Sepatu) serta optimasi kelengkapan deskripsi.",
        )

    segments = []
    for c in sorted(raw_clusters, key=lambda x: x["medianReviews"], reverse=True):
        sname, strat = name_map[c["cid"]]
        segments.append({
            "clusterId": c["cid"],
            "segmentName": sname,
            "skuCount": c["skuCount"],
            "sharePct": c["sharePct"],
            "medianPriceUsd": c["medianPriceUsd"],
            "avgPriceUsd": c["avgPriceUsd"],
            "medianReviews": c["medianReviews"],
            "meanReviews": c["meanReviews"],
            "avgRating": c["avgRating"],
            "medianAgeYears": c["medianAgeYears"],
            "topSubgroups": c["topSubgroups"],
            "highDemandSharePct": c["highDemandSharePct"],
            "recommendedStrategy": strat,
        })

    return {
        "algorithm": "K-Means Clustering (k = 4)",
        "featuresUsed": ["log(Harga USD)", "log(Volume Ulasan)", "Rating Produk (1–5)", "log(Usia Produk)"],
        "silhouetteScore": round(sil, 4),
        "totalSkus": int(len(df_c)),
        "segments": segments,
        "privacyNote": (
            "Sesuai kebijakan privasi data global & UU PDP, dataset McAuley-Lab/Amazon-Reviews-2023 "
            "tidak memuat kolom usia pembeli. Segmentasi ML pada dashboard ini berfokus pada "
            "portofolio produk B2B nyata, sedangkan data demografi rentang usia konsumen Indonesia "
            "dihimpun secara jujur melalui survei primer di halaman /kuesioner."
        ),
    }, labels


def write_bab4_markdown(
    preproc: dict,
    reg_rep: dict,
    clf_rep: dict,
    ts_rep: dict,
    seg_rep: dict,
) -> None:
    lines = [
        "# Evaluasi Model Machine Learning (Zero Target Leakage) — LookU B2B Fashion",
        "",
        f"**Tanggal Generasi:** `{datetime.now(timezone.utc).isoformat()}`  ",
        "**Dataset Publik Terverifikasi (Sumber Tunggal):** `McAuley-Lab/Amazon-Reviews-2023` — Kategori **`Clothing_Shoes_and_Jewelry`** (Hou et al., 2024, *arXiv:2403.03952*, McAuley Lab, University of California San Diego).  ",
        f"**Ringkasan CRISP-DM Preprocessing:** `{preproc['products']['rawRows']:,}` produk mentah → **`{preproc['products']['cleanRows']:,}` SKU bersih** (`{preproc['products']['uniqueBrands']:,}` brand) · `{preproc['reviews']['rawRows']:,}` ulasan mentah → **`{preproc['reviews']['cleanRows']:,}` transaksi `verified_purchase`** (`{preproc['reviews']['fullMonthsCount']}` bulan penuh `{preproc['reviews']['dateRange']['start']}` s.d. `{preproc['reviews']['dateRange']['end']}`).",
        "",
        "---",
        "",
        "## 1. Komparasi 3 Model Regresi Prediksi Permintaan SKU (`log1p(rating_number)`)",
        "",
        f"Split data: **`{reg_rep['trainSize']:,}` latih (80%) / `{reg_rep['testSize']:,}` uji (20%)** + **5-Fold Cross-Validation**.  ",
        "Seluruh fitur input `X` murni berupa atribut katalog & usia tayang (tanpa `rating_number` atau turunan target di `X` — **0% target leakage**).",
        "",
        "| Model Regresi | Test `R²` | 5-Fold CV `R²` | MAE (log) | RMSE (log) | MAPE (log %) | Median Abs Error (Ulasan) |",
        "| :--- | :---: | :---: | :---: | :---: | :---: | :---: |",
    ]
    for m in reg_rep["modelComparison"]:
        lines.append(
            f"| **{m['model']}** | `{m['r2']}` | `{m['cvR2Mean']} ± {m['cvR2Std']}` | `{m['mae']}` | `{m['rmse']}` | `{m['mapePct']}%` | `{m['medianAbsErrorReviews']}` |"
        )

    lines += [
        "",
        f"**Model Terbaik:** `{reg_rep['bestModel']}` · **Elastisitas Harga Empiris (Ridge `β`):** `{reg_rep['logPriceElasticityBeta']}`",
        "",
        "### Peringkat Variabel Pengaruh Permintaan (Feature Importance)",
        "| Peringkat | Variabel Katalog / Produk | Bobot Pengaruh (%) |",
        "| :---: | :--- | :---: |",
    ]
    for i, d in enumerate(reg_rep["purchaseDrivers"][:10], start=1):
        lines.append(f"| {i} | {d['variable']} | **{d['importancePct']}%** |")

    lines += [
        "",
        "---",
        "",
        "## 2. Komparasi 3 Model Klasifikasi *High-Demand SKU* (Top 25% per Kohort Tahun Rilis)",
        "",
        f"Proporsi kelas positif (*High-Demand*): **`{clf_rep['positiveClassSharePct']}%`** (Stratified 80/20 Split + 5-Fold Stratified CV, tanpa kolom usia produk di `X`).",
        "",
        "| Model Klasifikasi | Test ROC-AUC | 5-Fold CV AUC | Accuracy | Precision | Recall | F1-Score |",
        "| :--- | :---: | :---: | :---: | :---: | :---: | :---: |",
    ]
    for m in clf_rep["modelComparison"]:
        lines.append(
            f"| **{m['model']}** | `{m['rocAuc']}` | `{m['cvAucMean']} ± {m['cvAucStd']}` | `{m['accuracyPct']}%` | `{m['precisionPct']}%` | `{m['recallPct']}%` | `{m['f1Score']}` |"
        )

    lines += [
        "",
        f"**Model Klasifikasi Terbaik:** `{clf_rep['bestModel']}`",
        "",
        "---",
        "",
        f"## 3. Komparasi 3 Model Time-Series Forecasting (Hold-Out `{ts_rep['holdoutMonthsCount']}` Bulan Terakhir: `2022-09` s.d. `2023-02`)",
        "",
        f"Data latih temporal: **`{ts_rep['trainMonthsCount']}` bulan** (`2020-01`–`2022-08`) · Data uji hold-out: **`{ts_rep['holdoutMonthsCount']}` bulan** (`2022-09`–`2023-02`).",
        "",
        "| Metode Forecasting | MAE (Transaksi/Bln) | RMSE (Transaksi/Bln) | MAPE (%) |",
        "| :--- | :---: | :---: | :---: |",
    ]
    for m in ts_rep["modelComparison"]:
        lines.append(f"| **{m['model']}** | `{m['mae']}` | `{m['rmse']}` | `{m['mapePct']}%` |")

    lines += [
        "",
        f"**Metode Forecasting Terbaik:** `{ts_rep['bestMethod']}`",
        "",
        "---",
        "",
        f"## 4. Segmentasi Portofolio Produk B2B (K-Means `k = 4`, Silhouette Score = `{seg_rep['silhouetteScore']}`)",
        "",
        "| Segmen Portofolio B2B | Jumlah SKU | Porsi (%) | Median Harga (USD) | Median Ulasan | Rata Rating | Top Sub-Kategori |",
        "| :--- | :---: | :---: | :---: | :---: | :---: | :--- |",
    ]
    for s in seg_rep["segments"]:
        lines.append(
            f"| **{s['segmentName']}** | `{s['skuCount']:,}` | `{s['sharePct']}%` | `{s['medianPriceUsd']}` | `{s['medianReviews']}` | `{s['avgRating']}` | {', '.join(s['topSubgroups'][:2])} |"
        )

    lines += [
        "",
        f"> **Catatan Privasi & Metodologi:** {seg_rep['privacyNote']}",
    ]

    OUT_MD.write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    preproc = json.loads(PREPROC_REPORT.read_text(encoding="utf-8"))
    prod_df = engineer_ml_features(pd.read_csv(CLEAN_PRODUCTS, low_memory=False))
    rev_df = pd.read_csv(CLEAN_REVIEWS, low_memory=False)

    reg_rep, pred_log_all, inf_params = train_demand_regression(prod_df)
    clf_rep, prob_hd_all = train_high_demand_classifier(prod_df)
    ts_rep = train_timeseries_forecasting(rev_df, prod_df)
    seg_rep, cluster_labels = train_portfolio_segmentation(prod_df)

    # Save genuine per-SKU ML predictions for unified catalog builder
    cluster_name_by_id = {s["clusterId"]: s["segmentName"] for s in seg_rep["segments"]}
    sku_preds = pd.DataFrame({
        "parent_asin": prod_df["parent_asin"],
        "ml_predicted_log_demand": np.round(pred_log_all, 4),
        "ml_predicted_reviews": np.round(np.expm1(pred_log_all), 1),
        "ml_high_demand_prob": np.round(prob_hd_all, 4),
        "ml_cluster_id": cluster_labels,
        "ml_segment_name": [cluster_name_by_id[int(c)] for c in cluster_labels],
    })
    sku_preds.to_csv(OUT_SKU_PREDS, index=False, encoding="utf-8")

    # Top brands in clean 8,156 catalog (genuine data)
    top_brands = []
    for brand, grp in prod_df.groupby("store"):
        if len(grp) < 8:
            continue
        top_brands.append({
            "brand": str(brand),
            "skuCount": int(len(grp)),
            "medianPriceUsd": round(float(grp["price_usd"].median()), 2),
            "medianReviews": int(grp["rating_number"].median()),
            "avgRating": round(float(grp["average_rating"].mean()), 2),
            "highDemandSharePct": round(float(grp["cohort_high_demand"].mean() * 100.0), 1),
        })
    top_brands.sort(key=lambda x: x["skuCount"], reverse=True)

    full_report = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "dataSources": {
            "primaryDataset": "McAuley-Lab/Amazon-Reviews-2023 (Clothing_Shoes_and_Jewelry)",
            "citation": "Hou et al. (2024), Bridging Language and Items for Retrieval and Recommendation, arXiv:2403.03952 — UC San Diego",
            "url": "https://huggingface.co/datasets/McAuley-Lab/Amazon-Reviews-2023",
            "rawProductsCount": preproc["products"]["rawRows"],
            "cleanProductsCount": preproc["products"]["cleanRows"],
            "rawReviewsCount": preproc["reviews"]["rawRows"],
            "cleanReviewsCount": preproc["reviews"]["cleanRows"],
            "uniqueBrands": preproc["products"]["uniqueBrands"],
        },
        "preprocessingFunnel": {
            "products": preproc["products"]["funnel"],
            "reviews": preproc["reviews"]["funnel"],
            "rawMissingCounts": preproc["products"]["rawMissingCounts"],
        },
        "demandRegression": reg_rep,
        "highDemandClassification": clf_rep,
        "timeSeriesForecast": ts_rep,
        "portfolioSegmentation": seg_rep,
        "topBrands": top_brands[:15],
        "inferenceModel": inf_params,
    }

    OUT_JSON.write_text(json.dumps(full_report, indent=2, ensure_ascii=False), encoding="utf-8")
    write_bab4_markdown(preproc, reg_rep, clf_rep, ts_rep, seg_rep)

    print(json.dumps({
        "regression": reg_rep["modelComparison"],
        "drivers_top6": reg_rep["purchaseDrivers"][:6],
        "logPriceElasticityBeta": reg_rep["logPriceElasticityBeta"],
        "classification": clf_rep["modelComparison"],
        "timeseries": ts_rep["modelComparison"],
        "silhouette": seg_rep["silhouetteScore"],
        "segments": [{k: s[k] for k in ["segmentName", "skuCount", "medianPriceUsd", "medianReviews", "avgRating"]} for s in seg_rep["segments"]],
    }, indent=2, ensure_ascii=False))
