import type { Metadata } from "next";
import StudioPageClient from "@/components/StudioPageClient";
import {
  SITE_URL,
  buildBreadcrumbSchema,
  buildPageMetadata,
} from "@/lib/seo-config";

export const metadata: Metadata = buildPageMetadata({
  title: "Flat-Lay Mix & Match Studio 4-Slot, Personal Color Lab & Export OOTD",
  description:
    "Racik padu padan 913 SKU packshot murni tanpa manusia (atasan, bawahan, hijab/outer, sepatu & tas) dari 17 brand resmi Indonesia di Studio look.u (LookU). Kunci slot favorit, klik Acak Serasi AI (Hybrid RAG), uji Personal Color 5 rona kulit Nusantara, lalu export Kartu OOTD PNG.",
  path: "/studio",
  ogTitle: "Flat-Lay Mix & Match Studio & Personal Color Lab",
  ogVibe: "913 SKU Packshot 0-Model · Kunci Slot · Acak Serasi AI",
  ogTone: "Personal Color Fit Check Kulit Nusantara",
  keywords: [
    "studio ootd ai looku",
    "look.u studio",
    "personal color draping lab indonesia",
    "mix and match outfit ai",
    "acak serasi ai hybrid rag",
    "paduan warna kulit sawo matang",
  ],
});

const studioHowToSchema = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  name: "Cara Mix & Match Outfit dan Cek Personal Color di look.u (LookU) Studio",
  description:
    "Panduan langkah demi langkah meracik padu padan Flat-Lay 4 slot dari 913 SKU packshot murni 17 brand resmi Indonesia, mengunci item favorit, klik Acak Serasi AI, mencocokkan Personal Color kulit Nusantara, dan mengekspor Kartu OOTD PNG di looku.site.",
  inLanguage: "id-ID",
  totalTime: "PT2M",
  step: [
    {
      "@type": "HowToStep",
      position: 1,
      name: "Pilih Mode Gaya & Acara",
      text: "Buka Studio Mix di looku.site/studio dan pilih mode busana (Hijab Modest, Wanita, atau Pria) serta acara dan batas budget Rupiah.",
    },
    {
      "@type": "HowToStep",
      position: 2,
      name: "Kunci Slot & Klik Acak Serasi AI",
      text: "Pilih Atasan, Bawahan, Outer/Hijab, atau Sepatu dari 913 SKU packshot tanpa manusia 17 brand resmi Indonesia, kunci item favorit, lalu klik Acak Serasi AI agar Hybrid RAG melengkapi sisa slot secara serasi dan hemat budget.",
    },
    {
      "@type": "HowToStep",
      position: 3,
      name: "Uji Personal Color Fit Check (5 Rona Nusantara)",
      text: "Bandingkan kecocokan palet warna setelanmu dengan 5 rona kulit Nusantara (Putih Gading, Kuning Langsat, Sawo Matang, Eksotis Tropis, Deep Bronze) secara langsung.",
    },
    {
      "@type": "HowToStep",
      position: 4,
      name: "Export Kartu OOTD PNG atau Simpan ke Lemari",
      text: "Unduh kartu lookbook OOTD beresolusi tinggi (PNG), simpan ke Lemari Digital, atau buka tautan belanja Toko Resmi & Shopee Indonesia.",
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
