import { OutfitItem } from "@/lib/types";
import {
  resolveSmartItemVisual,
  CLEAN_PACKSHOT_DICTIONARY,
} from "@/lib/packshot-dictionary";

export interface StudioItem {
  id: string;
  category: "top" | "bottom" | "outer" | "shoes";
  categoryLabel: string;
  categoryOrder: number;
  pinNumber: number;
  brand: string;
  dupeBrand: string;
  officialUrl: string;
  officialPriceStr: string;
  name: string;
  material: string;
  breathability: number;
  colorName: string;
  colorHex: string;
  price: number;
  priceStr: string; // Dupe price estimate
  imageUrl: string;
  cropConfig?: {
    isCrop: boolean;
    position: string;
    scale: string;
    heroUrl: string;
  };
  shopeeQuery: string;
  tokopediaQuery: string;
  note: string;
  gender: "female" | "male" | "unisex";
  modest: boolean;
  isHijab?: boolean;
  suitableWeather: ("hot" | "ac" | "rainy" | "mild")[];
}

export interface SkenaVibePreset {
  id: string;
  label: string;
  shortLabel: string;
  badge: string;
  gender: "hijab" | "nonhijab" | "pria";
  weather: "hot" | "ac" | "rainy" | "mild";
  occasion: "campus" | "office" | "cafe" | "party";
  modelSpec: {
    height: string;
    size: string;
    silhouette: string;
    keyFabric: string;
  };
  heroImage: string;
  altImages: string[];
  tagline: string;
  topId: string;
  bottomId: string;
  outerId: string;
  shoesId: string;
  pinCoords: {
    outer: { top: string; left: string };
    top: { top: string; left: string };
    bottom: { top: string; left: string };
    shoes: { top: string; left: string };
  };
}

