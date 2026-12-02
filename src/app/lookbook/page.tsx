import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import LookbookPageClient from "@/components/LookbookPageClient";
import {
  SITE_URL,
  buildBreadcrumbSchema,
  buildPageMetadata,
} from "@/lib/seo-config";

export const metadata: Metadata = buildPageMetadata({
  title: "Katalog Produk Fashion B2B (1.000 SKU · McAuley-Lab/Amazon-Reviews-2023 UCSD)",
  description:
    "Jelajahi 1.000 SKU produk fashion terkurasi dari 8.156 SKU bersih McAuley-Lab/Amazon-Reviews-2023 (Clothing_Shoes_and_Jewelry — UC San Diego) untuk Pria, Wanita, dan Modest di look.u (LookU). Klik Pasang di Studio untuk Kanvas Flat-Lay.",
  path: "/lookbook",
  ogTitle: "Katalog 1.000 SKU Fashion B2B (UCSD Amazon 2023)",
  ogVibe: "732 Brand Nyata · 1.000 SKU Terkurasi · Sumber Tunggal UCSD",
  ogTone: "Flat-Lay Mix & Match Studio + Hybrid RAG",
  keywords: [
    "looku katalog",
    "katalog fashion brand indonesia",
    "mix and match ootd studio",
    "personal color kulit nusantara",
    "ootd hijab casual",
    "outfit pria smart casual",
    "ai fashion assistant indonesia",
  ],
});

function buildCatalogCollectionSchema() {
  let skus: Array<{ name: string; brand: string; imageUrl: string; priceRp: number }> = [];
  try {
    const p = path.join(process.cwd(), "data", "rag-catalog.json");
    if (fs.existsSync(p)) skus = JSON.parse(fs.readFileSync(p, "utf8"));
  } catch {}

  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${SITE_URL}/lookbook#collection`,
    url: `${SITE_URL}/lookbook`,
    name: "Katalog 1.000 SKU Fashion B2B (McAuley-Lab/Amazon-Reviews-2023) — look.u (LookU)",
    description:
      "Basis data 1.000 SKU produk fashion terkurasi dari dataset riset resmi McAuley-Lab/Amazon-Reviews-2023 (Clothing_Shoes_and_Jewelry — UC San Diego) untuk Studio Flat-Lay 4-Slot, Hybrid RAG Chat, dan Dashboard Analitik B2B.",
    inLanguage: "id-ID",
    isPartOf: { "@id": `${SITE_URL}/#website` },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: skus.length,
      itemListElement: skus.slice(0, 20).map((sku, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: `${sku.brand} ${sku.name}`,
        url: `${SITE_URL}/lookbook`,
        image: sku.imageUrl?.startsWith("http")
          ? sku.imageUrl
          : `${SITE_URL}${sku.imageUrl || "/fallback-garment.svg"}`,
        description: `${sku.brand} · Rp ${sku.priceRp.toLocaleString("id-ID")}`,
      })),
    },
  };
}

const catalogBreadcrumbSchema = buildBreadcrumbSchema([
  { name: "Beranda look.u", path: "/" },
  { name: "Katalog 1.000 SKU B2B", path: "/lookbook" },
]);

export default function LookbookPage() {
  const collectionSchema = buildCatalogCollectionSchema();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(catalogBreadcrumbSchema) }}
      />
      <LookbookPageClient />
    </>
  );
}
