import type { Metadata } from "next";
import ProfilePageClient from "@/components/ProfilePageClient";
import { buildBreadcrumbSchema, buildPageMetadata } from "@/lib/seo-config";

export const metadata: Metadata = buildPageMetadata({
  title: "Koleksi Outfit & Shortlist Tersimpan",
  description:
    "Kelola koleksi outfit dan paket padu padan 4-slot tersimpan dari Studio dan AI Fashion Assistant, bandingkan kombinasi, edit catatan, dan ekspor cadangan JSON di look.u.",
  path: "/profile",
  ogTitle: "Koleksi Outfit & Shortlist Tersimpan",
  ogVibe: "Workspace Koleksi Tersimpan · 1.000 SKU UCSD Amazon 2023",
  ogTone: "Koleksi Outfit look.u",
  keywords: [
    "koleksi outfit tersimpan looku",
    "shortlist fashion ai",
    "perbandingan padu padan studio",
  ],
});

const profileBreadcrumbSchema = buildBreadcrumbSchema([
  { name: "Beranda look.u", path: "/" },
  { name: "Shortlist & Bundling", path: "/profile" },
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