// -------------------------------------------------------------
// POOL KOMPONEN BRAND RESMI & SKENA
// Menggunakan Packshot Satuan Bersih (Bebas Duplikasi Foto Model Hero)
// -------------------------------------------------------------
export const TOP_POOL: StudioItem[] = [
  {
    id: "top_cottonink_rayon_mocca",
    category: "top",
    categoryLabel: "Tops · Blouse",
    categoryOrder: 2,
    pinNumber: 2,
    brand: "COTTONINK",
    dupeBrand: "Shopatvelvet",
    officialUrl: "https://shopee.co.id/search?keyword=Cottonink+Rayon+Blouse",
    officialPriceStr: "Rp 279.000",
    name: "Blus Rayon Flowy Dropped Shoulder",
    material: "100% Rayon Twill",
    breathability: 98,
    colorName: "Mocca Oat",
    colorHex: "#C4A482",
    price: 95000,
    priceStr: "Rp 95.000",
    imageUrl: CLEAN_PACKSHOT_DICTIONARY.top.rayon_blouse,
    shopeeQuery: "Shopatvelvet Blouse Rayon Twill Oversize Wanita Adem",
    tokopediaQuery: "Tunik Rayon Wanita Adem Flowy Shopatvelvet",
    note: "Sirkulasi udara optimal pada suhu 33°C, jatuh lembut & anti-lecek",
    gender: "female",
    modest: true,
    suitableWeather: ["hot", "mild"],
  },
  {
    id: "top_uniqlo_linen_relaxed",
    category: "top",
    categoryLabel: "Tops · Pure Linen",
    categoryOrder: 2,
    pinNumber: 2,
    brand: "UNIQLO",
    dupeBrand: "Thenblank",
    officialUrl: "https://www.uniqlo.com/id/id/search?q=Kemeja+Premium+Linen+Lengan+Panjang",
    officialPriceStr: "Rp 399.000",
    name: "Kemeja Premium Linen Relaxed Lengan Panjang",
    material: "100% European Flax Linen",
    breathability: 98,
    colorName: "Sage Green",
    colorHex: "#8A9A86",
    price: 115000,
    priceStr: "Rp 115.000",
    imageUrl: CLEAN_PACKSHOT_DICTIONARY.top.linen_sage,
    shopeeQuery: "Thenblank Kemeja Linen Rami Oversize Lengan Panjang Adem",
    tokopediaQuery: "Thenblank Kemeja Linen Panjang Relaxed Fit",
    note: "Serat flax alami melepas hawa panas tubuh seketika di cuaca terik",
    gender: "unisex",
    modest: true,
    suitableWeather: ["hot", "mild"],
  },
  {
    id: "top_uniqlo_airism_boxy",
    category: "top",
    categoryLabel: "Tops · Boxy Tee",
    categoryOrder: 2,
    pinNumber: 2,
    brand: "UNIQLO",
    dupeBrand: "Erigo",
    officialUrl: "https://www.uniqlo.com/id/id/search?q=AIRism+Katun+T-Shirt+Oversize",
    officialPriceStr: "Rp 199.000",
    name: "AIRism Katun T-Shirt Oversize Kerah Bulat",
    material: "AIRism Tech Cotton 24s",
    breathability: 96,
    colorName: "Charcoal Black",
    colorHex: "#181A18",
    price: 89000,
    priceStr: "Rp 89.000",
    imageUrl: CLEAN_PACKSHOT_DICTIONARY.top.boxy_tee_black,
    shopeeQuery: "Erigo Kaos Oversize Boxy Cotton Bamboo 24s Cooltech",
    tokopediaQuery: "Erigo Kaos Polos Oversize Cooltech Katun Adem Pria",
    note: "Siluet Japanese City Boy boxy dengan lapisan dalam sejuk",
    gender: "male",
    modest: false,
    suitableWeather: ["hot", "mild"],
  },
  {
    id: "top_zara_poplin_scbd",
    category: "top",
    categoryLabel: "Tops · Structured Poplin",
    categoryOrder: 2,
    pinNumber: 2,
    brand: "ZARA",
    dupeBrand: "This Is April",
    officialUrl: "https://www.zara.com/id/id/search?searchTerm=Poplin+Shirt",
    officialPriceStr: "Rp 599.000",
    name: "Structured Poplin Shirt Clean Collar",
    material: "Crisp Cotton Poplin",
    breathability: 94,
    colorName: "Broken White",
    colorHex: "#FAF8F5",
    price: 129000,
    priceStr: "Rp 129.000",
    imageUrl: CLEAN_PACKSHOT_DICTIONARY.top.linen_white,
    shopeeQuery: "This Is April Kemeja Katun Poplin Wanita Kerja Kerah Rapi",
    tokopediaQuery: "This Is April Kemeja Putih Kerja Wanita Oversize Poplin",
    note: "Tegas dan rapi seharian untuk mobilitas komuter & ruang AC SCBD",
    gender: "female",
    modest: true,
    suitableWeather: ["ac", "rainy", "mild"],
  },
  {
    id: "top_erigo_vintage_boxy",
    category: "top",
    categoryLabel: "Tops · Cool-Touch Tee",
    categoryOrder: 2,
    pinNumber: 2,
    brand: "ERIGO",
    dupeBrand: "Erigo",
    officialUrl: "https://shopee.co.id/search?keyword=Erigo+Boxy+T-Shirt",
    officialPriceStr: "Rp 150.000",
    name: "Boxy Graphic Vintage Cool-Touch Tee",
    material: "Cotton Combed 24s/30s Cool-Touch",
    breathability: 95,
    colorName: "Washed Faded Grey",
    colorHex: "#4A4E51",
    price: 79000,
    priceStr: "Rp 79.000",
    imageUrl: CLEAN_PACKSHOT_DICTIONARY.top.boxy_tee_grey,
    shopeeQuery: "Erigo Kaos Vintage Washed Cotton Combed 24s Boxy Cut",
    tokopediaQuery: "Erigo Kaos Faded Washed Oversized Blok M Indie",
    note: "Katun Combed 24s/30s Cool-Touch berpori adem untuk skena kasual tropis",
    gender: "unisex",
    modest: false,
    suitableWeather: ["hot", "mild", "rainy"],
  },
  {
    id: "top_thenblank_cropped_blouse",
    category: "top",
    categoryLabel: "Tops · Cropped Linen",
    categoryOrder: 2,
    pinNumber: 2,
    brand: "THENBLANK",
    dupeBrand: "Shopatvelvet",
    officialUrl: "https://shopee.co.id/search?keyword=Thenblank+Linen+Top",
    officialPriceStr: "Rp 249.000",
    name: "Minimalist Square Neck Linen Top",
    material: "Soft Pure Crinkle Linen",
    breathability: 96,
    colorName: "Butter Cream",
    colorHex: "#F3E5AB",
    price: 99000,
    priceStr: "Rp 99.000",
    imageUrl: CLEAN_PACKSHOT_DICTIONARY.top.silk_satin,
    shopeeQuery: "Shopatvelvet Atasan Linen Square Neck Katun",
    tokopediaQuery: "Thenblank Blouse Linen Square Neck Wanita Adem",
    note: "Siluet kontemporer untuk brunch santai di Senopati atau kafe aesthetic",
    gender: "female",
    modest: false,
    suitableWeather: ["hot", "mild", "ac"],
  },
];

