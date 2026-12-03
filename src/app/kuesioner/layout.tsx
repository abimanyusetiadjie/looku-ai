import type { Metadata } from "next";
import { buildBreadcrumbSchema, buildPageMetadata } from "@/lib/seo-config";

export const metadata: Metadata = buildPageMetadata({
  title: "Kuesioner Riset Usability (SUS) & Validasi AI Fashion Assistant",
  description:
    "Berikan evaluasi pengalaman penggunaan look.u (LookU) melalui instrumen System Usability Scale (SUS) dan validasi akurasi rekomendasi Hybrid RAG, Studio Bundling, serta Analitik ML B2B.",
  path: "/kuesioner",
  ogTitle: "Kuesioner Riset SUS & Validasi AI",
  ogVibe: "Evaluasi Usability & Kualitas Rekomendasi",
  ogTone: "Riset Fashion-Tech look.u (LookU)",
  keywords: [
    "kuesioner riset looku",
    "evaluasi sus look.u",
    "riset fashion tech ai indonesia",
  ],
});

const kuesionerBreadcrumbSchema = buildBreadcrumbSchema([
  { name: "Beranda look.u", path: "/" },
  { name: "Kuesioner Riset SUS", path: "/kuesioner" },
]);

export default function KuesionerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(kuesionerBreadcrumbSchema) }}
      />
      {children}
    </>
  );
}
