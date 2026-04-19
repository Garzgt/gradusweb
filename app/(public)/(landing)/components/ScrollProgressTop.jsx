"use client";

import { useEffect, useRef } from "react";

export default function ScrollProgressTop({ trackClassName, fillClassName }) {
  const trackRef = useRef(null);
  const fillRef = useRef(null);

  useEffect(() => {
    const track = trackRef.current;
    const fill = fillRef.current;
    const header = document.querySelector('[data-landing-header="true"]');

    if (!track || !fill || typeof window === "undefined") {
      return undefined;
    }

    let ticking = false;
    let lastScrollY = window.scrollY || document.documentElement.scrollTop || 0;
    let headerHidden = false;

    const hideHeader = () => {
      if (!header || headerHidden) {
        return;
      }

      header.style.transform = "translateY(calc(-100% - 0.4rem))";
      header.style.opacity = "0.98";
      header.style.pointerEvents = "none";
      headerHidden = true;
    };

    const showHeader = () => {
      if (!header) {
        return;
      }

      header.style.transform = "translateY(0)";
      header.style.opacity = "1";
      header.style.pointerEvents = "auto";
      headerHidden = false;
    };

    const updateProgress = () => {
      const root = document.documentElement;
      const maxScroll = root.scrollHeight - window.innerHeight;
      const currentScroll = window.scrollY || root.scrollTop || 0;
      const ratio = maxScroll > 0 ? Math.min(Math.max(currentScroll / maxScroll, 0), 1) : 0;
      const delta = currentScroll - lastScrollY;
      const menuOpen = Boolean(header?.querySelector("details[open]"));

      fill.style.transform = `scaleX(${ratio.toFixed(4)})`;
      track.style.opacity = currentScroll > 8 ? "1" : "0";

      if (!menuOpen) {
        if (currentScroll <= 14 || delta < -6) {
          showHeader();
        } else if (delta > 7 && currentScroll > 80) {
          hideHeader();
        }
      } else {
        showHeader();
      }

      lastScrollY = currentScroll;

      ticking = false;
    };

    const onScrollOrResize = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateProgress);
      }
    };

    onScrollOrResize();

    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize);

    return () => {
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);

      if (header) {
        header.style.transform = "";
        header.style.opacity = "";
        header.style.pointerEvents = "";
      }
    };
  }, []);

  return (
    <div aria-hidden="true" className={trackClassName} ref={trackRef}>
      <span className={fillClassName} ref={fillRef} />
    </div>
  );
}