export const BOTTOM_POOL: StudioItem[] = [
  {
    id: "bot_uniqlo_pleated_wide",
    category: "bottom",
    categoryLabel: "Bottoms · Wide Pants",
    categoryOrder: 3,
    pinNumber: 3,
    brand: "UNIQLO",
    dupeBrand: "Thenblank",
    officialUrl: "https://www.uniqlo.com/id/id/search?q=Celana+Lebar+Lipit+Pleated+Wide+Pants",
    officialPriceStr: "Rp 499.000",
    name: "Celana Lebar Lipit Pleated Wide Pants",
    material: "Rayon Blend 2-Way Stretch",
    breathability: 97,
    colorName: "Warm Sand Taupe",
    colorHex: "#D8C7B5",
    price: 110000,
    priceStr: "Rp 110.000",
    imageUrl: "https://i.pinimg.com/736x/73/2b/97/732b9765f65e63ebf02595822e3524d3.jpg",
    shopeeQuery: "Thenblank Kulot Highwaist Pleated Flowy Wanita Bahan Jatuh",
    tokopediaQuery: "Thenblank Celana Kulot Lipit Wanita Pinggang Karet",
    note: "Draping jatuh sangat anggun, menyamarkan lekuk tubuh & anti-gerah",
    gender: "female",
    modest: true,
    suitableWeather: ["hot", "mild", "ac"],
  },
  {
    id: "bot_uniqlo_geared_shorts",
    category: "bottom",
    categoryLabel: "Bottoms · Geared Cargo",
    categoryOrder: 3,
    pinNumber: 3,
    brand: "UNIQLO",
    dupeBrand: "Erigo",
    officialUrl: "https://www.uniqlo.com/id/id/search?q=Celana+Pendek+Geared",
    officialPriceStr: "Rp 299.000",
    name: "Celana Pendek Geared Ripstop Ringan",
    material: "Water-Repellent Ripstop Nylon",
    breathability: 95,
    colorName: "Olive Military",
    colorHex: "#556B2F",
    price: 85000,
    priceStr: "Rp 85.000",
    imageUrl: "https://i.pinimg.com/736x/fa/77/80/fa7780f2eb19143c746bc5cfbe637dbf.png",
    shopeeQuery: "Erigo Celana Cargo Pendek Ripstop Quickdry Pria",
    tokopediaQuery: "Erigo Celana Geared Pendek Taktikal Ringan",
    note: "Sangat fleksibel untuk mobilitas perkotaan & gowes sore santai",
    gender: "male",
    modest: false,
    suitableWeather: ["hot", "rainy"],
  },
  {
    id: "bot_hm_loose_straight_slacks",
    category: "bottom",
    categoryLabel: "Bottoms · Straight Slacks",
    categoryOrder: 3,
    pinNumber: 3,
    brand: "H&M",
    dupeBrand: "This Is April",
    officialUrl: "https://id.hm.com/id_id/search-results.html?q=tailored+trousers",
    officialPriceStr: "Rp 449.000",
    name: "Loose Fit Tailored Straight Trousers",
    material: "Viscose Twill Breathable Weave",
    breathability: 95,
    colorName: "Dark Slate Grey",
    colorHex: "#2F4F4F",
    price: 125000,
    priceStr: "Rp 125.000",
    imageUrl: "https://i.pinimg.com/736x/e8/37/10/e8371077ea4144fb4a2d8ebf5139aa2c.jpg",
    shopeeQuery: "This Is April Celana Bahan Wanita Semi Formal Highwaist Lurus",
    tokopediaQuery: "This Is April Celana Kantor Wanita Straight Trousers Adem",
    note: "Garis siluet tegas melangsingkan kaki untuk busana profesional kantor",
    gender: "female",
    modest: true,
    suitableWeather: ["ac", "rainy", "mild"],
  },
  {
    id: "bot_cottonink_satin_skirt",
    category: "bottom",
    categoryLabel: "Bottoms · Satin Skirt",
    categoryOrder: 3,
    pinNumber: 3,
    brand: "COTTONINK",
    dupeBrand: "Shopatvelvet",
    officialUrl: "https://shopee.co.id/search?keyword=Cottonink+Satin+Midi+Skirt",
    officialPriceStr: "Rp 329.000",
    name: "Bias Cut Satin Midi Skirt Silky Touch",
    material: "Airflow Matte Silk Rayon",
    breathability: 96,
    colorName: "Champagne Pearl",
    colorHex: "#EAE0D5",
    price: 105000,
    priceStr: "Rp 105.000",
    imageUrl: "https://i.pinimg.com/736x/40/70/7a/40707a334f8badcd3a4e39b4643da309.png",
    shopeeQuery: "Shopatvelvet Rok Satin Midi Silk Wanita Flare A-Line",
    tokopediaQuery: "Shopatvelvet Rok Satin Panjang High Waist Cantik",
    note: "Kilau matte mewah tanpa rasa panas lengket saat dipakai jalan siang",
    gender: "female",
    modest: true,
    suitableWeather: ["hot", "mild", "ac"],
  },
  {
    id: "bot_erigo_vintage_denim",
    category: "bottom",
    categoryLabel: "Bottoms · Chino & Light Denim",
    categoryOrder: 3,
    pinNumber: 3,
    brand: "ERIGO",
    dupeBrand: "Erigo",
    officialUrl: "https://shopee.co.id/search?keyword=Erigo+Loose+Denim+Chino",
    officialPriceStr: "Rp 299.000",
    name: "Relaxed Baggy 90s Breathable Denim",
    material: "10oz Breathable Washed Cotton Denim",
    breathability: 93,
    colorName: "Medium Vintage Indigo",
    colorHex: "#3B5998",
    price: 135000,
    priceStr: "Rp 135.000",
    imageUrl: "https://i.pinimg.com/736x/1e/8a/a5/1e8aa5fa0466487e49f87c95e1e5b1eb.jpg",
    shopeeQuery: "Erigo Celana Jeans Baggy 90s Vintage Pria Wanita Loose",
    tokopediaQuery: "Erigo Celana Jeans Loose Wide Leg Vintage Washed",
    note: "Potongan longgar 90-an yang memberi sirkulasi udara bebas di paha",
    gender: "unisex",
    modest: false,
    suitableWeather: ["mild", "ac", "rainy"],
  },
];

