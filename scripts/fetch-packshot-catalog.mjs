/**
 * LookU 100% Product-Only Packshot Catalog Fetcher (`scripts/fetch-packshot-catalog.mjs`)
 *
 * Fetches real 2025/2026 Indonesian fashion SKUs exclusively from official brand stores
 * known for flat-lay, ghost-mannequin, and standalone studio packshot photography
 * (ZERO human models), across ALL 5 categories:
 *   - atasan (shirts, blouses, tees, polos, dresses, tunics)
 *   - bawahan (chinos, cargo, jeans, trousers, culottes, midi/maxi skirts)
 *   - outer_hijab (floating draped hijab scarves, blazers, jackets, cardigans, hoodies, vests)
 *   - sepatu (sneakers, loafers, derbies, flats, mules, heels, sandals)
 *   - aksesoris (tote bags, sling bags, shoulder bags, backpacks)
 *
 * Outputs staging WebPs to `public/catalog-id-staging/` and metadata to
 * `data/packshot-staging.json` for Stage 2 strict Zero-Human Vision Verification.
 */

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const STAGING_IMG_DIR = path.join(ROOT, "public", "catalog-id-staging");
const STAGING_JSON = path.join(ROOT, "data", "packshot-staging.json");

const STORES = [
  // Pure flat-lay / packshot Menswear & Unisex Apparel
  { brand: "Screamous", base: "https://screamous.com", defaultGender: "pria", maxItems: 135, pages: 4 },
  { brand: "Tenue de Attire", base: "https://tenuedeattire.com", defaultGender: "pria", maxItems: 90, pages: 3, skipCategories: ["bawahan"] },
  { brand: "Ageless Galaxy", base: "https://agelessgalaxy.com", defaultGender: "unisex", maxItems: 45, pages: 2 },
  { brand: "Russ & Co", base: "https://russ.co.id", defaultGender: "pria", maxItems: 95, pages: 3 },
  { brand: "Cardinal", base: "https://cardinal.co.id", defaultGender: "auto", maxItems: 150, pages: 4 },

  // Pure ghost-mannequin Womenswear & Hijab Modest
  { brand: "Benang Jarum", base: "https://benangjarum.com", defaultGender: "wanita", hijabBrand: true, maxItems: 175, pages: 4 },
  { brand: "Buttonscarves", base: "https://www.buttonscarves.com", defaultGender: "wanita", hijabBrand: true, maxItems: 115, pages: 4, skipSubCategories: ["hijab"] },
  { brand: "Bateeq", base: "https://bateeqshop.com", defaultGender: "auto", maxItems: 40, pages: 2 },
  { brand: "Giordano ID", base: "https://giordano.co.id", defaultGender: "auto", maxItems: 40, pages: 2 },

  // Pure studio packshot Footwear & Bags
  { brand: "Prabu", base: "https://prabu.id", defaultGender: "pria", maxItems: 45, pages: 2, footwearFocus: true },
  { brand: "Nappa Milano", base: "https://nappamilano.id", defaultGender: "auto", maxItems: 42, pages: 2, footwearFocus: true },
  { brand: "Cloxvox", base: "https://cloxvox.com", defaultGender: "wanita", maxItems: 52, pages: 2, footwearFocus: true },
  { brand: "Zyta Delia", base: "https://zytadelia.com", defaultGender: "wanita", hijabBrand: true, maxItems: 72, pages: 3, onlyCategories: ["sepatu", "aksesoris"] },
  { brand: "Hush Puppies ID", base: "https://www.hushpuppies.co.id", defaultGender: "auto", maxItems: 70, pages: 3, onlyCategories: ["sepatu", "aksesoris"] },
  { brand: "Obermain ID", base: "https://obermain.co.id", defaultGender: "auto", maxItems: 60, pages: 3, onlyCategories: ["sepatu", "aksesoris"] },
  { brand: "Mills", base: "https://mills.co.id", defaultGender: "unisex", maxItems: 36, pages: 3, footwearFocus: true, lifestyleShoeOnly: true },
  { brand: "Povilo", base: "https://povilo.com", defaultGender: "wanita", maxItems: 36, pages: 2, bagOnly: true },
  { brand: "Torch", base: "https://torch.id", defaultGender: "unisex", maxItems: 26, pages: 2, bagOnly: true, pageLimit: 100 },
  { brand: "OrbitGear", base: "https://www.orbitgear.net", defaultGender: "unisex", maxItems: 18, pages: 2, bagOnly: true },
  { brand: "Hijack Sandals", base: "https://hijacksandals.com", defaultGender: "unisex", maxItems: 20, apiType: "woo", footwearFocus: true },
];

