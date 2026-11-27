"use client";

import { useState, useEffect } from "react";

/**
 * Viewport breakpoint hook safe for SSR + hydration.
 * Returns `null` during SSR/first client pass before media query resolves,
 * then `true` when viewport width < breakpointPx, else `false`.
 */
export function useIsMobile(breakpointPx = 768): boolean | null {
  const [isMobile, setIsMobile] = useState<boolean | null>(null);

  useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${breakpointPx - 1}px)`);
    const update = () => setIsMobile(mql.matches);
    update();
    mql.addEventListener("change", update);
    return () => mql.removeEventListener("change", update);
  }, [breakpointPx]);

  return isMobile;
}
