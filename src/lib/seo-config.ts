import type { Metadata } from "next";

export const SITE_URL = "https://looku.site";
export const BRAND_NAME = "look.u";
export const BRAND_DISPLAY = "look.u (LookU)";
export const BRAND_ALIASES = [
  "LookU",
  "looku",
  "look.u",
  "Look.u",
  "look.u AI",
  "LookU AI",
  "LookU Indonesia",
  "looku.site",
];

export interface CanonicalFaq {
  question: string;
  answer: string;
}

export const HOME_CANONICAL_FAQS: CanonicalFaq[] = [
  {
    question: "Apa itu look.u (LookU)?",
    answer:
      "look.u (LookU di looku.site) adalah platform B2B E-Commerce Fashion Intelligence dengan pemisahan Portal Publik (Asisten Hybrid RAG, Katalog 1.000 SKU, Studio Flat-Lay 4-Slot) dan Portal Eksekutif BI Admin (Prediksi Permintaan & Stok ML, Evaluasi Hybrid RAG, serta Audit UI/UX Terapan) berbasis dataset resmi McAuley-Lab/Amazon-Reviews-2023 (UC San Diego).",
  },
  {
    question: "Bagaimana look.u memastikan rekomendasi bebas halusinasi & analitik bebas data leakage?",
    answer:
      "look.u menggunakan 3-Stage Hybrid RAG di atas 1.000 SKU terindeks (0% halusinasi, Zero-Oracle-Leakage) dan melatih model ML pra-peluncuran (0 fitur rating & 0 usia) pada 8.156 SKU bersih & 16.326 ulasan terverifikasi (2020–2023) dari McAuley-Lab/Amazon-Reviews-2023.",
  },
  {
    question: "Kategori produk apa saja yang tersedia di katalog 1.000 SKU look.u?",
    answer:
      "Katalog mencakup 5 kategori utama untuk Pria dan Wanita dari UCSD Amazon 2023: Atasan & Dress, Bawahan, Outer & Knitwear, Sepatu, serta Tas & Aksesoris, dilengkapi label klaster K-Means dan probabilitas High-Demand ML.",
  },
  {
    question: "Dari mana sumber dataset katalog & gambar produk di look.u?",
    answer:
      "Seluruh katalog 1.000 SKU, harga USD, rating, ulasan, dan foto produk beresolusi tinggi bersumber tunggal dari dataset publik resmi McAuley-Lab/Amazon-Reviews-2023 kategori Clothing_Shoes_and_Jewelry (Hou et al., 2024, UC San Diego).",
  },
  {
    question: "Apakah layanan look.u (LookU) gratis digunakan?",
    answer:
      "Ya, fitur publik dapat digunakan langsung secara gratis: AI Fashion Assistant Hybrid RAG (/), Katalog 1.000 SKU (/lookbook), Studio Flat-Lay 4-Slot (/studio), dan Shortlist (/profile), sedangkan Portal Eksekutif BI (/admin) tersedia terproteksi khusus untuk manajemen.",
  },
];

