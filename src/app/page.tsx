import type { Metadata } from "next";
import HomeClient from "@/components/HomeClient";
import {
  buildBreadcrumbSchema,
  buildFaqSchema,
  buildPageMetadata,
} from "@/lib/seo-config";

export const metadata: Metadata = buildPageMetadata({
  title: "look.u (LookU) — Flat-Lay Mix & Match Studio, Personal Color Lab & Hybrid RAG 913 SKU",
  description:
    "look.u (LookU) di looku.site adalah platform Mix & Match Studio Flat-Lay 4-Slot, Personal Color Fit Check kulit Nusantara, dan AI Fashion Stylist berbasis 3-Stage Hybrid RAG di atas 913 SKU packshot murni tanpa manusia dari 17 brand resmi Indonesia.",
  path: "/",
  useAbsoluteTitle: true,
  ogTitle: "look.u (LookU) — Flat-Lay Studio & Hybrid RAG 913 SKU",
  ogVibe: "Hybrid RAG 913 SKU Packshot · 17 Brand Resmi · 0% Halusinasi",
  ogTone: "AI Fashion Stylist & Personal Color Studio",
  keywords: [
    "looku",
    "look.u",
    "LookU",
    "looku.site",
    "looku ai",
    "AI Fashion Assistant Indonesia",
    "Personal Stylist AI",
    "Mix and Match OOTD AI",
    "Personal Color Kulit Nusantara",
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