const JUNK_RE =
  /\b(paper\s*bag|gift\s*box|gift\s*card|voucher|greeting|packaging|box\s*only|hampers|mukena|prayer\s*set|sajadah|parfum|perfume|eau\s*de|mist|lipstick|makeup|cushion|brooch|bros\b|pin\b|sticker|stiker|socks|kaos\s*kaki|underwear|boxer|briefs|celana\s*dalam|bra\b|lingerie|bikini|swimwear|swim|kids|anak|junior|toddler|baby|bayi|boy\b|girl\b|youth|ciput|inner\s*hijab|innerscarf|innerscarves|underscarf|bandana|scrunchie|hair\s*clip|packing\s*system|charger|lanyard|tumbler|bottle|botol|cleaner|shoe\s*care|spray|insole|shoelace|tali\s*sepatu|gantungan|keychain|keyholder|masker|mask\b|futsal|football|sepak\s*bola|jersey|kiper|gloves|sarung\s*tangan|bola\b|matras|barbell|dumbbell|gundam|neck\s*wallet|card\s*holder|cardholder|dompet|wallet|pouch|cosmetic\s*bag|laptop\s*sleeve|rain\s*cover|jas\s*hujan|sarung\b|peci|kopiah|bundle|mystery|random|add\s*on|extra\s*bubble|additional|charm\b|patch\b|adapter|book\b|zine|poster|notebook|mug|towel|handuk|pillow|bantal|blanket|selimut|perfume|fragrance|parfume|body\s*wash|lotion|soap|candle|lilin|umbrella|payung|belt\b|ikat\s*pinggang|gesper|cap\b|beanie|hat\b|topi|kupluk|glasses|kacamata)\b/i;