export const OUTER_POOL: StudioItem[] = [
  {
    id: "outer_voal_miracle",
    category: "outer",
    categoryLabel: "Hijab · Voal Miracle",
    categoryOrder: 1,
    pinNumber: 1,
    brand: "KAMI.",
    dupeBrand: "Vanilla Hijab",
    officialUrl: "https://shopee.co.id/search?keyword=Kami+Voal+Hijab",
    officialPriceStr: "Rp 185.000",
    name: "Hijab Voal Miracle Ultrafine Laser Cut",
    material: "100% Voal Ultrafine",
    breathability: 98,
    colorName: "Warm Sand",
    colorHex: "#EAE4DC",
    price: 45000,
    priceStr: "Rp 45.000",
    imageUrl: "https://i.pinimg.com/736x/f1/ff/32/f1ff32036ab3216cbb743dffcbadda35.jpg",
    shopeeQuery: "Vanilla Hijab Voal Miracle Laser Cut 115x115 Adem",
    tokopediaQuery: "Vanilla Hijab Segiempat Voal Miracle Lasercut",
    note: "Tegak di dahi, sangat ringan, dan bebas kedap di telinga",
    gender: "female",
    modest: true,
    isHijab: true,
    suitableWeather: ["hot", "mild", "ac", "rainy"],
  },
  {
    id: "outer_pashmina_ceruty",
    category: "outer",
    categoryLabel: "Hijab · Ceruty Silk",
    categoryOrder: 1,
    pinNumber: 1,
    brand: "LAFIYE",
    dupeBrand: "Vanilla Hijab",
    officialUrl: "https://shopee.co.id/search?keyword=Pashmina+Hijab+Modest",
    officialPriceStr: "Rp 129.000",
    name: "Pashmina Ceruty Baby Doll Silk Flowy",
    material: "Ceruty Babydoll Silk",
    breathability: 96,
    colorName: "Sage Muted",
    colorHex: "#8A9A86",
    price: 42000,
    priceStr: "Rp 42.000",
    imageUrl: "https://i.pinimg.com/736x/22/49/32/22493275ad9b0132d65280c7e3049265.png",
    shopeeQuery: "Lafiye Pashmina Ceruty Babydoll Premium Jahit Tepi",
    tokopediaQuery: "Lafiye Pashmina Shawl Ceruty Panjang Adem",
    note: "Draping jatuh anggun untuk gaya kampus & kafe",
    gender: "female",
    modest: true,
    isHijab: true,
    suitableWeather: ["hot", "mild", "ac"],
  },
  {
    id: "outer_lafiye_crinkle_shawl",
    category: "outer",
    categoryLabel: "Hijab · Airy Crinkle",
    categoryOrder: 1,
    pinNumber: 1,
    brand: "VANILLA HIJAB",
    dupeBrand: "Lafiye",
    officialUrl: "https://shopee.co.id/search?keyword=Crinkle+Shawl+Hijab",
    officialPriceStr: "Rp 119.000",
    name: "Pashmina Crinkle Cotton Voile Tanpa Setrika",
    material: "100% Airy Crinkle Cotton Voile",
    breathability: 98,
    colorName: "Oatmeal Latte",
    colorHex: "#D8C7B5",
    price: 39000,
    priceStr: "Rp 39.000",
    imageUrl: CLEAN_PACKSHOT_DICTIONARY.hijab.earth_tone,
    shopeeQuery: "Lafiye Pashmina Crinkle Airflow Cotton Voile Adem",
    tokopediaQuery: "Vanilla Hijab Pashmina Crinkle Cotton Ironless",
    note: "Tekstur crinkle bernapas dengan sirkulasi udara alami untuk 33°C",
    gender: "female",
    modest: true,
    isHijab: true,
    suitableWeather: ["hot", "rainy", "mild"],
  },
  {
    id: "outer_thenblank_linen_blazer",
    category: "outer",
    categoryLabel: "Outerwear · Linen Blazer",
    categoryOrder: 1,
    pinNumber: 1,
    brand: "THENBLANK",
    dupeBrand: "This Is April",
    officialUrl: "https://shopee.co.id/search?keyword=Thenblank+Linen+Blazer",
    officialPriceStr: "Rp 379.000",
    name: "Tailored Semi-Relaxed Unlined Linen Blazer",
    material: "Linen Tencel Unlined",
    breathability: 95,
    colorName: "Espresso Charcoal",
    colorHex: "#2C3539",
    price: 145000,
    priceStr: "Rp 145.000",
    imageUrl: "https://i.pinimg.com/736x/3c/9c/d7/3c9cd7ce6ed7158cc75cbe999b745984.jpg",
    shopeeQuery: "Thenblank Blazer Kerja Semi Formal Linen Unlined Adem",
    tokopediaQuery: "This Is April Deconstructed Blazer Linen Wanita",
    note: "Struktur bahu rapi tanpa furing poliester yang bikin gerah",
    gender: "unisex",
    modest: true,
    isHijab: false,
    suitableWeather: ["ac", "mild", "rainy"],
  },
  {
    id: "outer_uniqlo_uv_parka",
    category: "outer",
    categoryLabel: "Outerwear · UV Protection",
    categoryOrder: 1,
    pinNumber: 1,
    brand: "UNIQLO",
    dupeBrand: "Erigo",
    officialUrl: "https://www.uniqlo.com/id/id/search?q=Jaket+Parka+Saku+Proteksi+Sinar+UV",
    officialPriceStr: "Rp 399.000",
    name: "Jaket Parka Saku Proteksi Sinar UV (Airy Mesh)",
    material: "AIRism UV-Cut Mesh",
    breathability: 96,
    colorName: "Light Stone",
    colorHex: "#EFECE6",
    price: 120000,
    priceStr: "Rp 120.000",
    imageUrl: "https://i.pinimg.com/736x/15/c1/5f/15c15f2bff7e8c9ea2a19922696ab2f6.jpg",
    shopeeQuery: "Erigo Jaket Parasut UV Protection Mesh Ringan",
    tokopediaQuery: "Thenblank Jaket UV Protection Quick Dry Unisex",
    note: "Menangkal terik UV matahari UPF50+ sekaligus mengalirkan angin",
    gender: "unisex",
    modest: false,
    isHijab: false,
    suitableWeather: ["hot", "rainy", "mild"],
  },
];

