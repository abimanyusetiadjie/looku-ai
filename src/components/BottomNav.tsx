"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Sparkles, Search, Layers, ClipboardCheck, ShoppingBag } from "lucide-react";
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
    pathname?.startsWith("/sus") ||
    pathname?.startsWith("/ux")
  ) {
    return null;
  }

  const navItems = [
    { id: "home", label: "Beranda", icon: Sparkles, href: "/" },
    { id: "lookbook", label: "Katalog", icon: Search, href: "/lookbook" },
    { id: "studio", label: "Studio", icon: Layers, href: "/studio" },
    { id: "profile", label: "Shortlist", icon: ShoppingBag, href: "/profile", badge: savedCount },
    { id: "kuesioner", label: "Kuesioner", icon: ClipboardCheck, href: "/kuesioner" },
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
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 w-full select-none bg-white/95 backdrop-blur-md border-t border-black/[0.08] shadow-[0_-4px_16px_rgba(0,0,0,0.04)]"
    >
      <div className="grid grid-cols-5 h-[60px] w-full max-w-md mx-auto px-1">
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
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[2px] rounded-full bg-[#141414]" />
              )}

              <div className="relative flex items-center justify-center">
                <Icon
                  className={`w-[20px] h-[20px] transition-colors ${
                    isActive ? "text-[#141414]" : "text-[#787570]"
                  }`}
                  strokeWidth={isActive ? 2.2 : 1.65}
                />

                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#B85D3B] text-white text-[10px] font-semibold tabular-nums leading-none flex items-center justify-center ring-2 ring-white">
                    {item.badge}
                  </span>
                )}
              </div>

              <span
                className={`text-[10px] leading-none tracking-[-0.01em] ${
                  isActive ? "text-[#141414] font-semibold" : "text-[#787570] font-medium"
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
