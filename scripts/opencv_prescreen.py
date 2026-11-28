"""
Stage 2A Fast OpenCV Face Pre-Screen (`scripts/opencv_prescreen.py`)
Scans staged packshot images and rejects obvious frontal/profile human faces
before Gemini 2.5 Flash Vision performs the full body/hand/leg/size-chart audit.
"""
import json
import os
import sys
import cv2
import numpy as np
from PIL import Image

ROOT = os.getcwd()
STAGING_JSON = os.path.join(ROOT, "data", "packshot-staging.json")
OUT_JSON = os.path.join(ROOT, "data", "packshot-opencv-report.json")

with open(STAGING_JSON, "r", encoding="utf-8") as f:
    items = json.load(f)

haar_dir = cv2.data.haarcascades
face_default = cv2.CascadeClassifier(os.path.join(haar_dir, "haarcascade_frontalface_default.xml"))
face_alt2 = cv2.CascadeClassifier(os.path.join(haar_dir, "haarcascade_frontalface_alt2.xml"))
face_profile = cv2.CascadeClassifier(os.path.join(haar_dir, "haarcascade_profileface.xml"))

rejected = {}
kept = 0

for it in items:
    fpath = it.get("stagingFile", "")
    if not os.path.exists(fpath):
        rejected[it["fileName"]] = "missing_file"
        continue
    try:
        pil_img = Image.open(fpath).convert("RGB")
        arr = np.array(pil_img)
        h, w = arr.shape[:2]
        if h < 120 or w < 120:
            rejected[it["fileName"]] = "too_small"
            continue

        gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY)
        # Focus face detection primarily on upper 65% of image (reduces false positives on shoes/patterns)
        upper = gray[: int(h * 0.65), :]
        f1 = face_default.detectMultiScale(upper, scaleFactor=1.1, minNeighbors=5, minSize=(28, 28))
        f2 = face_alt2.detectMultiScale(upper, scaleFactor=1.1, minNeighbors=5, minSize=(28, 28))
        f3 = face_profile.detectMultiScale(upper, scaleFactor=1.1, minNeighbors=5, minSize=(28, 28))

        if len(f1) > 0 or len(f2) > 0 or len(f3) > 0:
            # Confirm skin-like tone inside detected face box to avoid rejecting patterned shirts/scarves
            boxes = list(f1) + list(f2) + list(f3)
            has_skin_face = False
            hsv = cv2.cvtColor(arr, cv2.COLOR_RGB2HSV)
            ycrcb = cv2.cvtColor(arr, cv2.COLOR_RGB2YCrCb)
            for (x, y, bw, bh) in boxes:
                roi_ycc = ycrcb[y : y + bh, x : x + bw]
                cr = roi_ycc[:, :, 1]
                cb = roi_ycc[:, :, 2]
                skin = (cr >= 133) & (cr <= 175) & (cb >= 77) & (cb <= 127)
                skin_ratio = float(np.mean(skin))
                if skin_ratio >= 0.22:
                    has_skin_face = True
                    break
            if has_skin_face:
                rejected[it["fileName"]] = "opencv_face_detected"
                continue

        kept += 1
    except Exception as e:
        rejected[it["fileName"]] = f"decode_error:{e}"

report = {"total": len(items), "kept": kept, "rejectedCount": len(rejected), "rejected": rejected}
with open(OUT_JSON, "w", encoding="utf-8") as f:
    json.dump(report, f, indent=2)

print(f"OpenCV pre-screen done: total={len(items)} kept={kept} rejected={len(rejected)}")
