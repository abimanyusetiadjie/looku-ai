import type { Metadata } from "next";
import ProfilePageClient from "@/components/ProfilePageClient";
import { buildBreadcrumbSchema, buildPageMetadata } from "@/lib/seo-config";

export const metadata: Metadata = buildPageMetadata({
  title: "Profil & Lemari Digital",
  description:
    "Kelola koleksi outfit favorit dari AI Fashion Assistant, kanvas Mix & Match, indeks fleksibilitas lemari, dan perencana kalender OOTD 7-hari di look.u (LookU).",
  path: "/profile",
  ogTitle: "Lemari Digital & Kalender OOTD",
  ogVibe: "Mix & Match Canvas + Lemari Kapsul AI",
  ogTone: "Profil Gaya Pribadi look.u",
  keywords: [
    "lemari kapsul digital looku",
    "capsule wardrobe indonesia",
    "perencana ootd 7 hari",
    "mix and match lemari baju",
  ],
});

const profileBreadcrumbSchema = buildBreadcrumbSchema([
  { name: "Beranda look.u", path: "/" },
  { name: "Profil & Lemari Kapsul", path: "/profile" },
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
