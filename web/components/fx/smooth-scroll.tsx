"use client";

import Lenis from "lenis";
import { useEffect } from "react";

/** Lenis smooth scroll; skipped when the user prefers reduced motion. */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ autoRaf: true, lerp: 0.12, anchors: { offset: -96 } });
    return () => lenis.destroy();
  }, []);
  return null;
}