function stripHtml(html) {
  return String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&amp;|&quot;|&#39;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanTitle(rawTitle) {
  let t = String(rawTitle || "")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/#[A-Za-z0-9_]+/g, " ")
    .replace(/\s*\|\s*/g, " - ")
    .replace(/\s+/g, " ")
    .trim();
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
    ["Broken White", "#F4EFE6", "white", /\b(broken\s*white|off[\s-]*white|ivory|bw\b|ecru|white|putih|snow|pearl|alabaster|milk|vanilla|cream\s*white)\b/],
    ["Charcoal Black", "#222423", "black", /\b(black|hitam|charcoal|jet|obsidian|onyx|ebony|dark\s*grey|dark\s*gray|anthracite|graphite)\b/],
    ["Deep Navy", "#1F2E46", "navy", /\b(navy|midnight|dark\s*blue|biru\s*tua|biru\s*dongker|dongker|indigo|marine|cobalt)\b/],
    ["Warm Sand Beige", "#D6C5AE", "earth", /\b(beige|sand|cream|krem|oat|oatmeal|khaki|bisque|taupe|nude|champagne|almond|latte|biscuit|linen|stone|bone|wheat|camel|tan\b|muffin|butter)\b/],
    ["Caramel Espresso", "#7C563C", "earth", /\b(brown|coklat|cokelat|coffee|espresso|milo|choco|chocolate|mocha|mahogany|walnut|chestnut|caramel|cognac|bronze|sienna|rust|terracotta|brick|ginger|cinnamon|copper|honey|spice)\b/],
    ["Olive Sage", "#7A8B6F", "sage", /\b(sage|olive|army|emerald|forest|green|hijau|mint|moss|matcha|pistachio|jade|teal|tosca|pine|avocado)\b/],
    ["Soft Denim Blue", "#6F8FAF", "blue", /\b(blue|biru|denim|sky|powder\s*blue|baby\s*blue|ice\s*blue|light\s*blue|aqua|azure|slate|riviera|chambray)\b/],
    ["Dusty Rose Mauve", "#C48F96", "pink", /\b(pink|rose|blush|mauve|dusty|peach|coral|salmon|magenta|berry|lilac|lavender|plum|purple|ungu|violet|peony)\b/],
    ["Burgundy Maroon", "#6E2630", "red", /\b(maroon|burgundy|wine|red|merah|crimson|cherry|ruby)\b/],
    ["Mustard Ochre", "#C69742", "yellow", /\b(yellow|kuning|mustard|gold|amber|ochre|lemon|sunflower)\b/],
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
    if (/\b(sling|tote|messenger|backpack|ransel|shoulder|waist\s*bag|crossbody|handbag|tas|satchel|hobo|bucket|bag\b|briefcase|pack\b|r22|r23|r20|r10|m10|m20)\b/.test(raw)) {
      return { category: "aksesoris", subCategory: "bag" };
    }
    return null;
  }

  // Footwear check
  if (
    store.footwearFocus ||
    /\b(sepatu|shoe|shoes|sneaker|sneakers|loafer|loafers|derby|oxford\s*shoe|pantofel|boots|boot\b|heels|heel\b|mules|mule\b|flats|flat\s*shoes|sandal|sandals|slip[\s-]*on|slipon|footwear|wedges|pump|mary\s*jane|slingback|kitten\s*heel|moccasin)\b/.test(
      raw
    )
  ) {
    if (/\b(kemeja|shirt|blouse|kaos|t-?shirt|polo|celana|pants|jeans|chino|jaket|jacket|blazer|hoodie|cardigan|dress|skirt|rok|scarf|hijab)\b/.test(raw)) {
      // Not footwear — fall through to garment checks!
    } else {
      if (store.lifestyleShoeOnly) {
        if (!/\b(sneaker|casual|lifestyle|running|walk|sandal|slide|trainer|court|enermax|treximo|zenith|revo|x-?t)\b/.test(raw)) {
          return null;
        }
        if (/\b(futsal|fg\b|ic\b|in\b|turf|tf\b|cleat|stud|jersey|t-?shirt|kaos|celana|short|jaket|jacket|tas|bag|topi|cap)\b/.test(raw)) {
          return null;
        }
      }
      if (/\b(bag|tas|tote|sling|backpack|crossbody|shoulder\s*bag|handbag)\b/.test(raw)) {
        return { category: "aksesoris", subCategory: "bag" };
      }
      let sub = "sneakers";
      if (/\b(derby|formal|monk|brogue|pantofel|oxford)\b/.test(raw)) sub = "formal_shoes";
      else if (/\b(loafer|loafers|moccasin|slip[\s-]*on)\b/.test(raw)) sub = "loafers";
      else if (/\b(heel|heels|pump|wedges|slingback|kitten)\b/.test(raw)) sub = "heels";
      else if (/\b(flat|flats|mary\s*jane|ballet|mule|mules)\b/.test(raw)) sub = "flats_mules";
      else if (/\b(sandal|sandals|slide)\b/.test(raw)) sub = "sandals";
      else if (/\b(boot|boots|chelsea)\b/.test(raw)) sub = "boots";
      return { category: "sepatu", subCategory: sub };
    }
  }

  // Bags
  if (/\b(bag\b|bags|tote|sling\s*bag|shoulder\s*bag|handbag|crossbody|backpack|ransel|tas\b|satchel|bucket\s*bag|hobo\s*bag|messenger\s*bag)\b/.test(raw)) {
    return { category: "aksesoris", subCategory: "bag" };
  }

  // Hijab / Scarf / Shawl -> outer_hijab
  if (/\b(hijab|kerudung|jilbab|voal|voile|pashmina|shawl|scarf|scarves|segi\s*empat|segiempat|segitiga\s*instan|khimar|bergo|square\s*scarf)\b/.test(raw) && !/\b(shirt|blouse|dress|pants|skirt|jacket|blazer|cardigan|sweater|bag|shoe)\b/.test(raw)) {
    return { category: "outer_hijab", subCategory: "hijab" };
  }

  // Outerwear -> outer_hijab
  if (/\b(blazer|jacket|jaket|outer|outerwear|cardigan|cardi\b|vest|rompi|coat|trench|parka|bomber|varsity|shacket|overshirt|windbreaker|harrington|kimono|bolero|hoodie|sweater|crewneck|knitwear|pullover|cape\b|work\s*jacket|coach\s*jacket|track\s*jacket)\b/.test(raw)) {
    let sub = "outer";
    if (/\b(blazer|suit|jas)\b/.test(raw)) sub = "blazer";
    else if (/\b(cardigan|cardi|sweater|knit|crewneck|vest)\b/.test(raw)) sub = "knit_outer";
    else if (/\b(hoodie|tracksuit|windbreaker|bomber|varsity|coach)\b/.test(raw)) sub = "casual_jacket";
    return { category: "outer_hijab", subCategory: sub };
  }

  // Bottoms -> bawahan (prefer long pants/chinos/jeans/culottes/skirts; reject boardshorts/swim/mini)
  if (/\b(pants|pant\b|trouser|trousers|chino|chinos|jeans|jean\b|denim\s*pants|kulot|culotte|celana|skirt|rok\b|skort|cargo|jogger|palazzo|wide\s*leg|straight\s*leg|ankle\s*pant|slack|slacks)\b/.test(raw)) {
    if (/\b(boardshort|swim|mini\s*skirt|hotpants|short\s*pants|shorts|celana\s*pendek|boxer)\b/.test(raw)) {
      return null; // Keep versatile full-length bottoms for studio mix & match!
    }
    let sub = "trousers";
    if (/\b(chino|chinos)\b/.test(raw)) sub = "chino";
    else if (/\b(jean|jeans|denim)\b/.test(raw)) sub = "jeans";
    else if (/\b(kulot|culotte|wide|palazzo)\b/.test(raw)) sub = "culotte";
    else if (/\b(skirt|rok|skort)\b/.test(raw)) sub = "skirt";
    else if (/\b(cargo)\b/.test(raw)) sub = "cargo";
    return { category: "bawahan", subCategory: sub };
  }

  // Dresses / Tunics / Abaya -> atasan (main piece)
  if (/\b(dress|gamis|abaya|kaftan|jumpsuit|tunic|tunik|midi\s*dress|maxi\s*dress|long\s*dress)\b/.test(raw)) {
    const sub = /\b(tunic|tunik)\b/.test(raw) ? "tunic" : "dress";
    return { category: "atasan", subCategory: sub };
  }

  // Tops / Shirts / Blouses / Koko / Tees / Polos -> atasan
  if (/\b(shirt|kemeja|blouse|blus|top\b|tops|atasan|kaos|t-?shirt|tee\b|polo|koko|henley|knit\s*top|batik|kurta|kemko|flannel|oxford|poplin|chambray|workshirt)\b/.test(full)) {
    let sub = "shirt";
    if (/\b(blouse|blus)\b/.test(raw)) sub = "blouse";
    else if (/\b(koko|kemko|kurta|batik)\b/.test(raw)) sub = "koko_batik";
    else if (/\b(polo)\b/.test(raw)) sub = "polo";
    else if (/\b(kaos|t-?shirt|tee\b)\b/.test(raw)) sub = "tshirt";
    return { category: "atasan", subCategory: sub };
  }

  return null;
}

