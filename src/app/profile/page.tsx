import type { Metadata } from "next";
import ProfilePageClient from "@/components/ProfilePageClient";
import { buildBreadcrumbSchema, buildPageMetadata } from "@/lib/seo-config";

export const metadata: Metadata = buildPageMetadata({
  title: "Shortlist & Koleksi Bundling B2B",
  description:
    "Kelola shortlist paket bundling 4-slot tersimpan dari Studio dan AI Fashion Assistant, bandingkan kombinasi, edit catatan merchandising, dan ekspor cadangan JSON di look.u.",
  path: "/profile",
  ogTitle: "Shortlist & Koleksi Bundling B2B",
  ogVibe: "Workspace Koleksi Tersimpan · 1.000 SKU UCSD Amazon 2023",
  ogTone: "B2B Merchandising Shortlist look.u",
  keywords: [
    "shortlist bundling fashion b2b",
    "koleksi outfit tersimpan looku",
    "perbandingan paket bundling studio",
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
