import { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "look.u (LookU) — Personal Stylist AI & Tropical OOTD Studio",
    short_name: "look.u",
    description:
      "Personal Stylist AI Indonesia untuk kurasi OOTD adem di cuaca tropis 33°C, analisis personal color kulit Nusantara, ramah hijab, dan Virtual Try-On AI.",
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
