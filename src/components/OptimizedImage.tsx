"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { canUseNextImageOptimization, getOptimizedImageUrl } from "@/lib/image-optimizer";

interface OptimizedImageProps {
  src?: string | null;
  fallbackSrc?: string;
  alt: string;
  preset?: "feed" | "thumbnail" | "detail" | "hero";
  sizes: string;
  priority?: boolean;
  className?: string;
  referrerPolicy?: React.HTMLAttributeReferrerPolicy;
}

/**
 * Next/Image wrapper that runs LookU URL optimization, enables AVIF/WebP resizing
 * for whitelisted/local hosts, safely falls back on broken URLs, and disables
 * optimization only for arbitrary external domains not in remotePatterns.
 */
export default function OptimizedImage({
  src,
  fallbackSrc = "/fallback-garment.svg",
  alt,
  preset = "feed",
  sizes,
  priority = false,
  className = "",
  referrerPolicy = "no-referrer",
}: OptimizedImageProps) {
  const optimizedInitial = getOptimizedImageUrl(src || fallbackSrc, preset);
  const [imgSrc, setImgSrc] = useState<string>(optimizedInitial);

  useEffect(() => {
    setImgSrc(getOptimizedImageUrl(src || fallbackSrc, preset));
  }, [src, fallbackSrc, preset]);

  const unoptimized = !canUseNextImageOptimization(imgSrc);

  return (
    <Image
      src={imgSrc}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      unoptimized={unoptimized}
      decoding="async"
      referrerPolicy={referrerPolicy}
      onError={() => {
        if (fallbackSrc && imgSrc !== fallbackSrc) {
          setImgSrc(fallbackSrc);
        } else if (imgSrc !== "/fallback-garment.svg") {
          setImgSrc("/fallback-garment.svg");
        }
      }}
      className={className}
    />
  );
}
