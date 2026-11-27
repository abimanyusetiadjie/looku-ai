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
  title: "Lookbook Setelan Utama Real (24 Set) & Katalog 610 SKU Nyata",
  description:
    "Jelajahi 24 setelan utama dan 610 SKU kepingan fashion e-commerce nyata (0% gambar AI) untuk Pria, Wanita, dan Hijab Modest di look.u (LookU), lengkap dengan harga Rupiah riil, Mix & Match Chat AI, dan Virtual Try-On.",
  path: "/lookbook",
  ogTitle: "Lookbook Setelan Real & Katalog 610 SKU",
  ogVibe: "100% Foto Produk E-Commerce Asli · 0% Gambar AI",
  ogTone: "Hybrid RAG & Virtual Try-On look.u",
  keywords: [
    "looku katalog",
    "look.u lookbook",
    "katalog fashion e-commerce nyata",
    "mix and match ootd",
    "ootd hijab casual",
    "rekomendasi ootd kuliah dan kantor",
    "outfit pria smart casual",
    "ai fashion assistant indonesia",
  ],
});

function buildLookbookCollectionSchema() {
  let sets: any[] = [];
  try {
    const p = path.join(process.cwd(), "data", "real-lookbook-sets.json");
    if (fs.existsSync(p)) sets = JSON.parse(fs.readFileSync(p, "utf8"));
  } catch {}

  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${SITE_URL}/lookbook#collection`,
    url: `${SITE_URL}/lookbook`,
    name: "Lookbook Setelan Utama Real & Katalog 610 SKU — look.u (LookU)",
    description:
      "Koleksi 24 setelan utama multi-kepingan dan 610 SKU produk fashion e-commerce nyata (Pria, Wanita, dan Hijab Modest) dengan 0% gambar generatif AI.",
    inLanguage: "id-ID",
    isPartOf: { "@id": `${SITE_URL}/#website` },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: sets.length,
      itemListElement: sets.map((set, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: set.title,
        url: `${SITE_URL}/lookbook`,
        image: set.heroImage?.startsWith("http") ? set.heroImage : `${SITE_URL}${set.heroImage || "/fallback-garment.svg"}`,
        description: `${set.subtitle} • ${set.vibe} (${set.priceLabel})`,
      })),
    },
  };
}

const lookbookBreadcrumbSchema = buildBreadcrumbSchema([
  { name: "Asisten AI look.u", path: "/" },
  { name: "Lookbook & Katalog Nyata", path: "/lookbook" },
]);

export default function LookbookPage() {
  const collectionSchema = buildLookbookCollectionSchema();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(lookbookBreadcrumbSchema) }}
      />
      <LookbookPageClient />
    </>
  );
}
