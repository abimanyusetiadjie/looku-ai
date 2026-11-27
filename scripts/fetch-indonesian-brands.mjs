/**
 * LookU Official Indonesian Fashion Brands Fetcher (`scripts/fetch-indonesian-brands.mjs`)
 *
 * Fetches 100% real, modern 2025/2026 Indonesian fashion SKUs directly from
 * 24 official Indonesian brand stores' public `/products.json` catalogs:
 *   - Menswear: The Executive, Manzone, Livehaf, Wood, Erigo, Screamous, Russ & Co
 *   - Footwear: Prabu, Nappa Milano, Cloxvox, Mills (lifestyle sneakers only), Zyta Delia
 *   - Hijab & Modest: Lozy Hijab, Heaven Lights, Napocut, Buttonscarves, Kami Idea, Benang Jarum
 *   - Womenswear & Minimalist: Thenblank, Cottonink, Colorbox, This Is April, Jiniso
 *   - Bags & Accessories: Torch, Zyta Delia, This Is April, Prabu
 *
 * Saves crisp locally cached WebP images (`public/catalog-id/*.webp`) and
 * `data/indonesian-brands-raw.json` with EXACT direct official product URLs
 * (`https://<store>/products/<handle>`) + clean Indonesian Shopee search queries.
 */

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const OUT_IMG_DIR = path.join(ROOT, "public", "catalog-id");
const OUT_JSON = path.join(ROOT, "data", "indonesian-brands-raw.json");

const STORES = [
  // Menswear & Smart Casual
  { brand: "Livehaf", base: "https://livehaf.com", defaultGender: "pria", maxItems: 55, tier: "hemat" },
  { brand: "Manzone", base: "https://manzone.id", defaultGender: "pria", maxItems: 50, tier: "menengah" },
  { brand: "Wood", base: "https://wood.co.id", defaultGender: "pria", maxItems: 35, tier: "premium" },
  { brand: "Erigo", base: "https://erigostore.co.id", defaultGender: "pria", maxItems: 45, tier: "hemat" },
  { brand: "Screamous", base: "https://screamous.com", defaultGender: "pria", maxItems: 35, tier: "hemat" },
  { brand: "Russ & Co", base: "https://russ.co.id", defaultGender: "pria", maxItems: 30, tier: "hemat" },
  { brand: "The Executive", base: "https://executive.co.id", defaultGender: "auto", maxItems: 60, tier: "menengah" },

  // Footwear Indonesia
  { brand: "Prabu", base: "https://prabu.id", defaultGender: "pria", maxItems: 36, tier: "premium", footwearFocus: true },
  { brand: "Nappa Milano", base: "https://nappamilano.id", defaultGender: "auto", maxItems: 36, tier: "premium", footwearFocus: true },
  { brand: "Cloxvox", base: "https://cloxvox.com", defaultGender: "wanita", maxItems: 42, tier: "menengah", footwearFocus: true },
  { brand: "Mills", base: "https://mills.co.id", defaultGender: "unisex", maxItems: 28, tier: "menengah", footwearFocus: true, lifestyleShoeOnly: true },

  // Hijab & Modest Indonesia
  { brand: "Lozy Hijab", base: "https://lozy.id", defaultGender: "wanita", hijabBrand: true, maxItems: 48, tier: "hemat" },
  { brand: "Heaven Lights", base: "https://heavenlights.id", defaultGender: "wanita", hijabBrand: true, maxItems: 40, tier: "menengah" },
  { brand: "Napocut", base: "https://napocut.com", defaultGender: "wanita", hijabBrand: true, maxItems: 32, tier: "hemat" },
  { brand: "Kami Idea", base: "https://kamiidea.com", defaultGender: "wanita", hijabBrand: true, maxItems: 28, tier: "premium" },
  { brand: "Benang Jarum", base: "https://benangjarum.com", defaultGender: "wanita", hijabBrand: true, maxItems: 28, tier: "premium" },
  { brand: "Buttonscarves", base: "https://www.buttonscarves.com", defaultGender: "wanita", hijabBrand: true, maxItems: 24, tier: "premium" },
  { brand: "Zyta Delia", base: "https://zytadelia.com", defaultGender: "wanita", hijabBrand: true, maxItems: 30, tier: "menengah" },

  // Modern Indonesian Womenswear & Unisex Minimalist
  { brand: "Thenblank", base: "https://thenblank.com", defaultGender: "auto", maxItems: 50, tier: "menengah" },
  { brand: "Cottonink", base: "https://cottonink.co.id", defaultGender: "wanita", maxItems: 42, tier: "menengah" },
  { brand: "Colorbox", base: "https://colorbox.co.id", defaultGender: "wanita", maxItems: 45, tier: "hemat" },
  { brand: "This Is April", base: "https://thisisapril.com", defaultGender: "wanita", maxItems: 45, tier: "menengah" },
  { brand: "Jiniso", base: "https://jiniso.id", defaultGender: "auto", maxItems: 38, tier: "hemat" },

  // Indonesian Bags
  { brand: "Torch", base: "https://torch.id", defaultGender: "unisex", maxItems: 22, tier: "menengah", bagOnly: true },
];

