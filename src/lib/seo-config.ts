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
      "look.u (juga dikenal sebagai LookU di looku.site) adalah AI Fashion Assistant & Visual Try-On berbasis Multimodal Hybrid RAG (594 SKU nyata dari 46 brand lokal & resmi) di Indonesia. Cukup chat kebutuhan gaya, acara, warna kulit, dan batas budget — atau unggah foto baju di lemarimu untuk Mix & Match tanpa halusinasi dan coba langsung via Virtual Try-On AI.",
  },
  {
    question: "Bagaimana look.u memastikan rekomendasi bebas halusinasi & sesuai budget?",
    answer:
      "look.u menggunakan arsitektur 3-Stage Hybrid RAG (Hard Metadata Filter gender/hijab + Gemini 256-d Vector Cosine + BM25 + Budget-Aware Outfit Assembler). Setiap produk, harga Rupiah, dan tautan belanja ditarik langsung dari 594 SKU katalog terindeks, bukan dikarang oleh LLM.",
  },
  {
    question: "Apakah look.u mendukung gaya Hijab Modest, Wanita, dan Pria?",
    answer:
      "Ya. Filter keras (hard constraint) pada mesin Hybrid RAG kami memisahkan katalog Pria, Wanita, dan Hijab Modest secara ketat (100% bebas salah gender dan ramah hijab) serta menyelaraskan warna dengan Personal Color kulit Nusantara.",
  },
  {
    question: "Bagaimana cara mendapatkan pakaian yang direkomendasikan di look.u?",
    answer:
      "Setiap item pada kartu rekomendasi AI maupun Katalog Explorer 594 SKU dilengkapi nama brand, bahan, estimasi harga Rupiah, tombol Tukar Alternatif per slot, dan tautan langsung ke Shopee Indonesia.",
  },
  {
    question: "Apakah layanan look.u (LookU) gratis digunakan?",
    answer:
      "Akses ke AI Fashion Assistant (Chat & Vision Mix-and-Match), Katalog 594 SKU, Personal Color Quiz, Atelier Studio, dan Lemari Digital gratis untuk publik, ditambah kuota gratis untuk fitur AI Virtual Try-On.",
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
          "look.u (LookU) — AI Fashion Assistant, Multimodal Vision Mix & Match, Hybrid RAG 594 SKU Brand Lokal & Resmi, Personal Color Nusantara, dan Virtual Try-On Indonesia.",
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
          "look.u (LookU) adalah platform AI Fashion Assistant & Visual Try-On berbasis Hybrid RAG (594 SKU brand lokal & resmi) untuk styling harian, mix-and-match lemari pribadi, dan personal color kulit Nusantara di Indonesia.",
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
          "AI Virtual Try-On & Vision Mix-and-Match",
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
        slogan: "AI Fashion Assistant & Visual Try-On Berbasis 594 SKU Nyata",
      },
      {
        "@type": "WebApplication",
        "@id": `${SITE_URL}/#webapp`,
        name: "look.u (LookU) — AI Fashion Assistant & Visual Try-On",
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
          "AI Fashion Chatbot Multi-Turn berbasis Hybrid RAG (594 SKU Nyata, 0% Halusinasi)",
          "Vision AI Mix & Match: Unggah Foto Baju Pribadi atau Selfie Personal Color",
          "Interactive 1-Click Slot Swapper dengan Kalkulasi Total Budget Rupiah Live",
          "AI Virtual Try-On & Atelier Mix-and-Match Studio",
          "Katalog Explorer 46 Brand Lokal & Resmi dengan Filter Gender, Hijab & Harga",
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