export const SHOES_POOL: StudioItem[] = [
  {
    id: "shoes_hm_retro_court",
    category: "shoes",
    categoryLabel: "Footwear · Sneakers",
    categoryOrder: 4,
    pinNumber: 4,
    brand: "H&M",
    dupeBrand: "Brodo",
    officialUrl: "https://id.hm.com/id_id/search-results.html?q=court+sneakers",
    officialPriceStr: "Rp 499.000",
    name: "Retro Court Chunky Leather Sneakers",
    material: "Vegan Leather & Mesh",
    breathability: 95,
    colorName: "Clean White",
    colorHex: "#FAF8F5",
    price: 155000,
    priceStr: "Rp 155.000",
    imageUrl: CLEAN_PACKSHOT_DICTIONARY.shoes.sneakers.white,
    shopeeQuery: "Brodo Sepatu Retro Court Sneakers Putih Vintage Kasual",
    tokopediaQuery: "Brodo Sneakers Retro Vintage Casual Low Cut Unisex",
    note: "Bantalan empuk untuk mobilitas jalan kaki antar stasiun & kafe",
    gender: "unisex",
    modest: true,
    suitableWeather: ["hot", "ac", "rainy", "mild"],
  },
  {
    id: "shoes_zara_chunky_loafers",
    category: "shoes",
    categoryLabel: "Footwear · Penny Loafers",
    categoryOrder: 4,
    pinNumber: 4,
    brand: "ZARA",
    dupeBrand: "Brodo",
    officialUrl: "https://www.zara.com/id/id/search?searchTerm=Leather+Loafers",
    officialPriceStr: "Rp 899.000",
    name: "Chunky Lug Sole Leather Penny Loafers",
    material: "Matte Leather & Rubber",
    breathability: 93,
    colorName: "Espresso Black",
    colorHex: "#181A18",
    price: 185000,
    priceStr: "Rp 185.000",
    imageUrl: CLEAN_PACKSHOT_DICTIONARY.shoes.loafers.black,
    shopeeQuery: "Brodo Sepatu Loafers Kulit Chunky Sol Tebal",
    tokopediaQuery: "Brodo Sepatu Penny Loafers Pria Wanita Sol Tebal",
    note: "Aksen kontemporer yang langsung mengangkat wibawa smart-casual",
    gender: "unisex",
    modest: true,
    suitableWeather: ["ac", "rainy", "mild"],
  },
  {
    id: "shoes_zara_strappy_mules",
    category: "shoes",
    categoryLabel: "Footwear · Mule Sandals",
    categoryOrder: 4,
    pinNumber: 4,
    brand: "ZARA",
    dupeBrand: "Shopatvelvet",
    officialUrl: "https://www.zara.com/id/id/search?searchTerm=Flat+Mules+Sandals",
    officialPriceStr: "Rp 699.000",
    name: "Minimalist Suede & Leather Mule Sandals",
    material: "Cushioned Footbed",
    breathability: 97,
    colorName: "Nude Oatmeal",
    colorHex: "#D4B996",
    price: 135000,
    priceStr: "Rp 135.000",
    imageUrl: CLEAN_PACKSHOT_DICTIONARY.shoes.mules.cream,
    shopeeQuery: "Shopatvelvet Sandal Mules Wanita Slip On Minimalis",
    tokopediaQuery: "This Is April Mules Sandal Wanita Flat Kasual Elegan",
    note: "Bebas lembap untuk brunch akhir pekan & acara semi-formal",
    gender: "female",
    modest: false,
    suitableWeather: ["hot", "mild"],
  },
];

