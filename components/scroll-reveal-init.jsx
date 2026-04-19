"use client";
import { useEffect } from "react";

export default function ScrollRevealInit() {
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;

    // Skip in browsers that natively handle scroll-driven animations
    if (CSS && CSS.supports && CSS.supports("animation-timeline", "view()")) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -48px 0px" }
    );

    document
      .querySelectorAll(
        ".gradus-reveal, .gradus-reveal-left, .gradus-reveal-right, .gradus-reveal-zoom, .gradus-stagger"
      )
      .forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, []);

  return null;
}
