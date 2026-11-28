import { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "look.u (LookU) — Flat-Lay Mix & Match Studio, Personal Color Lab & Hybrid RAG 913 SKU",
    short_name: "look.u",
    description:
      "Platform Flat-Lay Mix & Match Studio 4-Slot, Personal Color 5 rona kulit Nusantara, dan AI Fashion Stylist berbasis 3-Stage Hybrid RAG di atas 913 SKU packshot murni tanpa manusia dari 17 brand resmi Indonesia.",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF8F5",
    theme_color: "#FAF8F5",
    orientation: "portrait",
    lang: "id-ID",
    categories: ["lifestyle", "shopping", "productivity"],
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
    shortcuts: [
      {
        name: "Studio OOTD AI",
        url: "/studio",
        description: "Buka Atelier Studio Racik OOTD AI & Color Lab",
      },
      {
        name: "Kurasi Lookbook",
        url: "/lookbook",
        description: "Jelajahi inspirasi setelan tropis ramah hijab & kasual",
      },
      {
        name: "Profil & Lemari",
        url: "/profile",
        description: "Akses lemari kapsul digital dan jadwal OOTD 7-hari",
      },
    ],
  };
}
