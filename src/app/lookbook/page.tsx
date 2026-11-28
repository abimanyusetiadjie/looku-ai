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
  title: "Katalog Packshot Resmi Tanpa Manusia (913 SKU · 17 Brand Indonesia)",
  description:
    "Jelajahi 913 SKU packshot produk murni tanpa model manusia dari 17 brand resmi Indonesia (0% gambar AI) untuk Pria, Wanita, dan Hijab Modest di look.u (LookU). Klik Pasang di Studio untuk Kanvas Flat-Lay dan Personal Color Fit Check.",
  path: "/lookbook",
  ogTitle: "Katalog 913 SKU Packshot Brand Resmi Indonesia",
  ogVibe: "17 Brand Resmi Indonesia · 0% Model Manusia · 0% Gambar AI",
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
    name: "Katalog 913 SKU Packshot Brand Resmi Indonesia — look.u (LookU)",
    description:
      "Basis data 913 SKU packshot produk fashion resmi tanpa model manusia dari 17 brand Indonesia (Pria, Wanita, dan Hijab Modest) untuk Studio Flat-Lay 4-Slot, Hybrid RAG Chat, dan Personal Color Fit Check.",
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
  { name: "Katalog 913 SKU", path: "/lookbook" },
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
