"""
LookU B2B — Step 2B: CRISP-DM Data Preprocessing & Cleaning Funnel
==================================================================
Transforms authentic raw samples from McAuley-Lab/Amazon-Reviews-2023
(Clothing_Shoes_and_Jewelry, Hou et al. 2024, UCSD) into clean,
ML-ready datasets while logging every removed row for Bab 3 & Bab 4.

Inputs (Authentic Raw / Dirty Data):
  - data/raw/amazon_2023/raw_meta_30k.csv     (30,000 raw product rows)
  - data/raw/amazon_2023/raw_reviews_50k.csv  (50,000 raw review rows)

Outputs:
  - data/raw/amazon_2023/clean_products.csv
  - data/raw/amazon_2023/clean_reviews_2020_2023.csv
  - data/amazon_2023_preprocessing_report.json
  - data/DATA_PREPROCESSING_BAB4.md
"""

from __future__ import annotations

import json
import math
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = ROOT / "data" / "raw" / "amazon_2023"
RAW_META = RAW_DIR / "raw_meta_30k.csv"
RAW_REV = RAW_DIR / "raw_reviews_50k.csv"

CLEAN_PRODUCTS = RAW_DIR / "clean_products.csv"
CLEAN_REVIEWS = RAW_DIR / "clean_reviews_2020_2023.csv"
OUT_REPORT_JSON = ROOT / "data" / "amazon_2023_preprocessing_report.json"
OUT_REPORT_MD = ROOT / "data" / "DATA_PREPROCESSING_BAB4.md"

SNAPSHOT_DATE = pd.Timestamp("2023-09-30")

# Explicit, reproducible taxonomy mapping (cat_l4 -> LookU B2B 5 main categories & 14 subgroups)
# Intimate wear, swimwear, hosiery, and novelty items are excluded for B2B ready-to-wear scope.
CAT_L4_MAPPING: dict[str, tuple[str, str]] = {
    # 1. Atasan (Tops & Dresses)
    "Tops, Tees & Blouses": ("atasan", "T-Shirt, Tops & Blouses"),
    "Shirts": ("atasan", "Shirts & Polo"),
    "Dresses": ("atasan", "Dresses & Jumpsuits"),
    "Jumpsuits, Rompers & Overalls": ("atasan", "Dresses & Jumpsuits"),
    "Active": ("atasan", "Activewear & Athleisure"),
    # 2. Bawahan (Bottoms)
    "Jeans": ("bawahan", "Jeans & Denim"),
    "Pants": ("bawahan", "Pants & Trousers"),
    "Leggings": ("bawahan", "Pants & Trousers"),
    "Shorts": ("bawahan", "Shorts"),
    "Skirts": ("bawahan", "Skirts"),
    # 3. Outer & Knitwear (Outerwear, Sweaters, Scarves)
    "Coats, Jackets & Vests": ("outer_hijab", "Jackets, Coats & Blazers"),
    "Jackets & Coats": ("outer_hijab", "Jackets, Coats & Blazers"),
    "Suits & Sport Coats": ("outer_hijab", "Jackets, Coats & Blazers"),
    "Suiting & Blazers": ("outer_hijab", "Jackets, Coats & Blazers"),
    "Sweaters": ("outer_hijab", "Sweaters & Hoodies"),
    "Fashion Hoodies & Sweatshirts": ("outer_hijab", "Sweaters & Hoodies"),
    "Scarves & Wraps": ("outer_hijab", "Scarves & Wraps"),
    "Scarves": ("outer_hijab", "Scarves & Wraps"),
    # 4. Sepatu (Footwear)
    "Athletic": ("sepatu", "Sneakers & Athletic Shoes"),
    "Fashion Sneakers": ("sepatu", "Sneakers & Athletic Shoes"),
    "Outdoor": ("sepatu", "Sneakers & Athletic Shoes"),
    "Sandals": ("sepatu", "Sandals, Flats & Mules"),
    "Flats": ("sepatu", "Sandals, Flats & Mules"),
    "Mules & Clogs": ("sepatu", "Sandals, Flats & Mules"),
    "Slippers": ("sepatu", "Sandals, Flats & Mules"),
    "Boots": ("sepatu", "Boots"),
    "Loafers & Slip-Ons": ("sepatu", "Formal Shoes, Loafers & Heels"),
    "Oxfords": ("sepatu", "Formal Shoes, Loafers & Heels"),
    "Pumps": ("sepatu", "Formal Shoes, Loafers & Heels"),
    # 5. Tas & Aksesoris (Bags & Fashion Accessories)
    "Crossbody Bags": ("aksesoris", "Bags & Wallets"),
    "Totes": ("aksesoris", "Bags & Wallets"),
    "Shoulder Bags": ("aksesoris", "Bags & Wallets"),
    "Clutches & Evening Bags": ("aksesoris", "Bags & Wallets"),
    "Fashion Backpacks": ("aksesoris", "Bags & Wallets"),
    "Satchels": ("aksesoris", "Bags & Wallets"),
    "Wristlets": ("aksesoris", "Bags & Wallets"),
    "Hobo Bags": ("aksesoris", "Bags & Wallets"),
    "Top-Handle Bags": ("aksesoris", "Bags & Wallets"),
    "Wallets, Card Cases & Money Organizers": ("aksesoris", "Bags & Wallets"),
    "Hats & Caps": ("aksesoris", "Fashion Accessories"),
    "Sunglasses & Eyewear Accessories": ("aksesoris", "Fashion Accessories"),
    "Belts": ("aksesoris", "Fashion Accessories"),
    "Gloves & Mittens": ("aksesoris", "Fashion Accessories"),
    "Ties, Cummerbunds & Pocket Squares": ("aksesoris", "Fashion Accessories"),
}