const JUNK_RE =
  /\b(paper\s*bag|gift\s*box|gift\s*card|voucher|greeting|packaging|box\s*only|hampers|mukena|prayer\s*set|sajadah|parfum|perfume|eau\s*de|mist|lipstick|makeup|cushion|brooch|bros\b|pin\b|sticker|stiker|socks|kaos\s*kaki|underwear|boxer|briefs|celana\s*dalam|bra\b|lingerie|bikini|swimwear|swim|kids|anak|junior|toddler|baby|bayi|boy\b|girl\b|ciput|inner\s*hijab|innerscarf|innerscarves|underscarf|bandana|scrunchie|hair\s*clip|packing\s*system|charger|lanyard|tumbler|bottle|botol|cleaner|shoe\s*care|spray|insole|shoelace|tali\s*sepatu|gantungan|keychain|masker|mask\b|futsal|football|sepak\s*bola|jersey|kiper|gloves|sarung\s*tangan|bola\b|matras|barbell|dumbbell|gundam|neck\s*wallet|card\s*holder|dompet|wallet|pouch|cosmetic\s*bag|laptop\s*sleeve|rain\s*cover|jas\s*hujan|sarung\b|peci|kopiah|kain\s*kafan|bundle|mystery|random|add\s*on|extra\s*bubble|additional)\b/i;

function stripHtml(html) {
  return String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&amp;|&quot;|&#39;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanTitle(rawTitle, brand) {
  let t = String(rawTitle || "")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/#[A-Za-z0-9_]+/g, " ")
    .replace(/\s*\|\s*/g, " - ")
    .replace(/\s+/g, " ")
    .trim();
  // Remove leading promo prefixes
  t = t.replace(/^(NEW|SALE|PROMO|PRE-?ORDER|PO|READY|LIMITED)\s*[-:|]?\s*/i, "").trim();
  return t;
}