function detectGender(title, type, tagsStr, store, category, subCategory) {
  const full = `${title} ${type} ${tagsStr}`.toLowerCase();
  if (store.hijabBrand) return "wanita";
  if (["hijab", "blouse", "dress", "tunic", "skirt", "heels", "flats_mules"].includes(subCategory)) {
    return "wanita";
  }
  if (subCategory === "koko_batik") return "pria";

  const isWomen = /\b(wanita|women|woman|women's|ladies|female|cewek|girl|culotte|kulot|blouse|skirt|rok|dress|tunik|tunic|hijab|heels|flats|mules|crop|cropped|highwaist|high\s*waist|babydoll|peplum|pleated|samantha|bella|clara|luna|aria|nadia|serena|amelia|sofia)\b/.test(full);
  const isMen = /\b(pria|men\b|men's|mens|menswear|man\b|cowok|koko|kemko|derby|pantofel|oxford|formal\s*pria)\b/.test(full);
  const isUnisex = /\b(unisex|uniseks|oversize|oversized|boxy)\b/.test(full);

  if (store.brand === "Screamous" && (category === "aksesoris" || (category === "outer_hijab" && /cardigan|hoodie|crewneck|sweater|jacket|overshirt/.test(full)) || (category === "bawahan" && /cargo|chino|wide|work/.test(full)))) {
    if (!isMen) return "unisex";
  }
  if (store.defaultGender === "pria") {
    if (isWomen && !isMen) return "wanita";
    return "pria";
  }
  if (store.defaultGender === "wanita") {
    if (isMen && !isWomen) return "pria";
    return "wanita";
  }

  if (isMen && !isWomen) return "pria";
  if (isWomen && !isMen) return "wanita";
  if (isUnisex) return "unisex";
  if (store.brand === "Nappa Milano" || store.brand === "Obermain ID") {
    return /\b(loafer|derby|boot|oxford|formal|sneaker)\b/.test(full) ? "pria" : "unisex";
  }
  if (store.brand === "Cardinal") {
    if (/\b(girl|ladies|wanita|women|blouse|skirt|dress|kulot)\b/.test(full)) return "wanita";
    return "pria";
  }
  return "unisex";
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
  if (/\b(long\s*sleeve|lengan\s*panjang|tunic|tunik|abaya|gamis|maxi|long\s*dress|kemeja|shirt|blouse|blus|sweater|cardigan|blazer|oversized|ls\b)\b/.test(full)) {
    return true;
  }
  return false;
}

function detectOccasionsAndVibes(title, type, subCategory, priceRp, store) {
  const full = `${title} ${type}`.toLowerCase();
  const occasions = new Set();
  const vibes = new Set();

  if (subCategory === "blazer" || subCategory === "formal_shoes" || /\b(formal|office|work|tailored|trouser|kemeja|oxford|poplin|slim\s*fit|suit|derby|loafer|blazer|pantofel)\b/.test(full)) {
    occasions.add("kantor");
    vibes.add("smart_formal");
    vibes.add("smart_casual");
  }
  if (/\b(batik|koko|dress|gamis|abaya|tunik|tunic|silk|satin|pleated|embroid|bordir|lace|brokat|heels|monogram|scarf|shawl|kebaya|raya|modest|elegance)\b/.test(full) || priceRp >= 450000) {
    occasions.add("kondangan");
    vibes.add("modest_chic");
  }
  if (/\b(chino|denim|jeans|kulot|culotte|shirt|blouse|cardigan|knit|sweater|sneaker|flat|mules|voal|pashmina|hijab|tote|sling|polo|linen|rayon|casual|sandal)\b/.test(full)) {
    occasions.add("kuliah");
    occasions.add("hangout");
    vibes.add("casual_clean");
    vibes.add("earthy_minimalist");
  }
  if (/\b(t-?shirt|kaos|tee|hoodie|cargo|oversize|coach|bomber|varsity|street|graphic|crewneck|tracksuit|workshirt|vest)\b/.test(full)) {
    occasions.add("kuliah");
    occasions.add("hangout");
    vibes.add("streetwear");
    vibes.add("casual_clean");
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
  if (/polyester|poly|nylon|crinkle/.test(t)) return "Lightweight Poly-Nylon Blend";
  if (subCategory === "hijab") return "Premium Voal / Satin Silk";
  if (["formal_shoes", "loafers", "heels", "flats_mules"].includes(subCategory)) {
    return "Genuine / Soft Vegan Leather & Cushioned Insole";
  }
  if (subCategory === "sneakers" || subCategory === "sandals") return "Breathable Mesh / Rubber Sole";
  if (subCategory === "bag") return "Water-Resistant Nylon / Vegan Leather";
  return "Premium Cotton Blend";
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
  if (store.apiType === "woo") {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 14000);
      const res = await fetch(`${store.base}/wp-json/wc/store/v1/products?per_page=40`, {
        signal: ctrl.signal,
        headers: { Accept: "application/json", "User-Agent": "LookU-Packshot/3.0" },
      });
      clearTimeout(t);
      if (!res.ok) return [];
      const arr = await res.json();
      if (!Array.isArray(arr)) return [];
      return arr.map((p) => {
        const rawPrice = Number(p.prices?.price || 0);
        const minor = Number(p.prices?.currency_minor_unit || 0);
        const priceRp = minor > 0 ? Math.round(rawPrice / Math.pow(10, minor)) : Math.round(rawPrice);
        return {
          id: p.id,
          title: p.name,
          handle: p.permalink,
          isAbsoluteUrl: true,
          product_type: (p.categories || []).map((c) => c.name).join(" "),
          tags: (p.tags || []).map((t) => t.name),
          body_html: p.short_description || p.description || "",
          variants: [{ available: p.is_in_stock !== false, price: priceRp }],
          images: (p.images || []).map((i) => ({ src: i.src })),
        };
      });
    } catch {
      return [];
    }
  }

  const all = [];
  const limit = store.pageLimit || 250;
  const maxPages = store.pages || 3;
  for (let page = 1; page <= maxPages; page++) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 14000);
      const url = `${store.base}/products.json?limit=${limit}&page=${page}`;
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: { Accept: "application/json", "User-Agent": "LookU-Packshot/3.0" },
      });
      clearTimeout(t);
      if (!res.ok) break;
      const data = await res.json();
      const batch = Array.isArray(data.products) ? data.products : [];
      all.push(...batch);
      if (batch.length < limit) break;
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
    const t = setTimeout(() => ctrl.abort(), 14000);
    const res = await fetch(resizeShopifyUrl(imgUrl), {
      signal: ctrl.signal,
      headers: { "User-Agent": "LookU-Packshot/3.0" },
    });
    clearTimeout(t);
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 1800) return false;

    await sharp(buf)
      .rotate()
      .resize({ width: 480, height: 640, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 84 })
      .toFile(outFile);
    return fs.existsSync(outFile) && fs.statSync(outFile).size > 1800;
  } catch {
    return false;
  }
}

