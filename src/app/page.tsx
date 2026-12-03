import type { Metadata } from "next";
import HomeClient from "@/components/HomeClient";
import {
  buildBreadcrumbSchema,
  buildFaqSchema,
  buildPageMetadata,
} from "@/lib/seo-config";

export const metadata: Metadata = buildPageMetadata({
  title: "look.u (LookU) — Platform B2B E-Commerce Fashion Intelligence & Hybrid RAG 1.000 SKU",
  description:
    "look.u (LookU) di looku.site adalah platform B2B E-Commerce Fashion Intelligence, Mix & Match Studio 4-Slot, Prediksi Permintaan & Stok ML, UI/UX Terapan, dan 3-Stage Hybrid RAG berbasis 1.000 SKU terkurasi dari McAuley-Lab/Amazon-Reviews-2023 (UC San Diego).",
  path: "/",
  useAbsoluteTitle: true,
  ogTitle: "look.u (LookU) — B2B Fashion Intelligence & Hybrid RAG 1.000 SKU",
  ogVibe: "1.000 SKU UCSD Amazon 2023 · Prediksi ML · Hybrid RAG · UI/UX Terapan",
  ogTone: "B2B Predictive Analytics & Flat-Lay Bundling Studio",
  keywords: [
    "looku",
    "look.u",
    "LookU",
    "looku.site",
    "looku ai",
    "B2B Fashion Intelligence Indonesia",
    "Prediksi Permintaan ML Fashion",
    "Hybrid RAG Fashion E-Commerce",
    "Studio Bundling Flat-Lay 4-Slot",
    "McAuley-Lab Amazon Reviews 2023",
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
