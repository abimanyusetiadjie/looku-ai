import type { Metadata } from "next";
import HomeClient from "@/components/HomeClient";
import {
  buildBreadcrumbSchema,
  buildFaqSchema,
  buildPageMetadata,
} from "@/lib/seo-config";

export const metadata: Metadata = buildPageMetadata({
  title: "look.u (LookU) — AI Fashion Assistant, Mix & Match 594 SKU & Virtual Try-On",
  description:
    "look.u (LookU) di looku.site adalah AI Fashion Assistant berbasis Hybrid RAG (594 SKU brand lokal & resmi) untuk konsultasi mix & match outfit, analisis warna kulit, Vision AI, dan Virtual Try-On.",
  path: "/",
  useAbsoluteTitle: true,
  ogTitle: "look.u (LookU) — AI Fashion Assistant & Virtual Try-On",
  ogVibe: "Hybrid RAG 594 SKU, Vision Mix & Match & Modest Friendly",
  ogTone: "Personal Stylist AI Indonesia",
  keywords: [
    "looku",
    "look.u",
    "LookU",
    "looku.site",
    "looku ai",
    "AI Fashion Assistant Indonesia",
    "Personal Stylist AI",
    "Mix and Match OOTD AI",
    "Virtual Try-On Baju AI",
    "Rekomendasi Outfit Hijab dan Pria",
  ],
});

const homeFaqSchema = buildFaqSchema();
const homeBreadcrumbSchema = buildBreadcrumbSchema([{ name: "Beranda look.u (LookU)", path: "/" }]);

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeFaqSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeBreadcrumbSchema) }}
      />
      <HomeClient />
    </>
  );
}
