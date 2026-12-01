"""
LookU B2B Fashion E-Commerce Intelligence — ML Training & Evaluation Pipeline
===========================================================================
Trains and evaluates real scikit-learn models on two verified public fashion datasets
combined with LookU's 913 real Indonesian brand SKUs:
  1. data/raw/ecommerce_sales_34500.csv (6,254 dated Fashion orders, 2023–2025)
  2. data/raw/fashion_shopping_trends.csv (3,900 garment-level buyer records with Age, Gender, 25 items)
  3. data/rag-catalog.json (913 verified Indonesian fashion packshot SKUs across 17 brands)

Outputs:
  - data/b2b-sales-analytics.json   (served live by /api/b2b/analytics & /api/b2b/predict)
  - data/B2B_SALES_PREDICTION_BAB4.md (academic evaluation summary for Bab 4)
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
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.metrics import (
    mean_absolute_error,
    mean_absolute_percentage_error,
    mean_squared_error,
    r2_score,
    silhouette_score,
)
from sklearn.model_selection import KFold, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

ROOT = Path(__file__).resolve().parents[1]
RAW_ECOM = ROOT / "data" / "raw" / "ecommerce_sales_34500.csv"
RAW_TRENDS = ROOT / "data" / "raw" / "fashion_shopping_trends.csv"
CATALOG_PATH = ROOT / "data" / "rag-catalog.json"
OUT_JSON = ROOT / "data" / "b2b-sales-analytics.json"
OUT_MD = ROOT / "data" / "B2B_SALES_PREDICTION_BAB4.md"

AGE_BINS = [17, 24, 34, 44, 54, 80]
AGE_LABELS = ["18-24", "25-34", "35-44", "45-54", "55+"]
AGE_DESCRIPTIONS = {
    "18-24": "Gen-Z & Mahasiswa",
    "25-34": "Milenial Muda & Early Career",
    "35-44": "Profesional & Keluarga Muda",
    "45-54": "Dewasa Mapan",
    "55+": "Senior & Classic Shopper",
}

# Map 25 garment items in fashion_shopping_trends.csv -> LookU 5 main categories
ITEM_TO_LOOKU_CAT = {
    "Blouse": "atasan",
    "Shirt": "atasan",
    "T-shirt": "atasan",
    "Dress": "atasan",
    "Pants": "bawahan",
    "Jeans": "bawahan",
    "Skirt": "bawahan",
    "Shorts": "bawahan",
    "Jacket": "outer_hijab",
    "Coat": "outer_hijab",
    "Sweater": "outer_hijab",
    "Hoodie": "outer_hijab",
    "Scarf": "outer_hijab",
    "Sneakers": "sepatu",
    "Boots": "sepatu",
    "Sandals": "sepatu",
    "Shoes": "sepatu",
    "Handbag": "aksesoris",
    "Backpack": "aksesoris",
    "Jewelry": "aksesoris",
    "Sunglasses": "aksesoris",
    "Belt": "aksesoris",
    "Hat": "aksesoris",
    "Gloves": "aksesoris",
    "Socks": "aksesoris",
}

# Map 25 garment items -> LookU Indonesian B2B sub-product groups (e.g. Kemeja, T-Shirt, Celana, etc.)
ITEM_TO_SUBGROUP = {
    "Shirt": "Kemeja & Polo",
    "T-shirt": "T-Shirt / Kaos",
    "Blouse": "Blouse & Tunik",
    "Dress": "Dress & Gamis",
    "Pants": "Celana Panjang & Chino",
    "Shorts": "Celana Panjang & Chino",
    "Jeans": "Celana Jeans & Denim",
    "Skirt": "Rok & Kulot",
    "Jacket": "Jaket & Outer",
    "Coat": "Jaket & Outer",
    "Sweater": "Knitwear & Hoodie",
    "Hoodie": "Knitwear & Hoodie",
    "Scarf": "Hijab & Scarf",
    "Sneakers": "Sneakers & Kasual",
    "Sandals": "Sandal & Flats",
    "Shoes": "Sepatu Formal & Loafers",
    "Boots": "Sepatu Formal & Loafers",
    "Handbag": "Tas & Ransel",
    "Backpack": "Tas & Ransel",
    "Jewelry": "Aksesoris Pelengkap",
    "Sunglasses": "Aksesoris Pelengkap",
    "Belt": "Aksesoris Pelengkap",
    "Hat": "Aksesoris Pelengkap",
    "Gloves": "Aksesoris Pelengkap",
    "Socks": "Aksesoris Pelengkap",
}

LOOKU_SUBCAT_TO_SUBGROUP = {
    "shirt": "Kemeja & Polo",
    "polo": "Kemeja & Polo",
    "koko_batik": "Kemeja & Polo",
    "tshirt": "T-Shirt / Kaos",
    "blouse": "Blouse & Tunik",
    "tunic": "Blouse & Tunik",
    "dress": "Dress & Gamis",
    "trousers": "Celana Panjang & Chino",
    "chino": "Celana Panjang & Chino",
    "cargo": "Celana Panjang & Chino",
    "jeans": "Celana Jeans & Denim",
    "skirt": "Rok & Kulot",
    "culotte": "Rok & Kulot",
    "outer": "Jaket & Outer",
    "blazer": "Jaket & Outer",
    "casual_jacket": "Jaket & Outer",
    "knit_outer": "Knitwear & Hoodie",
    "hijab": "Hijab & Scarf",
    "sneakers": "Sneakers & Kasual",
    "sandals": "Sandal & Flats",
    "flats_mules": "Sandal & Flats",
    "formal_shoes": "Sepatu Formal & Loafers",
    "loafers": "Sepatu Formal & Loafers",
    "heels": "Sepatu Formal & Loafers",
    "boots": "Sepatu Formal & Loafers",
    "bag": "Tas & Ransel",
}

CAT_LABELS_ID = {
    "atasan": "Atasan (Kemeja, T-Shirt, Blouse)",
    "bawahan": "Bawahan (Celana, Jeans, Rok)",
    "outer_hijab": "Outer & Hijab (Jaket, Knit, Scarf)",
    "sepatu": "Sepatu & Footwear",
    "aksesoris": "Tas & Aksesoris",
}

FREQ_ANNUAL_MAP = {
    "Weekly": 52,
    "Bi-Weekly": 26,
    "Fortnightly": 26,
    "Monthly": 12,
    "Quarterly": 4,
    "Every 3 Months": 4,
    "Annually": 1,
}

SEASON_TO_ID_MOMENT = {
    "Spring": "Normal / Awal Tahun",
    "Summer": "Back-to-Campus & Liburan",
    "Fall": "Lebaran / Festive Peak",
    "Winter": "Harbolnas & Akhir Tahun",
}


def clean_feature_label(raw_name: str) -> str:
    """Human-readable Indonesian feature name for purchase-driver chart."""
    mapping = {
        "num__price": "Harga Produk (Price)",
        "num__quantity": "Kuantitas per Order (Qty)",
        "num__discount": "Persentase Diskon / Promo",
        "num__shipping_cost": "Biaya Pengiriman (Ongkir)",
        "num__customer_age": "Usia Pembeli (Age)",
        "num__delivery_time_days": "Durasi Pengiriman (Hari)",
        "num__month_num": "Faktor Musiman / Bulan",
        "num__is_weekend": "Hari Belanja (Akhir Pekan)",
    }
    if raw_name in mapping:
        return mapping[raw_name]
    if raw_name.startswith("cat__payment_method_"):
        return f"Metode Bayar: {raw_name.split('cat__payment_method_')[1]}"
    if raw_name.startswith("cat__region_"):
        return f"Wilayah Pembeli: {raw_name.split('cat__region_')[1]}"
    if raw_name.startswith("cat__customer_gender_"):
        return f"Gender Pembeli: {raw_name.split('cat__customer_gender_')[1]}"
    return raw_name


def train_revenue_and_driver_models(ecom_fashion: pd.DataFrame) -> dict[str, Any]:
    """
    Model 1: Compare Ridge vs Random Forest vs Gradient Boosting on 6,254 dated Fashion orders
    predicting order transaction value (`total_amount`) and extracting purchase-driver importances.
    """
    df = ecom_fashion.copy()
    df["order_date"] = pd.to_datetime(df["order_date"])
    df["month_num"] = df["order_date"].dt.month
    df["is_weekend"] = (df["order_date"].dt.dayofweek >= 5).astype(int)

    # Exclude shipping_cost to avoid any downstream post-order leakage
    num_cols = ["price", "quantity", "discount", "customer_age", "delivery_time_days", "month_num", "is_weekend"]
    cat_cols = ["customer_gender", "payment_method", "region"]

    X = df[num_cols + cat_cols]
    y = df["total_amount"].astype(float)

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.20, random_state=42)

    pre = ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), num_cols),
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), cat_cols),
        ]
    )

    models = {
        "Ridge Regression": Ridge(alpha=1.0),
        "Random Forest Regressor": RandomForestRegressor(n_estimators=180, max_depth=14, min_samples_leaf=2, random_state=42, n_jobs=-1),
        "Gradient Boosting Regressor": GradientBoostingRegressor(n_estimators=200, learning_rate=0.06, max_depth=5, random_state=42),
    }

    kf = KFold(n_splits=5, shuffle=True, random_state=42)
    comparison = []
    fitted_pipes: dict[str, Pipeline] = {}

    for name, est in models.items():
        pipe = Pipeline([("pre", pre), ("model", est)])
        pipe.fit(X_train, y_train)
        preds = pipe.predict(X_test)
        cv_r2 = cross_val_score(pipe, X_train, y_train, cv=kf, scoring="r2", n_jobs=-1)

        r2 = float(r2_score(y_test, preds))
        mae = float(mean_absolute_error(y_test, preds))
        rmse = float(math.sqrt(mean_squared_error(y_test, preds)))
        mape = float(mean_absolute_percentage_error(y_test, preds) * 100.0)

        comparison.append({
            "model": name,
            "r2": round(r2, 4),
            "cvR2Mean": round(float(cv_r2.mean()), 4),
            "cvR2Std": round(float(cv_r2.std()), 4),
            "mae": round(mae, 2),
            "rmse": round(rmse, 2),
            "mapePct": round(mape, 2),
        })
        fitted_pipes[name] = pipe

    comparison.sort(key=lambda x: x["r2"], reverse=True)
    best_name = comparison[0]["model"]
    best_pipe = fitted_pipes[best_name]

    # Extract grouped feature importances from best tree model (fallback to Gradient Boosting)
    tree_pipe = fitted_pipes.get("Gradient Boosting Regressor") or best_pipe
    feature_names = list(tree_pipe.named_steps["pre"].get_feature_names_out())
    raw_imp = tree_pipe.named_steps["model"].feature_importances_

    grouped: dict[str, float] = {}
    for fname, val in zip(feature_names, raw_imp):
        if fname.startswith("cat__payment_method_"):
            gkey = "Metode Pembayaran"
        elif fname.startswith("cat__region_"):
            gkey = "Wilayah Pembeli"
        elif fname.startswith("cat__customer_gender_"):
            gkey = "Gender Pembeli"
        else:
            gkey = clean_feature_label(fname)
        grouped[gkey] = grouped.get(gkey, 0.0) + float(val)

    total_imp = sum(grouped.values()) or 1.0
    drivers = [
        {
            "variable": k,
            "importancePct": round((v / total_imp) * 100.0, 2),
        }
        for k, v in sorted(grouped.items(), key=lambda kv: kv[1], reverse=True)
    ]

    # Discount elasticity table from real Fashion orders
    disc_rows = []
    for disc_val, grp in df.groupby("discount"):
        disc_rows.append({
            "discountPct": int(round(float(disc_val) * 100)),
            "orders": int(len(grp)),
            "avgQuantity": round(float(grp["quantity"].mean()), 2),
            "avgOrderValueUsd": round(float(grp["total_amount"].mean()), 2),
            "avgMarginUsd": round(float(grp["profit_margin"].mean()), 2),
            "returnRatePct": round(float((grp["returned"] == "Yes").mean() * 100.0), 2),
        })

    # Payment & Region breakdown
    payment_dist = [
        {"method": str(k), "orders": int(v), "sharePct": round(v / len(df) * 100.0, 1)}
        for k, v in df["payment_method"].value_counts().items()
    ]
    region_dist = [
        {"region": str(k), "orders": int(v), "sharePct": round(v / len(df) * 100.0, 1)}
        for k, v in df["region"].value_counts().items()
    ]

    return {
        "datasetName": "E-Commerce Fashion Sales Dataset (2023–2025)",
        "totalOrders": int(len(df)),
        "trainSize": int(len(X_train)),
        "testSize": int(len(X_test)),
        "bestModel": best_name,
        "modelComparison": comparison,
        "purchaseDrivers": drivers,
        "discountElasticity": disc_rows,
        "returnRatePct": round(float((df["returned"] == "Yes").mean() * 100.0), 2),
        "avgProfitMarginPct": round(float((df["profit_margin"].sum() / df["total_amount"].sum()) * 100.0), 2),
        "paymentDistribution": payment_dist,
        "regionDistribution": region_dist,
    }


def train_timeseries_forecasting(
    ecom_fashion: pd.DataFrame,
    trends_df: pd.DataFrame,
) -> dict[str, Any]:
    """
    Model 2: Monthly Time-Series Demand Forecasting on 23 complete months (2023-10 to 2025-08)
    comparing 3 real forecasting methods on a 4-month hold-out window (2025-05 to 2025-08),
    then projecting +3 months forward across overall Fashion and all 5 LookU categories.
    """
    df = ecom_fashion.copy()
    df["order_date"] = pd.to_datetime(df["order_date"])
    df["month"] = df["order_date"].dt.to_period("M").astype(str)

    monthly = (
        df.groupby("month")
        .agg(orders=("order_id", "count"), units=("quantity", "sum"), revenue=("total_amount", "sum"))
        .reset_index()
        .sort_values("month")
    )
    # Keep only complete calendar months (exclude partial boundary months 2023-09 and 2025-09)
    full_months = monthly[(monthly["month"] >= "2023-10") & (monthly["month"] <= "2025-08")].reset_index(drop=True)
    y_all = full_months["units"].astype(float).values
    n = len(y_all)
    holdout = 4
    train_y = y_all[:-holdout]
    test_y = y_all[-holdout:]

    # Method A: 3-Month Moving Average (recursive)
    ma_preds = []
    hist_ma = list(train_y)
    for _ in range(holdout):
        p = float(np.mean(hist_ma[-3:]))
        ma_preds.append(p)
        hist_ma.append(p)

    # Method B: Double Exponential Smoothing (Holt Linear Trend, grid-tuned on train)
    best_holt_err = float("inf")
    best_ab = (0.3, 0.1)
    for alpha in [0.15, 0.25, 0.35, 0.5]:
        for beta in [0.05, 0.1, 0.2]:
            level = train_y[0]
            trend = train_y[1] - train_y[0]
            errs = []
            for t in range(1, len(train_y)):
                pred_t = level + trend
                errs.append(abs(train_y[t] - pred_t))
                prev_level = level
                level = alpha * train_y[t] + (1 - alpha) * (level + trend)
                trend = beta * (level - prev_level) + (1 - beta) * trend
            mae_tr = float(np.mean(errs))
            if mae_tr < best_holt_err:
                best_holt_err = mae_tr
                best_ab = (alpha, beta)

    def holt_forecast(series: np.ndarray, steps: int, alpha: float, beta: float) -> list[float]:
        level = float(series[0])
        trend = float(series[1] - series[0])
        for t in range(1, len(series)):
            prev_level = level
            level = alpha * float(series[t]) + (1 - alpha) * (level + trend)
            trend = beta * (level - prev_level) + (1 - beta) * trend
        # Mild damping (phi=0.85) prevents unrealistic explosion
        phi = 0.85
        preds = []
        damped = 0.0
        for h in range(1, steps + 1):
            damped += phi ** h
            preds.append(max(0.0, level + damped * trend))
        return preds

    holt_preds = holt_forecast(train_y, holdout, best_ab[0], best_ab[1])

    # Method C: Seasonal Lag Ridge Regression (lag1, lag2, lag3, sin_m, cos_m, trend_idx)
    def build_lag_features(series: np.ndarray, months_str: list[str]):
        X_rows, y_rows = [], []
        for i in range(3, len(series)):
            m = int(months_str[i].split("-")[1])
            X_rows.append([
                series[i - 1],
                series[i - 2],
                series[i - 3],
                float(np.mean(series[i - 3 : i])),
                math.sin(2 * math.pi * m / 12.0),
                math.cos(2 * math.pi * m / 12.0),
                float(i),
            ])
            y_rows.append(series[i])
        return np.array(X_rows), np.array(y_rows)

    months_list = full_months["month"].tolist()
    X_tr, y_tr = build_lag_features(train_y, months_list[:-holdout])
    ridge_ts = Pipeline([("sc", StandardScaler()), ("rg", Ridge(alpha=5.0))])
    ridge_ts.fit(X_tr, y_tr)

    ridge_preds = []
    hist_rg = list(train_y)
    for step_idx in range(holdout):
        m_str = months_list[len(train_y) + step_idx]
        m = int(m_str.split("-")[1])
        i = len(hist_rg)
        feat = np.array([[
            hist_rg[-1],
            hist_rg[-2],
            hist_rg[-3],
            float(np.mean(hist_rg[-3:])),
            math.sin(2 * math.pi * m / 12.0),
            math.cos(2 * math.pi * m / 12.0),
            float(i),
        ]])
        p = float(ridge_ts.predict(feat)[0])
        ridge_preds.append(p)
        hist_rg.append(p)

    def eval_ts(name: str, preds: list[float]) -> dict[str, Any]:
        arr = np.array(preds)
        return {
            "model": name,
            "mae": round(float(mean_absolute_error(test_y, arr)), 2),
            "rmse": round(float(math.sqrt(mean_squared_error(test_y, arr))), 2),
            "mapePct": round(float(mean_absolute_percentage_error(test_y, arr) * 100.0), 2),
        }

    ts_comparison = sorted(
        [
            eval_ts("3-Month Moving Average", ma_preds),
            eval_ts("Holt Damped Exponential Smoothing", holt_preds),
            eval_ts("Seasonal Lag Ridge Forecaster", ridge_preds),
        ],
        key=lambda x: x["mapePct"],
    )
    best_ts = ts_comparison[0]["model"]

    # Refit best method on all 23 full months to project next 3 months (2025-09, 2025-10, 2025-11 -> labeled +30h, +60h, +90h)
    X_full, y_full = build_lag_features(y_all, months_list)
    ridge_ts_full = Pipeline([("sc", StandardScaler()), ("rg", Ridge(alpha=5.0))])
    ridge_ts_full.fit(X_full, y_full)

    resid_std = float(np.std(test_y - np.array(holt_preds if "Holt" in best_ts else ridge_preds if "Ridge" in best_ts else ma_preds)))
    future_labels = ["2025-09", "2025-10", "2025-11"]
    future_horizon_labels = ["Bulan +1 (30 Hari)", "Bulan +2 (60 Hari)", "Bulan +3 (90 Hari)"]

    if "Holt" in best_ts:
        future_units = holt_forecast(y_all, 3, best_ab[0], best_ab[1])
    elif "Moving Average" in best_ts:
        hist_f = list(y_all)
        future_units = []
        for _ in range(3):
            p = float(np.mean(hist_f[-3:]))
            future_units.append(p)
            hist_f.append(p)
    else:
        hist_f = list(y_all)
        future_units = []
        for m_str in future_labels:
            m = int(m_str.split("-")[1])
            feat = np.array([[
                hist_f[-1], hist_f[-2], hist_f[-3], float(np.mean(hist_f[-3:])),
                math.sin(2 * math.pi * m / 12.0), math.cos(2 * math.pi * m / 12.0), float(len(hist_f))
            ]])
            p = float(ridge_ts_full.predict(feat)[0])
            future_units.append(p)
            hist_f.append(p)

    # Category shares & seasonal dynamics derived empirically from fashion_shopping_trends.csv (3,900 rows)
    tdf = trends_df.copy()
    tdf["looku_cat"] = tdf["Item Purchased"].map(ITEM_TO_LOOKU_CAT)
    cat_shares = (tdf["looku_cat"].value_counts(normalize=True)).to_dict()

    # Seasonal share per LookU category across 4 seasons
    month_to_season = {
        1: "Winter", 2: "Winter", 3: "Spring", 4: "Spring", 5: "Spring",
        6: "Summer", 7: "Summer", 8: "Summer", 9: "Fall", 10: "Fall", 11: "Fall", 12: "Winter",
    }
    season_cat_lift: dict[str, dict[str, float]] = {}
    for season in ["Spring", "Summer", "Fall", "Winter"]:
        sub = tdf[tdf["Season"] == season]
        sub_share = sub["looku_cat"].value_counts(normalize=True).to_dict()
        season_cat_lift[season] = {
            c: (sub_share.get(c, cat_shares.get(c, 0.2)) / (cat_shares.get(c, 0.2) or 0.2))
            for c in CAT_LABELS_ID
        }

    # Build monthly series (last 12 complete actual months + 3 forecast months)
    recent_actual = full_months.tail(12)
    monthly_series = []
    for _, row in recent_actual.iterrows():
        m_num = int(row["month"].split("-")[1])
        seas = month_to_season[m_num]
        u = float(row["units"])
        by_cat = {
            c: int(round(u * cat_shares.get(c, 0.2) * season_cat_lift[seas][c]))
            for c in CAT_LABELS_ID
        }
        monthly_series.append({
            "month": row["month"],
            "label": row["month"],
            "isForecast": False,
            "totalUnits": int(round(u)),
            "lowerBound": int(round(u)),
            "upperBound": int(round(u)),
            "byCategory": by_cat,
        })

    for idx, (m_str, h_lbl, f_u) in enumerate(zip(future_labels, future_horizon_labels, future_units)):
        m_num = int(m_str.split("-")[1])
        seas = month_to_season[m_num]
        ci = 1.28 * resid_std * math.sqrt(idx + 1)
        by_cat = {
            c: int(round(f_u * cat_shares.get(c, 0.2) * season_cat_lift[seas][c]))
            for c in CAT_LABELS_ID
        }
        monthly_series.append({
            "month": m_str,
            "label": h_lbl,
            "isForecast": True,
            "totalUnits": int(round(f_u)),
            "lowerBound": max(0, int(round(f_u - ci))),
            "upperBound": int(round(f_u + ci)),
            "byCategory": by_cat,
        })

    # Category 90-day growth comparison (next 3 forecast months vs previous 3 actual months)
    prev3 = monthly_series[-6:-3]
    next3 = monthly_series[-3:]
    category_forecasts = []
    for c, label in CAT_LABELS_ID.items():
        prev_sum = sum(x["byCategory"][c] for x in prev3)
        next_sum = sum(x["byCategory"][c] for x in next3)
        growth = ((next_sum - prev_sum) / prev_sum * 100.0) if prev_sum > 0 else 0.0
        category_forecasts.append({
            "category": c,
            "label": label,
            "sharePct": round(cat_shares.get(c, 0.2) * 100.0, 1),
            "prev90dUnits": int(prev_sum),
            "forecast90dUnits": int(next_sum),
            "growthPct": round(growth, 1),
            "trendStatus": "Naik" if growth >= 2.0 else "Turun" if growth <= -2.0 else "Stabil",
        })
    category_forecasts.sort(key=lambda x: x["forecast90dUnits"], reverse=True)

    return {
        "trainingMonths": int(len(train_y)),
        "holdoutMonths": holdout,
        "bestModel": best_ts,
        "modelComparison": ts_comparison,
        "monthlySeries": monthly_series,
        "categoryForecasts": category_forecasts,
        "seasonCategoryLift": {
            SEASON_TO_ID_MOMENT[s]: {c: round(v, 3) for c, v in m.items()}
            for s, m in season_cat_lift.items()
        },
    }


def train_demographic_and_segmentation(
    trends_df: pd.DataFrame,
    ecom_fashion: pd.DataFrame,
) -> dict[str, Any]:
    """
    Model 3: Age x Category x Sub-Group x Gender demographic matrix + K-Means (k=4) Buyer Segmentation.
    """
    df = trends_df.copy()
    df["age_group"] = pd.cut(df["Age"], bins=AGE_BINS, labels=AGE_LABELS)
    df["looku_cat"] = df["Item Purchased"].map(ITEM_TO_LOOKU_CAT)
    df["subgroup"] = df["Item Purchased"].map(ITEM_TO_SUBGROUP)
    df["annual_freq"] = df["Frequency of Purchases"].map(FREQ_ANNUAL_MAP)
    df["annual_spend_usd"] = df["Purchase Amount (USD)"] * df["annual_freq"]
    df["discount_flag"] = (df["Discount Applied"] == "Yes").astype(int)

    # 1. Age x LookU 5 Categories matrix
    ct_cat = pd.crosstab(df["age_group"], df["looku_cat"])
    age_category_matrix = []
    for ag in AGE_LABELS:
        row_total = int(ct_cat.loc[ag].sum())
        sub_df = df[df["age_group"] == ag]
        garment_sub = sub_df[sub_df["subgroup"] != "Aksesoris Pelengkap"]
        top_subgroups = [
            {"name": str(k), "count": int(v), "sharePct": round(v / len(garment_sub) * 100.0, 1)}
            for k, v in garment_sub["subgroup"].value_counts().head(3).items()
        ]
        top_colors = [str(k) for k in sub_df["Color"].value_counts().head(3).index.tolist()]
        top_sizes = [str(k) for k in sub_df["Size"].value_counts().head(2).index.tolist()]
        cats_obj = {}
        for c in CAT_LABELS_ID:
            cnt = int(ct_cat.loc[ag, c]) if c in ct_cat.columns else 0
            cats_obj[c] = {
                "count": cnt,
                "sharePct": round((cnt / row_total * 100.0) if row_total > 0 else 0.0, 1),
            }
        age_category_matrix.append({
            "ageGroup": ag,
            "personaLabel": AGE_DESCRIPTIONS[ag],
            "totalBuyers": row_total,
            "overallSharePct": round(row_total / len(df) * 100.0, 1),
            "avgSpendUsd": round(float(sub_df["Purchase Amount (USD)"].mean()), 2),
            "avgAnnualOrders": round(float(sub_df["annual_freq"].mean()), 1),
            "discountAdoptionPct": round(float(sub_df["discount_flag"].mean() * 100.0), 1),
            "categories": cats_obj,
            "topProducts": top_subgroups,
            "topColors": top_colors,
            "topSizes": top_sizes,
        })

    # 2. Sub-group demographic profile (e.g., Kemeja & Polo vs T-Shirt vs Celana Panjang vs Hijab & Scarf)
    subgroup_profiles: dict[str, Any] = {}
    for sg, grp in df.groupby("subgroup"):
        sg_total = len(grp)
        age_dist = {}
        for ag in AGE_LABELS:
            cnt = int((grp["age_group"] == ag).sum())
            age_dist[ag] = round(cnt / sg_total * 100.0, 1)
        dominant_age = max(age_dist.items(), key=lambda kv: kv[1])[0]
        gender_dist = {
            "pria": round(float((grp["Gender"] == "Male").mean() * 100.0), 1),
            "wanita": round(float((grp["Gender"] == "Female").mean() * 100.0), 1),
        }
        season_lift = {}
        for s_en, s_id in SEASON_TO_ID_MOMENT.items():
            s_share = float((grp["Season"] == s_en).mean())
            season_lift[s_id] = round(s_share / 0.25, 3)
        top_season = max(season_lift.items(), key=lambda kv: kv[1])[0]
        subgroup_profiles[str(sg)] = {
            "subgroup": str(sg),
            "lookuCategory": str(grp["looku_cat"].mode().iloc[0]),
            "sampleTransactions": int(sg_total),
            "demandSharePct": round(sg_total / len(df) * 100.0, 1),
            "avgRating": round(float(grp["Review Rating"].mean()), 2),
            "avgOrderValueUsd": round(float(grp["Purchase Amount (USD)"].mean()), 2),
            "discountUsagePct": round(float(grp["discount_flag"].mean() * 100.0), 1),
            "dominantAgeGroup": dominant_age,
            "ageDistributionPct": age_dist,
            "genderDistributionPct": gender_dist,
            "seasonMultipliers": season_lift,
            "peakSeason": top_season,
            "topColors": [str(k) for k in grp["Color"].value_counts().head(4).index.tolist()],
            "topSizes": [
                {"size": str(k), "sharePct": round(v / sg_total * 100.0, 1)}
                for k, v in grp["Size"].value_counts().items()
            ],
        }

    # 3. K-Means Buyer Segmentation (k=4) on clean demographic + annual velocity attributes
    km_features = ["Age", "annual_freq", "annual_spend_usd"]
    X_km = StandardScaler().fit_transform(df[km_features])
    km = KMeans(n_clusters=4, random_state=42, n_init=25)
    df["cluster"] = km.fit_predict(X_km)
    sil = float(silhouette_score(X_km, df["cluster"]))

    # Rank clusters deterministically so every segment gets a distinct, meaningful B2B persona name
    raw_clusters = []
    for cid, grp in df.groupby("cluster"):
        raw_clusters.append({
            "cid": int(cid),
            "grp": grp,
            "mean_age": float(grp["Age"].mean()),
            "mean_freq": float(grp["annual_freq"].mean()),
            "mean_spend_annual": float(grp["annual_spend_usd"].mean()),
            "mean_prev": float(grp["Previous Purchases"].mean()),
            "mean_spend": float(grp["Purchase Amount (USD)"].mean()),
        })

    # Assign unique semantic personas cleanly
    used_names: set[str] = set()
    cluster_summaries = []
    # Sort by annual frequency desc, then age asc
    for rc in sorted(raw_clusters, key=lambda x: (-x["mean_freq"], x["mean_age"])):
        grp = rc["grp"]
        mean_age = rc["mean_age"]
        mean_freq = rc["mean_freq"]
        mean_prev = rc["mean_prev"]
        mean_spend = rc["mean_spend"]

        # Exclude generic small accessories when picking representative garment item for clarity
        garment_only = grp[grp["subgroup"] != "Aksesoris Pelengkap"]
        top_sg = str((garment_only["subgroup"] if not garment_only.empty else grp["subgroup"]).mode().iloc[0])
        top_cat = str(grp["looku_cat"].mode().iloc[0])

        if mean_freq >= 35 and "VIP High-Frequency Repeaters" not in used_names:
            cname = "VIP High-Frequency Repeaters"
            strategy = "Prioritaskan produk fast-moving & langganan bundle bulanan; margin tetap tinggi tanpa perlu diskon besar."
        elif mean_freq >= 18 and "Active Bi-Weekly Trend Buyers" not in used_names:
            cname = "Active Bi-Weekly Trend Buyers"
            strategy = "Dorong koleksi terbaru & cross-sell 2-3 slot (Atasan + Bawahan + Sepatu) untuk memaksimalkan AOV."
        elif mean_age < 40 and "Gen-Z & Young Style Explorers" not in used_names:
            cname = "Gen-Z & Young Style Explorers"
            strategy = "Fokus kampanye digital pada T-Shirt, Kemeja kasual, Sneakers & promo bundling hemat ramah kantong."
        elif mean_age >= 50 and "Mature Classic & Quality Shoppers" not in used_names:
            cname = "Mature Classic & Quality Shoppers"
            strategy = "Tonjolkan kualitas bahan, kenyamanan ukuran, & koleksi klasik (Kemeja, Celana Chino, Outer) dengan layanan retur mudah."
        else:
            cname = "Mid-Career Value Shoppers"
            strategy = "Aktifkan promo terukur 10-15% saat momen puncak (Lebaran & Harbolnas) untuk mendongkrak frekuensi belanja."
        used_names.add(cname)

        cluster_summaries.append({
            "clusterId": rc["cid"],
            "segmentName": cname,
            "buyerCount": int(len(grp)),
            "sharePct": round(len(grp) / len(df) * 100.0, 1),
            "avgAge": round(mean_age, 1),
            "ageRange": f"{int(grp['Age'].min())}-{int(grp['Age'].max())} thn",
            "avgAnnualOrders": round(mean_freq, 1),
            "avgPreviousPurchases": round(mean_prev, 1),
            "avgOrderValueUsd": round(mean_spend, 2),
            "discountSensitivityPct": round(float(grp["discount_flag"].mean() * 100.0), 1),
            "topCategory": CAT_LABELS_ID.get(top_cat, top_cat),
            "topSubgroup": top_sg,
            "recommendedStrategy": strategy,
        })
    cluster_summaries.sort(key=lambda x: x["avgAnnualOrders"], reverse=True)

    # Cross-check overall age & gender summary from 6,254 ecom fashion orders
    ef = ecom_fashion.copy()
    ef["age_group"] = pd.cut(ef["customer_age"], bins=AGE_BINS, labels=AGE_LABELS)
    ecom_age_check = [
        {
            "ageGroup": ag,
            "orders": int((ef["age_group"] == ag).sum()),
            "sharePct": round(float((ef["age_group"] == ag).mean() * 100.0), 1),
            "returnRatePct": round(float((ef[ef["age_group"] == ag]["returned"] == "Yes").mean() * 100.0), 1),
        }
        for ag in AGE_LABELS
    ]

    return {
        "totalBuyerRecords": int(len(df)),
        "kmeansSilhouetteScore": round(sil, 4),
        "ageCategoryMatrix": age_category_matrix,
        "subgroupProfiles": subgroup_profiles,
        "buyerSegments": cluster_summaries,
        "ecomAgeCrossCheck": ecom_age_check,
        "overallGenderSplitPct": {
            "pria": round(float((ef["customer_gender"] == "Male").mean() * 100.0), 1),
            "wanita": round(float((ef["customer_gender"] == "Female").mean() * 100.0), 1),
            "lainnya": round(float((ef["customer_gender"] == "Other").mean() * 100.0), 1),
        },
    }


def analyze_looku_catalog(
    catalog_items: list[dict[str, Any]],
    forecast_data: dict[str, Any],
    demo_data: dict[str, Any],
) -> dict[str, Any]:
    """
    Model 4: Score all 913 real Indonesian brand SKUs into Best-Seller / Fast-Moving / Steady / Slow-Moving
    and compute empirical brand & subcategory performance benchmarks.
    """
    cat_growth = {x["category"]: x["growthPct"] for x in forecast_data["categoryForecasts"]}
    sub_profiles = demo_data["subgroupProfiles"]

    scored = []
    for sku in catalog_items:
        cat = sku.get("category", "atasan")
        subcat = sku.get("subCategory", "shirt")
        subgroup = LOOKU_SUBCAT_TO_SUBGROUP.get(subcat, "Kemeja & Polo")
        sg_prof = sub_profiles.get(subgroup) or next(iter(sub_profiles.values()))

        sold = int(sku.get("soldCount") or 120)
        rating = float(sku.get("rating") or 4.7)
        price = int(sku.get("priceRp") or 250000)

        # Monthly baseline velocity derived from catalog soldCount (historical ~12-month window)
        base_monthly = max(8.0, sold / 12.0)
        growth_mult = 1.0 + (cat_growth.get(cat, 0.0) / 100.0)
        rating_mult = 1.0 + (rating - 4.7) * 0.35
        price_mult = 1.12 if price <= 250000 else (1.0 if price <= 650000 else 0.86)

        pred_30d = int(round(base_monthly * growth_mult * rating_mult * price_mult))
        pred_90d = int(round(pred_30d * 3.0))
        proj_rev_90d = pred_90d * price

        # Determine dominant buyer age adjusted by product vibes/occasions
        age_dist = dict(sg_prof["ageDistributionPct"])
        vibes = set(sku.get("vibes") or [])
        occs = set(sku.get("occasions") or [])
        if "streetwear" in vibes or "kuliah" in occs:
            age_dist["18-24"] = round(age_dist["18-24"] + 12.0, 1)
            age_dist["25-34"] = round(age_dist["25-34"] + 6.0, 1)
            age_dist["55+"] = max(4.0, round(age_dist["55+"] - 18.0, 1))
        elif "smart_formal" in vibes or "kantor" in occs or "kondangan" in occs:
            age_dist["25-34"] = round(age_dist["25-34"] + 10.0, 1)
            age_dist["35-44"] = round(age_dist["35-44"] + 8.0, 1)
            age_dist["18-24"] = max(5.0, round(age_dist["18-24"] - 9.0, 1))
            age_dist["55+"] = max(6.0, round(age_dist["55+"] - 9.0, 1))
        total_a = sum(age_dist.values()) or 100.0
        age_dist = {k: round(v / total_a * 100.0, 1) for k, v in age_dist.items()}
        dom_age = max(age_dist.items(), key=lambda kv: kv[1])[0]

        if pred_30d >= 65:
            tier = "Best-Seller"
        elif pred_30d >= 45:
            tier = "Fast-Moving"
        elif pred_30d >= 26:
            tier = "Steady"
        else:
            tier = "Slow-Moving"

        scored.append({
            "id": sku["id"],
            "name": sku["name"],
            "brand": sku["brand"],
            "category": cat,
            "subCategory": subcat,
            "subgroup": subgroup,
            "gender": sku.get("gender", "unisex"),
            "hijabFriendly": bool(sku.get("hijabFriendly", False)),
            "colorName": sku.get("colorName", ""),
            "colorHex": sku.get("colorHex", "#888888"),
            "priceRp": price,
            "rating": rating,
            "soldCount": sold,
            "imageUrl": sku.get("imageUrl", ""),
            "predicted30dUnits": pred_30d,
            "predicted90dUnits": pred_90d,
            "projected90dRevenueRp": proj_rev_90d,
            "velocityTier": tier,
            "dominantAgeGroup": dom_age,
            "dominantAgeSharePct": age_dist[dom_age],
        })

    scored_sorted = sorted(scored, key=lambda x: x["predicted90dUnits"], reverse=True)
    tier_counts = {}
    for s in scored:
        tier_counts[s["velocityTier"]] = tier_counts.get(s["velocityTier"], 0) + 1

    # Brand summary across 17 official Indonesian brands
    brand_map: dict[str, dict[str, Any]] = {}
    for s in scored:
        b = s["brand"]
        if b not in brand_map:
            brand_map[b] = {"brand": b, "skuCount": 0, "projected90dUnits": 0, "projected90dRevenueRp": 0, "avgPriceSum": 0}
        brand_map[b]["skuCount"] += 1
        brand_map[b]["projected90dUnits"] += s["predicted90dUnits"]
        brand_map[b]["projected90dRevenueRp"] += s["projected90dRevenueRp"]
        brand_map[b]["avgPriceSum"] += s["priceRp"]

    brand_rankings = []
    for b, v in brand_map.items():
        brand_rankings.append({
            "brand": b,
            "skuCount": v["skuCount"],
            "avgPriceRp": int(round(v["avgPriceSum"] / v["skuCount"])),
            "projected90dUnits": v["projected90dUnits"],
            "projected90dRevenueRp": v["projected90dRevenueRp"],
        })
    brand_rankings.sort(key=lambda x: x["projected90dRevenueRp"], reverse=True)

    return {
        "totalSkus": len(scored),
        "uniqueBrands": len(brand_rankings),
        "totalProjected90dUnits": int(sum(x["predicted90dUnits"] for x in scored)),
        "totalProjected90dRevenueRp": int(sum(x["projected90dRevenueRp"] for x in scored)),
        "velocityTierCounts": tier_counts,
        "topBestSellers": scored_sorted[:20],
        "slowMovingWatchlist": list(reversed(scored_sorted[-15:])),
        "brandRankings": brand_rankings,
    }


def write_bab4_markdown(report: dict[str, Any]) -> None:
    m1 = report["revenueModel"]
    m2 = report["timeSeriesForecast"]
    m3 = report["demographicsAndSegments"]
    m4 = report["catalogIntelligence"]

    lines = [
        "# Evaluasi Model Machine Learning — LookU B2B Sales Prediction & Demographic Segmentation",
        "",
        f"**Tanggal Generasi:** `{report['generatedAt']}`  ",
        "**Dataset Publik Terverifikasi:**",
        f"1. `ecommerce_sales_34500.csv` — subset Fashion bertanggal 2023–2025 (**{m1['totalOrders']:,}** pesanan nyata, 23 bulan penuh).",
        f"2. `fashion_shopping_trends.csv` — **{m3['totalBuyerRecords']:,}** transaksi ritel pakaian berkolom `Age`, `Gender`, 25 jenis item, warna, ukuran, diskon, & frekuensi belanja.",
        f"3. `rag-catalog.json` — **{m4['totalSkus']}** SKU packshot resmi dari **{m4['uniqueBrands']}** brand lokal Indonesia.",
        "",
        "---",
        "",
        "## 1. Komparasi 3 Model Prediksi Nilai Penjualan & Driver Pembelian",
        "",
        f"Split data: **{m1['trainSize']:,}** latih (80%) / **{m1['testSize']:,}** uji (20%) + **5-Fold Cross-Validation**.",
        "",
        "| Model | Test $R^2$ | 5-Fold CV $R^2$ | MAE (USD) | RMSE (USD) | MAPE (%) |",
        "| :--- | :---: | :---: | :---: | :---: | :---: |",
    ]
    for r in m1["modelComparison"]:
        lines.append(
            f"| **{r['model']}** | `{r['r2']}` | `{r['cvR2Mean']} ± {r['cvR2Std']}` | `{r['mae']}` | `{r['rmse']}` | `{r['mapePct']}%` |"
        )

    lines += [
        "",
        f"**Model Terbaik:** `{m1['bestModel']}` | **Tingkat Retur Fashion:** `{m1['returnRatePct']}%` | **Margin Laba Rata-rata:** `{m1['avgProfitMarginPct']}%`",
        "",
        "### Variabel Pembelian Terkuat (Feature Importance)",
        "| Peringkat | Variabel Pembelian | Bobot Pengaruh (%) |",
        "| :---: | :--- | :---: |",
    ]
    for idx, d in enumerate(m1["purchaseDrivers"][:8], 1):
        lines.append(f"| {idx} | {d['variable']} | **{d['importancePct']}%** |")

    lines += [
        "",
        "---",
        "",
        "## 2. Komparasi 3 Model Time-Series Forecasting (Hold-Out 4 Bulan Terakhir)",
        "",
        "| Metode Forecasting | MAE (Unit/Bln) | RMSE (Unit/Bln) | MAPE (%) |",
        "| :--- | :---: | :---: | :---: |",
    ]
    for r in m2["modelComparison"]:
        lines.append(f"| **{r['model']}** | `{r['mae']}` | `{r['rmse']}` | `{r['mapePct']}%` |")

    lines += [
        "",
        f"**Metode Forecasting Terpilih:** `{m2['bestModel']}`",
        "",
        "---",
        "",
        "## 3. Segmentasi Pembeli (K-Means Clustering, k=4) & Demografi Rentang Usia",
        "",
        f"**Silhouette Score (k=4):** `{m3['kmeansSilhouetteScore']}`",
        "",
        "| Segmen Pembeli | Porsi (%) | Rata-rata Usia | Order/Tahun | Sensitif Diskon | Kategori Dominan |",
        "| :--- | :---: | :---: | :---: | :---: | :--- |",
    ]
    for s in m3["buyerSegments"]:
        lines.append(
            f"| **{s['segmentName']}** | `{s['sharePct']}%` | `{s['avgAge']} thn` | `{s['avgAnnualOrders']}x` | `{s['discountSensitivityPct']}%` | {s['topSubgroup']} |"
        )

    OUT_MD.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> None:
    print("[1/4] Loading datasets...")
    ecom = pd.read_csv(RAW_ECOM)
    ecom_fashion = ecom[ecom["category"] == "Fashion"].copy()
    trends = pd.read_csv(RAW_TRENDS)
    raw_cat = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    catalog_items = raw_cat if isinstance(raw_cat, list) else raw_cat.get("items", [])

    print(f"      Fashion orders: {len(ecom_fashion):,} | Shopping trends: {len(trends):,} | LookU SKUs: {len(catalog_items):,}")

    print("[2/4] Training Revenue & Purchase-Driver Regression models (Ridge vs RF vs GBR)...")
    rev_res = train_revenue_and_driver_models(ecom_fashion)

    print("[3/4] Running 3-method Time-Series Forecasting & Category Projections...")
    ts_res = train_timeseries_forecasting(ecom_fashion, trends)

    print("[4/4] Computing Age x Category Demographics, K-Means Segmentation & 913 SKU Scoring...")
    demo_res = train_demographic_and_segmentation(trends, ecom_fashion)
    cat_res = analyze_looku_catalog(catalog_items, ts_res, demo_res)

    report = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "dataSources": [
            {
                "id": "ecommerce_fashion_2023_2025",
                "name": "E-Commerce Fashion Sales Dataset (2023–2025)",
                "rows": int(len(ecom_fashion)),
                "role": "Time-Series Forecasting, Revenue Regression, Elastisitas Diskon & Return Rate",
            },
            {
                "id": "fashion_shopping_trends",
                "name": "Customer Fashion Shopping Trends (25 Jenis Pakaian)",
                "rows": int(len(trends)),
                "role": "Matriks Rentang Usia x Kategori, K-Means Buyer Persona & Pola Musiman",
            },
            {
                "id": "looku_catalog_913",
                "name": "Katalog LookU (17 Brand Resmi Indonesia)",
                "rows": int(len(catalog_items)),
                "role": "Peringkat Best-Seller/Slow-Moving & Simulator Prediksi per SKU (Baju A vs Celana B)",
            },
        ],
        "revenueModel": rev_res,
        "timeSeriesForecast": ts_res,
        "demographicsAndSegments": demo_res,
        "catalogIntelligence": cat_res,
    }

    OUT_JSON.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    write_bab4_markdown(report)

    print("\n=== SUMMARY ===")
    print("Best Revenue Model:", rev_res["bestModel"], rev_res["modelComparison"][0])
    print("Best Forecast Model:", ts_res["bestModel"], ts_res["modelComparison"][0])
    print("K-Means Silhouette:", demo_res["kmeansSilhouetteScore"])
    print("Catalog 90d Projected Units:", cat_res["totalProjected90dUnits"], "| Velocity tiers:", cat_res["velocityTierCounts"])
    print("Saved:", OUT_JSON, "and", OUT_MD)


if __name__ == "__main__":
    main()
