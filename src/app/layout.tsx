import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Playfair_Display } from "next/font/google";
import "./globals.css";
import BottomNav from "@/components/BottomNav";
import ImageFallbackGuard from "@/components/ImageFallbackGuard";
import ChatbotLauncher from "@/components/ChatbotLauncher";
import {
  BRAND_DISPLAY,
  BRAND_NAME,
  SITE_URL,
  buildRootStructuredData,
} from "@/lib/seo-config";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  style: ["normal", "italic"],
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#FAF8F5",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: BRAND_DISPLAY,
  title: {
    default: "look.u (LookU) — Flat-Lay Mix & Match Studio, Personal Color Lab & Hybrid RAG 913 SKU",
    template: `%s | ${BRAND_DISPLAY}`,
  },
  description:
    "look.u (LookU) adalah AI Fashion Assistant & Flat-Lay Mix & Match Studio Indonesia berbasis 3-Stage Hybrid RAG (913 SKU packshot murni tanpa manusia dari 17 brand resmi Indonesia) dengan Kunci Slot, Acak Serasi AI, Personal Color kulit Nusantara, dan Vision Mix & Match.",
  manifest: "/manifest.webmanifest",
  authors: [{ name: "look.u (LookU) Atelier", url: SITE_URL }],
  creator: BRAND_DISPLAY,
  publisher: BRAND_DISPLAY,
  category: "fashion",
  alternates: {
    canonical: SITE_URL,
    languages: {
      "id-ID": SITE_URL,
      "x-default": SITE_URL,
    },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: ["/favicon.ico"],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  verification: {
    google: "google5df4851d5f05a8bc",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: BRAND_NAME,
  },
  keywords: [
    "looku",
    "look.u",
    "LookU",
    "looku.site",
    "looku ai",
    "look.u AI",
    "LookU Indonesia",
    "Personal Stylist AI Indonesia",
    "AI Fashion Assistant Indonesia",
    "Hybrid RAG Fashion E-Commerce",
    "Mix and Match Studio Indonesia",
    "Personal Color Analysis Indonesia",
    "Mix and Match Outfit AI",
    "Rekomendasi Outfit Kuliah Hijab",
    "Rekomendasi Outfit Kerja Pria",
    "Modest Fashion Indonesia",
  ],
  openGraph: {
    title: "look.u (LookU) — Flat-Lay Mix & Match Studio & Hybrid RAG 913 SKU",
    description:
      "Asisten styling fashion AI percakapan multi-turn & Studio Flat-Lay 4-Slot berbasis Hybrid RAG 913 SKU packshot tanpa manusia dari 17 brand resmi Indonesia, Vision Mix & Match, dan Personal Color Nusantara di looku.site.",
    url: SITE_URL,
    siteName: BRAND_DISPLAY,
    images: [
      {
        url: "/api/og",
        width: 1200,
        height: 630,
        alt: "look.u (LookU) — Flat-Lay Mix & Match Studio & Hybrid RAG 913 SKU",
      },
    ],
    type: "website",
    locale: "id_ID",
  },
  twitter: {
    card: "summary_large_image",
    title: "look.u (LookU) — Flat-Lay Studio & Hybrid RAG 913 SKU",
    description:
      "Racik OOTD dari 913 SKU packshot murni 17 brand resmi Indonesia dengan Acak Serasi AI, cek Personal Color kulit Nusantara, dan export Kartu OOTD PNG di looku.site.",
    images: ["/api/og"],
  },
  other: {
    "geo.region": "ID",
    "geo.placename": "Indonesia",
    "geo.position": "-6.2088;106.8456",
    ICBM: "-6.2088, 106.8456",
    "content-language": "id-ID",
  },
};

const rootStructuredData = buildRootStructuredData();

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${jakarta.variable} ${playfair.variable} scroll-smooth`}>
      <head>
        <link rel="manifest" href="/manifest.webmanifest" />
        <link
          rel="alternate"
          type="text/plain"
          title="look.u (LookU) LLMs & AI Search Context"
          href={`${SITE_URL}/llms.txt`}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(rootStructuredData) }}
        />
      </head>
      <body className="font-sans antialiased bg-[#FAF8F5] text-[#181A18]">
        <ImageFallbackGuard />
        {children}
        {/* Click-to-Load AI Stylist Chatbot Launcher */}
        <BottomNav />
        <ChatbotLauncher />
      </body>
    </html>
  );
}
