import type { Metadata } from "next";
import HomeClient from "@/components/HomeClient";
import {
  buildBreadcrumbSchema,
  buildFaqSchema,
  buildPageMetadata,
} from "@/lib/seo-config";

export const metadata: Metadata = buildPageMetadata({
  title: "look.u (LookU) — AI Fashion Assistant, Studio 4-Slot & Hybrid RAG 1.000 SKU",
  description:
    "look.u (LookU) di looku.site adalah platform AI Fashion Assistant, Studio Padu Padan Flat-Lay 4-Slot, perbandingan produk Apple-to-Apple, dan 3-Stage Hybrid RAG bebas halusinasi berbasis 1.000 SKU terkurasi dari McAuley-Lab/Amazon-Reviews-2023 (UC San Diego).",
  path: "/",
  useAbsoluteTitle: true,
  ogTitle: "look.u (LookU) — AI Fashion Assistant & Kurasi 1.000 Produk Nyata",
  ogVibe: "1.000 SKU UCSD Amazon 2023 · AI Stylist · Studio 4-Slot · Compare Apple-to-Apple",
  ogTone: "Editorial Fashion AI & Flat-Lay Studio",
  keywords: [
    "looku",
    "look.u",
    "LookU",
    "looku.site",
    "looku ai",
    "AI Fashion Assistant Indonesia",
    "Padu Padan Outfit AI",
    "Hybrid RAG Fashion E-Commerce",
    "Studio Flat-Lay 4-Slot",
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
