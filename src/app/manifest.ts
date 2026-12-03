import { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "look.u (LookU) — B2B Fashion Intelligence, Mix & Match Studio & Hybrid RAG 1.000 SKU",
    short_name: "look.u",
    description:
      "Platform B2B E-Commerce Fashion Intelligence, Mix & Match Studio 4-Slot, Dashboard Prediksi Permintaan ML tanpa target leakage, Evaluasi SUS, dan 3-Stage Hybrid RAG di atas 1.000 SKU terkurasi (McAuley-Lab/Amazon-Reviews-2023 UCSD).",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF9F7",
    theme_color: "#FAF9F7",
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
        name: "Studio Bundling",
        url: "/studio",
        description: "Buka Studio Bundling Flat-Lay 4-Slot & B2B Bundle Intelligence",
      },
      {
        name: "Katalog 1.000 SKU",
        url: "/lookbook",
        description: "Jelajahi 1.000 SKU packshot murni dengan filter klaster K-Means",
      },
      {
        name: "Shortlist B2B",
        url: "/profile",
        description: "Akses paket bundling tersimpan dan catatan merchandising",
      },
    ],
  };
}