function buildCleanShopeeQuery(brand, title) {
  const bLower = brand.toLowerCase();
  let t = title
    .replace(/\(.*?\)/g, " ")
    .replace(/[-/|•·,]/g, " ")
    .replace(/\b(S|M|L|XL|XXL|XXXL|ALLSIZE|ALL\s*SIZE|ORIGINAL|OFFICIAL|BARU|TERMURAH|COD|BIG\s*SIZE)\b/gi, " ")
    .replace(/\b\d{4,}\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Avoid duplicate brand prefix (e.g. "Erigo Erigo ...")
  const words = t.split(" ").filter(Boolean);
  const brandWords = bLower.split(/\s+/);
  let filtered = words;
  if (words.length >= brandWords.length) {
    const start = words.slice(0, brandWords.length).join(" ").toLowerCase();
    if (start === bLower || words[0].toLowerCase() === brandWords[0]) {
      filtered = words.slice(start === bLower ? brandWords.length : 1);
    }
  }
  const core = filtered.slice(0, 6).join(" ").trim();
  return `${brand} ${core}`.replace(/\s+/g, " ").trim();
}

function detectColor(text) {
  const t = text.toLowerCase();
  const rules = [
    ["Broken White", "#F4EFE6", "white", /\b(broken\s*white|off[\s-]*white|ivory|bw\b|ecru|white|putih|snow|pearl|alabaster|milk|vanilla)\b/],
    ["Charcoal Black", "#222423", "black", /\b(black|hitam|charcoal|jet|obsidian|onyx|ebony|dark\s*grey|dark\s*gray|anthracite|graphite)\b/],
    ["Deep Navy", "#1F2E46", "navy", /\b(navy|midnight|dark\s*blue|biru\s*tua|biru\s*dongker|dongker|indigo|marine|cobalt)\b/],
    ["Warm Sand Beige", "#D6C5AE", "earth", /\b(beige|sand|cream|krem|oat|oatmeal|khaki|bisque|taupe|nude|champagne|almond|latte|biscuit|linen|stone|bone|ecru|wheat|camel|tan\b)\b/],
    ["Caramel Espresso", "#7C563C", "earth", /\b(brown|coklat|cokelat|coffee|espresso|milo|choco|chocolate|mocha|mahogany|walnut|chestnut|caramel|cognac|bronze|sienna|rust|terracotta|brick|ginger|cinnamon|copper|honey)\b/],
    ["Olive Sage", "#7A8B6F", "sage", /\b(sage|olive|army|emerald|forest|green|hijau|mint|moss|matcha|pistachio|jade|teal|tosca|pine|avocado)\b/],
    ["Soft Denim Blue", "#6F8FAF", "blue", /\b(blue|biru|denim|sky|powder\s*blue|baby\s*blue|ice\s*blue|light\s*blue|aqua|azure|slate|riviera)\b/],
    ["Dusty Rose Mauve", "#C48F96", "pink", /\b(pink|rose|blush|mauve|dusty|peach|coral|salmon|magenta|berry|lilac|lavender|plum|purple|ungu|violet)\b/],
    ["Burgundy Maroon", "#6E2630", "red", /\b(maroon|burgundy|wine|red|merah|crimson|cherry|ruby)\b/],
    ["Mustard Ochre", "#C69742", "yellow", /\b(yellow|kuning|mustard|gold|amber|ochre|butter|lemon|sunflower)\b/],
    ["Cool Stone Grey", "#8D9297", "grey", /\b(grey|gray|abu|silver|ash|mist|pewter|smoke|steel)\b/],
  ];
  for (const [colorName, colorHex, colorFamily, re] of rules) {
    if (re.test(t)) return { colorName, colorHex, colorFamily };
  }
  return { colorName: "Warm Neutral", colorHex: "#C9BCA9", colorFamily: "earth" };
}

function detectCategory(title, type, tagsStr, store) {
  const raw = `${title} ${type}`.toLowerCase();
  const full = `${raw} ${tagsStr}`.toLowerCase();

  // Bags first
  if (store.bagOnly) {
    if (/\b(sling\s*bag|tote\s*bag|messenger|backpack|ransel|shoulder\s*bag|waist\s*bag|crossbody|handbag|tas)\b/.test(raw)) {
      return { category: "aksesoris", subCategory: "bag" };
    }
    return null;
  }

  // Footwear check
  if (
    store.footwearFocus ||
    /\b(sepatu|shoe|shoes|sneaker|sneakers|loafer|loafers|derby|oxford|boots|boot\b|heels|heel\b|mules|mule\b|flats|flat\s*shoes|sandal|sandals|slip[\s-]*on|slipon|footwear|wedges|pump|mary\s*jane|slingback|kitten\s*heel)\b/.test(
      raw
    )
  ) {
    if (store.lifestyleShoeOnly) {
      if (!/\b(sneaker|casual|lifestyle|running|walk|sandal|slide|trainer|court|enermax|treximo|zenith|revo|x-?t)\b/.test(raw)) {
        return null;
      }
      if (/\b(futsal|fg\b|ic\b|in\b|turf|tf\b|cleat|stud|jersey|t-?shirt|kaos|celana|short|jaket|jacket|tas|bag|topi|cap)\b/.test(raw)) {
        return null;
      }
    }
    if (/\b(bag|tas|tote|sling|wallet|belt|care|cleaner|spray)\b/.test(raw)) {
      if (/\b(bag|tas|tote|sling|backpack|crossbody)\b/.test(raw)) {
        return { category: "aksesoris", subCategory: "bag" };
      }
      return null;
    }
    let sub = "sneakers";
    if (/\b(derby|oxford|formal|monk|brogue)\b/.test(raw)) sub = "formal_shoes";
    else if (/\b(loafer|loafers|moccasin|slip[\s-]*on)\b/.test(raw)) sub = "loafers";
    else if (/\b(heel|heels|pump|wedges|slingback|kitten)\b/.test(raw)) sub = "heels";
    else if (/\b(flat|flats|mary\s*jane|ballet|mule|mules)\b/.test(raw)) sub = "flats_mules";
    else if (/\b(sandal|sandals|slide)\b/.test(raw)) sub = "sandals";
    else if (/\b(boot|boots|chelsea)\b/.test(raw)) sub = "boots";
    return { category: "sepatu", subCategory: sub };
  }

  // Bags & Accessories
  if (/\b(bag\b|bags|tote|sling\s*bag|shoulder\s*bag|handbag|crossbody|backpack|ransel|tas\b|satchel|bucket\s*bag|hobo\s*bag)\b/.test(raw)) {
    return { category: "aksesoris", subCategory: "bag" };
  }
  if (/\b(sunglass|kacamata|watch|jam\s*tangan|belt|ikat\s*pinggang|hat|topi|cap\b)\b/.test(raw)) {
    return { category: "aksesoris", subCategory: "accessory" };
  }

  // Hijab / Scarf / Shawl -> outer_hijab
  if (/\b(hijab|kerudung|jilbab|voal|voile|pashmina|shawl|scarf|scarves|segi\s*empat|segiempat|segitiga\s*instan|khimar|bergo|square\s*scarf)\b/.test(raw)) {
    return { category: "outer_hijab", subCategory: "hijab" };
  }

  // Outerwear -> outer_hijab
  if (/\b(blazer|jacket|jaket|outer|outerwear|cardigan|cardi\b|vest|rompi|coat|trench|parka|bomber|varsity|shacket|overshirt|windbreaker|harrington|kimono|bolero|hoodie|sweater|crewneck|knitwear|pullover)\b/.test(raw)) {
    let sub = "outer";
    if (/\b(blazer|suit|jas)\b/.test(raw)) sub = "blazer";
    else if (/\b(cardigan|cardi|sweater|knit|crewneck|vest)\b/.test(raw)) sub = "knit_outer";
    else if (/\b(hoodie|tracksuit|windbreaker|bomber|varsity|coach)\b/.test(raw)) sub = "casual_jacket";
    return { category: "outer_hijab", subCategory: sub };
  }

  // Bottoms -> bawahan
  if (/\b(pants|pant\b|trouser|trousers|chino|chinos|jeans|jean\b|denim\s*pants|kulot|culotte|celana|skirt|rok\b|skort|cargo|jogger|legging|palazzo|wide\s*leg|straight\s*leg|ankle\s*pant|slack|slacks|shorts|short\s*pants)\b/.test(raw)) {
    // Reject short pants / mini skirts that violate clean versatile sets if needed, keep regular bottoms
    let sub = "trousers";
    if (/\b(chino|chinos)\b/.test(raw)) sub = "chino";
    else if (/\b(jean|jeans|denim)\b/.test(raw)) sub = "jeans";
    else if (/\b(kulot|culotte|wide|palazzo)\b/.test(raw)) sub = "culotte";
    else if (/\b(skirt|rok|skort)\b/.test(raw)) sub = "skirt";
    else if (/\b(cargo)\b/.test(raw)) sub = "cargo";
    else if (/\b(short|shorts|pendek)\b/.test(raw)) sub = "shorts";
    return { category: "bawahan", subCategory: sub };
  }

  // Dresses / Tunics / Abaya -> atasan (main piece)
  if (/\b(dress|gamis|abaya|kaftan|jumpsuit|overall|tunic|tunik|midi\s*dress|maxi\s*dress|long\s*dress)\b/.test(raw)) {
    const sub = /\b(tunic|tunik)\b/.test(raw) ? "tunic" : "dress";
    return { category: "atasan", subCategory: sub };
  }

  // Tops / Shirts / Blouses / Koko / Tees / Polos -> atasan
  if (/\b(shirt|kemeja|blouse|blus|top\b|tops|atasan|kaos|t-?shirt|tee\b|polo|koko|henley|camisole|tank|knit\s*top|batik|kurta|kemko|bukem|flannel|oxford|poplin)\b/.test(full)) {
    let sub = "shirt";
    if (/\b(blouse|blus)\b/.test(raw)) sub = "blouse";
    else if (/\b(koko|kemko|kurta|batik)\b/.test(raw)) sub = "koko_batik";
    else if (/\b(polo)\b/.test(raw)) sub = "polo";
    else if (/\b(kaos|t-?shirt|tee\b)\b/.test(raw)) sub = "tshirt";
    return { category: "atasan", subCategory: sub };
  }

  return null;
}

function detectGender(title, type, tagsStr, store, subCategory) {
  const full = `${title} ${type} ${tagsStr}`.toLowerCase();
  if (store.hijabBrand) return "wanita";
  if (subCategory === "hijab" || subCategory === "blouse" || subCategory === "dress" || subCategory === "tunic" || subCategory === "skirt" || subCategory === "heels" || subCategory === "flats_mules") {
    return "wanita";
  }
  if (subCategory === "koko_batik") return "pria";

  if (store.defaultGender === "pria") {
    if (/\b(wanita|women|woman|ladies|female|cewek)\b/.test(full) && !/\b(pria|men|man|unisex)\b/.test(full)) {
      return "wanita";
    }
    return "pria";
  }
  if (store.defaultGender === "wanita") {
    if (/\b(pria|men|menswear|cowok)\b/.test(full) && !/\b(wanita|women|ladies)\b/.test(full)) {
      return "pria";
    }
    return "wanita";
  }

  // Auto-detect for multi-gender stores (The Executive, Thenblank, Jiniso, Nappa Milano, Mills)
  const isWomen = /\b(wanita|women|woman|ladies|female|cewek|culotte|kulot|blouse|skirt|rok|dress|tunik|tunic|hijab|heels|flats|mules|crop|cropped|highwaist|high\s*waist|babydoll|peplum|pleated\s*skirt)\b/.test(full);
  const isMen = /\b(pria|men\b|men's|mens|menswear|man\b|cowok|koko|kemko|derby|oxford|bukem)\b/.test(full);
  const isUnisex = /\b(unisex|uniseks)\b/.test(full);

  if (isUnisex && !isWomen && !isMen) return "unisex";
  if (isMen && !isWomen) return "pria";
  if (isWomen && !isMen) return "wanita";
  if (store.brand === "Jiniso") return "wanita";
  if (store.brand === "Thenblank") return isMen ? "pria" : "wanita";
  if (store.brand === "Nappa Milano") return /\b(loafer|derby|boot|oxford|sneaker)\b/.test(full) ? "pria" : "unisex";
  return store.defaultGender === "auto" ? "unisex" : store.defaultGender;
}

function isHijabFriendly(title, type, gender, category, subCategory, store) {
  if (gender === "pria") return false;
  const full = `${title} ${type}`.toLowerCase();
  if (subCategory === "hijab") return true;
  if (/\b(sleeveless|tanpa\s*lengan|crop\b|cropped|mini\s*skirt|mini\s*dress|short\s*pants|shorts|hotpants|tank\s*top|camisole|halter|off[\s-]*shoulder|backless|spaghetti|tube\s*top|bralette|bustier|lengan\s*pendek|short\s*sleeve)\b/.test(full)) {
    return false;
  }
  if (store.hijabBrand) return true;
  if (category === "sepatu" || category === "aksesoris") return true;
  if (category === "bawahan") return subCategory !== "shorts";
  if (category === "outer_hijab") return true;
  if (/\b(long\s*sleeve|lengan\s*panjang|tunic|tunik|abaya|gamis|maxi|long\s*dress|kemeja|shirt|blouse|blus|sweater|cardigan|blazer|oversized)\b/.test(full)) {
    return true;
  }
  return false;
}

function detectOccasionsAndVibes(title, type, subCategory, priceRp, store) {
  const full = `${title} ${type}`.toLowerCase();
  const occasions = new Set();
  const vibes = new Set();

  if (subCategory === "blazer" || subCategory === "formal_shoes" || /\b(formal|office|work|tailored|trouser|kemeja|oxford|poplin|slim\s*fit|suit|derby|loafer|blazer)\b/.test(full)) {
    occasions.add("kantor");
    vibes.add("smart_formal");
    vibes.add("smart_casual");
  }
  if (/\b(batik|koko|dress|gamis|abaya|tunik|tunic|silk|satin|pleated|embroid|bordir|lace|brokat|heels|monogram|scarf|shawl|kebaya|raya|modest|elegance)\b/.test(full) || priceRp >= 450000) {
    occasions.add("kondangan");
    vibes.add("modest_chic");
  }
  if (/\b(chino|denim|jeans|kulot|culotte|shirt|blouse|cardigan|knit|sweater|sneaker|flat|mules|voal|pashmina|hijab|tote|sling|polo|linen|rayon|casual)\b/.test(full)) {
    occasions.add("kuliah");
    occasions.add("hangout");
    vibes.add("casual_clean");
    vibes.add("earthy_minimalist");
  }
  if (/\b(t-?shirt|kaos|tee|hoodie|cargo|oversize|coach|bomber|varsity|street|graphic|crewneck|tracksuit)\b/.test(full)) {
    occasions.add("kuliah");
    occasions.add("hangout");
    vibes.add("streetwear");
    vibes.add("casual_clean");
  }

  if (store.brand === "The Executive" || store.brand === "Wood") {
    occasions.add("kantor");
    vibes.add("smart_formal");
  }
  if (store.hijabBrand) {
    vibes.add("modest_chic");
    occasions.add("kuliah");
    occasions.add("kantor");
  }
  if (occasions.size === 0) {
    occasions.add("kuliah");
    occasions.add("hangout");
  }
  if (vibes.size === 0) {
    vibes.add("casual_clean");
  }
  return { occasions: [...occasions], vibes: [...vibes] };
}

function detectMaterial(bodyText, subCategory) {
  const t = bodyText.toLowerCase();
  if (/100%\s*linen|european\s*linen|premium\s*linen/.test(t)) return "Premium Linen";
  if (/tencel|lyocell/.test(t)) return "Tencel / Lyocell Breathable";
  if (/voal|voile/.test(t)) return "Premium Voal";
  if (/silk|satin|chiffon|ceruty|ceruti/.test(t)) return "Silky Chiffon / Satin Blend";
  if (/linen/.test(t)) return "Cotton Linen Blend";
  if (/rayon|viscose|viskosa/.test(t)) return "Soft Rayon Viscose";
  if (/denim|jeans/.test(t)) return "Cotton Denim";
  if (/twill|drill|chino/.test(t)) return "Cotton Twill / Drill";
  if (/knit|rajut|rib\b/.test(t)) return "Soft Cotton Knit";
  if (/kulit|leather|suede|pull[\s-]*up/.test(t)) return "Genuine / Vegan Leather";
  if (/katun|cotton|combed|oxford|poplin/.test(t)) return "Premium Cotton";
  if (/polyester|poly/.test(t)) return "Lightweight Poly-Blend";
  if (subCategory === "hijab") return "Premium Voal / Tencel";
  if (subCategory === "formal_shoes" || subCategory === "loafers" || subCategory === "heels" || subCategory === "flats_mules") {
    return "Synthetic / Genuine Leather & Cushioned Insole";
  }
  if (subCategory === "sneakers") return "Breathable Mesh / Leather & Rubber Sole";
  if (subCategory === "bag") return "Water-Resistant Nylon / Vegan Leather";
  return "Cotton / Rayon Blend";
}

function resizeShopifyUrl(url) {
  if (!url) return "";
  try {
    const u = new URL(url);
    if (u.hostname.includes("shopify.com") || u.pathname.includes("/cdn/shop/")) {
      u.searchParams.set("width", "540");
      return u.toString();
    }
    return url;
  } catch {
    return url;
  }
}

async function fetchStoreProducts(store) {
  const all = [];
  for (let page = 1; page <= 2; page++) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 12000);
      const url = `${store.base}/products.json?limit=100&page=${page}`;
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: { Accept: "application/json", "User-Agent": "LookU-Indonesia-Catalog/2.0" },
      });
      clearTimeout(t);
      if (!res.ok) break;
      const data = await res.json();
      const batch = Array.isArray(data.products) ? data.products : [];
      all.push(...batch);
      if (batch.length < 100) break;
    } catch {
      break;
    }
  }
  return all;
}

