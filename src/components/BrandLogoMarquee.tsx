"use client";

import React from "react";
import Link from "next/link";

interface BrandSpec {
  name: string;
  queryBrand: string;
  tagline: string;
  bgTint: string;
  borderTint: string;
  iconBg: string;
  renderMark: () => React.ReactNode;
}

const BRAND_MARQUEE_ITEMS: BrandSpec[] = [
  {
    name: "Amazon Essentials",
    queryBrand: "Amazon Essentials",
    tagline: "Daily Basics",
    bgTint: "bg-[#FFF8EB]",
    borderTint: "border-[#FF9900]/25",
    iconBg: "bg-[#141D2F]",
    renderMark: () => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
        <text
          x="12"
          y="13.5"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="10.5"
          fontWeight="700"
          fontFamily="system-ui, sans-serif"
        >
          a
        </text>
        <path
          d="M6.5 16.2c3.1 2.1 7.8 2.1 11 0"
          stroke="#FF9900"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M15.8 14.9l1.9 1.1-.8 2"
          stroke="#FF9900"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    name: "Skechers",
    queryBrand: "Skechers",
    tagline: "Comfort Footwear",
    bgTint: "bg-[#EFF6FF]",
    borderTint: "border-[#00529B]/20",
    iconBg: "bg-[#00529B]",
    renderMark: () => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
        <path
          d="M15.5 7.5c-2.2-1-5.4-.7-6.3 1.1-.9 1.7 1.7 2.6 4.1 3.3 2.5.7 4 1.6 3.2 3.5-.9 2-4.3 2.4-7.1 1.2"
          stroke="#FFFFFF"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <circle cx="17.5" cy="7.5" r="1.4" fill="#38BDF8" />
      </svg>
    ),
  },
  {
    name: "adidas",
    queryBrand: "adidas",
    tagline: "Sportwear",
    bgTint: "bg-[#EEF4FF]",
    borderTint: "border-[#1D4ED8]/20",
    iconBg: "bg-[#0F172A]",
    renderMark: () => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
        <path d="M5.5 17.5L8.2 13l2.2 4.5H5.5z" fill="#60A5FA" />
        <path d="M10.2 17.5L13.5 10l2.2 7.5h-5.5z" fill="#93C5FD" />
        <path d="M15.2 17.5L19 7l2 10.5h-5.8z" fill="#FFFFFF" />
      </svg>
    ),
  },
  {
    name: "Levi's",
    queryBrand: "Levi's",
    tagline: "Original Denim",
    bgTint: "bg-[#FEF2F2]",
    borderTint: "border-[#C41230]/20",
    iconBg: "bg-[#C41230]",
    renderMark: () => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
        <path
          d="M4.5 8h15l-1.5 7.5c-2.4-.9-4.1-.9-6 .4-1.9-1.3-3.6-1.3-6-.4L4.5 8z"
          fill="#FFFFFF"
        />
        <text
          x="12"
          y="13.2"
          textAnchor="middle"
          fill="#C41230"
          fontSize="5.4"
          fontWeight="800"
          fontFamily="system-ui, sans-serif"
        >
          LEVI&apos;S
        </text>
      </svg>
    ),
  },
  {
    name: "New Balance",
    queryBrand: "New Balance",
    tagline: "Retro Runner",
    bgTint: "bg-[#FFF1F2]",
    borderTint: "border-[#CF0A2C]/20",
    iconBg: "bg-[#CF0A2C]",
    renderMark: () => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
        <path
          d="M5 10.5h4.5M4 13.5h5.5M5.5 16.5h4"
          stroke="#FFFFFF"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <text
          x="14.5"
          y="15.5"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="8.5"
          fontWeight="800"
          fontFamily="system-ui, sans-serif"
        >
          NB
        </text>
      </svg>
    ),
  },
  {
    name: "Columbia",
    queryBrand: "Columbia",
    tagline: "Outdoor Gear",
    bgTint: "bg-[#ECFEFF]",
    borderTint: "border-[#0284C7]/20",
    iconBg: "bg-[#0077C8]",
    renderMark: () => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
        <rect x="6.5" y="6.5" width="4.4" height="4.4" rx="0.8" fill="#FFFFFF" />
        <rect x="13.1" y="6.5" width="4.4" height="4.4" rx="0.8" fill="#7DD3FC" />
        <rect x="6.5" y="13.1" width="4.4" height="4.4" rx="0.8" fill="#7DD3FC" />
        <rect x="13.1" y="13.1" width="4.4" height="4.4" rx="0.8" fill="#FFFFFF" />
      </svg>
    ),
  },
  {
    name: "PUMA",
    queryBrand: "PUMA",
    tagline: "Street Athletic",
    bgTint: "bg-[#FFF1F2]",
    borderTint: "border-[#E31837]/20",
    iconBg: "bg-[#E31837]",
    renderMark: () => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
        <path
          d="M5.5 15.8c2.6-3.8 6.4-6.1 11.4-6.9.8-.1 1.6.3 1.8.8-1.5.8-2.6 1.8-3.3 3.4-.9 2-3.8 2.6-6.2 1.8l-2.3 1.7-1.4-.8z"
          fill="#FFFFFF"
        />
      </svg>
    ),
  },
  {
    name: "ASICS",
    queryBrand: "ASICS",
    tagline: "Performance",
    bgTint: "bg-[#EFF6FF]",
    borderTint: "border-[#0033A0]/20",
    iconBg: "bg-[#0033A0]",
    renderMark: () => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
        <path
          d="M15.8 9.2c-2.6-2-6.6-1-7.8 2.1-1.1 2.7.9 5.5 4 5.5 2.4 0 4.3-1.4 4.8-3.8h-4.2"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="16.5" cy="14" r="1.4" fill="#38BDF8" />
      </svg>
    ),
  },
  {
    name: "Clarks",
    queryBrand: "Clarks",
    tagline: "Heritage Craft",
    bgTint: "bg-[#ECFDF5]",
    borderTint: "border-[#006B47]/20",
    iconBg: "bg-[#006B47]",
    renderMark: () => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
        <path
          d="M15.8 8.3A5.3 5.3 0 1 0 16 15.6"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="15.5" cy="12" r="1.5" fill="#FCD34D" />
      </svg>
    ),
  },
  {
    name: "Reebok",
    queryBrand: "Reebok",
    tagline: "Classic Studio",
    bgTint: "bg-[#FEF2F2]",
    borderTint: "border-[#D71920]/20",
    iconBg: "bg-[#00205B]",
    renderMark: () => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
        <path d="M12 5.5L17.5 16h-3.2L12 11.4 9.7 16H6.5L12 5.5z" fill="#FFFFFF" />
        <path d="M7.5 17.6h9l-4.5-3.4-4.5 3.4z" fill="#EF4444" />
      </svg>
    ),
  },
  {
    name: "Wrangler",
    queryBrand: "Wrangler",
    tagline: "Western Denim",
    bgTint: "bg-[#FFFBEB]",
    borderTint: "border-[#B45309]/25",
    iconBg: "bg-[#B45309]",
    renderMark: () => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
        <path
          d="M5.5 8.5l2.8 7 3.7-5.5 3.7 5.5 2.8-7"
          stroke="#FFFFFF"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    name: "Lee",
    queryBrand: "Lee",
    tagline: "Modern Chino",
    bgTint: "bg-[#EEF2FF]",
    borderTint: "border-[#1E40AF]/20",
    iconBg: "bg-[#1E40AF]",
    renderMark: () => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
        <path
          d="M8.5 7v9.5H16"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="15.5" cy="9" r="1.5" fill="#FBBF24" />
      </svg>
    ),
  },
  {
    name: "Under Armour",
    queryBrand: "Under Armour",
    tagline: "Activewear",
    bgTint: "bg-[#F1F5F9]",
    borderTint: "border-[#334155]/20",
    iconBg: "bg-[#1E293B]",
    renderMark: () => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
        <path
          d="M7 7.5v3.8c0 2.5 2.2 4.2 5 4.2s5-1.7 5-4.2V7.5"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M7 16.5v-3.2c0-2.5 2.2-4.2 5-4.2s5 1.7 5 4.2v3.2"
          stroke="#38BDF8"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    name: "PRETTYGARDEN",
    queryBrand: "PRETTYGARDEN",
    tagline: "Chic Womenswear",
    bgTint: "bg-[#FDF2F8]",
    borderTint: "border-[#BE185D]/20",
    iconBg: "bg-[#BE185D]",
    renderMark: () => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
        <circle cx="12" cy="8.2" r="2.2" fill="#FBCFE8" />
        <circle cx="12" cy="15.8" r="2.2" fill="#FBCFE8" />
        <circle cx="8.2" cy="12" r="2.2" fill="#FFFFFF" />
        <circle cx="15.8" cy="12" r="2.2" fill="#FFFFFF" />
        <circle cx="12" cy="12" r="1.4" fill="#F59E0B" />
      </svg>
    ),
  },
];