MIN_PRICE_USD = 5.0
MAX_PRICE_USD = 250.0


def preprocess_products() -> tuple[pd.DataFrame, dict]:
    raw = pd.read_csv(RAW_META, low_memory=False)
    n0 = len(raw)

    raw_missing = {
        col: int(raw[col].isna().sum())
        for col in [
            "parent_asin",
            "title",
            "store",
            "price_raw",
            "average_rating",
            "rating_number",
            "cat_l2",
            "cat_l3",
            "cat_l4",
            "department_raw",
            "date_first_available_raw",
            "image_large",
        ]
    }

    funnel = [{"stage": "0. Data Mentah (Raw Hugging Face)", "rows": n0, "removed": 0, "reason": "Sampel awal meta_Clothing_Shoes_and_Jewelry.jsonl"}]

    # Stage 1: Deduplicate parent_asin
    df = raw.drop_duplicates(subset=["parent_asin"]).copy()
    n1 = len(df)
    funnel.append({"stage": "1. Hapus Duplikat parent_asin", "rows": n1, "removed": n0 - n1, "reason": "Duplikasi identitas SKU unik"})

    # Stage 2: Parse & filter valid positive numeric price
    df["price_usd"] = pd.to_numeric(df["price_raw"], errors="coerce")
    df = df[df["price_usd"].notna() & (df["price_usd"] > 0)].copy()
    n2 = len(df)
    funnel.append({"stage": "2. Filter Harga Valid (price > 0)", "rows": n2, "removed": n1 - n2, "reason": "Harga kosong (None) atau non-numerik"})

    # Stage 3: Filter adult fashion domain scope (Women/Men + Ready-to-wear Clothing/Shoes/Bags/Accessories)
    df = df[
        df["cat_l2"].isin(["Women", "Men"])
        & df["cat_l3"].isin(["Clothing", "Shoes", "Handbags & Wallets", "Accessories"])
        & df["cat_l4"].isin(CAT_L4_MAPPING.keys())
    ].copy()
    n3 = len(df)
    funnel.append({
        "stage": "3. Filter Ruang Lingkup Fashion Dewasa Siap Pakai",
        "rows": n3,
        "removed": n2 - n3,
        "reason": "Mengeluarkan kategori luar ruang lingkup (Jewelry, Watches, Baby/Kids, Costumes/Novelty, Lingerie/Swimwear)",
    })

    # Stage 4: Parse Date First Available & require valid store, image_large, rating_number >= 1
    df["release_date"] = pd.to_datetime(df["date_first_available_raw"], errors="coerce")
    df = df[
        df["store"].notna()
        & (df["store"].astype(str).str.strip() != "")
        & df["image_large"].notna()
        & df["image_large"].astype(str).str.startswith("http")
        & df["release_date"].notna()
        & (df["release_date"] <= SNAPSHOT_DATE)
        & (df["release_date"] >= pd.Timestamp("2005-01-01"))
        & (pd.to_numeric(df["rating_number"], errors="coerce").fillna(0) >= 1)
    ].copy()
    n4 = len(df)
    funnel.append({
        "stage": "4. Filter Kelengkapan Metadata Wajib",
        "rows": n4,
        "removed": n3 - n4,
        "reason": "Brand (store), URL gambar, atau tanggal rilis (Date First Available) kosong/tidak valid",
    })

    # Stage 5: Remove extreme price outliers ($5 - $250, ~P1-P99)
    df = df[(df["price_usd"] >= MIN_PRICE_USD) & (df["price_usd"] <= MAX_PRICE_USD)].copy()
    n5 = len(df)
    funnel.append({
        "stage": f"5. Penanganan Outlier Harga (${MIN_PRICE_USD:.0f}–${MAX_PRICE_USD:.0f} USD)",
        "rows": n5,
        "removed": n4 - n5,
        "reason": "Menghapus outlier harga ekstrem di bawah $5 atau di atas $250 USD",
    })

    # Stage 6: Feature Engineering (strictly pre-sale / listing attributes — ZERO target leakage)
    mapped = df["cat_l4"].map(CAT_L4_MAPPING)
    df["looku_category"] = mapped.map(lambda x: x[0])
    df["subgroup"] = mapped.map(lambda x: x[1])
    df["gender"] = df["cat_l2"].map(lambda g: "wanita" if g == "Women" else "pria")
    df["rating_number"] = pd.to_numeric(df["rating_number"], errors="coerce").astype(int)
    df["average_rating"] = pd.to_numeric(df["average_rating"], errors="coerce").astype(float)
    df["product_age_days"] = (SNAPSHOT_DATE - df["release_date"]).dt.days.clip(lower=30).astype(int)
    df["product_age_years"] = (df["product_age_days"] / 365.25).round(3)
    df["release_year"] = df["release_date"].dt.year.astype(int)
    df["title_char_len"] = df["title"].astype(str).str.len().astype(int)
    df["title_word_count"] = df["title"].astype(str).str.split().str.len().astype(int)
    df["num_features"] = pd.to_numeric(df["num_features"], errors="coerce").fillna(0).astype(int)
    df["description_len"] = pd.to_numeric(df["description_len"], errors="coerce").fillna(0).astype(int)
    df["num_images"] = pd.to_numeric(df["num_images"], errors="coerce").fillna(1).astype(int)
    df["has_hi_res"] = df["image_hi_res"].notna() & df["image_hi_res"].astype(str).str.startswith("http")
    df["has_hi_res"] = df["has_hi_res"].astype(int)
    df["has_description"] = (df["description_len"] > 0).astype(int)

    # Store catalog breadth (number of clean SKUs from the same brand in this sample)
    store_counts = df["store"].value_counts()
    df["store_sku_count"] = df["store"].map(store_counts).astype(int)

    # Demand target metrics (honest demand proxy in Amazon Reviews literature: rating_number & annual velocity)
    df["log_rating_number"] = np.log1p(df["rating_number"]).round(4)
    df["demand_velocity_per_year"] = (df["rating_number"] / df["product_age_years"].clip(lower=0.25)).round(2)
    q75_vel = float(df["demand_velocity_per_year"].quantile(0.75))
    df["is_high_demand"] = (df["demand_velocity_per_year"] >= q75_vel).astype(int)

    # Select clean output columns
    clean_cols = [
        "parent_asin",
        "title",
        "store",
        "price_usd",
        "average_rating",
        "rating_number",
        "log_rating_number",
        "demand_velocity_per_year",
        "is_high_demand",
        "looku_category",
        "subgroup",
        "cat_l2",
        "cat_l3",
        "cat_l4",
        "gender",
        "release_date",
        "release_year",
        "product_age_days",
        "product_age_years",
        "title_char_len",
        "title_word_count",
        "num_features",
        "description_len",
        "has_description",
        "num_images",
        "has_hi_res",
        "store_sku_count",
        "image_large",
        "image_hi_res",
        "features_snippet",
    ]
    clean_df = df[clean_cols].copy()
    clean_df["release_date"] = clean_df["release_date"].dt.strftime("%Y-%m-%d")
    clean_df.to_csv(CLEAN_PRODUCTS, index=False, encoding="utf-8")

    summary = {
        "rawFile": "data/raw/amazon_2023/raw_meta_30k.csv",
        "cleanFile": "data/raw/amazon_2023/clean_products.csv",
        "rawRows": n0,
        "cleanRows": n5,
        "retentionPct": round(n5 / n0 * 100.0, 2),
        "rawMissingCounts": raw_missing,
        "funnel": funnel,
        "uniqueBrands": int(clean_df["store"].nunique()),
        "priceStatsUsd": {
            "min": round(float(clean_df["price_usd"].min()), 2),
            "median": round(float(clean_df["price_usd"].median()), 2),
            "mean": round(float(clean_df["price_usd"].mean()), 2),
            "max": round(float(clean_df["price_usd"].max()), 2),
        },
        "ratingNumberStats": {
            "min": int(clean_df["rating_number"].min()),
            "median": int(clean_df["rating_number"].median()),
            "mean": round(float(clean_df["rating_number"].mean()), 1),
            "p75VelocityPerYear": round(q75_vel, 2),
            "max": int(clean_df["rating_number"].max()),
        },
        "categoryDistribution": {k: int(v) for k, v in clean_df["looku_category"].value_counts().items()},
        "subgroupDistribution": {k: int(v) for k, v in clean_df["subgroup"].value_counts().items()},
        "genderDistribution": {k: int(v) for k, v in clean_df["gender"].value_counts().items()},
    }
    return clean_df, summary