async function main() {
  fs.mkdirSync(STAGING_IMG_DIR, { recursive: true });
  for (const f of fs.readdirSync(STAGING_IMG_DIR)) {
    if (f.endsWith(".webp")) fs.unlinkSync(path.join(STAGING_IMG_DIR, f));
  }

  console.log(`Mengambil kandidat PACKSHOT 0-Manusia dari ${STORES.length} brand resmi Indonesia...`);
  const candidates = [];
  const seenTitles = new Set();

  for (const store of STORES) {
    const rawProducts = await fetchStoreProducts(store);
    const storePool = [];

    for (const p of rawProducts) {
      const rawTitle = String(p.title || "").trim();
      const type = String(p.product_type || "").trim();
      const tagsStr = Array.isArray(p.tags) ? p.tags.join(" ") : String(p.tags || "");
      const bodyText = stripHtml(p.body_html || "");
      const combinedCheck = `${rawTitle} ${type}`;
      if (!rawTitle || JUNK_RE.test(combinedCheck)) continue;

      const variants = Array.isArray(p.variants) ? p.variants : [];
      const availVariant = variants.find((v) => v.available !== false && Number(v.price) > 0) || variants[0];
      const priceRp = Math.round(Number(availVariant?.price || 0));
      if (!priceRp || priceRp < 55000 || priceRp > 2499000) continue;

      const imgs = Array.isArray(p.images) ? p.images : [];
      const imgSrc = imgs[0]?.src;
      if (!imgSrc) continue;
      // Reject obvious size chart / infographic filenames
      if (/size[\s_-]*chart|size[\s_-]*guide|panduan/i.test(imgSrc)) continue;

      const catInfo = detectCategory(rawTitle, type, tagsStr, store);
      if (!catInfo) continue;
      if (store.skipCategories && store.skipCategories.includes(catInfo.category)) continue;
      if (store.onlyCategories && !store.onlyCategories.includes(catInfo.category)) continue;
      if (store.skipSubCategories && store.skipSubCategories.includes(catInfo.subCategory)) continue;

      const cleaned = cleanTitle(rawTitle);
      const dedupeKey = `${store.brand.toLowerCase()}::${cleaned.toLowerCase().replace(/[^a-z0-9]+/g, "")}`;
      if (seenTitles.has(dedupeKey)) continue;
      seenTitles.add(dedupeKey);

      const gender = detectGender(rawTitle, type, tagsStr, store, catInfo.category, catInfo.subCategory);
      const hijab = isHijabFriendly(rawTitle, type, gender, catInfo.category, catInfo.subCategory, store);
      const color = detectColor(`${rawTitle} ${tagsStr}`);
      const { occasions, vibes } = detectOccasionsAndVibes(rawTitle, type, catInfo.subCategory, priceRp, store);
      const material = detectMaterial(`${rawTitle} ${bodyText}`, catInfo.subCategory);
      const productUrl = p.isAbsoluteUrl ? p.handle : `${store.base}/products/${p.handle}`;
      const shopeeQuery = buildCleanShopeeQuery(store.brand, cleaned);

      storePool.push({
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

    // Balance subcategories + prioritize affordable & diverse items within each store!
    // Group by category:subCategory, sort each group ascending by price, then round-robin pick
    const groups = new Map();
    for (const item of storePool) {
      const k = `${item.category}:${item.subCategory}`;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(item);
    }
    for (const arr of groups.values()) {
      // Interleave affordable and mid/premium so price spectrum is balanced
      arr.sort((a, b) => a.priceRp - b.priceRp);
    }

    const picked = [];
    const perGroupCap = store.footwearFocus ? 28 : store.bagOnly ? 36 : 38;
    const groupCursors = new Map([...groups.keys()].map((k) => [k, 0]));
    let progress = true;
    while (picked.length < store.maxItems && progress) {
      progress = false;
      for (const [k, arr] of groups.entries()) {
        const cur = groupCursors.get(k);
        if (cur < arr.length && cur < perGroupCap && picked.length < store.maxItems) {
          picked.push(arr[cur]);
          groupCursors.set(k, cur + 1);
          progress = true;
        }
      }
    }

    console.log(`  ✔ ${store.brand.padEnd(18)} -> ${String(picked.length).padStart(3)} kandidat (dari ${rawProducts.length} raw, ${storePool.length} valid)`);
    candidates.push(...picked);
  }

  console.log(`\nTotal kandidat packshot: ${candidates.length}. Mengunduh WebP ke staging...`);

  const staged = [];
  let cursor = 0;
  const CONCURRENCY = 20;

  async function worker() {
    while (cursor < candidates.length) {
      const idx = cursor++;
      const item = candidates[idx];
      const fileName = `pk_${String(idx + 1).padStart(4, "0")}_${item.sourceId.slice(0, 22)}.webp`;
      const outFile = path.join(STAGING_IMG_DIR, fileName);
      const ok = await downloadToWebp(item.remoteImageUrl, outFile);
      if (ok) {
        staged.push({
          ...item,
          stagingFile: outFile,
          fileName,
          imageUrl: `/catalog-id/${fileName}`,
        });
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  staged.sort((a, b) => a.fileName.localeCompare(b.fileName));

  fs.writeFileSync(STAGING_JSON, JSON.stringify(staged, null, 2), "utf8");

  const byCat = {};
  const byGen = {};
  for (const it of staged) {
    byCat[it.category] = (byCat[it.category] || 0) + 1;
    byGen[it.gender] = (byGen[it.gender] || 0) + 1;
  }
  console.log(`\n✅ STAGING SELESAI: ${staged.length} foto packshot kandidat.`);
  console.log("   Kategori:", byCat);
  console.log("   Gender  :", byGen);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
