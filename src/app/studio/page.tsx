import type { Metadata } from "next";
import StudioPageClient from "@/components/StudioPageClient";
import {
  SITE_URL,
  buildBreadcrumbSchema,
  buildPageMetadata,
} from "@/lib/seo-config";

export const metadata: Metadata = buildPageMetadata({
  title: "Studio Bundling Flat-Lay 4-Slot & B2B Bundle Intelligence",
  description:
    "Racik paket bundling 4-slot dari 1.000 SKU produk fashion terkurasi (atasan, bawahan, outer & knitwear, sepatu, tas) bersumber McAuley-Lab/Amazon-Reviews-2023 (UCSD) di Studio look.u. Kunci slot favorit, klik Acak Serasi AI, cek B2B Bundle Intelligence (K-Means & High-Demand ML), lalu export kartu PNG.",
  path: "/studio",
  ogTitle: "Studio Bundling Flat-Lay 4-Slot & B2B Bundle Intelligence",
  ogVibe: "1.000 SKU UCSD Amazon 2023 · Kunci Slot · Acak Serasi AI",
  ogTone: "B2B Bundle Intelligence · K-Means & High-Demand ML",
  keywords: [
    "studio bundling fashion b2b",
    "look.u studio",
    "flat-lay bundling 4 slot",
    "mix and match outfit ai",
    "acak serasi ai hybrid rag",
    "b2b bundle intelligence k-means",
  ],
});

const studioHowToSchema = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  name: "Cara Merakit Paket Bundling 4-Slot di look.u (LookU) Studio",
  description:
    "Panduan langkah demi langkah meracik paket bundling Flat-Lay 4 slot dari 1.000 SKU terkurasi McAuley-Lab/Amazon-Reviews-2023 (UCSD), mengunci item favorit, klik Acak Serasi AI, memeriksa B2B Bundle Intelligence, dan mengekspor kartu katalog PNG di looku.site.",
  inLanguage: "id-ID",
  totalTime: "PT2M",
  step: [
    {
      "@type": "HowToStep",
      position: 1,
      name: "Pilih Mode Kategori & Acara",
      text: "Buka Studio di looku.site/studio dan pilih mode katalog (Wanita atau Pria) serta acara dan batas budget Rupiah.",
    },
    {
      "@type": "HowToStep",
      position: 2,
      name: "Kunci Slot & Klik Acak Serasi AI",
      text: "Pilih Atasan, Bawahan, Outer & Knitwear, atau Sepatu dari 1.000 SKU nyata McAuley-Lab/Amazon-Reviews-2023 (UCSD), kunci item favorit, lalu klik Acak Serasi AI agar Hybrid RAG melengkapi sisa slot secara serasi.",
    },
    {
      "@type": "HowToStep",
      position: 3,
      name: "Periksa Panel B2B Bundle Intelligence",
      text: "Evaluasi Total Nilai Paket (USD), Rata-Rata Rating, Peluang High-Demand ML, komposisi klaster K-Means, serta deteksi otomatis Quality-Risk sebelum bundling dirilis.",
    },
    {
      "@type": "HowToStep",
      position: 4,
      name: "Simulasikan di /analytics, Simpan Shortlist, atau Export PNG",
      text: "Klik Simulasikan di /analytics untuk menguji proyeksi stok & diskon, simpan ke Shortlist Bundling B2B (/profile), atau unduh kartu katalog PNG.",
    },
  ],
};

const studioBreadcrumbSchema = buildBreadcrumbSchema([
  { name: "Beranda look.u", path: "/" },
  { name: "Atelier Studio AI", path: "/studio" },
]);

export default function StudioPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(studioHowToSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(studioBreadcrumbSchema) }}
      />
      <StudioPageClient />
    </>
  );
}