export function buildRootStructuredData() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: BRAND_NAME,
        alternateName: BRAND_ALIASES,
        description:
          "look.u (LookU) — Platform B2B E-Commerce Fashion Intelligence: Prediksi Permintaan & Stok ML, 3-Stage Hybrid RAG 0% Halusinasi, dan UI/UX Terapan pada 1.000 SKU dari McAuley-Lab/Amazon-Reviews-2023 (UCSD).",
        inLanguage: "id-ID",
        publisher: {
          "@id": `${SITE_URL}/#organization`,
        },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${SITE_URL}/lookbook?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: BRAND_NAME,
        legalName: "look.u (LookU) AI Fashion Assistant",
        alternateName: BRAND_ALIASES,
        url: SITE_URL,
        logo: {
          "@type": "ImageObject",
          "@id": `${SITE_URL}/#logo`,
          url: `${SITE_URL}/icon-512.png`,
          contentUrl: `${SITE_URL}/icon-512.png`,
          width: 512,
          height: 512,
          caption: "look.u (LookU) Official Logo",
        },
        image: `${SITE_URL}/api/og`,
        description:
          "look.u (LookU) adalah platform Fashion AI & Analitik Ritel dengan Flat-Lay Mix & Match Studio 4-Slot, Prediksi ML Pra-Peluncuran & Analisis Stok Bebas Leakage (8.156 SKU & 16.326 ulasan terverifikasi McAuley-Lab/Amazon-Reviews-2023 UC San Diego), UI/UX Terapan Dua Portal, dan 3-Stage Hybrid RAG pada 1.000 SKU terkurasi dari 732 brand nyata.",
        areaServed: {
          "@type": "Country",
          name: "Indonesia",
        },
        address: {
          "@type": "PostalAddress",
          addressLocality: "Jakarta Selatan",
          addressRegion: "DKI Jakarta",
          addressCountry: "ID",
        },
        knowsAbout: [
          "B2B Fashion Intelligence & Demand Forecasting",
          "Multimodal Hybrid RAG for Fashion E-Commerce",
          "K-Means Portfolio Segmentation & SHAP Explainability",
          "Womenswear & Menswear Catalog Bundling",
          "Interactive Flat-Lay Bundling Studio & Vision Mix-and-Match",
        ],
        sameAs: ["https://github.com/abimanyusetiadjie/looku-ai"],
      },
      {
        "@type": "Brand",
        "@id": `${SITE_URL}/#brand`,
        name: BRAND_NAME,
        alternateName: BRAND_ALIASES,
        url: SITE_URL,
        logo: `${SITE_URL}/icon-512.png`,
        slogan: "B2B E-Commerce Fashion Intelligence & AI Studio Berbasis 1.000 SKU (UCSD Amazon 2023)",
      },
      {
        "@type": "WebApplication",
        "@id": `${SITE_URL}/#webapp`,
        name: "look.u (LookU) — B2B E-Commerce Fashion Intelligence & AI Studio",
        alternateName: BRAND_ALIASES,
        applicationCategory: "LifestyleApplication",
        operatingSystem: "All",
        browserRequirements: "Requires JavaScript. Requires HTML5.",
        inLanguage: "id-ID",
        isAccessibleForFree: true,
        url: SITE_URL,
        publisher: {
          "@id": `${SITE_URL}/#organization`,
        },
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "IDR",
        },
        featureList: [
          "Dashboard B2B Prediksi Permintaan ML & Time-Series 38 Bulan (McAuley-Lab/Amazon-Reviews-2023 UCSD)",
          "Flat-Lay Mix & Match Studio 4-Slot dengan Kunci Slot & Acak Serasi AI (3-Stage Hybrid RAG)",
          "AI Fashion Assistant Multi-Turn berbasis Hybrid RAG (1.000 SKU Terkurasi, 0% Halusinasi)",
          "Portal Eksekutif BI Terproteksi: Analisis Pembelian & Permintaan vs Stok, Pendalaman Hybrid RAG, dan Audit UI/UX Terapan",
          "Katalog Explorer 732 Brand Nyata (1.000 SKU dari 8.156 SKU Bersih UCSD 2023)",
        ],
      },
    ],
  };
}

export function buildFaqSchema(faqs: CanonicalFaq[] = HOME_CANONICAL_FAQS) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${SITE_URL}/#faq`,
    inLanguage: "id-ID",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export function buildBreadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.path === "/" ? SITE_URL : `${SITE_URL}${item.path}`,
    })),
  };
}

interface PageMetaOptions {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  ogTitle?: string;
  ogVibe?: string;
  ogTone?: string;
  useAbsoluteTitle?: boolean;
}

export function buildPageMetadata({
  title,
  description,
  path,
  keywords,
  ogTitle,
  ogVibe,
  ogTone,
  useAbsoluteTitle = false,
}: PageMetaOptions): Metadata {
  const canonicalUrl = path === "/" ? SITE_URL : `${SITE_URL}${path}`;
  const ogParams = new URLSearchParams();
  if (ogTitle) ogParams.set("title", ogTitle);
  if (ogVibe) ogParams.set("vibe", ogVibe);
  if (ogTone) ogParams.set("tone", ogTone);
  const ogImageUrl = ogParams.toString() ? `/api/og?${ogParams.toString()}` : "/api/og";

  return {
    title: useAbsoluteTitle ? { absolute: title } : title,
    description,
    keywords,
    alternates: {
      canonical: canonicalUrl,
      languages: {
        "id-ID": canonicalUrl,
        "x-default": canonicalUrl,
      },
    },
    openGraph: {
      title: useAbsoluteTitle ? title : `${title} | ${BRAND_DISPLAY}`,
      description,
      url: canonicalUrl,
      siteName: BRAND_DISPLAY,
      locale: "id_ID",
      type: "website",
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${title} — ${BRAND_DISPLAY}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: useAbsoluteTitle ? title : `${title} | ${BRAND_DISPLAY}`,
      description,
      images: [ogImageUrl],
    },
  };
}
