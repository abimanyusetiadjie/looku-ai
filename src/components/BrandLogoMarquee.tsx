"use client";

import React from "react";
import Link from "next/link";

interface RealBrandSpec {
  name: string;
  queryBrand: string;
  logoSrc: string;
  tagline: string;
  pillBg: string;
  pillBorder: string;
  accentDot: string;
  logoClass: string;
  trailingLabel?: string;
}

const REAL_BRAND_MARQUEE_ITEMS: RealBrandSpec[] = [
  {
    name: "Amazon Essentials",
    queryBrand: "Amazon Essentials",
    logoSrc: "/brands/amazon.svg",
    tagline: "Essentials",
    pillBg: "bg-[#FFF8EB]",
    pillBorder: "border-[#FF9900]/30",
    accentDot: "bg-[#FF9900]",
    logoClass: "h-[18px] w-auto max-w-[70px] mt-0.5",
    trailingLabel: "Essentials",
  },
  {
    name: "adidas",
    queryBrand: "adidas",
    logoSrc: "/brands/adidas.svg",
    tagline: "Sportwear",
    pillBg: "bg-[#EFF5FF]",
    pillBorder: "border-[#2563EB]/20",
    accentDot: "bg-[#2563EB]",
    logoClass: "h-[22px] w-auto max-w-[54px]",
  },
  {
    name: "Skechers",
    queryBrand: "Skechers",
    logoSrc: "/brands/skechers.svg",
    tagline: "Comfort",
    pillBg: "bg-[#EEF6FF]",
    pillBorder: "border-[#00529B]/25",
    accentDot: "bg-[#00529B]",
    logoClass: "h-[17px] w-auto max-w-[92px]",
  },
  {
    name: "Levi's",
    queryBrand: "Levi's",
    logoSrc: "/brands/levis.svg",
    tagline: "Denim",
    pillBg: "bg-[#FFF1F2]",
    pillBorder: "border-[#C41230]/25",
    accentDot: "bg-[#C41230]",
    logoClass: "h-[21px] w-auto max-w-[64px]",
  },
  {
    name: "New Balance",
    queryBrand: "New Balance",
    logoSrc: "/brands/newbalance.svg",
    tagline: "Runners",
    pillBg: "bg-[#FFF1F2]",
    pillBorder: "border-[#E21836]/25",
    accentDot: "bg-[#E21836]",
    logoClass: "h-[22px] w-auto max-w-[68px]",
  },
  {
    name: "Columbia",
    queryBrand: "Columbia",
    logoSrc: "/brands/columbia.svg",
    tagline: "Outdoor",
    pillBg: "bg-[#ECF8FF]",
    pillBorder: "border-[#1987C7]/25",
    accentDot: "bg-[#1987C7]",
    logoClass: "h-[16px] w-auto max-w-[96px]",
  },
  {
    name: "PUMA",
    queryBrand: "PUMA",
    logoSrc: "/brands/puma.svg",
    tagline: "Athletic",
    pillBg: "bg-[#FFF1F3]",
    pillBorder: "border-[#E31837]/25",
    accentDot: "bg-[#E31837]",
    logoClass: "h-[20px] w-auto max-w-[26px]",
    trailingLabel: "PUMA",
  },
  {
    name: "ASICS",
    queryBrand: "ASICS",
    logoSrc: "/brands/asics.svg",
    tagline: "Running",
    pillBg: "bg-[#EEF2FF]",
    pillBorder: "border-[#000066]/20",
    accentDot: "bg-[#1E40AF]",
    logoClass: "h-[18px] w-auto max-w-[78px]",
  },
  {
    name: "Crocs",
    queryBrand: "Crocs",
    logoSrc: "/brands/crocs.svg",
    tagline: "Casual",
    pillBg: "bg-[#F4FCE8]",
    pillBorder: "border-[#75B709]/30",
    accentDot: "bg-[#75B709]",
    logoClass: "h-[16px] w-auto max-w-[76px]",
  },
  {
    name: "Clarks",
    queryBrand: "Clarks",
    logoSrc: "/brands/clarks.svg",
    tagline: "Heritage",
    pillBg: "bg-[#ECFDF5]",
    pillBorder: "border-[#047857]/20",
    accentDot: "bg-[#047857]",
    logoClass: "h-[17px] w-auto max-w-[78px]",
  },
  {
    name: "Reebok",
    queryBrand: "Reebok",
    logoSrc: "/brands/reebok.svg",
    tagline: "Classic",
    pillBg: "bg-[#FEF2F2]",
    pillBorder: "border-[#DC2626]/20",
    accentDot: "bg-[#DC2626]",
    logoClass: "h-[20px] w-auto max-w-[74px]",
  },
  {
    name: "Wrangler",
    queryBrand: "Wrangler",
    logoSrc: "/brands/wrangler.svg",
    tagline: "Western",
    pillBg: "bg-[#EFF6FF]",
    pillBorder: "border-[#2A3692]/25",
    accentDot: "bg-[#2A3692]",
    logoClass: "h-[18px] w-auto max-w-[82px]",
  },
  {
    name: "Carhartt",
    queryBrand: "Carhartt",
    logoSrc: "/brands/carhartt.svg",
    tagline: "Workwear",
    pillBg: "bg-[#FFFBEB]",
    pillBorder: "border-[#F5A600]/35",
    accentDot: "bg-[#F5A600]",
    logoClass: "h-[21px] w-auto max-w-[26px]",
    trailingLabel: "Carhartt",
  },
  {
    name: "Lee",
    queryBrand: "Lee",
    logoSrc: "/brands/lee.svg",
    tagline: "Denim",
    pillBg: "bg-[#EFF6FF]",
    pillBorder: "border-[#1D4ED8]/20",
    accentDot: "bg-[#1D4ED8]",
    logoClass: "h-[20px] w-auto max-w-[54px]",
  },
  {
    name: "Under Armour",
    queryBrand: "Under Armour",
    logoSrc: "/brands/underarmour.svg",
    tagline: "Training",
    pillBg: "bg-[#F1F5F9]",
    pillBorder: "border-[#334155]/20",
    accentDot: "bg-[#0EA5E9]",
    logoClass: "h-[20px] w-auto max-w-[54px]",
  },
];