// -------------------------------------------------------------
// 6 PRESET GAYA SKENA DENGAN MODEL SPECS & HOTSPOT COORDS
// -------------------------------------------------------------
export const SKENA_VIBES: SkenaVibePreset[] = [
  {
    id: "earthy_hijab",
    label: "Earthy Modest Hijab",
    shortLabel: "Earthy Hijab",
    badge: "MODEST CASUAL",
    gender: "hijab",
    weather: "hot",
    occasion: "cafe",
    modelSpec: {
      height: "162 cm",
      size: "M",
      silhouette: "Relaxed Flowy",
      keyFabric: "Rayon Twill & Pure Linen",
    },
    heroImage: "https://i.pinimg.com/736x/54/2c/ad/542cadb7970189fddff971caf303b24b.png",
    altImages: [
      "https://i.pinimg.com/736x/f1/ff/32/f1ff32036ab3216cbb743dffcbadda35.jpg",
      "https://i.pinimg.com/736x/1b/3d/24/1b3d240b29e3ea29a9f1d8fdcb0fa1dc.png",
      "https://i.pinimg.com/736x/73/2b/97/732b9765f65e63ebf02595822e3524d3.jpg",
    ],
    tagline: "Paduan blus rayon dingin Cottonink & kulot jatuh Uniqlo untuk ngopi sore bebas gerah.",
    topId: "top_cottonink_rayon_mocca",
    bottomId: "bot_uniqlo_pleated_wide",
    outerId: "outer_voal_miracle",
    shoesId: "shoes_hm_retro_court",
    pinCoords: {
      outer: { top: "18%", left: "48%" },
      top: { top: "42%", left: "44%" },
      bottom: { top: "68%", left: "54%" },
      shoes: { top: "90%", left: "48%" },
    },
  },
  {
    id: "city_boy",
    label: "Japanese City Boy",
    shortLabel: "City Boy",
    badge: "JAPANESE STREET",
    gender: "pria",
    weather: "hot",
    occasion: "campus",
    modelSpec: {
      height: "176 cm",
      size: "L",
      silhouette: "Boxy Oversized",
      keyFabric: "AIRism Cotton & Ripstop",
    },
    heroImage: "https://i.pinimg.com/736x/8b/37/01/8b370169218458e48e093fd8140c898a.jpg",
    altImages: [
      "https://i.pinimg.com/736x/fa/77/80/fa7780f2eb19143c746bc5cfbe637dbf.png",
      "https://i.pinimg.com/736x/18/eb/9c/18eb9ca35a782410a768e9e1bb34a81e.jpg",
    ],
    tagline: "Karakter Tokyo street minimalis: kaos boxy sejuk AIRism & ripstop shorts fungsional.",
    topId: "top_uniqlo_airism_boxy",
    bottomId: "bot_uniqlo_geared_shorts",
    outerId: "outer_uniqlo_uv_parka",
    shoesId: "shoes_hm_retro_court",
    pinCoords: {
      outer: { top: "25%", left: "68%" },
      top: { top: "38%", left: "45%" },
      bottom: { top: "64%", left: "46%" },
      shoes: { top: "88%", left: "46%" },
    },
  },
  {
    id: "scbd_corporate",
    label: "SCBD Smart Corporate",
    shortLabel: "SCBD Smart",
    badge: "COMMUTER SMART",
    gender: "nonhijab",
    weather: "ac",
    occasion: "office",
    modelSpec: {
      height: "165 cm",
      size: "S",
      silhouette: "Tailored Crisp",
      keyFabric: "Crisp Poplin & Viscose",
    },
    heroImage: "https://i.pinimg.com/736x/be/35/11/be3511d3523f1db782d53ca53864b245.jpg",
    altImages: [
      "https://i.pinimg.com/736x/e8/37/10/e8371077ea4144fb4a2d8ebf5139aa2c.jpg",
      "https://i.pinimg.com/736x/3c/9c/d7/3c9cd7ce6ed7158cc75cbe999b745984.jpg",
    ],
    tagline: "Kemeja crisp poplin Zara & loose slacks lurus yang tahan kusut dan wibawa seharian.",
    topId: "top_zara_poplin_scbd",
    bottomId: "bot_hm_loose_straight_slacks",
    outerId: "outer_thenblank_linen_blazer",
    shoesId: "shoes_zara_chunky_loafers",
    pinCoords: {
      outer: { top: "32%", left: "70%" },
      top: { top: "40%", left: "44%" },
      bottom: { top: "67%", left: "50%" },
      shoes: { top: "89%", left: "48%" },
    },
  },
  {
    id: "blok_m_vintage",
    label: "Blok M Vintage Streetwear",
    shortLabel: "Blok M Street",
    badge: "VINTAGE CASUAL",
    gender: "pria",
    weather: "mild",
    occasion: "cafe",
    modelSpec: {
      height: "172 cm",
      size: "L",
      silhouette: "Baggy 90s",
      keyFabric: "Cotton Combed 24s/30s Cool-Touch",
    },
    heroImage: "https://i.pinimg.com/736x/18/eb/9c/18eb9ca35a782410a768e9e1bb34a81e.jpg",
    altImages: [
      "https://i.pinimg.com/736x/1e/8a/a5/1e8aa5fa0466487e49f87c95e1e5b1eb.jpg",
      "https://i.pinimg.com/736x/8b/37/01/8b370169218458e48e093fd8140c898a.jpg",
    ],
    tagline: "Kaos boxy vintage Erigo berbahan Cotton Combed 24s/30s Cool-Touch dan baggy denim ringan untuk Blok M.",
    topId: "top_erigo_vintage_boxy",
    bottomId: "bot_erigo_vintage_denim",
    outerId: "outer_uniqlo_uv_parka",
    shoesId: "shoes_hm_retro_court",
    pinCoords: {
      outer: { top: "28%", left: "66%" },
      top: { top: "42%", left: "48%" },
      bottom: { top: "68%", left: "46%" },
      shoes: { top: "89%", left: "48%" },
    },
  },
  {
    id: "old_money_coastal",
    label: "Old Money Coastal Linen",
    shortLabel: "Old Money",
    badge: "QUIET LUXURY",
    gender: "hijab",
    weather: "hot",
    occasion: "cafe",
    modelSpec: {
      height: "168 cm",
      size: "M",
      silhouette: "Relaxed Resort",
      keyFabric: "100% European Flax Linen",
    },
    heroImage: "https://i.pinimg.com/736x/1b/3d/24/1b3d240b29e3ea29a9f1d8fdcb0fa1dc.png",
    altImages: [
      "https://i.pinimg.com/736x/73/2b/97/732b9765f65e63ebf02595822e3524d3.jpg",
      "https://i.pinimg.com/736x/54/2c/ad/542cadb7970189fddff971caf303b24b.png",
    ],
    tagline: "Kemeja linen murni Uniqlo sage green & kulot pasir: estetika coastal resort mewah.",
    topId: "top_uniqlo_linen_relaxed",
    bottomId: "bot_uniqlo_pleated_wide",
    outerId: "outer_pashmina_ceruty",
    shoesId: "shoes_zara_strappy_mules",
    pinCoords: {
      outer: { top: "16%", left: "50%" },
      top: { top: "42%", left: "45%" },
      bottom: { top: "66%", left: "52%" },
      shoes: { top: "88%", left: "50%" },
    },
  },
  {
    id: "senopati_brunch",
    label: "Senopati Chic Brunch",
    shortLabel: "Senopati Chic",
    badge: "MODERN CONTEMPORARY",
    gender: "nonhijab",
    weather: "mild",
    occasion: "cafe",
    modelSpec: {
      height: "163 cm",
      size: "S",
      silhouette: "Clean A-Line",
      keyFabric: "Crinkle Linen & Matte Satin",
    },
    heroImage: "https://i.pinimg.com/736x/d0/e1/79/d0e179729344bf55f3b2454ae8f10098.jpg",
    altImages: [
      "https://i.pinimg.com/736x/40/70/7a/40707a334f8badcd3a4e39b4643da309.png",
      "https://i.pinimg.com/736x/b9/26/7d/b9267d7260917f982132bdb2bef3242b.jpg",
    ],
    tagline: "Atasan square neck linen THENBLANK & rok satin midi Cottonink untuk brunch akhir pekan.",
    topId: "top_thenblank_cropped_blouse",
    bottomId: "bot_cottonink_satin_skirt",
    outerId: "outer_thenblank_linen_blazer",
    shoesId: "shoes_zara_strappy_mules",
    pinCoords: {
      outer: { top: "30%", left: "66%" },
      top: { top: "42%", left: "46%" },
      bottom: { top: "66%", left: "50%" },
      shoes: { top: "89%", left: "48%" },
    },
  },
];

