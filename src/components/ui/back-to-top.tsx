"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

interface BackToTopProps {
  /** Optional scrollable container ID; defaults to window scroll */
  containerId?: string;
}

export function BackToTop({ containerId }: BackToTopProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const container = containerId ? document.getElementById(containerId) : null;

    function handleScroll() {
      const top = container ? container.scrollTop : window.scrollY;
      setVisible(top > 280);
    }

    handleScroll();
    const target: EventTarget = container ?? window;
    target.addEventListener("scroll", handleScroll, { passive: true });
    return () => target.removeEventListener("scroll", handleScroll);
  }, [containerId]);

  function scrollToTop() {
    const container = containerId ? document.getElementById(containerId) : null;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const behavior: ScrollBehavior = prefersReduced ? "auto" : "smooth";

    if (container) {
      container.scrollTo({ top: 0, behavior });
    } else {
      window.scrollTo({ top: 0, behavior });
    }
  }

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Kembali ke atas"
      className="back-to-top-btn no-print fixed bottom-4 right-4 z-40 inline-flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white/95 text-zinc-700 shadow-sm transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 motion-reduce:transition-none sm:bottom-5 sm:right-5 sm:h-10 sm:w-10"
    >
      <ArrowUp className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}
