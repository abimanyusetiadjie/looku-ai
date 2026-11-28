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
      "look.u (juga dikenal sebagai LookU di looku.site) adalah platform Flat-Lay Mix & Match Studio 4-Slot, Personal Color Fit Check kulit Nusantara, dan AI Fashion Stylist berbasis Multimodal Hybrid RAG (913 SKU packshot murni tanpa manusia dari 17 brand resmi Indonesia). Pilih kepingan baju bebas, kunci slot favorit, klik Acak Serasi AI, atau chat kebutuhan gaya & budget tanpa halusinasi.",
  },
  {
    question: "Bagaimana look.u memastikan rekomendasi bebas halusinasi & sesuai budget?",
    answer:
      "look.u menggunakan arsitektur 3-Stage Hybrid RAG (Hard Metadata Filter gender/hijab + BM25 & Vector Retrieval + Budget-Aware Outfit Assembler). Setiap produk, harga Rupiah, dan tautan Toko Resmi ditarik langsung dari 913 SKU packshot terindeks, bukan dikarang oleh LLM.",
  },
  {
    question: "Apakah look.u mendukung gaya Hijab Modest, Wanita, dan Pria?",
    answer:
      "Ya. Filter keras (hard constraint) pada mesin Hybrid RAG kami memisahkan katalog Pria, Wanita, dan Hijab Modest secara ketat (100% bebas salah gender dan ramah hijab) serta menyelaraskan warna dengan Personal Color kulit Nusantara.",
  },
  {
    question: "Bagaimana cara mendapatkan pakaian yang direkomendasikan di look.u?",
    answer:
      "Setiap kepingan di Mix & Match Studio, Chat AI, maupun Katalog 913 SKU dilengkapi nama brand resmi Indonesia, bahan, harga Rupiah riil, tautan langsung ke Toko Resmi, dan pencarian bersih Shopee Indonesia.",
  },
  {
    question: "Apakah layanan look.u (LookU) gratis digunakan?",
    answer:
      "Ya, 100% gratis untuk publik: Flat-Lay Mix & Match Studio 4-Slot, Kunci Slot + Acak Serasi AI (Hybrid RAG), Personal Color Fit Check 5 rona kulit Nusantara, Export Kartu OOTD PNG, AI Fashion Chat + Vision Upload, Katalog 913 SKU Packshot, dan Lemari Digital.",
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
          "look.u (LookU) — Flat-Lay Mix & Match Studio 4-Slot, Personal Color Fit Check kulit Nusantara, Vision Mix & Match, dan 3-Stage Hybrid RAG 913 SKU packshot murni tanpa manusia dari 17 Brand Resmi Indonesia.",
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
          "look.u (LookU) adalah platform Flat-Lay Mix & Match Studio 4-Slot, Personal Color Fit Check, dan AI Fashion Stylist berbasis 3-Stage Hybrid RAG (913 SKU packshot murni tanpa manusia dari 17 brand resmi Indonesia).",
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
          "AI Fashion Assistant & Conversational Styling",
          "Multimodal Hybrid RAG for Fashion E-Commerce",
          "Personal Color Analysis Nusantara",
          "Modest Fashion, Womenswear & Menswear Styling",
          "Interactive Flat-Lay Mix & Match Studio & Vision Mix-and-Match",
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
        slogan: "Flat-Lay Mix & Match Studio & AI Stylist Berbasis 913 SKU Packshot Murni",
      },
      {
        "@type": "WebApplication",
        "@id": `${SITE_URL}/#webapp`,
        name: "look.u (LookU) — Flat-Lay Mix & Match Studio & AI Fashion Stylist",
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
          "Flat-Lay Mix & Match Studio 4-Slot dengan Kunci Slot & Acak Serasi AI (3-Stage Hybrid RAG <1 ms)",
          "Personal Color Fit Check 5 Rona Kulit Nusantara & Export Kartu OOTD (PNG)",
          "AI Fashion Chatbot Multi-Turn berbasis Hybrid RAG (913 SKU Packshot Murni, 0% Halusinasi)",
          "Vision AI Mix & Match: Unggah Foto Baju Pribadi atau Selfie Personal Color",
          "Katalog Explorer 17 Brand Resmi Indonesia (100% Packshot Tanpa Manusia)",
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