async function downloadToWebp(imgUrl, outFile) {
  try {
    if (fs.existsSync(outFile) && fs.statSync(outFile).size > 2000) return true;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 12000);
    const res = await fetch(resizeShopifyUrl(imgUrl), {
      signal: ctrl.signal,
      headers: { "User-Agent": "LookU-Indonesia-Catalog/2.0" },
    });
    clearTimeout(t);
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 1500) return false;

    await sharp(buf)
      .rotate()
      .resize({ width: 480, height: 640, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toFile(outFile);
    return fs.existsSync(outFile) && fs.statSync(outFile).size > 1500;
  } catch {
    return false;
  }
}

async function main() {
  fs.mkdirSync(OUT_IMG_DIR, { recursive: true });
  // Clear old catalog-id images for clean rebuild
  for (const f of fs.readdirSync(OUT_IMG_DIR)) {
    if (f.endsWith(".webp")) fs.unlinkSync(path.join(OUT_IMG_DIR, f));
  }

  console.log(`Mengambil katalog resmi 2025/2026 dari ${STORES.length} brand Indonesia...`);
  const candidates = [];
  const seenTitles = new Set();

  for (const store of STORES) {
    const rawProducts = await fetchStoreProducts(store);
    const picked = [];
    const perSubCap = {};

    for (const p of rawProducts) {
      if (picked.length >= store.maxItems) break;
      const rawTitle = String(p.title || "").trim();
      const type = String(p.product_type || "").trim();
      const tagsStr = Array.isArray(p.tags) ? p.tags.join(" ") : String(p.tags || "");
      const bodyText = stripHtml(p.body_html || "");
      const combinedCheck = `${rawTitle} ${type}`;
      if (!rawTitle || JUNK_RE.test(combinedCheck)) continue;

      const variants = Array.isArray(p.variants) ? p.variants : [];
      const availVariant = variants.find((v) => v.available !== false && Number(v.price) > 0) || variants[0];
      const priceRp = Math.round(Number(availVariant?.price || 0));
      if (!priceRp || priceRp < 45000 || priceRp > 1499000) continue;

      const imgs = Array.isArray(p.images) ? p.images : [];
      const imgSrc = imgs[0]?.src;
      if (!imgSrc) continue;

      const catInfo = detectCategory(rawTitle, type, tagsStr, store);
      if (!catInfo) continue;

      const cleaned = cleanTitle(rawTitle, store.brand);
      const dedupeKey = `${store.brand.toLowerCase()}::${cleaned.toLowerCase().replace(/[^a-z0-9]+/g, "")}`;
      if (seenTitles.has(dedupeKey)) continue;

      // Balance subcategories within each store so one store doesn't dump 50 identical graphic tees
      const capKey = `${catInfo.category}:${catInfo.subCategory}`;
      const capLimit = store.footwearFocus ? 20 : store.bagOnly ? 22 : 16;
      if ((perSubCap[capKey] || 0) >= capLimit) continue;

      const gender = detectGender(rawTitle, type, tagsStr, store, catInfo.subCategory);
      const hijab = isHijabFriendly(rawTitle, type, gender, catInfo.category, catInfo.subCategory, store);
      const color = detectColor(`${rawTitle} ${tagsStr}`);
      const { occasions, vibes } = detectOccasionsAndVibes(rawTitle, type, catInfo.subCategory, priceRp, store);
      const material = detectMaterial(`${rawTitle} ${bodyText}`, catInfo.subCategory);
      const productUrl = `${store.base}/products/${p.handle}`;
      const shopeeQuery = buildCleanShopeeQuery(store.brand, cleaned);

      seenTitles.add(dedupeKey);
      perSubCap[capKey] = (perSubCap[capKey] || 0) + 1;

      picked.push({
        sourceId: `${store.brand.toLowerCase().replace(/[^a-z0-9]+/g, "")}_${p.id}`,
        brand: store.brand,
        storeBase: store.base,
        name: cleaned,
        category: catInfo.category,
        subCategory: catInfo.subCategory,
        gender,
        hijabFriendly: hijab,
        colorName: color.colorName,
        colorHex: color.colorHex,
        colorFamily: color.colorFamily,
        material,
        priceRp,
        occasions,
        vibes,
        productUrl,
        shopeeQuery,
        shopeeUrl: `https://shopee.co.id/search?keyword=${encodeURIComponent(shopeeQuery)}`,
        remoteImageUrl: imgSrc,
        source: "official_indonesian_brand",
      });
    }
    console.log(`  ✔ ${store.brand.padEnd(15)} -> ${picked.length} produk bersih (dari ${rawProducts.length} raw)`);
    candidates.push(...picked);
  }

  console.log(`\nTotal kandidat produk Indonesia: ${candidates.length}. Mengunduh foto lokal WebP...`);

  // Download images concurrently (pool size 16)
  const finalItems = [];
  let cursor = 0;
  const CONCURRENCY = 16;

  async function worker() {
    while (cursor < candidates.length) {
      const idx = cursor++;
      const item = candidates[idx];
      const fileName = `id_${String(idx + 1).padStart(4, "0")}_${item.sourceId.slice(0, 24)}.webp`;
      const outFile = path.join(OUT_IMG_DIR, fileName);
      const ok = await downloadToWebp(item.remoteImageUrl, outFile);
      if (ok) {
        finalItems.push({
          ...item,
          imageUrl: `/catalog-id/${fileName}`,
        });
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  // Sort deterministically by brand + sourceId
  finalItems.sort((a, b) => a.sourceId.localeCompare(b.sourceId));

  fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true });
  fs.writeFileSync(OUT_JSON, JSON.stringify(finalItems, null, 2), "utf8");

  // Summary stats
  const byCat = {};
  const byGen = {};
  const byBrand = {};
  for (const it of finalItems) {
    byCat[it.category] = (byCat[it.category] || 0) + 1;
    byGen[it.gender] = (byGen[it.gender] || 0) + 1;
    byBrand[it.brand] = (byBrand[it.brand] || 0) + 1;
  }
  console.log(`\n✅ SELESAI! ${finalItems.length} SKU resmi Indonesia tersimpan di data/indonesian-brands-raw.json`);
  console.log("   Kategori :", byCat);
  console.log("   Gender   :", byGen);
  console.log("   Brands   :", Object.keys(byBrand).length);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