export const SKIN_TONES_DRAPE = [
  {
    id: "sawo-matang",
    nama: "Sawo Matang",
    season: "Warm Autumn",
    hex: "#B87B52",
    vein: "Greenish (Warm Undertone)",
    bestPalettes: [
      { name: "Terracotta", hex: "#D4A373" },
      { name: "Sage Olive", hex: "#6E8B74" },
      { name: "Warm Ivory", hex: "#F5F2EB" },
      { name: "Bronze Brown", hex: "#8C5A3C" },
    ],
    avoidPalettes: [
      { name: "Ash Grey", hex: "#8A929A" },
      { name: "Neon Pink", hex: "#FF1493" },
      { name: "Electric Yellow", hex: "#E6FF00" },
    ],
    deskripsi: "Rona hangat paling dominan di Indonesia. Sangat bercahaya dengan palet earth tones alami.",
  },
  {
    id: "kuning-langsat",
    nama: "Kuning Langsat",
    season: "Warm Spring",
    hex: "#E8C8A2",
    vein: "Blue-Green (Neutral Warm)",
    bestPalettes: [
      { name: "Soft Coral", hex: "#F08080" },
      { name: "Sky Soft", hex: "#87CEEB" },
      { name: "Butter Cream", hex: "#FFFDD0" },
      { name: "Light Sage", hex: "#A8C3A0" },
    ],
    avoidPalettes: [
      { name: "Pitch Black", hex: "#000000" },
      { name: "Deep Mud Brown", hex: "#2E1A0C" },
    ],
    deskripsi: "Memancarkan kilau radiant alami saat dipadukan dengan pastel hangat dan soft earth tones.",
  },
  {
    id: "putih-gading",
    nama: "Putih Gading",
    season: "Light Spring / Summer",
    hex: "#F5D6C6",
    vein: "Bluish / Purple (Cool Undertone)",
    bestPalettes: [
      { name: "Rose Quartz", hex: "#F7CAC9" },
      { name: "Muted Lavender", hex: "#E6E6FA" },
      { name: "Navy Blue", hex: "#1B2A4A" },
      { name: "Broken White", hex: "#FAF6EE" },
    ],
    avoidPalettes: [
      { name: "Neon Orange", hex: "#FF4500" },
      { name: "Dark Rust", hex: "#8B4513" },
    ],
    deskripsi: "Kontras seimbang dengan warna dingin, pastel lembut, dan broken white.",
  },
  {
    id: "tan-eksotis",
    nama: "Tan Eksotis",
    season: "Deep Autumn",
    hex: "#7D5335",
    vein: "Deep Olive (Deep Warm)",
    bestPalettes: [
      { name: "Deep Terracotta", hex: "#C86446" },
      { name: "Mustard Gold", hex: "#DAA520" },
      { name: "Forest Green", hex: "#228B22" },
      { name: "Cream Oat", hex: "#FAF6EE" },
    ],
    avoidPalettes: [
      { name: "Chalk White", hex: "#FFFFFF" },
      { name: "Monotone Cool Grey", hex: "#708090" },
    ],
    deskripsi: "Tone eksotis tropis berwibawa, sangat mewah dengan perpaduan warna rich jewel tones.",
  },
];

export function buildSpecificOfficialSearchUrl(brand: string, itemName: string, rawUrl?: string): string {
  const q = encodeURIComponent(itemName);
  const b = (brand || "").toUpperCase();
  if (rawUrl && !rawUrl.toLowerCase().includes("zalora") && rawUrl.startsWith("http")) return rawUrl;
  if (b.includes("UNIQLO")) return `https://www.uniqlo.com/id/id/search?q=${q}`;
  if (b.includes("ZARA")) return `https://www.zara.com/id/id/search?searchTerm=${q}`;
  if (b.includes("H&M") || b.includes("HM")) return `https://id.hm.com/id_id/search-results.html?q=${q}`;
  return `https://shopee.co.id/search?keyword=${encodeURIComponent(`${brand} ${itemName}`.trim())}`;
}

