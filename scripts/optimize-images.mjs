#!/usr/bin/env node
/**
 * LookU Automated Image Optimizer (`npm run optimize:images`)
 *
 * Scans public/looks, public/parts, and public/products:
 * 1. Converts any newly added .jpg / .jpeg / .png files to pre-sized .webp
 *    (looks: 720px, products: 480px, parts: 420px @ quality 80) and removes
 *    the raw source file once the .webp output is verified.
 * 2. Also checks any .webp files whose width exceeds the folder's target max
 *    width (or when --recompress is passed) and downscales them in-place.
 */

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const FOLDERS = [
  { dir: "public/looks", maxWidth: 720, quality: 80, label: "Lookbook Hero (4:5)" },
  { dir: "public/parts", maxWidth: 420, quality: 80, label: "Cropped Garment Parts" },
  { dir: "public/products", maxWidth: 480, quality: 80, label: "Official SKU Packshots" },
];

const forceRecompress = process.argv.includes("--recompress");

async function processFolder(cfg) {
  const absDir = path.resolve(process.cwd(), cfg.dir);
  if (!fs.existsSync(absDir)) {
    console.log(`[skip] ${cfg.dir} tidak ditemukan.`);
    return { converted: 0, resizedWebp: 0, skippedWebp: 0, beforeBytes: 0, afterBytes: 0 };
  }

  const entries = fs.readdirSync(absDir);
  let converted = 0;
  let resizedWebp = 0;
  let skippedWebp = 0;
  let beforeBytes = 0;
  let afterBytes = 0;

  for (const file of entries) {
    const inPath = path.join(absDir, file);
    const stat = fs.statSync(inPath);
    if (!stat.isFile()) continue;

    // Case A: Raw .jpg / .jpeg / .png dropped into folder -> convert to .webp
    if (/\.(jpe?g|png)$/i.test(file)) {
      const outName = file.replace(/\.(jpe?g|png)$/i, ".webp");
      const outPath = path.join(absDir, outName);
      beforeBytes += stat.size;

      await sharp(inPath)
        .rotate()
        .resize({ width: cfg.maxWidth, withoutEnlargement: true })
        .webp({ quality: cfg.quality, effort: 5, smartSubsample: true })
        .toFile(outPath);

      const outStat = fs.statSync(outPath);
      if (!outStat.size) {
        throw new Error(`Gagal mengonversi ${inPath}: output kosong`);
      }

      afterBytes += outStat.size;
      fs.unlinkSync(inPath);
      converted++;
      continue;
    }

    // Case B: Existing .webp -> check if oversized (> maxWidth) or --recompress
    if (/\.webp$/i.test(file)) {
      const meta = await sharp(inPath).metadata();
      const needsResize = (meta.width && meta.width > cfg.maxWidth) || forceRecompress;

      if (needsResize) {
        beforeBytes += stat.size;
        const tmpPath = `${inPath}.tmp`;
        await sharp(inPath)
          .rotate()
          .resize({ width: cfg.maxWidth, withoutEnlargement: true })
          .webp({ quality: cfg.quality, effort: 5, smartSubsample: true })
          .toFile(tmpPath);

        const tmpStat = fs.statSync(tmpPath);
        if (tmpStat.size > 0) {
          fs.renameSync(tmpPath, inPath);
          afterBytes += tmpStat.size;
          resizedWebp++;
        } else {
          fs.unlinkSync(tmpPath);
          afterBytes += stat.size;
        }
      } else {
        beforeBytes += stat.size;
        afterBytes += stat.size;
        skippedWebp++;
      }
    }
  }

  const kbBefore = (beforeBytes / 1024).toFixed(1);
  const kbAfter = (afterBytes / 1024).toFixed(1);
  console.log(
    `✔ ${cfg.dir.padEnd(16)} (${cfg.label}): ${converted} baru dikonversi, ${resizedWebp} .webp di-resize, ${skippedWebp} .webp sudah optimal | ${kbBefore} KB -> ${kbAfter} KB`
  );

  return { converted, resizedWebp, skippedWebp, beforeBytes, afterBytes };
}

(async () => {
  console.log("=== LookU Image Optimizer (WebP Pre-Sizing Pipeline) ===");
  let totalConverted = 0;
  let totalResized = 0;
  let totalSkipped = 0;
  let totalBefore = 0;
  let totalAfter = 0;

  for (const cfg of FOLDERS) {
    const res = await processFolder(cfg);
    totalConverted += res.converted;
    totalResized += res.resizedWebp;
    totalSkipped += res.skippedWebp;
    totalBefore += res.beforeBytes;
    totalAfter += res.afterBytes;
  }

  const savedKb = ((totalBefore - totalAfter) / 1024).toFixed(1);
  console.log("---------------------------------------------------------");
  console.log(
    `Selesai! ${totalConverted} file baru dikonversi ke .webp, ${totalResized} .webp di-resize, ${totalSkipped} file sudah optimal. Total ukuran: ${(totalAfter / 1024).toFixed(1)} KB (hemat ${savedKb} KB).`
  );
})();
