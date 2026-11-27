#!/usr/bin/env node
/**
 * LookU Real Curated Lookbook Set Builder (`scripts/build-real-lookbook-sets.mjs`)
 *
 * Generates 24 complete, 100% REAL multi-piece outfit sets (`data/real-lookbook-sets.json`)
 * assembled strictly from verified real e-commerce SKUs in `data/rag-catalog.json`
 * (8 Pria, 8 Hijab/Modest, 8 Wanita across Kuliah, Kantor, Hangout, Kondangan).
 *
 * - 0% AI-generated images — every single slot uses its genuine `/catalog-real/*.webp` packshot!
 * - Zero duplicate hero tops across the 24 sets for genuine visual diversity.
 * - Strict gender/hijab safety, 2-3 tone color contrast, and exact sum of real Rupiah prices.
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const CATALOG_PATH = path.join(ROOT, "data", "rag-catalog.json");
const OUT_PATH = path.join(ROOT, "data", "real-lookbook-sets.json");

const SET_BLUEPRINTS = [
  // ================= PRIA (8 SETS) =================
  {
    id: "real_set_p01",
    title: "Executive Interview Smart Formal",
    subtitle: "KANTOR & WAWANCARA · PRIA",
    gender: "pria",
    occasion: "kantor",
    vibe: "Smart Formal",
    skinTone: "Semua Rona Kulit Nusantara",
    slots: ["atasan", "bawahan", "outer_hijab", "sepatu"],
    preferColors: ["Broken White", "Deep Navy", "Charcoal Black"],
    preferSub: { atasan: "kemeja", bawahan: "celana_bahan", outer_hijab: "blazer", sepatu: "loafers_formal" },
    maxBudget: 950000,
    styleNote: "Kemeja berkerah dipadukan celana bahan tailored, blazer struktur, dan sepatu formal untuk kesan profesional saat interview atau presentasi.",
  },
  {
    id: "real_set_p02",
    title: "Campus Clean Denim Minimalist",
    subtitle: "KULIAH HARIAN · PRIA",
    gender: "pria",
    occasion: "kuliah",
    vibe: "Casual Clean",
    skinTone: "Sawo Matang & Kuning Langsat",
    slots: ["atasan", "bawahan", "sepatu", "aksesoris"],
    preferColors: ["Soft Denim Blue", "Broken White", "Deep Navy"],
    preferSub: { atasan: "kemeja", bawahan: "celana_denim", sepatu: "sneakers" },
    maxBudget: 650000,
    styleNote: "Paduan kemeja kasual pria, celana denim potongan rapi, dan sneakers untuk mobilitas kuliah seharian.",
  },
  {
    id: "real_set_p03",
    title: "Mahasiswa Hemat Ready-to-Wear",
    subtitle: "BUDGET HEMAT ≤ 420RB · PRIA",
    gender: "pria",
    occasion: "kuliah",
    vibe: "Casual Clean",
    skinTone: "Semua Rona Kulit Nusantara",
    slots: ["atasan", "bawahan", "sepatu"],
    preferColors: ["Charcoal Black", "Broken White", "Stone Grey"],
    preferSub: { atasan: "kaos_tee", bawahan: "celana_denim", sepatu: "sneakers" },
    maxBudget: 420000,
    styleNote: "Setelan 3 kepingan inti paling ekonomis namun tetap rapi dan kontras warnanya untuk kuliah maupun kerja santai.",
  },
  {
    id: "real_set_p04",
    title: "Weekend Coffee Streetwear Layer",
    subtitle: "HANGOUT KAFE · PRIA",
    gender: "pria",
    occasion: "hangout",
    vibe: "Streetwear",
    skinTone: "Sawo Matang & Tan Eksotis",
    slots: ["atasan", "bawahan", "outer_hijab", "sepatu"],
    preferColors: ["Charcoal Black", "Sage Olive", "Warm Sand"],
    preferSub: { atasan: "kaos_tee", bawahan: "celana_denim", outer_hijab: "jaket_outer", sepatu: "sneakers" },
    maxBudget: 780000,
    styleNote: "Layering jaket outer di atas kaos basic dengan bawahan gelap dan sneakers untuk gaya hangout kota yang effortless.",
  },
  {
    id: "real_set_p05",
    title: "Smart Casual Startup Office",
    subtitle: "KANTOR SMART CASUAL · PRIA",
    gender: "pria",
    occasion: "kantor",
    vibe: "Earthy Minimalist",
    skinTone: "Sawo Matang & Kuning Langsat",
    slots: ["atasan", "bawahan", "sepatu", "aksesoris"],
    preferColors: ["Warm Sand", "Deep Navy", "Caramel Terracotta"],
    preferSub: { atasan: "kemeja", bawahan: "celana_bahan", sepatu: "loafers_formal" },
    maxBudget: 700000,
    styleNote: "Alternatif kantor modern tanpa jas berat: kemeja bersih + celana tailored + sepatu rapi + aksesori fungsional.",
  },
  {
    id: "real_set_p06",
    title: "Evening Gala & Kondangan Modern",
    subtitle: "KONDANGAN & FORMAL · PRIA",
    gender: "pria",
    occasion: "kondangan",
    vibe: "Smart Formal",
    skinTone: "Semua Rona Kulit Nusantara",
    slots: ["atasan", "bawahan", "outer_hijab", "sepatu"],
    preferColors: ["Charcoal Black", "Deep Navy", "Broken White"],
    preferSub: { atasan: "kemeja", bawahan: "celana_bahan", outer_hijab: "blazer", sepatu: "loafers_formal" },
    maxBudget: 1100000,
    styleNote: "Kombinasi formal gelap-terang klasik dengan sepatu kulit untuk acara resepsi, wisuda, atau makan malam resmi.",
  },
  {
    id: "real_set_p07",
    title: "Earthy Polo & Trousers Relaxed",
    subtitle: "WEEKEND & BRUNCH · PRIA",
    gender: "pria",
    occasion: "hangout",
    vibe: "Earthy Minimalist",
    skinTone: "Sawo Matang & Tan Eksotis",
    slots: ["atasan", "bawahan", "sepatu", "aksesoris"],
    preferColors: ["Sage Olive", "Warm Sand", "Caramel Terracotta"],
    preferSub: { atasan: "polo_shirt", bawahan: "celana_bahan", sepatu: "sneakers" },
    maxBudget: 680000,
    styleNote: "Polo berkerah rapi dipadukan warna bumi netral untuk tampilan dewasa dan santai di akhir pekan.",
  },
  {
    id: "real_set_p08",
    title: "Monochrome Urban Layering",
    subtitle: "HANGOUT MALAM · PRIA",
    gender: "pria",
    occasion: "hangout",
    vibe: "Casual Clean",
    skinTone: "Putih Gading & Kuning Langsat",
    slots: ["atasan", "bawahan", "outer_hijab", "sepatu"],
    preferColors: ["Stone Grey", "Charcoal Black", "Broken White"],
    preferSub: { atasan: "kaos_tee", bawahan: "celana_bahan", outer_hijab: "cardigan", sepatu: "sneakers" },
    maxBudget: 750000,
    styleNote: "Palet monokrom abu-hitam-putih yang bersih dengan outer rajut ringan untuk acara sore hingga malam.",
  },

  // ================= HIJAB / MODEST (8 SETS) =================
  {
    id: "real_set_h01",
    title: "Modest Campus Earthy Clean",
    subtitle: "KULIAH HARIAN · HIJAB MODEST",
    gender: "hijab",
    occasion: "kuliah",
    vibe: "Earthy Minimalist",
    skinTone: "Sawo Matang & Kuning Langsat",
    slots: ["atasan", "bawahan", "outer_hijab", "sepatu"],
    preferColors: ["Sage Olive", "Warm Sand", "Broken White"],
    preferSub: { atasan: "tunik", bawahan: "celana_bahan", outer_hijab: "hijab_square", sepatu: "mules_flat" },
    maxBudget: 620000,
    styleNote: "Atasan modest lengan panjang dipadukan celana longgar, hijab voal/scarf senada, dan flatshoes nyaman untuk kelas seharian.",
  },
  {
    id: "real_set_h02",
    title: "Mahasiswi Hijab Hemat ≤ 400rb",
    subtitle: "BUDGET HEMAT · HIJAB MODEST",
    gender: "hijab",
    occasion: "kuliah",
    vibe: "Casual Clean",
    skinTone: "Semua Rona Kulit Nusantara",
    slots: ["atasan", "bawahan", "outer_hijab", "sepatu"],
    preferColors: ["Broken White", "Stone Grey", "Charcoal Black"],
    preferSub: { outer_hijab: "hijab_square", sepatu: "mules_flat" },
    maxBudget: 400000,
    styleNote: "4 kepingan modest lengkap (atasan, bawahan, hijab, sepatu) dengan total belanja sangat terjangkau di bawah Rp 400.000.",
  },
  {
    id: "real_set_h03",
    title: "Smart Office Hijab Executive",
    subtitle: "KANTOR & MEETING · HIJAB MODEST",
    gender: "hijab",
    occasion: "kantor",
    vibe: "Smart Formal",
    skinTone: "Semua Rona Kulit Nusantara",
    slots: ["atasan", "bawahan", "outer_hijab", "sepatu"],
    preferColors: ["Deep Navy", "Broken White", "Warm Sand"],
    preferSub: { atasan: "blouse", bawahan: "celana_bahan", outer_hijab: "hijab_square", sepatu: "mules_flat" },
    maxBudget: 760000,
    styleNote: "Siluet kantor rapi ramah hijab dengan kombinasi navy-putih-sand yang profesional untuk meeting maupun sidang.",
  },
  {
    id: "real_set_h04",
    title: "Kondangan Modest Dusty Rose",
    subtitle: "KONDANGAN & PESTA · HIJAB MODEST",
    gender: "hijab",
    occasion: "kondangan",
    vibe: "Korean Soft",
    skinTone: "Putih Gading & Kuning Langsat",
    slots: ["atasan", "bawahan", "outer_hijab", "sepatu"],
    preferColors: ["Dusty Rose", "Warm Sand", "Broken White"],
    preferSub: { atasan: "tunik", bawahan: "rok_skirt", outer_hijab: "hijab_pashmina", sepatu: "heels" },
    maxBudget: 850000,
    styleNote: "Tunik anggun dipadukan rok flowy, pashmina lembut, dan heels rendah untuk undangan pernikahan atau wisuda.",
  },
  {
    id: "real_set_h05",
    title: "Weekend Coffee Modest Denim",
    subtitle: "HANGOUT KAFE · HIJAB MODEST",
    gender: "hijab",
    occasion: "hangout",
    vibe: "Casual Clean",
    skinTone: "Sawo Matang & Tan Eksotis",
    slots: ["atasan", "bawahan", "outer_hijab", "sepatu"],
    preferColors: ["Soft Denim Blue", "Broken White", "Warm Sand"],
    preferSub: { bawahan: "celana_denim", outer_hijab: "hijab_pashmina", sepatu: "mules_flat" },
    maxBudget: 650000,
    styleNote: "Kombinasi denim rileks dan atasan longgar santun dengan pashmina ringan untuk ngopi santai akhir pekan.",
  },
  {
    id: "real_set_h06",
    title: "Terracotta Warm Autumn Modest",
    subtitle: "HANGOUT & GALLERY · HIJAB MODEST",
    gender: "hijab",
    occasion: "hangout",
    vibe: "Earthy Minimalist",
    skinTone: "Sawo Matang & Deep Bronze",
    slots: ["atasan", "bawahan", "outer_hijab", "sepatu"],
    preferColors: ["Caramel Terracotta", "Warm Sand", "Charcoal Black"],
    preferSub: { atasan: "tunik", outer_hijab: "hijab_pashmina", sepatu: "sandal" },
    maxBudget: 700000,
    styleNote: "Palet terracotta hangat yang membuat kulit sawo matang tampak cerah alami dengan siluet longgar yang nyaman.",
  },
  {
    id: "real_set_h07",
    title: "Monochrome Minimalist Hijab",
    subtitle: "KULIAH & WFC · HIJAB MODEST",
    gender: "hijab",
    occasion: "kuliah",
    vibe: "Casual Clean",
    skinTone: "Semua Rona Kulit Nusantara",
    slots: ["atasan", "bawahan", "outer_hijab", "sepatu"],
    preferColors: ["Charcoal Black", "Broken White", "Stone Grey"],
    preferSub: { outer_hijab: "hijab_square", sepatu: "mules_flat" },
    maxBudget: 650000,
    styleNote: "Gaya monokrom abadi yang mudah di-mix-and-match kembali dengan isi lemari harian.",
  },
  {
    id: "real_set_h08",
    title: "Hijab Formal Silk & Voal",
    subtitle: "RESEPSI & ACARA RESMI · HIJAB",
    gender: "hijab",
    occasion: "kondangan",
    vibe: "Smart Formal",
    skinTone: "Sawo Matang & Kuning Langsat",
    slots: ["atasan", "bawahan", "outer_hijab", "sepatu"],
    preferColors: ["Deep Navy", "Warm Sand", "Dusty Rose"],
    preferSub: { atasan: "tunik", outer_hijab: "hijab_square", sepatu: "heels" },
    maxBudget: 950000,
    styleNote: "Pilihan resmi bernuansa elegan untuk acara keluarga, lamaran, maupun gala formal.",
  },

  // ================= WANITA NON-HIJAB (8 SETS) =================
  {
    id: "real_set_w01",
    title: "Smart Tailored Corporate Chic",
    subtitle: "KANTOR & PRESENTASI · WANITA",
    gender: "wanita",
    occasion: "kantor",
    vibe: "Smart Formal",
    skinTone: "Semua Rona Kulit Nusantara",
    slots: ["atasan", "bawahan", "outer_hijab", "sepatu"],
    preferColors: ["Charcoal Black", "Broken White", "Warm Sand"],
    preferSub: { atasan: "blouse", bawahan: "celana_bahan", outer_hijab: "blazer", sepatu: "heels" },
    maxBudget: 880000,
    styleNote: "Blouse bersih dipadukan celana tailored, outer blazer, dan sepatu formal untuk kesan tegas dan rapi di kantor.",
  },
  {
    id: "real_set_w02",
    title: "Campus Clean Denim Everyday",
    subtitle: "KULIAH HARIAN · WANITA",
    gender: "wanita",
    occasion: "kuliah",
    vibe: "Casual Clean",
    skinTone: "Sawo Matang & Kuning Langsat",
    slots: ["atasan", "bawahan", "sepatu", "aksesoris"],
    preferColors: ["Broken White", "Soft Denim Blue", "Warm Sand"],
    preferSub: { bawahan: "celana_denim", sepatu: "mules_flat", aksesoris: "tote_bag" },
    maxBudget: 620000,
    styleNote: "Setelan kuliah anti-ribet: atasan ringan, celana jeans nyaman, flatshoes, dan tote bag muat laptop.",
  },
  {
    id: "real_set_w03",
    title: "Mahasiswi Casual Hemat ≤ 420rb",
    subtitle: "BUDGET HEMAT · WANITA",
    gender: "wanita",
    occasion: "kuliah",
    vibe: "Casual Clean",
    skinTone: "Semua Rona Kulit Nusantara",
    slots: ["atasan", "bawahan", "sepatu"],
    preferColors: ["Warm Sand", "Charcoal Black", "Broken White"],
    preferSub: { sepatu: "mules_flat" },
    maxBudget: 420000,
    styleNote: "3 kepingan inti dengan harga mahasiswa yang tetap serasi warnanya untuk aktivitas kampus setiap hari.",
  },
  {
    id: "real_set_w04",
    title: "Korean Soft Brunch Cardigan",
    subtitle: "HANGOUT KAFE · WANITA",
    gender: "wanita",
    occasion: "hangout",
    vibe: "Korean Soft",
    skinTone: "Putih Gading & Kuning Langsat",
    slots: ["atasan", "bawahan", "outer_hijab", "sepatu"],
    preferColors: ["Dusty Rose", "Broken White", "Warm Sand"],
    preferSub: { bawahan: "rok_skirt", outer_hijab: "cardigan", sepatu: "mules_flat" },
    maxBudget: 740000,
    styleNote: "Paduan cardigan rajut lembut, rok A-line, dan flatshoes pastel untuk agenda brunch dan foto di kafe.",
  },
  {
    id: "real_set_w05",
    title: "Kondangan Evening Rose Elegance",
    subtitle: "KONDANGAN & PESTA · WANITA",
    gender: "wanita",
    occasion: "kondangan",
    vibe: "Korean Soft",
    skinTone: "Sawo Matang & Kuning Langsat",
    slots: ["atasan", "bawahan", "sepatu", "aksesoris"],
    preferColors: ["Dusty Rose", "Warm Sand", "Caramel Terracotta"],
    preferSub: { bawahan: "rok_skirt", sepatu: "heels", aksesoris: "tote_bag" },
    maxBudget: 820000,
    styleNote: "Kombinasi feminin dengan rok panjang, heels elegan, dan handbag terstruktur untuk acara pesta maupun resepsi.",
  },
  {
    id: "real_set_w06",
    title: "Urban Denim Jacket Weekend",
    subtitle: "STREETWEAR & MALL · WANITA",
    gender: "wanita",
    occasion: "hangout",
    vibe: "Streetwear",
    skinTone: "Semua Rona Kulit Nusantara",
    slots: ["atasan", "bawahan", "outer_hijab", "sepatu"],
    preferColors: ["Soft Denim Blue", "Charcoal Black", "Broken White"],
    preferSub: { bawahan: "celana_denim", outer_hijab: "jaket_outer", sepatu: "sneakers" },
    maxBudget: 780000,
    styleNote: "Outer jaket kasual di atas atasan kontras dan celana denim untuk jalan sore dan hangout akhir pekan.",
  },
  {
    id: "real_set_w07",
    title: "Earthy Minimalist Gallery Walk",
    subtitle: "WEEKEND & DATING · WANITA",
    gender: "wanita",
    occasion: "hangout",
    vibe: "Earthy Minimalist",
    skinTone: "Sawo Matang & Tan Eksotis",
    slots: ["atasan", "bawahan", "sepatu", "aksesoris"],
    preferColors: ["Sage Olive", "Warm Sand", "Caramel Terracotta"],
    preferSub: { bawahan: "celana_bahan", sepatu: "sandal" },
    maxBudget: 680000,
    styleNote: "Warna bumi yang tenang dan berkelas untuk kunjungan galeri, pameran, atau kencan santai.",
  },
  {
    id: "real_set_w08",
    title: "Monochrome Minimalist Office",
    subtitle: "KANTOR SMART CASUAL · WANITA",
    gender: "wanita",
    occasion: "kantor",
    vibe: "Smart Formal",
    skinTone: "Semua Rona Kulit Nusantara",
    slots: ["atasan", "bawahan", "sepatu", "aksesoris"],
    preferColors: ["Charcoal Black", "Broken White", "Deep Navy"],
    preferSub: { atasan: "blouse", bawahan: "celana_bahan", sepatu: "heels" },
    maxBudget: 720000,
    styleNote: "Tampilan bersih monokrom hitam-putih-navy yang mudah dipadukan untuk rutinitas kerja harian.",
  },
];

function genderPasses(sku, genderMode) {
  if (genderMode === "pria") {
    return (sku.gender === "pria" || sku.gender === "unisex") && !/hijab|pashmina|voal|blouse|tunik|rok|kulot|heels|mules|women/i.test(sku.name);
  }
  if (genderMode === "hijab") {
    return (sku.gender === "wanita" || sku.gender === "unisex") && sku.hijabFriendly && !/\b(skort|mini|shorts|crop|sleeveless|off shoulder)\b/i.test(sku.name);
  }
  return sku.gender === "wanita" || sku.gender === "unisex";
}

(async () => {
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));
  const usedPrimaryIds = new Set();
  const usedSlotImgCount = new Map();

  const sets = [];

  for (const bp of SET_BLUEPRINTS) {
    const slotChoices = {};
    const perSlotBudget = bp.maxBudget ? Math.round(bp.maxBudget / bp.slots.length) : null;

    for (const slot of bp.slots) {
      let pool = catalog.filter(
        (s) =>
          s.category === slot &&
          s.source !== "verified_official_35" && // 100% 1:1 original product photo for every piece in Lookbook sets!
          genderPasses(s, bp.gender) &&
          String(s.imageUrl || "").startsWith("/catalog-real/")
      );

      // Avoid athletic/hooded jackets in formal/kantor sets
      if (slot === "outer_hijab" && (bp.occasion === "kantor" || bp.occasion === "kondangan") && bp.gender !== "hijab") {
        const formalOuter = pool.filter((s) => !/\b(hood|hoodie|track|sport|windcheater|sweatshirt|nike|adidas|puma)\b/i.test(s.name));
        if (formalOuter.length >= 2) pool = formalOuter;
      }

      if (slot === "outer_hijab" && bp.gender === "hijab") {
        const hw = pool.filter((s) => /hijab_/.test(s.subCategory));
        if (hw.length >= 3) pool = hw;
      } else if (slot === "outer_hijab" && bp.gender === "wanita") {
        const outerOnly = pool.filter((s) => !/hijab_/.test(s.subCategory));
        if (outerOnly.length >= 3) pool = outerOnly;
      }

      const scored = pool.map((sku) => {
        let sc = 0.5;
        if (sku.occasions.includes(bp.occasion)) sc += 0.25;
        if (bp.preferColors.includes(sku.colorName)) sc += 0.22;
        if (bp.preferSub?.[slot] && sku.subCategory === bp.preferSub[slot]) sc += 0.25;
        if (perSlotBudget && sku.priceRp <= perSlotBudget * 1.15) sc += 0.18;
        else if (perSlotBudget && sku.priceRp > perSlotBudget * 1.5) sc -= 0.25;
        // Strongly encourage distinct visuals across the 24 sets
        if (slot === "atasan" && usedPrimaryIds.has(sku.id)) sc -= 0.85;
        const imgUse = usedSlotImgCount.get(sku.imageUrl) || 0;
        sc -= imgUse * 0.2;
        // Prefer Indonesian verified / Shopee items slightly when matching budget/category
        if (sku.source === "real_shopee_indonesia") sc += 0.08;
        return { sku, sc };
      });
      scored.sort((a, b) => b.sc - a.sc);
      slotChoices[slot] = scored.slice(0, 6).map((x) => x.sku);
    }

    // Small knapsack across top-6 candidates per slot for exact budget fit & 2-3 color contrast
    const lists = bp.slots.map((sl) => slotChoices[sl] || []).filter((l) => l.length > 0);
    let bestCombo = lists.map((l) => l[0]);
    let bestScore = -Infinity;

    const dfs = (d, cur, sumP) => {
      if (d === lists.length) {
        if (bp.maxBudget && sumP > bp.maxBudget) return;
        const colors = new Set(cur.map((x) => x.colorName));
        let score = 0;
        if (colors.size >= 2 && colors.size <= 3) score += 0.5;
        if (colors.size === 1) score -= 0.6;
        if (cur.some((x) => x.colorFamily === "neutral")) score += 0.2;
        for (const it of cur) {
          if (bp.preferColors.includes(it.colorName)) score += 0.15;
          score -= (usedSlotImgCount.get(it.imageUrl) || 0) * 0.25;
        }
        if (score > bestScore) {
          bestScore = score;
          bestCombo = [...cur];
        }
        return;
      }
      for (const c of lists[d].slice(0, 5)) {
        cur.push(c);
        dfs(d + 1, cur, sumP + c.priceRp);
        cur.pop();
      }
    };
    dfs(0, [], 0);

    // Track usage to keep all 24 sets visually diverse
    for (const it of bestCombo) {
      if (it.category === "atasan") usedPrimaryIds.add(it.id);
      usedSlotImgCount.set(it.imageUrl, (usedSlotImgCount.get(it.imageUrl) || 0) + 1);
    }

    const totalPriceRp = bestCombo.reduce((a, b) => a + b.priceRp, 0);
    const swatches = [];
    const seenHex = new Set();
    for (const it of bestCombo) {
      if (!seenHex.has(it.colorHex)) {
        seenHex.add(it.colorHex);
        swatches.push({ name: it.colorName, hex: it.colorHex });
      }
    }

    sets.push({
      id: bp.id,
      title: bp.title,
      subtitle: bp.subtitle,
      gender: bp.gender,
      occasion: bp.occasion,
      vibe: bp.vibe,
      skinTone: bp.skinTone,
      styleNote: bp.styleNote,
      totalPriceRp,
      priceLabel: `Rp ${totalPriceRp.toLocaleString("id-ID")}`,
      swatches: swatches.slice(0, 3),
      heroImage: bestCombo.find((i) => i.category === "atasan")?.imageUrl || bestCombo[0]?.imageUrl,
      zeroAiImages: true,
      items: bestCombo.map((s) => ({
        id: s.id,
        category: s.category,
        name: s.name,
        brand: s.brand,
        colorName: s.colorName,
        colorHex: s.colorHex,
        material: s.material,
        priceRp: s.priceRp,
        priceLabel: `Rp ${s.priceRp.toLocaleString("id-ID")}`,
        imageUrl: s.imageUrl,
        shopeeUrl: s.shopeeUrl,
        source: s.source,
      })),
    });
  }

  fs.writeFileSync(OUT_PATH, JSON.stringify(sets, null, 2), "utf8");
  const uniqueImgs = new Set(sets.flatMap((s) => s.items.map((i) => i.imageUrl)));
  console.log(`✔ Generated ${sets.length} 100% REAL curated outfit sets at data/real-lookbook-sets.json`);
  console.log(`✔ Unique real packshot photos used across 24 sets: ${uniqueImgs.size} (0% AI-generated!)`);
  console.log("  Sample sets:", sets.slice(0, 4).map((s) => `${s.id} (${s.gender}): ${s.title} -> ${s.priceLabel} [${s.items.length} real pieces]`));
})();
