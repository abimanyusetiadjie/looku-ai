"""
LookU B2B — Step 4A: Build Unified Option 2B Catalog (1,000 Real SKUs)
======================================================================
Constructs data/rag-catalog.json (100% single-source from McAuley-Lab/Amazon-Reviews-2023
Clothing_Shoes_and_Jewelry, Hou et al. 2024, UC San Diego) joined with real trained ML
predictions from scripts/train_amazon_2023_ml.py.

Zero synthetic soldCount, zero modulo formulas, zero fake Shopee URLs.
"""

from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = ROOT / "data" / "raw" / "amazon_2023"
CLEAN_PRODUCTS = RAW_DIR / "clean_products.csv"
SKU_PREDS = RAW_DIR / "sku_ml_predictions.csv"
PREPROC_REPORT = ROOT / "data" / "amazon_2023_preprocessing_report.json"

OUT_CATALOG = ROOT / "data" / "rag-catalog.json"
OUT_INGEST_REPORT = ROOT / "data" / "rag-ingest-report.json"

USD_TO_IDR = 16000  # Transparent benchmark FX conversion rate

CATEGORY_QUOTAS = {
    "atasan": 300,
    "sepatu": 250,
    "outer_hijab": 180,
    "bawahan": 150,
    "aksesoris": 120,
}

COLOR_PATTERNS = [
    (r"\b(black|jet|onyx|ebony|noir)\b", "Black", "#1C1C1E", "dark", "hitam gelap"),
    (r"\b(white|ivory|off[- ]?white|snow|chalk|cream|ecru)\b", "White / Ivory", "#F5F3EE", "neutral", "putih gading krem"),
    (r"\b(navy|midnight|indigo)\b", "Navy", "#1D2D44", "dark", "navy biru tua dongker"),
    (r"\b(grey|gray|charcoal|heather|silver|slate|ash)\b", "Charcoal / Gray", "#6E7075", "neutral", "abu charcoal"),
    (r"\b(beige|khaki|tan|sand|taupe|oatmeal|camel|nude)\b", "Beige / Sand", "#C8B89D", "earth", "beige krem khaki coklat muda"),
    (r"\b(brown|chocolate|espresso|cognac|chestnut|walnut|mocha|coffee)\b", "Brown / Earth", "#6B4423", "earth", "coklat tua earth"),
    (r"\b(olive|army|sage|moss|forest|emerald|green|mint|teal)\b", "Olive / Green", "#4F6347", "earth", "hijau olive sage"),
    (r"\b(blue|denim|cobalt|sky|chambray|turquoise|aqua)\b", "Blue / Denim", "#3B6998", "accent", "biru denim"),
    (r"\b(red|burgundy|wine|maroon|crimson|scarlet|rust|terracotta)\b", "Burgundy / Red", "#8C2D36", "accent", "merah marun burgundy"),
    (r"\b(pink|blush|rose|coral|peach|magenta|fuchsia|mauve)\b", "Rose / Pink", "#D48C95", "pastel", "pink dusty rose"),
    (r"\b(yellow|mustard|gold|amber|ochre)\b", "Mustard / Gold", "#C99A2E", "accent", "kuning mustard emas"),
    (r"\b(purple|violet|plum|lavender|lilac)\b", "Plum / Lavender", "#6E4C7A", "pastel", "ungu lavender plum"),
    (r"\b(orange|amber|tangerine|apricot)\b", "Terracotta / Orange", "#C96A3B", "accent", "oranye terracotta"),
]

MATERIAL_PATTERNS = [
    (r"\b(100% cotton|organic cotton|cotton)\b", "Cotton"),
    (r"\b(denim)\b", "Denim"),
    (r"\b(linen)\b", "Linen"),
    (r"\b(genuine leather|full[- ]?grain leather|leather)\b", "Leather"),
    (r"\b(suede|nubuck)\b", "Suede"),
    (r"\b(cashmere|merino|wool)\b", "Wool / Knit"),
    (r"\b(fleece|sherpa|velvet|corduroy)\b", "Fleece / Structured Knit"),
    (r"\b(silk|satin|chiffon)\b", "Chiffon / Satin"),
    (r"\b(canvas)\b", "Canvas"),
    (r"\b(mesh|breathable|knit)\b", "Breathable Mesh / Knit"),
    (r"\b(nylon|spandex|elastane|polyester)\b", "Poly-Performance Blend"),
]

