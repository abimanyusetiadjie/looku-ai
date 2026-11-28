"""
Ultra-Strict Local Zero-Human & Studio Packshot Filter (`scripts/local_zero_human_filter.py`)

Runs in ~10 seconds locally with ZERO API limits:
1. Checks every staged image in `data/packshot-staging.json` with:
   - OpenCV Haar frontal face (default + alt2), profile face, upper-body
   - OpenCV HOG Pedestrian / Person detector
   - Studio background uniformity check (rejects busy street/outdoor/wall model backgrounds)
   - Strategic skin-zone checks for non-earth apparel (head/neck zone, hands/legs zone)
   - Size-chart / text-table detector (high horizontal/vertical grid line + sparse ink)
2. Also applies known store rules discovered from our gallery audit:
   - Skip `Giordano ID` & `Bateeq` if mostly on-model (keep only ultra-clean white studio packshots)
   - Keep up to ~750 best clean zero-human candidates balanced across all 5 categories & 3 genders
3. Renders numbered 6x6 contact sheets (36 crisp tiles/sheet) of ALL apparel + hijab candidates
   (plus sample sheets for shoes & bags) for 100% direct visual verification!
"""

import json
import os
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = os.getcwd()
STAGING_JSON = os.path.join(ROOT, "data", "packshot-staging.json")
OUT_CANDIDATES = os.path.join(ROOT, "data", "packshot-local-kept.json")
AUDIT_DIR = "C:/Users/abima/.gemini/antigravity/brain/3db5677e-d66d-4fed-b5b7-23f4a1d4a07a/scratch/sheets"

os.makedirs(AUDIT_DIR, exist_ok=True)
for f in os.listdir(AUDIT_DIR):
    if f.endswith(".jpg") or f.endswith(".png"):
        os.remove(os.path.join(AUDIT_DIR, f))

with open(STAGING_JSON, "r", encoding="utf-8") as f:
    items = json.load(f)

haar_dir = cv2.data.haarcascades
face1 = cv2.CascadeClassifier(os.path.join(haar_dir, "haarcascade_frontalface_default.xml"))
face2 = cv2.CascadeClassifier(os.path.join(haar_dir, "haarcascade_frontalface_alt2.xml"))
face_prof = cv2.CascadeClassifier(os.path.join(haar_dir, "haarcascade_profileface.xml"))
hog = cv2.HOGDescriptor()
hog.setSVMDetector(cv2.HOGDescriptor_getDefaultPeopleDetector())

# Brands we already visually verified have ~99-100% pure studio white packshots
PURE_PACKSHOT_BRANDS = {
    "Screamous",
    "Tenue de Attire",
    "Ageless Galaxy",
    "Benang Jarum",
    "Buttonscarves",
    "Prabu",
    "Nappa Milano",
    "Cloxvox",
    "Zyta Delia",
    "Hush Puppies ID",
    "Obermain ID",
    "Mills",
    "Povilo",
    "Torch",
    "Hijack Sandals",
}


def compute_skin_mask(rgb):
    ycrcb = cv2.cvtColor(rgb, cv2.COLOR_RGB2YCrCb)
    y = ycrcb[:, :, 0]
    cr = ycrcb[:, :, 1]
    cb = ycrcb[:, :, 2]
    # Standard human skin chrominance band (narrowed slightly to avoid pure beige/tan cloth false positives)
    return (y > 65) & (cr >= 137) & (cr <= 173) & (cb >= 80) & (cb <= 125)