export default function BrandLogoMarquee() {
  return (
    <section
      aria-label="Merek resmi pilihan dalam katalog Amazon Fashion"
      className="relative w-full bg-gradient-to-r from-[#F4F7FC] via-[#FAF7F2] to-[#F4F7FC] border-y border-[#141D2F]/[0.08] py-3.5 overflow-hidden select-none"
    >
      {/* Edge mist fade masks for smooth continuous glide */}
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
            {REAL_BRAND_MARQUEE_ITEMS.map((brand) => (
              <Link
                key={`${dup}-${brand.name}`}
                href={`/lookbook?brand=${encodeURIComponent(brand.queryBrand)}`}
                title={`Jelajahi koleksi resmi ${brand.name} di Katalog Amazon`}
                className={`group inline-flex items-center gap-2.5 h-11 px-4 rounded-full ${brand.pillBg} border ${brand.pillBorder} shadow-[0_2px_10px_rgba(20,29,47,0.05)] hover:shadow-[0_8px_20px_rgba(20,29,47,0.12)] hover:-translate-y-0.5 transition-all duration-200`}
              >
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 rounded-full ${brand.accentDot} shrink-0`}
                />
                <img
                  src={brand.logoSrc}
                  alt={brand.name}
                  className={`${brand.logoClass} object-contain shrink-0 transition-transform duration-200 group-hover:scale-[1.04]`}
                />
                {brand.trailingLabel && (
                  <span className="text-[12px] font-semibold tracking-tight text-[#141D2F] whitespace-nowrap">
                    {brand.trailingLabel}
                  </span>
                )}
              </Link>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
