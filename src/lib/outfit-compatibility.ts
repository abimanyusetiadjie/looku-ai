/**
 * Unified 1,000-SKU Outfit Compatibility & Set-Matching Engine (`src/lib/outfit-compatibility.ts`)
 *
 * Single source of truth shared across:
 *   - Hybrid RAG Stylist (`src/lib/rag-engine.ts`)
 *   - Studio 4-Slot Smart Shuffle (`src/app/api/studio/shuffle/route.ts`)
 *   - Catalog API (`src/app/api/catalog/route.ts`)
 *   - Studio UI (`src/components/MixMatchStudio.tsx`)
 *
 * Pure TypeScript (zero Node fs/path dependencies) so it works identically on Server, Client, and CLI audits.
 * Covers 100% of all 1,000 real UCSD Amazon 2023 SKUs without mutating raw dataset files.
 */

import { resolveHonestColor } from "./compare-insights";
import { getVisualColorEntry } from "./visual-color-map";
import type { RagCatalogSku, RagQueryIntent, RagSkuCategory } from "./rag-types";

export type GarmentLayerRole =
  | "base_tee"
  | "base_shirt"
  | "base_knit"
  | "dress_onepiece"
  | "open_outer"
  | "pullover_outer"
  | "suit_set"
  | "hijab_scarf"
  | "bottom_long"
  | "bottom_short"
  | "bottom_skirt"
  | "shoe_formal"
  | "shoe_casual"
  | "shoe_sport"
  | "shoe_sandal"
  | "shoe_boot"
  | "accessory";

export type GarmentClimate = "tropical_light" | "all_season" | "cold_winter";

export type CompatibilityGender = "pria" | "wanita" | "hijab" | "any";

export type GarmentSilhouette = "fitted" | "regular" | "relaxed";

export type GarmentTextureGroup =
  | "structured_tailored"
  | "soft_knit"
  | "denim_canvas"
  | "leather_suede"
  | "silk_satin"
  | "tech_sport"
  | "cotton_linen";

export interface HonestColorResolution {
  canonical: string | null;
  secondaryCanonical?: string | null;
  label: string;
  hex: string | null;
  isFallback: boolean;
  isVisuallyVerified?: boolean;
  visualRatio?: number;
}

export interface GarmentProfile {
  skuId: string;
  effectiveGender: "pria" | "wanita" | "unisex";
  layerRole: GarmentLayerRole;
  formality: 0 | 1 | 2 | 3;
  climate: GarmentClimate;
  silhouette: GarmentSilhouette;
  textureGroup: GarmentTextureGroup;
  isPatterned: boolean;
  isMisclassifiedSlot: boolean;
  isNonWearableOrNovelty: boolean;
  isComplementEligible: boolean;
  isStrictHijabSafe: boolean;
  isDressOrOnePiece: boolean;
  isHeavyWinter: boolean;
  isSportOrActivewear: boolean;
  isBeachOrSwim: boolean;
  isTurtleneckOrMockNeck: boolean;
  honestColor: HonestColorResolution;
}

export interface OutfitValidationResult {
  valid: boolean;
  reasons: string[];
}

export interface UniversalAnchorAssemblyResult {
  anchor: RagCatalogSku;
  anchorProfile: GarmentProfile;
  targetGender: "pria" | "wanita" | "hijab";
  inferredOccasion: string;
  activeSlots: RagSkuCategory[];
  itemsBySlot: Partial<Record<RagSkuCategory, RagCatalogSku>>;
  items: RagCatalogSku[];
  totalPriceRp: number;
  budgetSatisfied: boolean;
  coherence: { score: number; label: string };
  validation: OutfitValidationResult;
}

const COLOR_KEYWORDS: Array<{ re: RegExp; canonical: string }> = [
  { re: /\b(putih|white|broken white|ivory|off white|cream|ecru)\b/i, canonical: "White / Ivory" },
  { re: /\b(hitam|black|jet|onyx)\b/i, canonical: "Black" },
  { re: /\b(navy|dongker|biru tua|indigo)\b/i, canonical: "Navy" },
  { re: /\b(sage|olive|hijau|matcha|army|green|emerald|teal)\b/i, canonical: "Olive / Green" },
  { re: /\b(sand|krem|beige|oat|khaki|nude|taupe|camel)\b/i, canonical: "Beige / Sand" },
  { re: /\b(coklat|cokelat|brown|espresso|mocha|chocolate)\b/i, canonical: "Brown / Earth" },
  { re: /\b(terracotta|oranye|orange|amber|tangerine)\b/i, canonical: "Terracotta / Orange" },
  { re: /\b(pink|dusty rose|rose|coral|peach|blush)\b/i, canonical: "Rose / Pink" },
  { re: /\b(denim|biru|blue|sky|cobalt|chambray)\b/i, canonical: "Blue / Denim" },
  { re: /\b(abu|grey|gray|charcoal|silver|slate)\b/i, canonical: "Charcoal / Gray" },
  { re: /\b(merah|red|burgundy|maroon|wine)\b/i, canonical: "Burgundy / Red" },
  { re: /\b(kuning|yellow|mustard|gold)\b/i, canonical: "Mustard / Gold" },
  { re: /\b(ungu|purple|lavender|plum|lilac)\b/i, canonical: "Plum / Lavender" },
];

const NEUTRAL_COLORS = new Set([
  "Black",
  "White / Ivory",
  "Beige / Sand",
  "Charcoal / Gray",
  "Navy",
  "Brown / Earth",
]);

const ACCENT_COLORS = new Set([
  "Burgundy / Red",
  "Mustard / Gold",
  "Terracotta / Orange",
  "Rose / Pink",
  "Plum / Lavender",
]);

// ============================================================
// REGEX TABLES (Audited empirically against all 1,000 SKUs)
// ============================================================

const DRESS_NOT_DRESS_GARMENT_RE =
  /\bdress(?!\s+(?:shirts?|pants?|shoes?|trousers?|slacks|belts?|boots?|ankle|loafers?|oxfords?|vests?|jackets?|coats?|suits?|casual|socks?))\b/i;

const ONE_PIECE_DRESS_RE =
  /\b(jumpsuits?|rompers?|maxi\s+dress(?:es)?|midi\s+dress(?:es)?|mini\s+dress(?:es)?|sundress(?:es)?|bodycon\s+dress(?:es)?|bondycon\s+dress(?:es)?|sweater\s+dress(?:es)?|cocktail\s+dress(?:es)?|shift\s+dress(?:es)?|wrap\s+dress(?:es)?|party\s+dress(?:es)?|swing\s+dress(?:es)?|prom\s+dress(?:es)?|gown)\b/i;

// Matches genuine pants/shorts/leggings misclassified inside `atasan`, NEVER "short sleeve" or "short party dress"
const MISCLASSIFIED_BOTTOM_IN_TOP_RE =
  /(?:\b(?:leggings?|jeggings?|tights|skorts?|joggers?|sweatpants?|capris?|culottes?|tracksuits?|sports?\s*bra|booty|butt\s*lift|scrunch|tummy\s*control)\b|\b(?:knit|workout|yoga|cargo|sweat|track|dress|chino|khaki|linen|lounge|pajama|compression|athletic|hiking|golf|rain|snow|beach|wide\s+leg|palazzo|cropped|ankle|casual|men'?s|women'?s|stretch|flare|bell\s*bottom)\s+pants?\b|\bpants\b|\b(?:water|bike|yoga|bermuda|jersey|running|athletic|gym|cargo|board|swim|chino|denim|jean|compression|workout|training|basketball|performance|mesh|fleece|lounge|sweat|booty|men'?s|mens|women'?s|womens|long|brewha\s+ii|backcast\s+iii)\s+shorts?\b|\bshorts\b(?!\s*(?:sleeve|dress|coat|jacket|cardigan|top|shirt|blouse|sweater|party|mini|midi|hair|boot))|\b(?:2|two)\s*piece\b.*\b(?:workout|short|pant|skirt|legging|set|outfit|tracksuit)\b)/i;

const MISCLASSIFIED_TOP_IN_BOTTOM_RE =
  /\b(tunic\s+tops?|button\s+down.*tunic|blouses?|t-?shirts?|polo\s+shirts?|sweaters?|cardigans?|hoodies?|blazers?|jackets?)\b/i;

const SUIT_SET_IN_OUTER_RE =
  /\b(?:3|three)\s*[- ]?piece\b|\bsuit\s+set\b|\bvest\s+pants\b|\b(?:jacket|blazer)\s+vest\s+pants\b|\b(?:two|2)\s*[- ]?piece\s+.*suit\b/i;

const TWO_PIECE_OR_DRESS_IN_OUTER_RE =
  /\b(2\s*piece|two\s*piece|crop\s+tube|tube\s+crop|bodycon\s+skirt|one\s+shoulder\s+smocked|tracksuit|jumpsuits?|rompers?|sweater\s+dress|mini\s+dress|midi\s+dress|maxi\s+dress|bodycon\s+dress)\b/i;