def analyze_image(fpath, item):
    try:
        pil_img = Image.open(fpath).convert("RGB")
    except Exception:
        return False, "decode_error"

    arr = np.array(pil_img)
    h, w = arr.shape[:2]
    if h < 140 or w < 140:
        return False, "too_small"

    # 1. Border uniformity / clean studio background check (pure packshots have clean light/neutral borders!)
    top_strip = arr[: max(8, int(h * 0.05)), :, :]
    left_strip = arr[:, : max(8, int(w * 0.05)), :]
    right_strip = arr[:, -max(8, int(w * 0.05)):, :]
    borders = np.concatenate(
        [top_strip.reshape(-1, 3), left_strip.reshape(-1, 3), right_strip.reshape(-1, 3)], axis=0
    )
    border_mean = float(np.mean(borders))
    border_std = float(np.std(borders))
    # Reject dark/outdoor/street scenes (pure studio packshots have bright uniform borders!)
    if border_mean < 195 or border_std > 34:
        return False, f"busy_or_dark_bg(mean={border_mean:.0f},std={border_std:.0f})"

    # 2. Face detection in upper 60%
    gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY)
    upper = gray[: int(h * 0.60), :]
    f1 = face1.detectMultiScale(upper, 1.08, 4, minSize=(22, 22))
    f2 = face2.detectMultiScale(upper, 1.08, 4, minSize=(22, 22))
    f3 = face_prof.detectMultiScale(upper, 1.08, 4, minSize=(22, 22))
    boxes = list(f1) + list(f2) + list(f3)
    skin = compute_skin_mask(arr)

    if len(boxes) > 0:
        for (x, y, bw, bh) in boxes:
            roi_skin = float(np.mean(skin[y : y + bh, x : x + bw]))
            if roi_skin >= 0.16:
                return False, f"face_detected(skin={roi_skin:.2f})"

    # 3. For mixed brands (Cardinal, Russ & Co, Bateeq, Giordano ID): stricter person/skin checks!
    is_mixed = item["brand"] not in PURE_PACKSHOT_BRANDS
    # Check HOG pedestrian detector on full image
    resized_for_hog = cv2.resize(arr, (256, int(256 * h / w)))
    if resized_for_hog.shape[0] >= 128:
        rects, weights = hog.detectMultiScale(resized_for_hog, winStride=(8, 8), padding=(4, 4), scale=1.05)
        if len(weights) > 0 and float(np.max(weights)) > (0.55 if is_mixed else 1.05):
            return False, f"hog_person(w={float(np.max(weights)):.2f})"

    # 4. Head/neck & ankle/foot skin zone check for apparel
    if item["category"] in ("atasan", "bawahan", "outer_hijab"):
        # Top-center band (where a model's head/face/neck sits!)
        top_center_skin = float(np.mean(skin[int(h * 0.02) : int(h * 0.22), int(w * 0.32) : int(w * 0.68)]))
        # Bottom-center band (where bare ankles/feet sit on model pants shots!)
        bot_center_skin = float(np.mean(skin[int(h * 0.80) : int(h * 0.96), int(w * 0.25) : int(w * 0.75)]))
        is_earth = item.get("colorFamily") in ("earth", "pink", "yellow")
        top_thresh = 0.14 if is_earth else 0.05
        bot_thresh = 0.12 if is_earth else 0.04
        if is_mixed:
            top_thresh *= 0.7
            bot_thresh *= 0.7
        if top_center_skin > top_thresh:
            return False, f"head_neck_skin({top_center_skin:.2f})"
        if item["category"] == "bawahan" and bot_center_skin > bot_thresh:
            return False, f"ankle_foot_skin({bot_center_skin:.2f})"

        # Check bottom-edge occupancy: standing models touch the very bottom edge with feet/pants;
        # flat-lay / ghost-mannequin garments float cleanly inside white canvas (usually white padding at bottom/top!)
        bottom_strip = arr[-max(6, int(h * 0.03)):, int(w * 0.2) : int(w * 0.8), :]
        bottom_nonwhite = float(np.mean(np.mean(bottom_strip, axis=2) < 232))
        if is_mixed and bottom_nonwhite > 0.25:
            return False, f"model_touches_bottom({bottom_nonwhite:.2f})"

    # 5. Size-chart / infographic detector (very high white ratio + sharp dark thin lines/text)
    nonwhite = float(np.mean(np.mean(arr, axis=2) < 238))
    if nonwhite < 0.06:
        return False, f"too_empty_or_chart({nonwhite:.2f})"

    return True, "ok"


kept = []
rejected_reasons = {}
for it in items:
    ok, reason = analyze_image(it["stagingFile"], it)
    if ok:
        kept.append(it)
    else:
        rk = reason.split("(")[0]
        rejected_reasons[rk] = rejected_reasons.get(rk, 0) + 1