def preprocess_reviews() -> tuple[pd.DataFrame, dict]:
    raw = pd.read_csv(RAW_REV, low_memory=False)
    n0 = len(raw)

    funnel = [{"stage": "0. Data Mentah (Raw Hugging Face)", "rows": n0, "removed": 0, "reason": "Sampel awal review_Clothing_Shoes_and_Jewelry.jsonl"}]

    # Stage 1: Deduplicate
    df = raw.drop_duplicates(subset=["user_id", "parent_asin", "timestamp_ms"]).copy()
    n1 = len(df)
    funnel.append({"stage": "1. Hapus Duplikat Transaksi (user+asin+timestamp)", "rows": n1, "removed": n0 - n1, "reason": "Duplikasi log ulasan/pembelian"})

    # Stage 2: Valid timestamp & rating
    df["dt"] = pd.to_datetime(pd.to_numeric(df["timestamp_ms"], errors="coerce"), unit="ms", utc=True, errors="coerce")
    df["rating"] = pd.to_numeric(df["rating"], errors="coerce")
    df = df[df["dt"].notna() & df["rating"].between(1, 5)].copy()
    n2 = len(df)
    funnel.append({"stage": "2. Filter Timestamp & Rating Valid (1–5)", "rows": n2, "removed": n1 - n2, "reason": "Timestamp rusak atau rating di luar skala 1–5"})

    # Stage 3: Strictly verified_purchase == True
    df = df[df["verified_purchase"] == True].copy()
    n3 = len(df)
    funnel.append({"stage": "3. Filter Pembelian Terverifikasi (verified_purchase = True)", "rows": n3, "removed": n2 - n3, "reason": "Membuang ulasan non-terverifikasi agar hanya mencerminkan transaksi pembelian nyata"})

    # Stage 4: Temporal window 2020-01-01 to 2023-02-28 (38 full calendar months; excludes pre-2020 & partial 2023-03 cutoff)
    df = df[(df["dt"] >= "2020-01-01T00:00:00Z") & (df["dt"] <= "2023-02-28T23:59:59Z")].copy()
    n4 = len(df)
    funnel.append({
        "stage": "4. Filter Jendela Waktu Terbaru (Jan 2020 – Feb 2023 · 38 Bulan Penuh)",
        "rows": n4,
        "removed": n3 - n4,
        "reason": "Mengeluarkan data pra-2020 dan bulan parsial Mar 2023 (177 baris) agar deret waktu bulanan konsisten",
    })

    df["order_date"] = df["dt"].dt.strftime("%Y-%m-%d")
    df["year_month"] = df["dt"].dt.strftime("%Y-%m")
    df["year"] = df["dt"].dt.year.astype(int)
    df["month"] = df["dt"].dt.month.astype(int)

    clean_cols = [
        "user_id",
        "parent_asin",
        "asin",
        "rating",
        "order_date",
        "year_month",
        "year",
        "month",
        "verified_purchase",
        "helpful_vote",
        "text_len",
        "has_review_images",
    ]
    clean_df = df[clean_cols].copy()
    clean_df.to_csv(CLEAN_REVIEWS, index=False, encoding="utf-8")

    monthly = clean_df.groupby("year_month").size().sort_index()
    summary = {
        "rawFile": "data/raw/amazon_2023/raw_reviews_50k.csv",
        "cleanFile": "data/raw/amazon_2023/clean_reviews_2020_2023.csv",
        "rawRows": n0,
        "cleanRows": n4,
        "retentionPct": round(n4 / n0 * 100.0, 2),
        "funnel": funnel,
        "uniqueUsers": int(clean_df["user_id"].nunique()),
        "uniqueProducts": int(clean_df["parent_asin"].nunique()),
        "fullMonthsCount": int(len(monthly)),
        "dateRange": {"start": str(monthly.index.min()), "end": str(monthly.index.max())},
        "monthlyVolumeStats": {
            "min": int(monthly.min()),
            "median": round(float(monthly.median()), 1),
            "mean": round(float(monthly.mean()), 1),
            "max": int(monthly.max()),
        },
        "avgVerifiedRating": round(float(clean_df["rating"].mean()), 3),
    }
    return clean_df, summary


