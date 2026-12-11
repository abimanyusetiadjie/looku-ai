"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Home, Search, Layers, Bookmark } from "lucide-react";
import { usePathname } from "next/navigation";

export default function BottomNav() {
  const pathname = usePathname();
  const [savedCount, setSavedCount] = useState<number>(0);

  useEffect(() => {
    const updateCount = () => {
      try {
        const stored = localStorage.getItem("looku_saved_outfits");
        if (stored) {
          setSavedCount(JSON.parse(stored).length);
        } else {
          setSavedCount(0);
        }
      } catch {
        setSavedCount(0);
      }
    };
    updateCount();
    window.addEventListener("storage", updateCount);
    window.addEventListener("looku_saved_updated", updateCount);
    window.addEventListener("looku_saved_outfits_updated", updateCount);
    return () => {
      window.removeEventListener("storage", updateCount);
      window.removeEventListener("looku_saved_updated", updateCount);
      window.removeEventListener("looku_saved_outfits_updated", updateCount);
    };
  }, []);

  // Hide public mobile BottomNav on all internal executive/admin routes
  if (
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/analytics") ||
    pathname?.startsWith("/ux")
  ) {
    return null;
  }

  const navItems = [
    { id: "home", label: "Beranda", icon: Home, href: "/" },
    { id: "lookbook", label: "Katalog", icon: Search, href: "/lookbook" },
    { id: "studio", label: "Studio", icon: Layers, href: "/studio" },
    { id: "profile", label: "Lemari", icon: Bookmark, href: "/profile", badge: savedCount },
  ];

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (href === "/" && pathname === "/") {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <nav
      aria-label="Navigasi Mobile"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 w-full select-none bg-[#EFE7DA]/95 backdrop-blur-md border-t border-[#DFD3C1] shadow-[0_-4px_18px_rgba(42,33,28,0.08)]"
    >
      <div className="grid grid-cols-4 h-[60px] w-full max-w-md mx-auto px-1">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;

          return (
            <Link
              key={item.id}
              href={item.href}
              prefetch={true}
              onClick={(e) => handleNavClick(e, item.href)}
              aria-current={isActive ? "page" : undefined}
              className="relative flex flex-col items-center justify-center gap-1 h-full transition-colors"
            >
              {isActive && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[2.5px] rounded-full bg-[#B8542F]" />
              )}

              <div className="relative flex items-center justify-center">
                <Icon
                  className={`w-[20px] h-[20px] transition-colors ${
                    isActive ? "text-[#B8542F]" : "text-[#6D5E53]"
                  }`}
                  strokeWidth={isActive ? 2.2 : 1.7}
                />

                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#B8542F] text-white text-[10px] font-semibold tabular-nums leading-none flex items-center justify-center ring-2 ring-[#EFE7DA]">
                    {item.badge}
                  </span>
                )}
              </div>

              <span
                className={`text-[10px] leading-none tracking-[-0.01em] ${
                  isActive ? "text-[#2A211C] font-semibold" : "text-[#6D5E53] font-medium"
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
      <div className="h-[env(safe-area-inset-bottom,0px)]" />
    </nav>
  );
}