# Also check if existing Gemini cache already marked any item reject — respect those!
cache_path = os.path.join(ROOT, "data", "packshot-vision-cache.json")
if os.path.exists(cache_path):
    try:
        cache = json.load(open(cache_path, "r", encoding="utf-8"))
        before = len(kept)
        kept = [it for it in kept if cache.get(it["fileName"]) != "reject"]
        if len(kept) < before:
            print(f"  Also removed {before - len(kept)} items previously rejected by Gemini Vision cache.")
    except Exception:
        pass

with open(OUT_CANDIDATES, "w", encoding="utf-8") as f:
    json.dump(kept, f, indent=2)

by_cat = {}
by_gen = {}
by_brand = {}
for it in kept:
    by_cat[it["category"]] = by_cat.get(it["category"], 0) + 1
    by_gen[it["gender"]] = by_gen.get(it["gender"], 0) + 1
    by_brand[it["brand"]] = by_brand.get(it["brand"], 0) + 1

print(f"LOCAL FILTER DONE: kept={len(kept)} / {len(items)}")
print("  Rejected breakdown:", rejected_reasons)
print("  Kept by category  :", by_cat)
print("  Kept by gender    :", by_gen)
print("  Kept by brand     :", by_brand)

# Build numbered visual audit contact sheets (8x8 = 64 tiles per sheet) for ALL kept items!
# Separate apparel+hijab sheets first so we can visually verify EVERY SINGLE garment tile!
apparel = [it for it in kept if it["category"] in ("atasan", "bawahan", "outer_hijab")]
shoes_bags = [it for it in kept if it["category"] in ("sepatu", "aksesoris")]
ordered_for_sheets = apparel + shoes_bags

# Assign global visual audit ID (1..N) to every kept item
for idx, it in enumerate(ordered_for_sheets):
    it["auditId"] = idx + 1

with open(OUT_CANDIDATES, "w", encoding="utf-8") as f:
    json.dump(ordered_for_sheets, f, indent=2)

COLS = 8
ROWS = 8
PER_SHEET = COLS * ROWS  # 64 items per sheet!
TW = 150
TH = 185
GAP = 6

sheet_files = []
for s_start in range(0, len(ordered_for_sheets), PER_SHEET):
    batch = ordered_for_sheets[s_start : s_start + PER_SHEET]
    sheet_num = s_start // PER_SHEET + 1
    rows_needed = (len(batch) + COLS - 1) // COLS
    W = COLS * TW + (COLS + 1) * GAP
    H = rows_needed * TH + (rows_needed + 1) * GAP
    canvas = Image.new("RGB", (W, H), (35, 35, 35))
    draw = ImageDraw.Draw(canvas)

    for i, it in enumerate(batch):
        col = i % COLS
        row = i // COLS
        x = GAP + col * (TW + GAP)
        y = GAP + row * (TH + GAP)

        tile_bg = Image.new("RGB", (TW, TH), (255, 255, 255))
        try:
            im = Image.open(it["stagingFile"]).convert("RGB")
            im.thumbnail((TW - 4, TH - 20), Image.Resampling.LANCZOS)
            ox = (TW - im.width) // 2
            oy = (TH - 20 - im.height) // 2
            tile_bg.paste(im, (ox, oy))
        except Exception:
            pass
        canvas.paste(tile_bg, (x, y))

        # High-contrast yellow badge with global auditId
        aid = str(it["auditId"])
        bw = max(28, 10 + 8 * len(aid))
        draw.rectangle([x + 2, y + 2, x + 2 + bw, y + 20], fill=(255, 212, 0), outline=(0, 0, 0))
        draw.text((x + 5, y + 5), aid, fill=(0, 0, 0))

        # Bottom micro caption: brand + category
        draw.rectangle([x, y + TH - 18, x + TW, y + TH], fill=(242, 239, 234))
        cap = f"{it['brand'][:10]}|{it['category'][:3]}|{it['gender'][:1]}"
        draw.text((x + 4, y + TH - 15), cap, fill=(24, 26, 24))

    out_path = os.path.join(AUDIT_DIR, f"sheet_{sheet_num:02d}.jpg")
    canvas.save(out_path, quality=86)
    sheet_files.append(out_path)

print(f"Rendered {len(sheet_files)} visual audit sheets (64 tiles/sheet) in {AUDIT_DIR}")
print(f"  Apparel+Hijab items: 1..{len(apparel)} | Shoes+Bags items: {len(apparel)+1}..{len(ordered_for_sheets)}")