export default function BrandLogoMarquee() {
  return (
    <section
      aria-label="Merek resmi pilihan dalam katalog Amazon Fashion"
      className="relative w-full bg-gradient-to-r from-[#F4F7FC] via-[#FAF7F2] to-[#F4F7FC] border-y border-[#141D2F]/[0.08] py-3.5 overflow-hidden select-none"
    >
      {/* Soft edge fade masks so colorful brand badges glide cleanly in and out */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-14 sm:w-24 bg-gradient-to-r from-[#F4F7FC] to-transparent z-10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-14 sm:w-24 bg-gradient-to-l from-[#F4F7FC] to-transparent z-10"
      />

      <div className="animate-looku-marquee items-center">
        {[0, 1].map((dup) => (
          <div key={dup} className="flex items-center gap-3.5 pr-3.5 shrink-0">
            {BRAND_MARQUEE_ITEMS.map((brand) => (
              <Link
                key={`${dup}-${brand.name}`}
                href={`/lookbook?brand=${encodeURIComponent(brand.queryBrand)}`}
                title={`Jelajahi koleksi resmi ${brand.name} di Katalog Amazon`}
                className={`group inline-flex items-center gap-2.5 pl-1.5 pr-3.5 py-1.5 rounded-full ${brand.bgTint} border ${brand.borderTint} shadow-[0_2px_8px_rgba(20,29,47,0.04)] hover:shadow-[0_6px_18px_rgba(20,29,47,0.12)] hover:-translate-y-0.5 transition-all duration-200`}
              >
                <span
                  className={`w-7 h-7 rounded-full ${brand.iconBg} flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform`}
                >
                  {brand.renderMark()}
                </span>
                <span className="flex flex-col leading-none">
                  <span className="text-[12px] font-semibold tracking-tight text-[#141D2F] whitespace-nowrap">
                    {brand.name}
                  </span>
                  <span className="text-[9.5px] font-medium text-[#64748B] whitespace-nowrap mt-0.5">
                    {brand.tagline}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