SUBGROUP_TO_SUBCAT = {
    "T-Shirt, Tops & Blouses": "tshirt",
    "Shirts & Polo": "shirt",
    "Dresses & Jumpsuits": "dress",
    "Activewear & Athleisure": "tshirt",
    "Jeans & Denim": "jeans",
    "Pants & Trousers": "trousers",
    "Shorts": "shorts",
    "Skirts": "skirt",
    "Jackets, Coats & Blazers": "outer",
    "Sweaters & Hoodies": "knit_outer",
    "Scarves & Wraps": "hijab",
    "Sneakers & Athletic Shoes": "sneakers",
    "Sandals, Flats & Mules": "sandals",
    "Boots": "boots",
    "Formal Shoes, Loafers & Heels": "loafers",
    "Bags & Wallets": "bag",
    "Fashion Accessories": "accessories",
}

SUBGROUP_ID_SYNONYMS = {
    "T-Shirt, Tops & Blouses": "atasan kaos t-shirt blouse blus baju atas",
    "Shirts & Polo": "atasan kemeja shirt polo kerja kantor formal",
    "Dresses & Jumpsuits": "dress gamis terusan gaun kondangan formal",
    "Activewear & Athleisure": "olahraga sport gym santai kasual aktif",
    "Jeans & Denim": "bawahan celana jeans denim panjang kasual kuliah",
    "Pants & Trousers": "bawahan celana panjang chino bahan kerja kantor formal",
    "Shorts": "bawahan celana pendek santai kasual hangout",
    "Skirts": "bawahan rok skirt wanita kantor kasual",
    "Jackets, Coats & Blazers": "outer luaran jaket blazer coat jas kantor streetwear",
    "Sweaters & Hoodies": "outer knitwear sweater cardigan hoodie hangat kasual",
    "Scarves & Wraps": "hijab syal scarf selendang pashmina modest",
    "Sneakers & Athletic Shoes": "sepatu sneakers kets olahraga lari kasual kuliah",
    "Sandals, Flats & Mules": "sepatu sandal flats mules selop santai",
    "Boots": "sepatu boots kulit kasual formal",
    "Formal Shoes, Loafers & Heels": "sepatu formal loafers pantofel oxfords heels kantor kondangan",
    "Bags & Wallets": "tas bag ransel backpack tote sling crossbody dompet",
    "Fashion Accessories": "aksesoris topi cap kacamata ikat pinggang belt dasi",
}


def detect_color(text: str) -> tuple[str, str, str, str]:
    low = text.lower()
    for pat, cname, chex, cfam, cid in COLOR_PATTERNS:
        if re.search(pat, low):
            return cname, chex, cfam, cid
    return "Neutral Stone", "#8C857B", "neutral", "netral stone"


def detect_material(text: str, cat: str) -> str:
    low = text.lower()
    for pat, mat in MATERIAL_PATTERNS:
        if re.search(pat, low):
            return mat
    if cat == "sepatu":
        return "Synthetic / Textile Upper"
    if cat == "aksesoris":
        return "Woven / Synthetic Leather"
    return "Cotton-Poly Blend"


def infer_occasions_and_vibes(subgroup: str, title: str) -> tuple[list[str], list[str]]:
    low = title.lower()
    occs: set[str] = set()
    vibes: set[str] = set()

    if subgroup in ("Shirts & Polo", "Formal Shoes, Loafers & Heels", "Pants & Trousers") or any(
        w in low for w in ("blazer", "suit", "oxford", "dress shirt", "trouser", "chino", "work", "office", "business")
    ):
        occs.update(["kantor", "formal"])
        vibes.update(["smart_formal", "minimalist"])
    if subgroup in ("Dresses & Jumpsuits",) or any(w in low for w in ("evening", "cocktail", "wedding", "gown", "heels", "pump")):
        occs.update(["kondangan", "formal"])
        vibes.add("elegant")
    if subgroup in ("T-Shirt, Tops & Blouses", "Jeans & Denim", "Sneakers & Athletic Shoes", "Sweaters & Hoodies", "Shorts", "Sandals, Flats & Mules"):
        occs.update(["kuliah", "hangout", "santai"])
        vibes.add("casual_clean")
    if subgroup in ("Activewear & Athleisure",) or any(w in low for w in ("running", "athletic", "workout", "gym", "sport", "training")):
        occs.update(["olahraga", "santai"])
        vibes.add("sporty")
    if any(w in low for w in ("hoodie", "oversized", "cargo", "bomber", "street", "sneaker", "denim jacket")):
        vibes.add("streetwear")
    if not occs:
        occs.update(["hangout", "kuliah"])
    if not vibes:
        vibes.add("casual_clean")
    return sorted(occs), sorted(vibes)


