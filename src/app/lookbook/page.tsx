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
  title: "Katalog Kepingan Resmi (888 SKU · 24 Brand Indonesia)",
  description:
    "Jelajahi 888 SKU kepingan fashion nyata 2025/2026 dari 24 brand resmi Indonesia (0% gambar AI) untuk Pria, Wanita, dan Hijab Modest di look.u (LookU). Klik Pasang di Studio untuk Mix & Match bebas dan Personal Color Fit Check.",
  path: "/lookbook",
  ogTitle: "Katalog 888 SKU Brand Resmi Indonesia",
  ogVibe: "24 Brand Resmi Indonesia (2025/2026) · 0% Gambar AI",
  ogTone: "Mix & Match Studio + Hybrid RAG",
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
    name: "Katalog 888 SKU Brand Resmi Indonesia — look.u (LookU)",
    description:
      "Basis data 888 SKU produk fashion resmi 2025/2026 dari 24 brand Indonesia (Pria, Wanita, dan Hijab Modest) untuk Mix & Match Studio 4-Slot, Hybrid RAG Chat, dan Personal Color Fit Check.",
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
  { name: "Katalog 888 SKU", path: "/lookbook" },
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