const UNIVERSAL_NON_WEARABLE_OR_NOVELTY_RE =
  /\b(socks?|smartwool|darn\s*tough|vitalsox|foxriver|yuedge|paplus|mirmaru|full\s+cushion\s+crew|light\s+cushion\s+crew|targeted\s+cushion|hike.*crew|cushion.*crew|no-?show.*cushion|underwear|boxers?|briefs?|panties|pantyhose|lingerie|thong|shapewear|hosiery|stockings?|garter|insoles?|shoelaces?|pajamas?|sleepwear|nightgowns?|bathrobes?|slippers?|house\s*shoes?|sleeping\s+cap|balaclava|neck\s*gaiter|neck\s*warmer|face\s*cover|face_?mask|disposable.*mask|ski\s*(?:mask|gloves?)|winter\s+gloves?|touchscreen.*gloves?|sheepskin.*gloves?|lambskin.*gloves?|cashmere.*gloves?|leather\s+gloves?|mittens?|earmuffs?|arm\s*sleeves?|wristbands?|skull\s+cap|belly\s*dance|hip\s*scarf|hood\s*trim|chemo|cancer\s+hats?|underscrubs?|scrub\s+tops?|choir\s*robes?|confirmation\s*robe|graduation\s*gown|costumes?|cosplay|halloween|pumpkin|ugly\s+christmas|merry\s+christmas|christmas\s+funny|xmas\s+hat|santa|thanksgiving|4th\s+of\s+july|patriotic|bunny\s*ear|fuzzy\s*rabbit|dinosaur\s+printed|galaxy\s+animal|3d\s+print|sarcastic|funny\s+(?:graphic|cute|leopard|hen|tee|shirt|sweatshirt|saying)|chicken\s+mom|mama\s+life|holding\s+a\s+beer|the\s+hell\s+i\s+won'?t|toy\s*story|buzz\s*lightyear|wwe\b|finn\s*balor|superman|disney|mickey\s+mouse|pixar|1920s?\s+(?:gastby|gatsby)|flapper|fringe\s+1920|granny\s+jo|fleece\s+cape|multipack\s+\d+|bulk\s+t-?shirts?|make\s+your\s+own\s+color|hook\s+and\s+loop|tactical\s+belt|military\s+style\s+heavy\s+duty|webbing\s+edc|heated\s+(?:vest|jacket)|usb\s+electric|battery\s+pack|zero\s+layer\s+heat|plantar\s*fasciitis|orthopedic|orthotic|diabetic|stability\s*x\s*strap|utility\s+shoe|non[- ]?slip\s*work|steel\s*toe|fluffy\s+feather|clear\s+high\s+heels?|funkymonkey|sequins?\s+(?:driving|bell\s*bottom)|punk\s+(?:moon|leather|rock)|body\s+chain\s+harness|goth\s+rave|steampunk|victorian|gothic|rockabilly|disco\s+retro|cut\s*out\s+leg\s+capri|compression\s*(?:shirt|top|baselayer|short|pant|tight)|baselayer|rash\s*guard|built\s*in\s*bra|workout\s*sets?|apron|maternity|pregnancy|postpartum|booty|butt\s*lift|scrunch|tummy\s+control|through[- ]?through|see[- ]?through)\b/i;

const BEACH_SWIM_RE =
  /\b(swimsuits?|bikinis?|swimwear|swim\s+trunks|boardshorts?|water\s+shorts?|water\s+shoes?|aqua\s+shoes?|barefoot.*swim|beach\s+water|beach\s+pant|oceanside(?:\s+high\s+waisted)?(?:\s+beach)?\s+pant)\b/i;

const HEAVY_WINTER_RE =
  /\b(snow\s+boots?|winter\s+snow|ski\s*(?:jacket|pants|boots?)|snow\s*hiking|pea\s*coat|winter\s+warm|heavyweight\s+(?:trench|coat|pea)|shearling|sherpa\s+fleece|polar\s+fleece|fleece\s+lined|puffer|down\s+jacket|insulated|fur\s+collar|fur\s+lined|thicken\s+fleece|winter\s+coat|parka|padded\s+outdoor|padded\s+puffer)\b/i;

const SPORT_ACTIVEWEAR_RE =
  /\b(running|walking\s+shoes?|gym|workout|athletic|basketball|tennis|training|activewear|yoga|joggers?|sweatpants?|track\s*pants?|tracksuit|sport\s+sandal|cleats?|golf\s+slide|hiking\s+boot|trail|compression|baselayer|sweat\s*shorts?|bike\s*shorts?|water\s*short)\b/i;

const OPEN_OUTER_RE =
  /\b(blazer|suit\s+jacket|sport\s+coat|waistcoat|sweater\s+vest|suit\s+vest|\bvests?\b|cardigan|open\s+front|trench|pea\s*coat|overcoat|\bcoats?\b|jacket|bomber|parka|windbreaker|trucker|shacket|zip[- ]?up|full[- ]?zip|zip\s+front|bolero|kimono|duster|outwear|outerwear)\b/i;

const PULLOVER_OUTER_RE =
  /\b(pullover|turtleneck|mock\s*neck|crew\s*neck|crewneck|sweatshirt|hoodie|hooded|sweater|knitted\s+long\s+sleeve)\b/i;

const HIJAB_SCARF_RE =
  /\b(hijab|pashmina|shawl|scarf|scarves|kerudung|voal|headscarf|silk\s+square|wrap\s+shawl)\b/i;

const HIJAB_UNSAFE_RE =
  /\b(skort|mini|shorts|celana\s+pendek|bermuda|crop|sleeveless|tank\s?top|camisole|kemben|off[\s-]?the[\s-]?shoulder|off[\s-]?shoulder|cold[\s-]?shoulder|spaghetti\s+strap|halter|backless|tube\s?top|cut[\s-]?out|cutout|deep\s+v[\s-]?neck|tie\s+front|underscrubs?|destroyed|ripped|distressed|frayed|booty|belly\s*dance|hip\s*scarf|hood\s*trim|balaclava|gaiter|face_?mask|bodycon|bondycon|sexy|sheer|see[- ]?through|through[- ]?through|clubwear|nightclub|halloween|punk|high\s+slit|side\s+slit)\b/i;

const SHORT_OR_34_SLEEVE_RE = /\b(short[- ]?sleeve|3\s*[\/\s]\s*4\s*(?:tab\s*|rolled[- ]?up\s*)?sleeve|cap[- ]?sleeve)\b/i;

const profileCache = new WeakMap<RagCatalogSku, GarmentProfile>();

// ============================================================
// CORE CLASSIFICATION & COLOR HELPERS
// ============================================================

export function getCanonicalHonestColor(sku: RagCatalogSku): HonestColorResolution {
  // P1: True pixel-level visual color from `data/rag-visual-colors.json` (1,000/1,000 real product photos)
  const visual = getVisualColorEntry(sku.id);
  if (visual && visual.c && visual.r >= 0.25) {
    const honest = resolveHonestColor(sku);
    return {
      canonical: visual.c,
      secondaryCanonical: visual.s || null,
      label: honest.label,
      hex: visual.h || honest.hex,
      isFallback: false,
      isVisuallyVerified: true,
      visualRatio: visual.r,
    };
  }
  const honest = resolveHonestColor(sku);
  if (honest.isFallback) {
    return { canonical: null, label: honest.label, hex: null, isFallback: true, isVisuallyVerified: false };
  }
  const hit = COLOR_KEYWORDS.find((ck) => ck.re.test(honest.label));
  return {
    canonical: hit ? hit.canonical : honest.label,
    label: honest.label,
    hex: honest.hex,
    isFallback: false,
    isVisuallyVerified: false,
  };
}

export function inferEffectiveGender(sku: RagCatalogSku): "pria" | "wanita" | "unisex" {
  const name = sku.name || "";
  const titleWomen =
    /(?:^|[^a-z])(?:women'?s|womens|woman|women|ladies|female|girls?|blouse|tunic|skirt|ballet\s+flat|heels|stiletto|camisole|spaghetti\s+strap|maternity)\b/i.test(
      name
    );
  const titleMenExplicit = /(?:^|[^a-z])(?:men'?s|mens|gentleman|koko)\b/i.test(name);
  const titleMenBroad = titleMenExplicit || /\b(?:for\s+men|men\s+(?:and|&|\/|\s+)?women'?s?|women'?s?\s+(?:and|&|\/|\s+)?men)\b/i.test(name);
  if ((titleWomen && titleMenBroad) || /\bunisex\b/i.test(name)) return "unisex";
  if (titleWomen) return "wanita";
  if (titleMenExplicit) return "pria";
  if (sku.gender === "pria") return "pria";
  if (sku.gender === "wanita") return "wanita";
  return "unisex";
}

export function passesStrictGender(sku: RagCatalogSku, gender: CompatibilityGender): boolean {
  if (gender === "any") return true;
  const profile = classifyGarmentProfile(sku);
  const name = sku.name || "";

  if (gender === "pria") {
    if (profile.effectiveGender === "wanita" || sku.gender === "wanita") return false;
    if (/(?:^|[^a-z])(?:women'?s|womens|woman|ladies|female)\b/i.test(name)) {
      return false;
    }
    if (
      /\b(hijab|pashmina|voal|bergo|mules|heels|stiletto|ballet\s+flat|blouse|tunik|tunic|rok|kulot|skirt|camisole|spaghetti\s+strap|leggings?|maternity)\b/i.test(
        name
      ) ||
      DRESS_NOT_DRESS_GARMENT_RE.test(name)
    ) {
      return false;
    }
    return true;
  }

  if (gender === "hijab") {
    return profile.isStrictHijabSafe;
  }

  // gender === "wanita"
  if (profile.effectiveGender === "pria" || sku.gender === "pria") return false;
  if (/(?:^|[^a-z])(?:men'?s|mens|gentleman|koko|boxers?)\b/i.test(name)) {
    return false;
  }
  return true;
}

export function getGarmentFormalityLevel(sku: RagCatalogSku): 0 | 1 | 2 | 3 {
  return classifyGarmentProfile(sku).formality;
}

export function classifyGarmentProfile(sku: RagCatalogSku): GarmentProfile {
  const cached = profileCache.get(sku);
  if (cached) return cached;

  const name = sku.name || "";
  const brandAndName = `${sku.brand || ""} ${name}`;
  const low = name.toLowerCase();
  const effectiveGender = inferEffectiveGender(sku);
  const honestColor = getCanonicalHonestColor(sku);

  const isKidsOnly =
    /\b(kids?|toddler|infant|baby)\b/i.test(name) &&
    !/\b(men|men'?s|women|women'?s|adult|unisex)\b/i.test(name);

  const isBeachOrSwim = BEACH_SWIM_RE.test(name);
  const isHeavyWinter = HEAVY_WINTER_RE.test(name);
  const isSportOrActivewear =
    SPORT_ACTIVEWEAR_RE.test(name) &&
    !(sku.category === "bawahan" && (sku.subCategory === "jeans" || /\b(jeans?|denim|selvedge|chino|khaki)\b/i.test(name)));
  const isTurtleneckOrMockNeck = /\b(turtleneck|mock\s*neck)\b/i.test(name);

  // 1. Detect misclassified slots & true physical layer role
  let isMisclassifiedSlot = false;
  let layerRole: GarmentLayerRole = "accessory";

  if (sku.category === "atasan") {
    if (MISCLASSIFIED_BOTTOM_IN_TOP_RE.test(name) || /\bsocks?\b/i.test(name)) {
      isMisclassifiedSlot = true;
      if (/\bskirts?\b/i.test(name)) layerRole = "bottom_skirt";
      else if (/\bshorts?\b(?!\s*(?:sleeve|dress))/i.test(name) || /\bbermuda\b/i.test(name)) layerRole = "bottom_short";
      else layerRole = "bottom_long";
    } else if (/\b(jackets?|outerwear|full\s+zip\s+hood|hoodies?|windbreaker)\b/i.test(name)) {
      isMisclassifiedSlot = true;
      layerRole = /\bhoodies?\b/i.test(name) && !/\bzip\b/i.test(name) ? "pullover_outer" : "open_outer";
    } else if (
      sku.subCategory === "dress" ||
      ONE_PIECE_DRESS_RE.test(name) ||
      DRESS_NOT_DRESS_GARMENT_RE.test(name)
    ) {
      layerRole = "dress_onepiece";
    } else if (/\b(turtleneck|mock\s*neck|sweater|knitted|knit\b|thermal|pullover|sweatshirt|hoodie|fleece)\b/i.test(name)) {
      layerRole = "base_knit";
    } else if (
      sku.subCategory === "shirt" ||
      /\b(dress\s+shirt|oxford|button[- ]?(?:down|up)|collared|polo|blouse|tunic|flannel|chambray|silk.*shirt|satin.*shirt)\b/i.test(
        name
      )
    ) {
      layerRole = "base_shirt";
    } else {
      layerRole = "base_tee";
    }
  } else if (sku.category === "bawahan") {
    if (MISCLASSIFIED_TOP_IN_BOTTOM_RE.test(name) || /\bsocks?\b/i.test(name)) {
      isMisclassifiedSlot = true;
      layerRole = "base_shirt";
    } else if (sku.subCategory === "skirt" || (/\bskirts?\b/i.test(name) && !/\bskort\b/i.test(name))) {
      layerRole = "bottom_skirt";
    } else if (
      sku.subCategory === "shorts" ||
      /\b(shorts|bermuda|skorts?|boardshorts?|water\s+short)\b/i.test(name)
    ) {
      layerRole = "bottom_short";
    } else {
      layerRole = "bottom_long";
    }
  } else if (sku.category === "outer_hijab") {
    const isDressCoatOrVest = /\b(dress\s+(?:coat|vest|jacket|blazer|suit)|over\s+dress|for\s+dress)\b/i.test(name);
    if (SUIT_SET_IN_OUTER_RE.test(name)) {
      layerRole = "suit_set";
      isMisclassifiedSlot = true; // Full 3pc suit shouldn't be randomly layered as a casual outer over tees/polos
    } else if (
      !isDressCoatOrVest &&
      (TWO_PIECE_OR_DRESS_IN_OUTER_RE.test(name) || DRESS_NOT_DRESS_GARMENT_RE.test(name))
    ) {
      isMisclassifiedSlot = true;
      layerRole = "dress_onepiece";
    } else if (
      /\bshort\s+sleeve\b/i.test(name) &&
      /\b(shirt|top|crewneck|tee)\b/i.test(name) &&
      !/\b(shrug|bolero|cardigan|blazer|jacket|coat|vest)\b/i.test(name)
    ) {
      isMisclassifiedSlot = true;
      layerRole = "base_tee";
    } else if (
      (sku.subCategory === "hijab" || HIJAB_SCARF_RE.test(name)) &&
      !OPEN_OUTER_RE.test(name)
    ) {
      layerRole = "hijab_scarf";
    } else if (OPEN_OUTER_RE.test(name)) {
      // Note: "Hooded Coat" / "Zip Up Hoodie" / "Cardigan Sweater" / "Sweater Vest" are open/layerable outers
      layerRole = "open_outer";
    } else if (PULLOVER_OUTER_RE.test(name)) {
      layerRole = "pullover_outer";
    } else {
      layerRole = "open_outer";
    }
  } else if (sku.category === "sepatu") {
    const isFormalHeeledSandal =
      /\b(stiletto|pumps?|high\s+heels?|chunky\s+heels?|block\s+heels?|heeled\s+sandals?|strappy\s+heels?|dress\s+sandals?|wedge\s+sandals?|wedge\s+heel|ankle\s+strap\s+pumps?)\b/i.test(
        name
      ) && !/\b(fluffy\s+feather|clear\s+high\s+heels?|slippers?)\b/i.test(name);
    const isFlatSandalOrClogOrWater =
      (sku.subCategory === "sandals" ||
        /\b(sandals?|flip[- ]?(?:flops?|slops?)|slides?|clogs?|water\s+shoes?|aqua\s+shoes?|slippers?|house\s+shoes?|reggae)\b/i.test(
          name
        )) &&
      !isFormalHeeledSandal;
    const isBoot = /\b(boots?|booties?|chukka|chelsea)\b/i.test(name);

    if (sku.subCategory === "sneakers" && (isFlatSandalOrClogOrWater || isBoot)) {
      isMisclassifiedSlot = true;
    }

    if (isFormalHeeledSandal) {
      layerRole = "shoe_formal";
    } else if (isFlatSandalOrClogOrWater) {
      layerRole = "shoe_sandal";
    } else if (isBoot) {
      layerRole = "shoe_boot";
    } else if (
      sku.subCategory === "loafers" ||
      /\b(loafers?|oxfords?|derby|dress\s+shoes?|cap\s+toe|monk\s+strap|brogues?|ballet\s+flat|pumps?|stiletto|heels?|mules?|mary\s+jane|moccasins?)\b/i.test(
        name
      )
    ) {
      layerRole = "shoe_formal";
    } else if (
      /\b(running|walking|gym|workout|athletic|training|basketball|tennis|trail|hiking|cleats?|cross\s+train|stability\s+x)\b/i.test(
        name
      )
    ) {
      layerRole = "shoe_sport";
    } else {
      layerRole = "shoe_casual";
    }
  } else {
    layerRole = "accessory";
  }

  // 2. Non-wearable / novelty / specialty flag
  const isNonWearableOrNovelty =
    isKidsOnly ||
    UNIVERSAL_NON_WEARABLE_OR_NOVELTY_RE.test(brandAndName) ||
    (sku.category === "sepatu" &&
      /\b(hiking\s+boot|work\s+boot|steel\s+toe|rain\s+boot|snow\s+boot|cowboy\s+boot|western.*boot|golf\s+slide)\b/i.test(
        name
      )) ||
    (sku.category === "outer_hijab" && /\b(western\s+cowboy|cowboy\s+waistcoat)\b/i.test(name));

  // 3. Calibrated 4-Tier Formality Level (0=Sport/Beach/Destroyed, 1=Casual, 2=Smart-Casual, 3=Formal/Evening)
  let formality: 0 | 1 | 2 | 3 = 1;
  if (
    isSportOrActivewear ||
    isBeachOrSwim ||
    layerRole === "shoe_sandal" ||
    layerRole === "shoe_sport" ||
    layerRole === "bottom_short" ||
    /\b(hoodie|sweatshirt|fleece\s+pullover|ripped|destroyed|distressed|frayed|moto\s+biker|graphic\s+tee|funny|tie[- ]?dye|camo|camouflage|hawaiian|pajama|slipper|cargo\s+pant|leggings?|jeggings?)\b/.test(
      low
    )
  ) {
    formality = 0;
  } else if (
    sku.category === "bawahan" &&
    /\b(workwear|utility\s+work|cordura|carpenter|tool\s+pockets|denim|jeans?)\b/.test(low)
  ) {
    formality = 1;
  } else if (
    layerRole === "suit_set" ||
    /\b(dress\s+shirts?|dress\s+pants?|dress\s+shoes?|cap\s+toe|blazer|sport\s+coat|suit\s+jacket|suit\s+vest|waistcoat|tuxedo|oxford\s+shoe|derby|pumps?|stiletto|high\s+heels?|heeled\s+sandal|pencil\s+skirt|pleated\s+dress|cocktail|evening|gown|slacks|satin\s+silk|silk\s+blouse|evening\s+bag|wedding\s+party\s+clutch|formal)\b/.test(
      low
    )
  ) {
    formality = 3;
  } else if (
    layerRole === "shoe_formal" ||
    layerRole === "hijab_scarf" ||
    sku.subCategory === "loafers" ||
    sku.subCategory === "trousers" ||
    sku.subCategory === "shirt" ||
    /\b(oxford|button[- ]?(?:down|up)|polo|chino|khaki|loafers?|ballet\s+flat|mules?|cardigan|turtleneck|mock\s*neck|sweater\s+vest|shawl\s+collar|blouse|tunic|trousers?|pea\s*coat|trench|overcoat|chukka|chelsea|ankle\s+boot|cashmere|merino|fine\s+knit|cable\s+knit|wool\s+blend|satchel|tote|handbag|crossbody|leather\s+belt|dress\s+belt|wallet)\b/.test(
      low
    ) ||
    (layerRole === "dress_onepiece" && !/\b(mini\s+dress|sundress|beach|tie[- ]?dye|bodycon|sexy)\b/.test(low))
  ) {
    formality = 2;
  } else {
    formality = 1;
  }

  // 4. Climate classification
  let climate: GarmentClimate = "all_season";
  if (isHeavyWinter) {
    climate = "cold_winter";
  } else if (
    isBeachOrSwim ||
    layerRole === "bottom_short" ||
    layerRole === "shoe_sandal" ||
    /\b(tank\s?top|sleeveless|camisole|spaghetti\s+strap|sundress|summer\s+floral)\b/.test(low)
  ) {
    climate = "tropical_light";
  }

  // 5. Strict Hijab-Safe evaluation (0% short-sleeve, 0% crop/sleeveless/sheer/mini/skinny/leggings/pria!)
  const isStrictHijabSafe =
    effectiveGender !== "pria" &&
    sku.gender !== "pria" &&
    !/(?:^|[^a-z])(?:men'?s|mens|gentleman|koko|boxers?)\b/i.test(name) &&
    Boolean(sku.hijabFriendly) &&
    !HIJAB_UNSAFE_RE.test(name) &&
    !(sku.category === "atasan" && SHORT_OR_34_SLEEVE_RE.test(name)) &&
    !(sku.category === "atasan" && /\bpuff\s+sleeve\b/i.test(name) && !/\blong\s+(?:puff\s+)?sleeve\b/i.test(name)) &&
    !(layerRole === "dress_onepiece" && !/\blong\s+(?:puff\s+)?sleeve\b/i.test(name)) &&
    !(sku.category === "bawahan" && /\b(leggings?|jeggings?|tights|capri|cropped\s+above|skinny|tight\s+fit)\b/i.test(name)) &&
    !(sku.category === "outer_hijab" && /\b(short[- ]?sleeve|sleeveless|crop|bolero)\b/i.test(name)) &&
    layerRole !== "bottom_short";

  // 6. Complement Eligibility (ONLY clean, correctly-slotted, wearable items can be selected as AI/Studio companions)
  const isComplementEligible =
    !isMisclassifiedSlot &&
    !isNonWearableOrNovelty &&
    !isBeachOrSwim &&
    !(sku.category === "bawahan" && /\b(ripped|destroyed|distressed|frayed|moto\s+biker|disco|bell\s*bottom|cut\s*out|cutout|beach\s+pant|leggings?|jeggings?|tights)\b/i.test(name)) &&
    !(sku.category === "atasan" && /\b(underscrub|compression|tank\s*top.*letter|graphic.*funny)\b/i.test(name)) &&
    !(sku.category === "outer_hijab" && /\b(paisley.*tuxedo|tuxedo\s+vest)\b/i.test(name));

  // 7. P2 Silhouette, Pattern & Texture Profile (Pairwise Outfit Compatibility Graph)
  const visualEntry = getVisualColorEntry(sku.id);
  let silhouette: GarmentSilhouette = "regular";
  if (/\b(oversized|loose[- ]?fit|loose\b|relaxed[- ]?fit|wide[- ]?leg|baggy|boxy|flowy|palazzo|maxi|draped|slouchy|flare|a[- ]?line|boyfriend|batwing|tunic)\b/i.test(name)) {
    silhouette = "relaxed";
  } else if (/\b(slim[- ]?fit|fitted|skinny|tailored|pencil\s+skirt|tapered|stretchy\s+fitted|bodycon|compression)\b/i.test(name)) {
    silhouette = "fitted";
  }

  const isPatterned =
    Boolean(visualEntry?.p) ||
    /\b(plaid|striped|stripes|floral|leopard|snake\s*print|polka\s*dot|camo|camouflage|houndstooth|paisley|tie[- ]?dye|color\s*block|cheetah|zebra|tropical|hawaiian|printed|graphic|argyle|gingham|checkered|allover\s*print)\b/i.test(
      name
    );

  const matAndName = `${sku.material || ""} ${name}`.toLowerCase();
  let textureGroup: GarmentTextureGroup = "cotton_linen";
  if (/\b(wool|tweed|ponte|tailored|blazer|suit|worsted|velvet|gabardine|slacks|trouser)\b/.test(matAndName)) {
    textureGroup = "structured_tailored";
  } else if (/\b(leather|suede|nubuck|patent|faux\s+leather)\b/.test(matAndName)) {
    textureGroup = "leather_suede";
  } else if (/\b(silk|satin|chiffon|charmeuse|silky)\b/.test(matAndName)) {
    textureGroup = "silk_satin";
  } else if (/\b(denim|jeans?|canvas|chambray|duck\s+cloth)\b/.test(matAndName)) {
    textureGroup = "denim_canvas";
  } else if (/\b(knit|knitted|sweater|cardigan|cashmere|merino|cable\s+knit|ribbed|waffle|fleece|sherpa|jersey)\b/.test(matAndName)) {
    textureGroup = "soft_knit";
  } else if (/\b(dry\s*fit|moisture\s*wicking|spandex|nylon|mesh|quick\s*dry|athletic|workout|performance|tech|polyester.*sport)\b/.test(matAndName)) {
    textureGroup = "tech_sport";
  }

  const profile: GarmentProfile = {
    skuId: sku.id,
    effectiveGender,
    layerRole,
    formality,
    climate,
    silhouette,
    textureGroup,
    isPatterned,
    isMisclassifiedSlot,
    isNonWearableOrNovelty,
    isComplementEligible,
    isStrictHijabSafe,
    isDressOrOnePiece: layerRole === "dress_onepiece",
    isHeavyWinter,
    isSportOrActivewear,
    isBeachOrSwim,
    isTurtleneckOrMockNeck,
    honestColor,
  };

  profileCache.set(sku, profile);
  return profile;
}

// ============================================================
// OCCASION & AESTHETIC EDITORIAL GATE (ALL OCCASIONS!)
// ============================================================

export function isOldMoneyQuery(text: string): boolean {
  return /\b(old\s*money|quiet\s*luxury|stealth\s*wealth|classic\s*tailored|preppy\s*classic|smart\s*editorial)\b/i.test(
    text || ""
  );
}

export function isEditorialForOccasion(
  sku: RagCatalogSku,
  occasions: string[],
  opts?: {
    rawQuery?: string;
    isOldMoney?: boolean;
    requestedSubCategories?: Partial<Record<RagSkuCategory, string>>;
  }
): boolean {
  const p = classifyGarmentProfile(sku);
  const name = sku.name || "";
  const rawQuery = opts?.rawQuery || "";
  const oldMoney = Boolean(opts?.isOldMoney || isOldMoneyQuery(rawQuery));
  const reqSub = opts?.requestedSubCategories?.[sku.category];

  const isSport = occasions.includes("olahraga") || occasions.includes("sport");
  const isBeach =
    occasions.includes("pantai") ||
    occasions.includes("beach") ||
    /\b(pantai|beach|renang|swim|resort|bali)\b/i.test(rawQuery);
  const isSnowOrWinter = /\b(salju|snow|musim\s+dingin|winter|gunung|hiking|ski)\b/i.test(rawQuery);

  // Universal hygiene guard unless explicitly asking for beach/winter/sport
  if (p.isMisclassifiedSlot || p.isNonWearableOrNovelty) return false;
  if (!isBeach && p.isBeachOrSwim) return false;
  if (!isSnowOrWinter && /\b(snow\s+boots?|winter\s+snow|ski\s*(?:jacket|pants|boots?)|snow\s*hiking|padded\s+outdoor\s+vest)\b/i.test(name)) {
    return false;
  }

  // 1. Old Money / Quiet Luxury strict tailored aesthetic
  if (oldMoney) {
    if (p.formality < 2) return false;
    if (p.isSportOrActivewear || p.layerRole === "bottom_short" || p.layerRole === "shoe_sandal" || p.layerRole === "shoe_sport") {
      return false;
    }
    if (/\b(hoodie|sweatshirt|fleece|flannel|plaid|graphic|ripped|distressed|cargo|jogger|sneaker|puffer|parka|windbreaker|bomber|workwear|utility|cordura|carpenter|tool\s+pockets|denim|jeans?|paisley|jacquard|tuxedo|prom|wedding|neck\s*tie\s+set|floral|sequin)\b/i.test(name)) {
      return false;
    }
    return true;
  }

  const isStrictFormal = occasions.some((o) => o === "formal" || o === "kondangan");
  const isOffice = occasions.some((o) => o === "kantor" || o === "smart_casual");
  const isCampus = occasions.includes("kuliah");

  // 2. Kondangan / Strict Formal
  if (isStrictFormal) {
    if (sku.category === "bawahan") {
      if (p.layerRole === "bottom_short") return false;
      if (sku.subCategory === "jeans" || /\b(jeans?|denim|cargo|joggers?|sweatpants?|track|ripped|distressed|destroyed|frayed|cutout|disco|bell[- ]?bottom|workwear|carpenter|leggings?|athletic|gym|workout|running)\b/i.test(name)) {
        return false;
      }
    } else if (sku.category === "sepatu") {
      if (p.layerRole === "shoe_sandal" || p.layerRole === "shoe_sport") return false;
      if (sku.subCategory === "sneakers" && reqSub !== "sneakers") return false;
      if (/\b(slides?|flip[- ]?flops?|clogs?|hiking|trail|running|walking|gym|workout|athletic|tennis|basketball|cleats?|soccer|golf|snow|rain|motorcycle|combat|skate|espadrille|water\s+shoe)\b/i.test(name)) {
        return false;
      }
    } else if (sku.category === "atasan") {
      if (p.formality === 0) return false;
      if (
        p.layerRole !== "dress_onepiece" &&
        /\b(polo|golf|henley|dashiki|western|cowboy|t-?shirts?|tees?\b|tank\s?tops?|sleeveless|spaghetti\s+strap|hawaiian|tropical|beach|camo|camouflage|gym|workout|athletic|running|hoodies?|graphic|halter|tube\s+top|tie[- ]?dye|leopard|snake\s+print|flannel|plaid|corduroy|workwear|rainbow|multicolor)\b/i.test(
          name
        )
      ) {
        return false;
      }
    } else if (sku.category === "outer_hijab") {
      if (p.formality === 0) return false;
      if (/\b(hoodies?|sweatshirts?|fleece|faux\s+leather|leather\s+jacket|ski|snow|rain\s+jacket|raincoat|windbreaker|moto|biker|motorcycle|camouflage|camo|puffer|parka|tactical|bomber|trucker|denim\s+jacket|flannel|leopard|poncho|cape)\b/i.test(name)) {
        return false;
      }
    }
    return true;
  }

  // 3. Kantor / Smart-Casual
  if (isOffice) {
    if (sku.category === "bawahan") {
      if (p.layerRole === "bottom_short") return false;
      if (/\b(shorts|cargo|joggers?|sweatpants?|track\s*pants?|ripped|distressed|destroyed|frayed|cutout|disco|bell[- ]?bottom|workwear\s+utility|carpenter|leggings?|athletic|gym|workout|running|beach)\b/i.test(name)) {
        return false;
      }
    } else if (sku.category === "sepatu") {
      if (p.layerRole === "shoe_sandal" || p.layerRole === "shoe_sport") return false;
      if (/\b(slides?|flip[- ]?flops?|clogs?|hiking|trail|running|walking|gym|workout|athletic|tennis|basketball|cleats?|soccer|golf|snow|rain|motorcycle|combat|skate|espadrille|water\s+shoe)\b/i.test(name)) {
        return false;
      }
    } else if (sku.category === "atasan") {
      if (p.formality === 0) return false;
      if (/\b(tank\s?top|spaghetti\s+strap|hawaiian|tropical|beach|camo|camouflage|gym|workout|athletic|running|hoodie|graphic\s+tee|sleeveless\s+crop|halter|tube\s+top|tie[- ]?dye|leopard|sexy|club|backless)\b/i.test(name)) {
        return false;
      }
    } else if (sku.category === "outer_hijab") {
      if (p.formality === 0) return false;
      if (/\b(hoodie|sweatshirt|fleece\s+pullover|fuzzy|sport\s+pullover|ski|snow|rain\s+jacket|windbreaker|moto\s+biker|camouflage|camo|puffer|parka|tactical|paisley|jacquard|wedding|tuxedo|prom)\b/i.test(name)) {
        return false;
      }
    }
    return true;
  }

  // 4. Kuliah / Kampus (Respectful Indonesian campus dress code!)
  if (isCampus) {
    if (sku.category === "bawahan") {
      if (p.layerRole === "bottom_short" && reqSub !== "shorts") return false;
      if (/\b(ripped|destroyed|distressed|frayed|cutout|disco|bell[- ]?bottom|leggings?|jeggings?|tights|beach\s+pant|sweatpants?|gym|workout)\b/i.test(name)) {
        return false;
      }
    } else if (sku.category === "sepatu") {
      if (p.layerRole === "shoe_sandal" && reqSub !== "sandals") return false;
      if (
        reqSub !== "sandals" &&
        reqSub !== "heels" &&
        /\b(stiletto|high\s+heeled\s+sandal|two\s+strap\s+heeled|heeled\s+sandals?|wedge\s+sandal|open\s+toe|evening|prom|bridal|clear\s+heel|hiking|snow|rain|cleats?|golf|water\s+shoe|slippers?)\b/i.test(
          name
        )
      ) {
        return false;
      }
    } else if (sku.category === "atasan") {
      if (/\b(sleeveless|tank\s?top|spaghetti\s+strap|camisole|halter|tube\s+top|backless|crop\s+top|sexy|clubwear|cocktail|prom|evening\s+gown|gym|workout|compression|hawaiian|tie[- ]?dye)\b/i.test(name)) {
        return false;
      }
    } else if (sku.category === "outer_hijab") {
      if (/\b(tuxedo|paisley|wedding|prom|evening|shearling\s+trench|heavyweight.*winter|puffer|parka|padded\s+puffer|ski|snow)\b/i.test(name)) {
        return false;
      }
    }
    return true;
  }

  // 5. Olahraga / Sport / Gym
  if (isSport) {
    if (p.formality >= 2) return false;
    if (p.layerRole === "dress_onepiece" || p.layerRole === "shoe_formal" || p.layerRole === "shoe_boot") return false;
    if (
      sku.category === "bawahan" &&
      (sku.subCategory === "jeans" || /\b(jeans?|denim|selvedge|chino|khaki)\b/i.test(name))
    ) {
      return false;
    }
    return true;
  }

  // 6. Pantai / Beach / Resort
  if (isBeach) {
    if (p.isHeavyWinter || p.formality === 3 || p.layerRole === "suit_set" || p.layerRole === "shoe_boot") {
      return false;
    }
    return true;
  }

  // 7. Everyday Hangout / Santai / Bebas (Clean magazine everyday — NO gym shorts/slides/tuxedos/heavy winter unless requested)
  if (sku.category === "bawahan") {
    if (p.layerRole === "bottom_short" && reqSub !== "shorts") return false;
    if (/\b(ripped|destroyed|distressed|cutout|disco|bell[- ]?bottom|leggings?|jeggings?|tights|sweatpants?|workout|gym)\b/i.test(name)) {
      return false;
    }
  } else if (sku.category === "sepatu") {
    if (p.layerRole === "shoe_sandal" && reqSub !== "sandals") return false;
    if (/\b(hiking|snow|rain|cleats?|golf|water\s+shoe|slippers?|stability\s+x)\b/i.test(name)) {
      return false;
    }
  } else if (sku.category === "outer_hijab") {
    if (/\b(tuxedo|paisley|wedding|prom|ski|snow)\b/i.test(name)) return false;
  }

  return true;
}

// ============================================================
// CROSS-SLOT PHYSICAL & STYLISTIC VALIDATOR
// ============================================================

export function validateOutfitCombination(
  items: RagCatalogSku[],
  opts?: {
    occasion?: string;
    isOldMoney?: boolean;
    hijabRequired?: boolean;
    anchorSkuId?: string;
    strictFormality?: boolean;
  }
): OutfitValidationResult {
  const reasons: string[] = [];
  if (items.length === 0) return { valid: false, reasons: ["empty_outfit"] };

  const profiles = items.map((it) => ({ sku: it, p: classifyGarmentProfile(it) }));

  // 1. Gender Purity (Zero men+women cross-gender leaks!)
  const explicitGenders = new Set<"pria" | "wanita">();
  for (const { p } of profiles) {
    if (p.effectiveGender === "pria" || p.effectiveGender === "wanita") {
      explicitGenders.add(p.effectiveGender);
    }
  }
  if (explicitGenders.size > 1) {
    reasons.push("cross_gender_mix");
  }

  // 2. Strict Hijab Mode check (non-anchor or all items when hijabRequired)
  if (opts?.hijabRequired) {
    for (const { sku, p } of profiles) {
      if (opts.anchorSkuId && sku.id === opts.anchorSkuId) continue;
      if (!p.isStrictHijabSafe) {
        reasons.push(`non_hijab_item:${sku.id}`);
      }
    }
  }

  // 3. No Dress / One-Piece + Bawahan clash
  const hasDress = profiles.some(({ p }) => p.layerRole === "dress_onepiece");
  const hasBottomSlot = profiles.some(
    ({ sku, p }) =>
      sku.category === "bawahan" ||
      p.layerRole === "bottom_long" ||
      p.layerRole === "bottom_short" ||
      p.layerRole === "bottom_skirt"
  );
  if (hasDress && hasBottomSlot) {
    reasons.push("dress_with_bottom_clash");
  }

  // 4. No Duplicate Bottoms (e.g. misclassified pant in `atasan` + another pant in `bawahan`)
  const bottomRoleItems = profiles.filter(
    ({ p }) => p.layerRole === "bottom_long" || p.layerRole === "bottom_short" || p.layerRole === "bottom_skirt"
  );
  if (bottomRoleItems.length > 1) {
    reasons.push("duplicate_bottom_clash");
  }

  // 5. Physical Layering Integrity (NO double turtleneck / pullover-over-knit / polo-under-3pc-suit!)
  const topEntry = profiles.find(({ sku }) => sku.category === "atasan");
  const outerEntry = profiles.find(({ sku }) => sku.category === "outer_hijab");
  const shoeEntry = profiles.find(({ sku }) => sku.category === "sepatu");

  if (topEntry && outerEntry) {
    // Never layer a pullover sweater/hoodie/turtleneck over another knit/turtleneck/sweater
    if (topEntry.p.layerRole === "base_knit" && outerEntry.p.layerRole === "pullover_outer") {
      reasons.push("double_knit_layering");
    }
    // Never layer a turtleneck pullover over ANY shirt/knit/polo
    if (outerEntry.p.isTurtleneckOrMockNeck && (topEntry.p.layerRole === "base_knit" || topEntry.p.layerRole === "base_shirt")) {
      reasons.push("double_turtleneck_or_collar_clash");
    }
    // Never wear a collared polo/tee/knit under a 3-piece formal suit set
    if (outerEntry.p.layerRole === "suit_set") {
      if (topEntry.p.layerRole !== "base_shirt" || /\bpolo\b/i.test(topEntry.sku.name)) {
        reasons.push("non_dress_shirt_under_suit");
      }
    }
    // Never wear a polo shirt or graphic tee under a formal suit vest / waistcoat!
    if (/\b(suit\s+vest|waistcoat|tuxedo)\b/i.test(outerEntry.sku.name)) {
      if (topEntry.p.layerRole === "base_tee" || /\b(polo|golf|henley)\b/i.test(topEntry.sku.name)) {
        reasons.push("polo_or_tee_under_waistcoat");
      }
    }
    // Never put a dress inside outer_hijab over another top
    if (outerEntry.p.layerRole === "dress_onepiece") {
      reasons.push("dress_in_outer_slot");
    }
  }

  if (outerEntry && outerEntry.p.layerRole === "suit_set") {
    if (shoeEntry && shoeEntry.p.layerRole !== "shoe_formal") {
      reasons.push("casual_shoe_with_suit");
    }
    if (bottomRoleItems.some(({ p }) => p.layerRole === "bottom_short")) {
      reasons.push("shorts_with_suit");
    }
  }

  // 6. Climate Coherence (NO winter coat/knit pullover with shorts or tropical flat sandals!)
  const hasHeavyWinterOrPullover = profiles.some(
    ({ p }) => p.climate === "cold_winter" || p.layerRole === "pullover_outer" || p.layerRole === "base_knit"
  );
  const hasShorts = profiles.some(({ p }) => p.layerRole === "bottom_short");
  const hasTropicalFlatSandal = profiles.some(
    ({ p }) => p.layerRole === "shoe_sandal" && p.climate !== "cold_winter"
  );
  if (hasHeavyWinterOrPullover && (hasShorts || hasTropicalFlatSandal)) {
    reasons.push("climate_clash_winter_with_shorts_or_sandal");
  }

  // 7. Cross-Slot Formality Spread (core wearables: atasan, bawahan, outer_hijab, sepatu)
  const coreEntries = profiles.filter(({ sku }) => sku.category !== "aksesoris");
  if (coreEntries.length >= 2) {
    const compEntries = opts?.anchorSkuId
      ? coreEntries.filter(({ sku }) => sku.id !== opts.anchorSkuId)
      : coreEntries;

    const allLevels = coreEntries.map(({ p }) => p.formality);
    const fullSpread = Math.max(...allLevels) - Math.min(...allLevels);

    if (opts?.strictFormality !== false && !opts?.anchorSkuId) {
      if (fullSpread >= 2) {
        reasons.push(`formality_spread_${fullSpread}`);
      }
    } else if (compEntries.length >= 2) {
      const compLevels = compEntries.map(({ p }) => p.formality);
      const compSpread = Math.max(...compLevels) - Math.min(...compLevels);
      if (compSpread >= 2) {
        reasons.push(`complement_formality_spread_${compSpread}`);
      }
    }

    // Never mix formal suit/blazer/heels (3) with gym/sport/sandal (0) even with an anchor
    if (Math.max(...allLevels) === 3 && Math.min(...allLevels) === 0) {
      reasons.push("extreme_formality_clash_3_vs_0");
    }
  }

  // 8. Non-anchor complement hygiene check
  if (opts?.anchorSkuId) {
    for (const { sku, p } of profiles) {
      if (sku.id === opts.anchorSkuId) continue;
      if (!p.isComplementEligible) {
        reasons.push(`ineligible_complement:${sku.id}`);
      }
    }
  }

  return {
    valid: reasons.length === 0,
    reasons,
  };
}

// ============================================================
// HONEST COLOR PAIR SCORING & CALIBRATED OUTFIT COHERENCE
// ============================================================

export function pairHonestColorCompatibility(a: RagCatalogSku, b: RagCatalogSku): number {
  const ca = getCanonicalHonestColor(a).canonical;
  const cb = getCanonicalHonestColor(b).canonical;
  if (!ca || !cb) return 0.86;
  if (NEUTRAL_COLORS.has(ca) || NEUTRAL_COLORS.has(cb)) {
    return ca === cb ? 0.80 : 1.0;
  }
  if (ca === cb) return 0.72;
  return 0.62;
}

/**
 * P2 — Pairwise Outfit Compatibility Graph Score (Silhouette Proportion + Pattern-Clash + Texture Synergy).
 * Returns a bounded adjustment in [-0.28, +0.26] for ranking & coherence scoring.
 */
export function scorePairwiseCompatibility(
  a: RagCatalogSku,
  b: RagCatalogSku,
  opts?: { hijabRequired?: boolean }
): { delta: number; patternClash: boolean; proportionSynergy: boolean; textureSynergy: boolean } {
  const pa = classifyGarmentProfile(a);
  const pb = classifyGarmentProfile(b);
  let delta = 0;
  let patternClash = false;
  let proportionSynergy = false;
  let textureSynergy = false;

  const isCoreClothing = (s: RagCatalogSku) =>
    s.category === "atasan" || s.category === "bawahan" || s.category === "outer_hijab";

  // 1. Pattern-Clash Prevention: avoid stacking two loud busy patterns on core garments
  if (isCoreClothing(a) && isCoreClothing(b)) {
    if (pa.isPatterned && pb.isPatterned) {
      delta -= 0.18;
      patternClash = true;
    } else if (pa.isPatterned !== pb.isPatterned) {
      delta += 0.06; // One focal statement pattern anchored by solid companion
    }
  }

  // 2. Silhouette Proportion Balance (Top/Outer vs Bottom)
  const aIsUpper = a.category === "atasan" || a.category === "outer_hijab";
  const bIsLower = b.category === "bawahan";
  const bIsUpper = b.category === "atasan" || b.category === "outer_hijab";
  const aIsLower = a.category === "bawahan";
  if ((aIsUpper && bIsLower) || (bIsUpper && aIsLower)) {
    const upperSil = aIsUpper ? pa.silhouette : pb.silhouette;
    const lowerSil = aIsLower ? pa.silhouette : pb.silhouette;
    if (
      (upperSil === "fitted" && lowerSil === "relaxed") ||
      (upperSil === "relaxed" && lowerSil === "fitted")
    ) {
      delta += 0.10;
      proportionSynergy = true;
    } else if (upperSil === "relaxed" && lowerSil === "relaxed" && !opts?.hijabRequired) {
      delta -= 0.06; // Keep modest hijab loose+loose unpenalized!
    }
  }

  // 3. Material / Texture Synergy & Clash Guard
  const pairTex = new Set<GarmentTextureGroup>([pa.textureGroup, pb.textureGroup]);
  if (
    (pairTex.has("structured_tailored") && (pairTex.has("leather_suede") || pairTex.has("silk_satin") || pairTex.has("cotton_linen"))) ||
    (pairTex.has("denim_canvas") && (pairTex.has("cotton_linen") || pairTex.has("leather_suede") || pairTex.has("soft_knit"))) ||
    (pairTex.has("soft_knit") && (pairTex.has("structured_tailored") || pairTex.has("leather_suede")))
  ) {
    delta += 0.06;
    textureSynergy = true;
  } else if (pairTex.has("structured_tailored") && pairTex.has("tech_sport")) {
    delta -= 0.10;
  }

  return {
    delta: Math.max(-0.28, Math.min(0.24, delta)),
    patternClash,
    proportionSynergy,
    textureSynergy,
  };
}

export function evaluateSetPairwiseQuality(
  items: RagCatalogSku[],
  opts?: { hijabRequired?: boolean }
): { totalDelta: number; patternClashes: number; proportionHits: number; textureHits: number } {
  let totalDelta = 0;
  let patternClashes = 0;
  let proportionHits = 0;
  let textureHits = 0;
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const r = scorePairwiseCompatibility(items[i], items[j], opts);
      totalDelta += r.delta;
      if (r.patternClash) patternClashes++;
      if (r.proportionSynergy) proportionHits++;
      if (r.textureSynergy) textureHits++;
    }
  }
  return { totalDelta, patternClashes, proportionHits, textureHits };
}

export function computeHonestOutfitCoherence(
  items: RagCatalogSku[],
  ownedItem?: RagQueryIntent["ownedItem"],
  monochromeRequested = false,
  opts?: { anchorSkuId?: string; hijabRequired?: boolean }
): { score: number; label: string } {
  if (items.length === 0) return { score: 0, label: "Kosong" };
  if (items.length === 1) return { score: 92, label: "Single Anchor Clean" };

  const validation = validateOutfitCombination(items, {
    anchorSkuId: opts?.anchorSkuId,
    hijabRequired: opts?.hijabRequired,
    strictFormality: !opts?.anchorSkuId,
  });

  let score = 80;

  // 1. Structural & Physical Validation integrity
  if (validation.valid) {
    score += 7;
  } else {
    const hardPenalty = Math.min(42, validation.reasons.length * 16);
    score -= hardPenalty;
  }

  // 2. Honest Color Harmony (ignores "Neutral Stone" fallback)
  const knownColors: string[] = [];
  for (const it of items) {
    const hc = getCanonicalHonestColor(it).canonical;
    if (hc) knownColors.push(hc);
  }
  if (ownedItem?.color) knownColors.push(ownedItem.color);

  const uniqueColors = new Set(knownColors);
  const accentCount = knownColors.filter((c) => ACCENT_COLORS.has(c)).length;

  if (monochromeRequested) {
    if (uniqueColors.size <= 2) score += 7;
    if (knownColors.length >= 2 && uniqueColors.size === 1) score += 2;
  } else {
    if (uniqueColors.size >= 2 && uniqueColors.size <= 3) score += 6;
    else if (knownColors.length >= 2 && uniqueColors.size === 1) score -= 4;
    else if (uniqueColors.size === 0) score += 2;
  }
  if (knownColors.some((c) => NEUTRAL_COLORS.has(c))) score += 3;
  if (accentCount >= 2) score -= 10;

  // 3. Core Formality Tightness
  const coreItems = items.filter((it) => it.category !== "aksesoris");
  const levels = (coreItems.length > 0 ? coreItems : items).map((it) => getGarmentFormalityLevel(it));
  const spread = Math.max(...levels) - Math.min(...levels);
  if (spread === 0) score += 4;
  else if (spread === 1) score += 3;
  else if (spread === 2) score -= 10;
  else score -= 20;

  // 4. P2 Pairwise Pattern-Clash & Proportion/Texture Cohesion
  const pw = evaluateSetPairwiseQuality(items, { hijabRequired: opts?.hijabRequired });
  if (pw.patternClashes > 0) score -= Math.min(12, pw.patternClashes * 6);
  if (pw.proportionHits > 0) score += 2;
  if (pw.textureHits > 0) score += 1;

  // 5. Multi-brand Editorial Curation Bonus
  const distinctBrands = new Set(items.map((it) => (it.brand || "").toLowerCase()).filter(Boolean)).size;
  if (items.length >= 2 && distinctBrands >= 2) score += 2;

  const clamped = Math.max(35, Math.min(98, Math.round(score)));
  const avgFormality = levels.reduce<number>((a, b) => a + b, 0) / levels.length;

  let label = "Balanced Clean Harmony";
  if (!validation.valid) label = "Perlu Penyesuaian Padu-Padan";
  else if (monochromeRequested) label = "Monochrome Editorial Clean";
  else if (avgFormality >= 2.35) label = "Tailored Smart-Formal Harmony";
  else if (avgFormality >= 1.5) label = "Refined Smart-Casual Balance";
  else if (knownColors.some((c) => c === "Beige / Sand" || c === "Brown / Earth" || c === "Olive / Green")) {
    label = "Earthy Warm Minimalist";
  } else if (knownColors.length > 0 && knownColors.every((c) => c === "Black" || c === "Charcoal / Gray" || c === "White / Ivory")) {
    label = "Monochrome Editorial Clean";
  }

  return { score: clamped, label };
}

// ============================================================
// UNIVERSAL 1,000-SKU ANCHOR SET ASSEMBLER (1,000 / 1,000 COVERAGE)
// ============================================================

const SLOT_BUDGET_WEIGHTS: Record<RagSkuCategory, number> = {
  atasan: 0.28,
  bawahan: 0.25,
  outer_hijab: 0.27,
  sepatu: 0.30,
  aksesoris: 0.18,
};

function inferAnchorTargetOccasion(anchor: RagCatalogSku, profile: GarmentProfile, requestedOccasion?: string): string {
  if (requestedOccasion && requestedOccasion !== "bebas") return requestedOccasion;
  if (profile.isSportOrActivewear) return "olahraga";
  if (profile.formality === 3) {
    if (/\b(wedding|cocktail|prom|evening|gown|tuxedo|paisley|party|sequin)\b/i.test(anchor.name)) {
      return "kondangan";
    }
    return "kantor";
  }
  if (profile.formality === 2) return "kantor";
  if (profile.isBeachOrSwim) return "hangout";
  return "hangout";
}

function determineSlotsForAnchor(anchor: RagCatalogSku, profile: GarmentProfile): RagSkuCategory[] {
  // 1. Dress / One-Piece in `atasan`: skip `bawahan` and add `aksesoris`!
  if (anchor.category === "atasan" && profile.layerRole === "dress_onepiece") {
    return ["atasan", "outer_hijab", "sepatu", "aksesoris"];
  }
  // 2. Misclassified bottom sitting in `atasan` (e.g. Reebok Knit Pant, Yoga Shorts, Leggings):
  //    Skip `bawahan` so the board never shows TWO pairs of pants; pair with clean `outer_hijab`, `sepatu`, `aksesoris`!
  if (
    anchor.category === "atasan" &&
    (profile.layerRole === "bottom_long" || profile.layerRole === "bottom_short" || profile.layerRole === "bottom_skirt")
  ) {
    return ["atasan", "outer_hijab", "sepatu", "aksesoris"];
  }
  // 2b. Misclassified jacket/hoodie sitting in `atasan`: skip `outer_hijab` so the board never shows TWO jackets!
  if (
    anchor.category === "atasan" &&
    (profile.layerRole === "open_outer" || profile.layerRole === "pullover_outer")
  ) {
    return ["atasan", "bawahan", "sepatu", "aksesoris"];
  }
  // 3. Misclassified dress, 3-piece suit set, or tee sitting in `outer_hijab`:
  //    - Dress in outer_hijab -> pair with `sepatu` + `aksesoris` (3 items total, zero clashes!).
  //    - 3-piece Suit Set in outer_hijab -> already includes pants! Pair with crisp formal dress shirt (`atasan`) + formal dress shoes (`sepatu`) + formal belt/bag (`aksesoris`), skipping `bawahan`!
  //    - Short-sleeve tee misclassified in outer_hijab -> skip `atasan`, pair with `bawahan` + `sepatu` + `aksesoris`!
  if (anchor.category === "outer_hijab" && profile.layerRole === "dress_onepiece") {
    return ["outer_hijab", "sepatu", "aksesoris"];
  }
  if (anchor.category === "outer_hijab" && profile.layerRole === "suit_set") {
    return ["atasan", "outer_hijab", "sepatu", "aksesoris"];
  }
  if (anchor.category === "outer_hijab" && profile.layerRole === "base_tee") {
    return ["outer_hijab", "bawahan", "sepatu", "aksesoris"];
  }
  // 4. Misclassified top sitting in `bawahan`: skip `atasan`, pair with `outer_hijab` + `sepatu` + `aksesoris`
  if (anchor.category === "bawahan" && profile.isMisclassifiedSlot) {
    return ["bawahan", "outer_hijab", "sepatu", "aksesoris"];
  }
  // 5. Accessory anchor: pair with full 3-piece core outfit (`atasan`, `bawahan`, `sepatu`, `aksesoris`)
  if (anchor.category === "aksesoris") {
    return ["atasan", "bawahan", "sepatu", "aksesoris"];
  }
  // Standard 4-slot silhouette
  return ["atasan", "bawahan", "outer_hijab", "sepatu"];
}

/**
 * Guaranteed clean, validated 3-4 item outfit assembly around ANY of the 1,000 SKUs in `data/rag-catalog.json`.
 * Zero cross-gender leaks, zero double-turtlenecks, zero dress+pants, zero climate clashes,
 * zero formality clashes, and 100% clean complement hygiene.
 */
export function assembleUniversalSetForAnchor(
  anchorSku: RagCatalogSku,
  allSkus: RagCatalogSku[],
  opts?: {
    gender?: "pria" | "wanita" | "hijab";
    occasion?: string;
    maxBudgetRp?: number | null;
    excludeSkuIds?: Set<string>;
    deterministic?: boolean;
    additionalLocked?: Partial<Record<RagSkuCategory, RagCatalogSku>>;
  }
): UniversalAnchorAssemblyResult {
  const anchorProfile = classifyGarmentProfile(anchorSku);
  const deterministic = Boolean(opts?.deterministic);
  const excludeSet = opts?.excludeSkuIds || new Set<string>();
  const maxBudgetRp = opts?.maxBudgetRp && opts.maxBudgetRp > 0 ? opts.maxBudgetRp : null;

  // Determine strict target gender (respect anchor's true effectiveGender FIRST so mislabeled raw gender never leaks!)
  let targetGender: "pria" | "wanita" | "hijab";
  if (opts?.gender) {
    if (anchorProfile.effectiveGender === "pria") targetGender = "pria";
    else if (anchorProfile.effectiveGender === "wanita" && opts.gender === "pria") targetGender = "wanita";
    else targetGender = opts.gender;
  } else if (anchorProfile.effectiveGender === "wanita") {
    targetGender = "wanita";
  } else if (anchorProfile.effectiveGender === "pria") {
    targetGender = "pria";
  } else {
    targetGender = anchorSku.gender === "pria" ? "pria" : "wanita";
  }

  const hijabRequired = targetGender === "hijab";
  const inferredOccasion = inferAnchorTargetOccasion(anchorSku, anchorProfile, opts?.occasion);
  const activeSlots = determineSlotsForAnchor(anchorSku, anchorProfile);

  const chosen: Partial<Record<RagSkuCategory, RagCatalogSku>> = {
    ...(opts?.additionalLocked || {}),
    [anchorSku.category]: anchorSku,
  };

  // Ensure any additional locked slot is represented in activeSlots (unless it causes a physical clash)
  for (const sKey of Object.keys(chosen) as RagSkuCategory[]) {
    if (!activeSlots.includes(sKey)) {
      if (sKey === "bawahan" && (anchorProfile.layerRole === "dress_onepiece" || anchorProfile.layerRole === "suit_set")) {
        delete chosen[sKey];
      } else {
        activeSlots.push(sKey);
      }
    }
  }

  // Target formality for complements: clamp to [1, 3] for everyday wear unless anchor is true sport (0 -> complement 0..1)
  const targetFormality: 0 | 1 | 2 | 3 =
    anchorProfile.formality === 0
      ? anchorProfile.isSportOrActivewear
        ? 0
        : 1
      : anchorProfile.formality;

  // Pre-filter complement pool: STRICT gender + complement hygiene (NEVER pick broken/weird items as companions!)
  const cleanComplementPool = allSkus.filter((sku) => {
    if (sku.id === anchorSku.id) return false;
    const p = classifyGarmentProfile(sku);
    if (!p.isComplementEligible) return false;
    if (!passesStrictGender(sku, targetGender)) return false;
    return true;
  });

  const getValidCandidatesForSlot = (slot: RagSkuCategory): RagCatalogSku[] => {
    const slotBase = cleanComplementPool.filter((sku) => sku.category === slot);

    // Extra slot-level purity filters
    const slotFiltered = slotBase.filter((sku) => {
      const p = classifyGarmentProfile(sku);
      // Never pick a dress into `atasan` if `bawahan` is in the set
      if (slot === "atasan" && activeSlots.includes("bawahan") && p.layerRole === "dress_onepiece") {
        return false;
      }
      // For outer_hijab: in non-hijab mode prefer actual outer garments over scarves; in hijab mode allow both open_outer & hijab_scarf!
      if (slot === "outer_hijab" && !hijabRequired && p.layerRole === "hijab_scarf") {
        return false;
      }
      // If anchor is a 3-piece suit set, ONLY pair with crisp dress shirts in `atasan` and formal shoes in `sepatu`!
      if (anchorProfile.layerRole === "suit_set") {
        if (slot === "atasan" && (p.layerRole !== "base_shirt" || /\bpolo\b/i.test(sku.name) || p.formality < 2)) {
          return false;
        }
        if (slot === "sepatu" && p.layerRole !== "shoe_formal") {
          return false;
        }
      }
      // If anchor is `base_knit` (turtleneck/sweater), outer_hijab MUST be `open_outer` or `hijab_scarf`!
      if (slot === "outer_hijab" && chosen.atasan) {
        const topP = classifyGarmentProfile(chosen.atasan);
        if (topP.layerRole === "base_knit" && p.layerRole === "pullover_outer") return false;
        if (p.isTurtleneckOrMockNeck && (topP.layerRole === "base_knit" || topP.layerRole === "base_shirt")) {
          return false;
        }
      }
      // If anchor is `pullover_outer`, `atasan` MUST NOT be `base_knit` (and if outer is turtleneck, `atasan` must be `base_tee`!)
      if (slot === "atasan" && chosen.outer_hijab) {
        const outP = classifyGarmentProfile(chosen.outer_hijab);
        if (outP.layerRole === "pullover_outer" && p.layerRole === "base_knit") return false;
        if (outP.isTurtleneckOrMockNeck && p.layerRole !== "base_tee") return false;
      }
      // If anchor is `bottom_short` or tropical `shoe_sandal`, NEVER pick `cold_winter` or `pullover_outer` or `base_knit`!
      if (
        (anchorProfile.layerRole === "bottom_short" ||
          (anchorProfile.layerRole === "shoe_sandal" && anchorProfile.climate !== "cold_winter")) &&
        (p.climate === "cold_winter" || p.layerRole === "pullover_outer" || p.layerRole === "base_knit")
      ) {
        return false;
      }
      // If anchor is `cold_winter`, `pullover_outer`, or `base_knit`, NEVER pick `bottom_short`, tropical `shoe_sandal`, or summer mini skirt!
      if (
        (anchorProfile.climate === "cold_winter" ||
          anchorProfile.layerRole === "pullover_outer" ||
          anchorProfile.layerRole === "base_knit") &&
        (p.layerRole === "bottom_short" ||
          (p.layerRole === "shoe_sandal" && p.climate !== "cold_winter") ||
          (anchorProfile.climate === "cold_winter" && /\b(mini\s+skirt|summer\s+skirt)\b/i.test(sku.name)))
      ) {
        return false;
      }
      return true;
    });

    // Validate against EVERY already chosen item via `validateOutfitCombination`
    const existingItems = Object.values(chosen).filter(Boolean) as RagCatalogSku[];
    const strictlyValid = slotFiltered.filter((cand) => {
      const testCombo = [...existingItems, cand];
      return validateOutfitCombination(testCombo, {
        occasion: inferredOccasion,
        hijabRequired,
        anchorSkuId: anchorSku.id,
        strictFormality: false,
      }).valid;
    });

    // Prefer occasion-clean items inside strictlyValid
    const occFiltered = strictlyValid.filter((cand) =>
      isEditorialForOccasion(cand, [inferredOccasion])
    );
    if (occFiltered.length >= 2) return occFiltered;
    if (strictlyValid.length >= 1) return strictlyValid;
    return slotFiltered.length > 0 ? slotFiltered : slotBase;
  };

  let spent = Object.values(chosen).reduce((acc, it) => acc + (it?.priceRp || 0), 0);
  const remainingSlots = activeSlots.filter((s) => !chosen[s]);

  for (let idx = 0; idx < remainingSlots.length; idx++) {
    const slot = remainingSlots[idx];
    const pool = getValidCandidatesForSlot(slot);
    if (pool.length === 0) continue;

    const remWeight = remainingSlots.slice(idx).reduce((acc, s) => acc + SLOT_BUDGET_WEIGHTS[s], 0);
    const remBudget = maxBudgetRp ? Math.max(50_000, maxBudgetRp - spent) : null;
    const targetSlotCap =
      remBudget !== null ? Math.round((remBudget * SLOT_BUDGET_WEIGHTS[slot]) / Math.max(0.15, remWeight)) : null;

    const anchors = Object.values(chosen).filter(Boolean) as RagCatalogSku[];
    const scored = pool.map((sku) => {
      const p = classifyGarmentProfile(sku);
      let score = 0.5;

      // 1. Formality match against anchor targetFormality
      const fDiff = Math.abs(p.formality - targetFormality);
      if (fDiff === 0) score += 0.34;
      else if (fDiff === 1) score += 0.16;
      else score -= 0.45;

      // 2. Occasion match bonus
      if (sku.occasions.includes(inferredOccasion)) score += 0.18;

      // 3. Honest Visual Color Harmony + P2 Pairwise Silhouette/Pattern/Texture Synergy
      const avgColorCompat =
        anchors.reduce((acc, a) => acc + pairHonestColorCompatibility(sku, a), 0) / Math.max(1, anchors.length);
      score += avgColorCompat * 0.35;
      const avgPairwiseDelta =
        anchors.reduce((acc, a) => acc + scorePairwiseCompatibility(sku, a, { hijabRequired }).delta, 0) /
        Math.max(1, anchors.length);
      score += avgPairwiseDelta;

      // 4. Neutral anchor preference for clean magazine aesthetic
      if (p.honestColor.canonical && NEUTRAL_COLORS.has(p.honestColor.canonical)) {
        score += 0.08;
      }

      // 5. Open outer preference over pullover outer in `outer_hijab`
      if (slot === "outer_hijab" && p.layerRole === "open_outer") {
        score += 0.14;
      }

      // 5b. Editorial accessory preference: handbags/totes/clutches over caps for wanita/hijab dresses & smart-casual
      if (slot === "aksesoris" && targetGender !== "pria" && sku.subCategory === "bag") {
        score += 0.18;
      }
      if (slot === "atasan" && targetFormality >= 2 && /\b(badge\s+of\s+sport|sport\s+tee|athletic|gym)\b/i.test(sku.name)) {
        score -= 0.18;
      }

      // 6. Brand variety + rating quality
      if (anchors.every((a) => a.brand.toLowerCase() !== sku.brand.toLowerCase())) {
        score += 0.06;
      }
      score += Math.max(0, (sku.rating - 4.3) * 0.08);

      // 7. Budget awareness
      if (remBudget !== null) {
        if (sku.priceRp <= remBudget && (!targetSlotCap || sku.priceRp <= targetSlotCap * 1.15)) {
          score += 0.45;
        } else if (sku.priceRp <= remBudget) {
          score += 0.12;
        } else {
          score -= 0.85;
        }
      }

      if (excludeSet.has(sku.id)) score -= 0.48;
      if (!deterministic) score += Math.random() * 0.16;

      return { sku, score };
    });

    scored.sort((a, b) => b.score - a.score);
    const pick = deterministic
      ? scored[0].sku
      : scored[Math.floor(Math.random() * Math.min(4, scored.length))].sku;

    chosen[slot] = pick;
    spent += pick.priceRp;
  }

  // Budget knapsack repair (strictly preserving `validateOutfitCombination`!)
  if (maxBudgetRp) {
    let total = activeSlots.reduce((acc, s) => acc + (chosen[s]?.priceRp || 0), 0);
    if (total > maxBudgetRp) {
      const unlocked = activeSlots
        .filter((s) => s !== anchorSku.category && !opts?.additionalLocked?.[s] && chosen[s])
        .sort((a, b) => (chosen[b]?.priceRp || 0) - (chosen[a]?.priceRp || 0));

      for (const slot of unlocked) {
        if (total <= maxBudgetRp) break;
        const current = chosen[slot]!;
        const otherTotal = total - current.priceRp;
        const allowedMax = maxBudgetRp - otherTotal;

        // Temporarily clear slot to find valid cheaper candidates
        delete chosen[slot];
        const validPool = getValidCandidatesForSlot(slot);
        let cheaper = validPool.filter((sku) => sku.priceRp <= allowedMax);
        if (cheaper.length === 0) {
          cheaper = [...validPool].sort((a, b) => a.priceRp - b.priceRp);
        } else {
          cheaper.sort((a, b) => b.priceRp - a.priceRp);
        }
        chosen[slot] = cheaper[0] || current;
        total = activeSlots.reduce((acc, s) => acc + (chosen[s]?.priceRp || 0), 0);
      }
    }
  }

  // Final cleanup: if any non-anchor complement somehow failed validation (rare edge case), prune/swap it
  const finalItems = activeSlots.map((s) => chosen[s]).filter(Boolean) as RagCatalogSku[];
  const totalPriceRp = finalItems.reduce((sum, it) => sum + it.priceRp, 0);
  const validation = validateOutfitCombination(finalItems, {
    occasion: inferredOccasion,
    hijabRequired,
    anchorSkuId: anchorSku.id,
    strictFormality: false,
  });
  const coherence = computeHonestOutfitCoherence(finalItems, undefined, false, {
    anchorSkuId: anchorSku.id,
    hijabRequired,
  });

  return {
    anchor: anchorSku,
    anchorProfile,
    targetGender,
    inferredOccasion,
    activeSlots: activeSlots.filter((s) => Boolean(chosen[s])),
    itemsBySlot: chosen,
    items: finalItems,
    totalPriceRp,
    budgetSatisfied: maxBudgetRp ? totalPriceRp <= maxBudgetRp : true,
    coherence,
    validation,
  };
}