def infer_hijab_friendly(category: str, subgroup: str, gender: str, title: str) -> bool:
    if gender == "pria":
        return False
    low = title.lower()
    if any(w in low for w in ("mini ", "crop ", "tank ", "sleeveless", "spaghetti", "halter", "short ", "shorts", "backless", "sheer", "strapless", "camisole", "romper")):
        return False
    if subgroup in ("Shorts",):
        return False
    if category in ("sepatu", "aksesoris", "outer_hijab"):
        return True
    if subgroup in ("Pants & Trousers", "Jeans & Denim"):
        return True
    if subgroup == "Skirts":
        return any(w in low for w in ("maxi", "midi", "long", "pleated"))
    if subgroup in ("Shirts & Polo", "T-Shirt, Tops & Blouses", "Dresses & Jumpsuits"):
        return any(w in low for w in ("long sleeve", "maxi", "tunic", "blouse", "button", "collar", "modest"))
    return False


def clean_title(title: str) -> str:
    t = re.sub(r"\s+", " ", str(title)).strip()
    if len(t) <= 95:
        return t
    # Trim cleanly at word boundary around 95 chars
    cut = t[:95].rsplit(" ", 1)[0]
    return cut.rstrip(",;-/ ")


def main() -> None:
    df = pd.read_csv(CLEAN_PRODUCTS, low_memory=False)
    preds = pd.read_csv(SKU_PREDS, low_memory=False)
    merged = df.merge(preds, on="parent_asin", how="inner")

    # Prioritize rows with hi_res image, clean brand name, and stratified across all 4 clusters & both genders
    selected_parts = []
    rng = np.random.default_rng(42)

    for cat, quota in CATEGORY_QUOTAS.items():
        pool = merged[merged["looku_category"] == cat].copy()
        # Score visual & metadata cleanliness (does NOT bias demand tier; preserves all 4 ML clusters!)
        pool["has_good_title"] = (pool["title_char_len"].between(20, 160)).astype(int)
        # Stratify proportionally by ml_cluster_id and gender
        strat_groups = pool.groupby(["ml_cluster_id", "gender"], sort=True)
        total_pool = len(pool)
        picks = []
        used_asins = set()

        for (_, _), grp in strat_groups:
            target_n = max(1, int(round(quota * len(grp) / total_pool)))
            grp_sorted = grp.sort_values(
                by=["has_hi_res", "has_good_title", "num_images"],
                ascending=[False, False, False],
            )
            # Sample deterministically from top clean pool (top 2x target_n) to preserve diversity across brands
            cand = grp_sorted.head(min(len(grp_sorted), max(target_n * 3, target_n + 20)))
            take = min(len(cand), target_n)
            idx = rng.choice(cand.index.to_numpy(), size=take, replace=False)
            chosen = cand.loc[idx]
            picks.append(chosen)
            used_asins.update(chosen["parent_asin"].tolist())

        cat_df = pd.concat(picks, ignore_index=True)
        # Adjust exact quota
        if len(cat_df) > quota:
            cat_df = cat_df.sample(n=quota, random_state=42)
        elif len(cat_df) < quota:
            rem = pool[~pool["parent_asin"].isin(used_asins)]
            need = min(len(rem), quota - len(cat_df))
            if need > 0:
                cat_df = pd.concat([cat_df, rem.sample(n=need, random_state=42)], ignore_index=True)
        selected_parts.append(cat_df)

    final_df = pd.concat(selected_parts, ignore_index=True)
    # Sort neatly by category then real rating_number descending so top catalog view feels editorial
    final_df = final_df.sort_values(by=["looku_category", "rating_number"], ascending=[True, False]).reset_index(drop=True)

    catalog = []
    for _, row in final_df.iterrows():
        asin = str(row["parent_asin"])
        raw_title = str(row["title"])
        title_clean = clean_title(raw_title)
        brand = str(row["store"]).strip()
        cat = str(row["looku_category"])
        subgroup = str(row["subgroup"])
        subcat = SUBGROUP_TO_SUBCAT.get(subgroup, "tshirt")
        gender = str(row["gender"])
        feats = str(row["features_snippet"]) if pd.notna(row["features_snippet"]) else ""
        text_for_nlp = f"{raw_title} {feats}"

        cname, chex, cfam, cid_color = detect_color(text_for_nlp)
        material = detect_material(text_for_nlp, cat)
        occasions, vibes = infer_occasions_and_vibes(subgroup, raw_title)
        hijab_ok = infer_hijab_friendly(cat, subgroup, gender, raw_title)

        price_usd = round(float(row["price_usd"]), 2)
        price_rp = int(round(price_usd * USD_TO_IDR / 1000.0) * 1000)

        img_url = str(row["image_hi_res"]).strip() if pd.notna(row["image_hi_res"]) and str(row["image_hi_res"]).startswith("http") else str(row["image_large"]).strip()
        amz_url = f"https://www.amazon.com/dp/{asin}"

        gender_syn = "wanita cewek perempuan women" if gender == "wanita" else "pria cowok laki men"
        hijab_syn = "hijab modest syari muslimah" if hijab_ok else ""
        syn = SUBGROUP_ID_SYNONYMS.get(subgroup, "")
        search_text = " ".join(
            [
                raw_title.lower(),
                brand.lower(),
                cat,
                subcat,
                subgroup.lower(),
                syn,
                gender_syn,
                hijab_syn,
                cname.lower(),
                cid_color,
                material.lower(),
                " ".join(occasions),
                " ".join(vibes),
            ]
        )
        search_text = re.sub(r"\s+", " ", search_text).strip()

        catalog.append({
            "id": asin,
            "parentAsin": asin,
            "name": title_clean,
            "brand": brand,
            "category": cat,
            "subCategory": subcat,
            "subgroup": subgroup,
            "gender": gender,
            "hijabFriendly": hijab_ok,
            "colorName": cname,
            "colorHex": chex,
            "colorFamily": cfam,
            "material": material,
            "priceUsd": price_usd,
            "priceRp": price_rp,
            "occasions": occasions,
            "vibes": vibes,
            "skinTones": ["fair", "light", "medium", "tan", "deep"],
            "imageUrl": img_url,
            "productUrl": amz_url,
            "shopeeQuery": f"{brand} {title_clean}",
            "shopeeUrl": amz_url,
            "rating": round(float(row["average_rating"]), 2),
            "soldCount": int(row["rating_number"]),  # Real Amazon verified review count (demand proxy)
            "releaseYear": int(row["release_year"]),
            "productAgeDays": int(row["product_age_days"]),
            "numImages": int(row["num_images"]),
            "numFeatures": int(row["num_features"]),
            "descriptionLen": int(row["description_len"]),
            "storeSkuCount": int(row["store_sku_count"]),
            "mlPredictedReviews": round(float(row["ml_predicted_reviews"]), 1),
            "mlHighDemandProb": round(float(row["ml_high_demand_prob"]), 4),
            "mlSegmentName": str(row["ml_segment_name"]),
            "source": "amazon_reviews_2023_ucsd",
            "searchText": search_text,
        })

    OUT_CATALOG.write_text(json.dumps(catalog, indent=2, ensure_ascii=False), encoding="utf-8")

    preproc = json.loads(PREPROC_REPORT.read_text(encoding="utf-8"))
    ingest_rep = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "datasetSource": "McAuley-Lab/Amazon-Reviews-2023 (Clothing_Shoes_and_Jewelry, Hou et al. 2024, UCSD)",
        "rawProductsScanned": preproc["products"]["rawRows"],
        "cleanProductsPool": preproc["products"]["cleanRows"],
        "finalSkuCount": len(catalog),
        "uniqueBrandsInCatalog": len({x["brand"] for x in catalog}),
        "fxBenchmarkUsdToIdr": USD_TO_IDR,
        "categoryDistribution": {
            cat: sum(1 for x in catalog if x["category"] == cat) for cat in CATEGORY_QUOTAS
        },
        "genderDistribution": {
            "wanita": sum(1 for x in catalog if x["gender"] == "wanita"),
            "pria": sum(1 for x in catalog if x["gender"] == "pria"),
        },
        "hijabFriendlyCount": sum(1 for x in catalog if x["hijabFriendly"]),
        "segmentDistribution": {
            seg: sum(1 for x in catalog if x["mlSegmentName"] == seg)
            for seg in sorted({x["mlSegmentName"] for x in catalog})
        },
    }
    OUT_INGEST_REPORT.write_text(json.dumps(ingest_rep, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(ingest_rep, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
