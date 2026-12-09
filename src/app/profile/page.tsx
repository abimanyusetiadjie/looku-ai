import type { Metadata } from "next";
import ProfilePageClient from "@/components/ProfilePageClient";
import { buildBreadcrumbSchema, buildPageMetadata } from "@/lib/seo-config";

export const metadata: Metadata = buildPageMetadata({
  title: "Lemari & Koleksi Outfit Tersimpan",
  description:
    "Kelola setelan outfit dan padu padan 4-slot tersimpan dari Studio dan Look.u Stylist, bandingkan kombinasi, edit catatan, dan ekspor cadangan JSON di look.u.",
  path: "/profile",
  ogTitle: "Lemari & Koleksi Outfit Tersimpan",
  ogVibe: "Lemari Pribadi · 1.000 Produk Nyata",
  ogTone: "Koleksi Outfit look.u",
  keywords: [
    "lemari outfit tersimpan looku",
    "koleksi gaya pribadi",
    "perbandingan padu padan studio",
  ],
});

const profileBreadcrumbSchema = buildBreadcrumbSchema([
  { name: "Beranda look.u", path: "/" },
  { name: "Lemari Tersimpan", path: "/profile" },
]);

export default function ProfilePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(profileBreadcrumbSchema) }}
      />
      <ProfilePageClient />
    </>
  );
}