def write_bab4_markdown(prod_summary: dict, rev_summary: dict) -> None:
    lines = [
        "# Laporan CRISP-DM Data Understanding & Data Preprocessing — LookU B2B Fashion",
        "",
        f"**Tanggal Generasi:** `{datetime.now(timezone.utc).isoformat()}`  ",
        "**Sumber Dataset Resmi:** `McAuley-Lab/Amazon-Reviews-2023` — Kategori **`Clothing_Shoes_and_Jewelry`** (Hou et al., 2024, *Bridging Language and Items for Retrieval and Recommendation*, `arXiv:2403.03952`, McAuley Lab, University of California San Diego).  ",
        "**Metode Pengambilan Sampel:** *Deterministic Streaming Sampling* mengambil 30.000 baris metadata produk mentah dan 50.000 baris catatan transaksi/ulasan mentah tanpa mengubah nilai *null*, *outlier*, maupun kategori luar ruang lingkup.",
        "",
        "---",
        "",
        "## 1. Profil Data Mentah (Kotor) & Funnel Pembersihan Produk (`raw_meta_30k.csv` → `clean_products.csv`)",
        "",
        f"- **Total Data Mentah (Kotor):** `{prod_summary['rawRows']:,}` baris",
        f"- **Total Data Bersih Final:** **`{prod_summary['cleanRows']:,}` SKU** (`{prod_summary['retentionPct']}%` lolos standar kualitas) dari **`{prod_summary['uniqueBrands']:,}` brand unik**",
        f"- **Nilai Hilang (*Missing Values*) pada Data Mentah:** `price_raw` kosong **`{prod_summary['rawMissingCounts']['price_raw']:,}`** baris, `department_raw` kosong `{prod_summary['rawMissingCounts']['department_raw']:,}`, `cat_l4` kosong `{prod_summary['rawMissingCounts']['cat_l4']:,}`, `date_first_available_raw` kosong `{prod_summary['rawMissingCounts']['date_first_available_raw']:,}`, `store` kosong `{prod_summary['rawMissingCounts']['store']:,}`, `image_large` kosong `{prod_summary['rawMissingCounts']['image_large']:,}`.",
        "",
        "| Tahap Pembersihan (Data Cleaning Funnel) | Sisa Baris | Baris Dihapus | Alasan Penghapusan |",
        "| :--- | :---: | :---: | :--- |",
    ]
    for st in prod_summary["funnel"]:
        lines.append(f"| {st['stage']} | `{st['rows']:,}` | `-{st['removed']:,}` | {st['reason']} |")

    lines += [
        "",
        "### Distribusi 5 Kategori Utama & Harga Data Bersih (`clean_products.csv`)",
        f"- **Rentang Harga (USD):** Min `{prod_summary['priceStatsUsd']['min']} USD` · Median `{prod_summary['priceStatsUsd']['median']} USD` · Rata-rata `{prod_summary['priceStatsUsd']['mean']} USD` · Maks `{prod_summary['priceStatsUsd']['max']} USD`",
        f"- **Sebaran Gender:** Wanita `{prod_summary['genderDistribution'].get('wanita', 0):,}` SKU · Pria `{prod_summary['genderDistribution'].get('pria', 0):,}` SKU",
        "",
        "| Kategori B2B LookU | Jumlah SKU Bersih | Porsi (%) |",
        "| :--- | :---: | :---: |",
    ]
    tot_p = prod_summary["cleanRows"]
    for cat, cnt in prod_summary["categoryDistribution"].items():
        lines.append(f"| `{cat}` | `{cnt:,}` | `{cnt / tot_p * 100:.1f}%` |")

    lines += [
        "",
        "---",
        "",
        "## 2. Profil Data Mentah (Kotor) & Funnel Pembersihan Transaksi (`raw_reviews_50k.csv` → `clean_reviews_2020_2023.csv`)",
        "",
        f"- **Total Data Mentah (Kotor):** `{rev_summary['rawRows']:,}` baris",
        f"- **Total Data Bersih Final:** **`{rev_summary['cleanRows']:,}` transaksi terverifikasi** (`{rev_summary['retentionPct']}%`) pada **`{rev_summary['fullMonthsCount']}` bulan penuh** (`{rev_summary['dateRange']['start']}` s.d. `{rev_summary['dateRange']['end']}`)",
        f"- **Statistik Volume Bulanan:** Min `{rev_summary['monthlyVolumeStats']['min']}` · Median `{rev_summary['monthlyVolumeStats']['median']}` · Rata-rata `{rev_summary['monthlyVolumeStats']['mean']}` · Maks `{rev_summary['monthlyVolumeStats']['max']}` transaksi/bulan",
        "",
        "| Tahap Pembersihan (Data Cleaning Funnel) | Sisa Baris | Baris Dihapus | Alasan Penghapusan |",
        "| :--- | :---: | :---: | :--- |",
    ]
    for st in rev_summary["funnel"]:
        lines.append(f"| {st['stage']} | `{st['rows']:,}` | `-{st['removed']:,}` | {st['reason']} |")

    OUT_REPORT_MD.write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    clean_p, p_sum = preprocess_products()
    clean_r, r_sum = preprocess_reviews()
    report = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "citation": {
            "dataset": "McAuley-Lab/Amazon-Reviews-2023 (Clothing_Shoes_and_Jewelry)",
            "paper": "Hou et al. (2024), Bridging Language and Items for Retrieval and Recommendation, arXiv:2403.03952",
            "institution": "McAuley Lab, University of California San Diego (UCSD)",
            "url": "https://huggingface.co/datasets/McAuley-Lab/Amazon-Reviews-2023",
        },
        "products": p_sum,
        "reviews": r_sum,
    }
    OUT_REPORT_JSON.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    write_bab4_markdown(p_sum, r_sum)
    print(json.dumps({"products": {k: p_sum[k] for k in ["rawRows", "cleanRows", "retentionPct", "uniqueBrands", "priceStatsUsd", "categoryDistribution", "genderDistribution"]}, "reviews": {k: r_sum[k] for k in ["rawRows", "cleanRows", "retentionPct", "fullMonthsCount", "dateRange", "monthlyVolumeStats"]}}, indent=2, ensure_ascii=False))