export function resolveAuthenticLocalDupeBrand(slotKey: "top" | "bottom" | "outer" | "shoes", itemName: string): string {
  const n = (itemName || "").toLowerCase();
  if (slotKey === "outer" && (n.includes("hijab") || n.includes("voal") || n.includes("pashmina") || n.includes("shawl"))) {
    return n.includes("voal") ? "Vanilla Hijab" : "Lafiye";
  }
  if (slotKey === "shoes") {
    return n.includes("mule") || n.includes("heels") || n.includes("sandal") ? "Shopatvelvet" : "Brodo";
  }
  if (slotKey === "top") {
    if (n.includes("kaos") || n.includes("tee") || n.includes("t-shirt") || n.includes("boxy")) return "Erigo";
    if (n.includes("blus") || n.includes("blouse") || n.includes("satin") || n.includes("tunik")) return "Shopatvelvet";
    if (n.includes("poplin") || n.includes("knit") || n.includes("cardigan")) return "This Is April";
    return "Thenblank";
  }
  if (slotKey === "bottom") {
    if (n.includes("rok") || n.includes("skirt")) return "Shopatvelvet";
    if (n.includes("cargo") || n.includes("denim") || n.includes("jeans") || n.includes("pendek")) return "Erigo";
    if (n.includes("slacks") || n.includes("trousers") || n.includes("tailored")) return "This Is April";
    return "Thenblank";
  }
  return "Thenblank";
}

export function outfitItemToStudioItem(
  item: OutfitItem | undefined,
  slotKey: "top" | "bottom" | "outer" | "shoes",
  fallback: StudioItem,
  fallbackImage: string
): StudioItem {
  if (!item) return fallback;

  let price = fallback.price;
  const numMatches = (item.estimatedPrice || "").match(/\d+[\d.]*/g);
  if (numMatches && numMatches.length > 0) {
    const rawNum = parseInt(numMatches[0].replace(/\./g, ""), 10);
    if (!isNaN(rawNum) && rawNum > 1000) {
      price = rawNum;
    }
  }

  const isHijabPiece =
    slotKey === "outer" &&
    /hijab|voal|pashmina|shawl|kerudung/i.test(`${item.name} ${item.material || ""}`);

  const categoryLabels: Record<string, string> = {
    outer: isHijabPiece ? "Hijab · Modest Headwear" : "Outerwear · Layering",
    top: "Tops · Atasan Utama",
    bottom: "Bottoms · Bawahan",
    shoes: "Footwear · Sepatu & Sandal",
  };

  const pinNumbers: Record<string, number> = {
    outer: 1,
    top: 2,
    bottom: 3,
    shoes: 4,
  };

  const cleanPriceStr = item.estimatedPrice || fallback.priceStr;
  const dupePriceStr = cleanPriceStr.includes("Dupe:")
    ? cleanPriceStr.split("Dupe:")[1]?.replace(")", "").trim() || cleanPriceStr
    : cleanPriceStr;

  const visual = resolveSmartItemVisual(item, slotKey, fallbackImage);
  const resolvedBrand = item.brand || (item.isOfficialBrand ? "UNIQLO" : "THENBLANK");
  const resolvedDupeBrand = resolveAuthenticLocalDupeBrand(slotKey, item.name);

  return {
    id: `item_${slotKey}_${(item.name || "garment").replace(/\s+/g, "_").toLowerCase()}`,
    category: slotKey,
    categoryLabel: categoryLabels[slotKey] || fallback.categoryLabel,
    categoryOrder: pinNumbers[slotKey] || fallback.categoryOrder,
    pinNumber: pinNumbers[slotKey] || fallback.pinNumber,
    brand: resolvedBrand,
    dupeBrand: resolvedDupeBrand,
    officialUrl: buildSpecificOfficialSearchUrl(resolvedBrand, item.name, item.brandUrl),
    officialPriceStr: cleanPriceStr.split("(")[0].trim() || fallback.officialPriceStr,
    name: item.name,
    material: item.material || "Katun Rayon & Linen",
    breathability: 96,
    colorName: item.color || "Harmonis",
    colorHex: item.colorHex || fallback.colorHex,
    price: price,
    priceStr: dupePriceStr,
    imageUrl:
      item.imageUrl && !item.imageUrl.includes("fallback-garment")
        ? item.imageUrl
        : visual.imageUrl || fallback.imageUrl,
    shopeeQuery: item.shopeeQuery || `${resolvedDupeBrand} ${item.name}`,
    tokopediaQuery: item.tokopediaQuery || `${resolvedDupeBrand} ${item.name}`,
    note: `Kombinasi material ${item.material || "adem"} dengan sirkulasi udara optimal`,
    gender: "female",
    modest: true,
    isHijab: isHijabPiece,
    suitableWeather: fallback.suitableWeather,
  };
}

export function normalizeSkinToneId(rawId: string | null): string {
  if (!rawId) return "sawo-matang";
  const key = rawId.toLowerCase().replace(/_/g, "-");
  if (key.includes("sawo") || key === "medium") return "sawo-matang";
  if (key.includes("kuning") || key === "light") return "kuning-langsat";
  if (key.includes("putih") || key === "fair" || key === "porcelain") return "putih-gading";
  if (key.includes("tan") || key.includes("eksotis") || key === "deep" || key === "dark")
    return "tan-eksotis";
  return "sawo-matang";
}
