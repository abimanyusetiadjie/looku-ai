/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion", "recharts"],
    outputFileTracingIncludes: {
      "/admin": ["./data/b2b-sales-analytics.json"],
      "/analytics": ["./data/b2b-sales-analytics.json"],
      "/api/b2b/analytics": ["./data/b2b-sales-analytics.json", "./data/rag-catalog.json"],
      "/api/b2b/predict": ["./data/b2b-sales-analytics.json", "./data/rag-catalog.json"],
      "/api/b2b/inventory": ["./data/b2b-sales-analytics.json", "./data/rag-catalog.json"],
      "/api/b2b/rag-report": ["./data/rag-evaluation-report.json", "./data/rag-ingest-report.json"],
      "/api/chat": ["./data/rag-catalog.json", "./data/rag-index.json"],
      "/api/catalog": ["./data/rag-catalog.json", "./data/rag-index.json"],
      "/api/studio/shuffle": ["./data/rag-catalog.json", "./data/rag-index.json"],
      "/api/admin/audit-csv": ["./data/rag-catalog.json", "./data/b2b-sales-analytics.json"],
    },
  },
  images: {
    formats: ["image/webp"],
    minimumCacheTTL: 2592000,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "m.media-amazon.com",
      },
      {
        protocol: "https",
        hostname: "images-na.ssl-images-amazon.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "assets.myntassets.com",
      },
      {
        protocol: "http",
        hostname: "assets.myntassets.com",
      },
      {
        protocol: "https",
        hostname: "cf.shopee.co.id",
      },
      {
        protocol: "https",
        hostname: "down-id.img.susercontent.com",
      },
      {
        protocol: "https",
        hostname: "down-bs-id.img.susercontent.com",
      },
      {
        protocol: "https",
        hostname: "images.tokopedia.net",
      },
      {
        protocol: "https",
        hostname: "drive.google.com",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "i.pinimg.com",
      },
      {
        protocol: "https",
        hostname: "*.pinimg.com",
      },
      {
        protocol: "https",
        hostname: "image.uniqlo.com",
      },
      {
        protocol: "https",
        hostname: "cottonink.co.id",
      },
      {
        protocol: "https",
        hostname: "lozy.id",
      },
      {
        protocol: "https",
        hostname: "buttonscarves.com",
      },
      {
        protocol: "https",
        hostname: "www.buttonscarves.com",
      },
      {
        protocol: "https",
        hostname: "kamiidea.com",
      },
      {
        protocol: "https",
        hostname: "static-id.zacdn.com",
      },
      {
        protocol: "https",
        hostname: "thenblank.com",
      },
      {
        protocol: "https",
        hostname: "erigostore.co.id",
      },
      {
        protocol: "https",
        hostname: "jiniso.id",
      },
      {
        protocol: "https",
        hostname: "shopatvelvet.com",
      },
    ],
  },
  async headers() {
    const immutableImageHeaders = [
      {
        key: "Cache-Control",
        value: "public, max-age=31536000, immutable",
      },
    ];
    const assetCacheHeaders = [
      {
        key: "Cache-Control",
        value: "public, max-age=2592000, stale-while-revalidate=31536000",
      },
    ];
    return [
      { source: "/catalog-id/:path*", headers: immutableImageHeaders },
      { source: "/looks/:path*", headers: immutableImageHeaders },
      { source: "/parts/:path*", headers: immutableImageHeaders },
      { source: "/products/:path*", headers: immutableImageHeaders },
      { source: "/hero-:path*", headers: assetCacheHeaders },
      { source: "/fallback-garment.svg", headers: assetCacheHeaders },
      { source: "/favicon.ico", headers: assetCacheHeaders },
      { source: "/icon.svg", headers: assetCacheHeaders },
      { source: "/icon-192.png", headers: assetCacheHeaders },
      { source: "/icon-512.png", headers: assetCacheHeaders },
      { source: "/apple-touch-icon.png", headers: assetCacheHeaders },
      {
        source: "/llms.txt",
        headers: [
          { key: "Content-Type", value: "text/plain; charset=utf-8" },
          { key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" },
        ],
      },
      {
        source: "/llms-full.txt",
        headers: [
          { key: "Content-Type", value: "text/plain; charset=utf-8" },
          { key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" },
        ],
      },
      {
        source: "/api/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        source: "/admin/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        ],
      },
      {
        source: "/mediapipe/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.looku.site" }],
        destination: "https://looku.site/:path*",
        permanent: true,
      },
      {
        source: "/lemari",
        destination: "/profile?tab=wardrobe",
        permanent: true,
      },
      {
        source: "/mobile",
        destination: "/",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
