import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import BottomNav from "@/components/BottomNav";
import ImageFallbackGuard from "@/components/ImageFallbackGuard";
import {
  BRAND_DISPLAY,
  BRAND_NAME,
  SITE_URL,
  buildRootStructuredData,
} from "@/lib/seo-config";

const dmSans = localFont({
  src: [
    {
      path: "./fonts/DMSans-Variable.woff2",
      weight: "300 700",
      style: "normal",
    },
    {
      path: "./fonts/DMSans-Italic-Variable.woff2",
      weight: "300 600",
      style: "italic",
    },
  ],
  variable: "--font-dm-sans",
  display: "swap",
});

const plusJakarta = localFont({
  src: "./fonts/PlusJakartaSans-Variable.woff2",
  variable: "--font-jakarta",
  weight: "400 700",
  style: "normal",
  display: "swap",
});

const playfair = localFont({
  src: [
    {
      path: "./fonts/PlayfairDisplay-Variable.woff2",
      weight: "400 700",
      style: "normal",
    },
    {
      path: "./fonts/PlayfairDisplay-Italic-Variable.woff2",
      weight: "400 700",
      style: "italic",
    },
  ],
  variable: "--font-playfair",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "./fonts/JetBrainsMono-Variable.woff2",
  variable: "--font-jetbrains-mono",
  weight: "400 600",
  style: "normal",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#FAF9F7",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: BRAND_DISPLAY,
  title: {
    default: "look.u (LookU) — Platform E-Commerce Fashion Intelligence, AI Studio & Hybrid RAG 1.000 SKU",
    template: `%s | ${BRAND_DISPLAY}`,
  },
  description:
    "look.u (LookU) adalah platform E-Commerce Fashion Intelligence & AI Fashion Studio berbasis dataset resmi McAuley-Lab/Amazon-Reviews-2023 (1.000 SKU terkurasi dari 8.156 SKU bersih) dengan Prediksi ML, 3-Stage Hybrid RAG RRF, dan UI/UX Terapan.",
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
    "E-Commerce Fashion Intelligence Indonesia",
    "Prediksi Permintaan Machine Learning Fashion",
    "Studio Bundling Flat-Lay 4-Slot",
    "Katalog 1000 SKU Amazon Reviews 2023",
    "KLM-GOMS & W3C WCAG 2.1 UX Audit",
    "K-Means Segmentasi Portofolio Produk",
  ],
  openGraph: {
    title: "look.u (LookU) — Platform E-Commerce Fashion Intelligence & Hybrid RAG 1.000 SKU",
    description:
      "Platform E-Commerce Fashion Intelligence berbasis McAuley-Lab/Amazon-Reviews-2023 (UCSD): Prediksi ML & Analisis Stok Barang, Studio Flat-Lay 4-Slot, 3-Stage Hybrid RAG 0% Halusinasi, dan UI/UX Terapan di looku.site.",
    url: SITE_URL,
    siteName: BRAND_DISPLAY,
    images: [
      {
        url: "/api/og",
        width: 1200,
        height: 630,
        alt: "look.u (LookU) — Platform E-Commerce Fashion Intelligence & Hybrid RAG 1.000 SKU",
      },
    ],
    type: "website",
    locale: "id_ID",
  },
  twitter: {
    card: "summary_large_image",
    title: "look.u (LookU) — Platform E-Commerce Fashion Intelligence & Hybrid RAG 1.000 SKU",
    description:
      "Prediksi Permintaan & Stok ML (UCSD Amazon 2023), Studio Flat-Lay 1.000 SKU, UI/UX Terapan, dan Hybrid RAG 0% Halusinasi di looku.site.",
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
    <html
      lang="id"
      className={`${dmSans.variable} ${plusJakarta.variable} ${playfair.variable} ${jetbrainsMono.variable} scroll-smooth`}
      style={
        {
          "--font-dm-sans": dmSans.style.fontFamily,
          "--font-inter": dmSans.style.fontFamily,
          "--font-jakarta": plusJakarta.style.fontFamily,
          "--font-playfair": playfair.style.fontFamily,
          "--font-jetbrains-mono": jetbrainsMono.style.fontFamily,
        } as React.CSSProperties
      }
    >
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
      <body className="font-sans antialiased bg-[#FFFFFF] text-[#111111]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#141414] focus:text-white focus:text-xs focus:font-semibold focus:shadow-lg print:hidden"
        >
          Lewati ke Konten Utama
        </a>
        <ImageFallbackGuard />
        <div id="main-content" tabIndex={-1} className="outline-none">
          {children}
        </div>
        <BottomNav />
      </body>
    </html>
  );
}
