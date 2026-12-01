"""
LookU B2B — Step 2A: Fetch Authentic Raw Sample from McAuley-Lab/Amazon-Reviews-2023
====================================================================================
Dataset Source:
  Hou et al. (2024), "Bridging Language and Items for Retrieval and Recommendation",
  arXiv:2403.03952 — McAuley Lab, University of California San Diego (UCSD).
  Category: Clothing_Shoes_and_Jewelry (Hugging Face mirror).

Sampling Method (Reproducible Deterministic Streaming):
  Streams the first 30,000 raw item metadata records and first 50,000 raw review/purchase
  records without modifying nulls, outliers, non-verified purchases, or out-of-scope categories.

Outputs (Authentic Raw / Uncleaned Data for CRISP-DM Bab 3 & Bab 4):
  - data/raw/amazon_2023/raw_meta_30k.csv
  - data/raw/amazon_2023/raw_reviews_50k.csv
"""

from __future__ import annotations

import csv
import json
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "data" / "raw" / "amazon_2023"
OUT_DIR.mkdir(parents=True, exist_ok=True)

HF_BASE = "https://huggingface.co/datasets/McAuley-Lab/Amazon-Reviews-2023/resolve/main/raw"
META_URL = f"{HF_BASE}/meta_categories/meta_Clothing_Shoes_and_Jewelry.jsonl"
REV_URL = f"{HF_BASE}/review_categories/Clothing_Shoes_and_Jewelry.jsonl"

TARGET_META = 30000
TARGET_REVIEWS = 50000


def stream_jsonl_records(url: str, target_count: int):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (LookU-Research/1.0)"})
    count = 0
    buf = b""
    bytes_read = 0
    with urllib.request.urlopen(req, timeout=60) as resp:
        while count < target_count:
            chunk = resp.read(131072)
            if not chunk:
                break
            bytes_read += len(chunk)
            buf += chunk
            while b"\n" in buf and count < target_count:
                line, buf = buf.split(b"\n", 1)
                if not line.strip():
                    continue
                try:
                    rec = json.loads(line.decode("utf-8"))
                    count += 1
                    yield rec, count, bytes_read
                except Exception:
                    continue


def fetch_raw_meta() -> dict:
    out_path = OUT_DIR / "raw_meta_30k.csv"
    fieldnames = [
        "parent_asin",
        "main_category",
        "title",
        "store",
        "price_raw",
        "average_rating",
        "rating_number",
        "categories_joined",
        "cat_l1",
        "cat_l2",
        "cat_l3",
        "cat_l4",
        "department_raw",
        "date_first_available_raw",
        "manufacturer_raw",
        "num_features",
        "description_len",
        "num_images",
        "image_large",
        "image_hi_res",
        "features_snippet",
    ]

    total_mb = 0.0
    n_written = 0
    with out_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for r, idx, b_read in stream_jsonl_records(META_URL, TARGET_META):
            cats = r.get("categories") if isinstance(r.get("categories"), list) else []
            details = r.get("details") if isinstance(r.get("details"), dict) else {}
            imgs = r.get("images") if isinstance(r.get("images"), list) else []
            feats = r.get("features") if isinstance(r.get("features"), list) else []
            descs = r.get("description") if isinstance(r.get("description"), list) else []

            img_large = ""
            img_hires = ""
            for im in imgs:
                if isinstance(im, dict):
                    if not img_large and isinstance(im.get("large"), str) and im["large"].startswith("http"):
                        img_large = im["large"]
                    if not img_hires and isinstance(im.get("hi_res"), str) and im["hi_res"].startswith("http"):
                        img_hires = im["hi_res"]
                    if img_large and img_hires:
                        break

            desc_len = sum(len(str(x)) for x in descs)
            feat_snip = " | ".join(str(x).strip() for x in feats[:3])[:300]

            writer.writerow({
                "parent_asin": r.get("parent_asin") or "",
                "main_category": r.get("main_category") or "",
                "title": (r.get("title") or "").replace("\n", " ").strip(),
                "store": (r.get("store") or "").replace("\n", " ").strip(),
                "price_raw": "" if r.get("price") is None else str(r.get("price")),
                "average_rating": "" if r.get("average_rating") is None else r.get("average_rating"),
                "rating_number": "" if r.get("rating_number") is None else r.get("rating_number"),
                "categories_joined": " > ".join(str(c) for c in cats),
                "cat_l1": cats[0] if len(cats) > 0 else "",
                "cat_l2": cats[1] if len(cats) > 1 else "",
                "cat_l3": cats[2] if len(cats) > 2 else "",
                "cat_l4": cats[3] if len(cats) > 3 else "",
                "department_raw": str(details.get("Department") or "").strip(),
                "date_first_available_raw": str(details.get("Date First Available") or "").strip(),
                "manufacturer_raw": str(details.get("Manufacturer") or "").strip(),
                "num_features": len(feats),
                "description_len": desc_len,
                "num_images": len(imgs),
                "image_large": img_large,
                "image_hi_res": img_hires,
                "features_snippet": feat_snip,
            })
            n_written = idx
            total_mb = round(b_read / 1024 / 1024, 2)
            if idx % 10000 == 0:
                print(f"[meta] fetched {idx:,} / {TARGET_META:,} ({total_mb} MB)", flush=True)

    file_mb = round(out_path.stat().st_size / 1024 / 1024, 2)
    return {"file": str(out_path), "rows": n_written, "streamed_mb": total_mb, "csv_mb": file_mb}


def fetch_raw_reviews() -> dict:
    out_path = OUT_DIR / "raw_reviews_50k.csv"
    fieldnames = [
        "user_id",
        "parent_asin",
        "asin",
        "rating",
        "timestamp_ms",
        "verified_purchase",
        "helpful_vote",
        "review_title",
        "text_len",
        "has_review_images",
    ]

    total_mb = 0.0
    n_written = 0
    with out_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for r, idx, b_read in stream_jsonl_records(REV_URL, TARGET_REVIEWS):
            txt = r.get("text") or ""
            imgs = r.get("images") if isinstance(r.get("images"), list) else []
            writer.writerow({
                "user_id": r.get("user_id") or "",
                "parent_asin": r.get("parent_asin") or "",
                "asin": r.get("asin") or "",
                "rating": "" if r.get("rating") is None else r.get("rating"),
                "timestamp_ms": "" if r.get("timestamp") is None else r.get("timestamp"),
                "verified_purchase": "" if r.get("verified_purchase") is None else r.get("verified_purchase"),
                "helpful_vote": "" if r.get("helpful_vote") is None else r.get("helpful_vote"),
                "review_title": str(r.get("title") or "").replace("\n", " ").strip()[:160],
                "text_len": len(str(txt)),
                "has_review_images": 1 if len(imgs) > 0 else 0,
            })
            n_written = idx
            total_mb = round(b_read / 1024 / 1024, 2)
            if idx % 10000 == 0:
                print(f"[reviews] fetched {idx:,} / {TARGET_REVIEWS:,} ({total_mb} MB)", flush=True)

    file_mb = round(out_path.stat().st_size / 1024 / 1024, 2)
    return {"file": str(out_path), "rows": n_written, "streamed_mb": total_mb, "csv_mb": file_mb}


if __name__ == "__main__":
    print("Starting Step 2A: Fetching authentic raw samples from McAuley-Lab/Amazon-Reviews-2023...", flush=True)
    m = fetch_raw_meta()
    rv = fetch_raw_reviews()
    print(json.dumps({"meta": m, "reviews": rv}, indent=2), flush=True)
