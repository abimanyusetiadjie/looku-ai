import type { Metadata } from "next";
import StudioPageClient from "@/components/StudioPageClient";
import {
  SITE_URL,
  buildBreadcrumbSchema,
  buildPageMetadata,
} from "@/lib/seo-config";

export const metadata: Metadata = buildPageMetadata({
  title: "Atelier Mix & Match Studio, Color Lab & Virtual Try-On",
  description:
    "Racik padu padan atasan, bawahan, outer/hijab, dan alas kaki di Atelier Studio look.u (LookU). Uji Personal Color 5 spektrum kulit Nusantara di Color Draping Lab dan coba outfit secara virtual lewat AI Try-On.",
  path: "/studio",
  ogTitle: "Atelier Mix & Match Studio & Color Lab",
  ogVibe: "Visual Mix & Match + Virtual Try-On AI",
  ogTone: "Color Draping Lab Kulit Nusantara",
  keywords: [
    "studio ootd ai looku",
    "look.u studio",
    "personal color draping lab indonesia",
    "virtual try on baju online gratis",
    "mix and match outfit ai",
    "paduan warna kulit sawo matang",
  ],
});

const studioHowToSchema = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  name: "Cara Mix & Match Outfit dan Virtual Try-On di look.u (LookU) Studio",
  description:
    "Panduan langkah demi langkah meracik padu padan pakaian, mencocokkan Personal Color kulit Nusantara, dan mencoba setelan lewat AI Virtual Try-On di looku.site.",
  inLanguage: "id-ID",
  totalTime: "PT2M",
  step: [
    {
      "@type": "HowToStep",
      position: 1,
      name: "Pilih Mode Gaya & Siluet",
      text: "Buka Atelier Studio di looku.site/studio dan pilih mode busana (Hijab Modest, Wanita, atau Pria) serta vibe yang diinginkan.",
    },
    {
      "@type": "HowToStep",
      position: 2,
      name: "Kunci & Padukan Item Pakaian",
      text: "Acak atau pilih Atasan, Bawahan, Outer/Hijab, dan Sepatu dari katalog lokal & resmi hingga menemukan kombinasi harmonis.",
    },
    {
      "@type": "HowToStep",
      position: 3,
      name: "Uji Personal Color di Color Draping Lab",
      text: "Bandingkan kecocokan warna busana dengan spektrum warna kulit Nusantara (Putih Gading, Kuning Langsat, Sawo Matang, Eksotis, Deep Bronze).",
    },
    {
      "@type": "HowToStep",
      position: 4,
      name: "Coba Setelan lewat AI Virtual Try-On",
      text: "Unggah foto untuk melihat visualisasi setelan secara virtual, lalu simpan ke Lemari Digital atau buka tautan belanja Shopee.",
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
