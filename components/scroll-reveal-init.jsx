"use client";
import { useEffect } from "react";

const REVEAL_SELECTOR = [
  ".gradus-reveal",
  ".gradus-reveal-left",
  ".gradus-reveal-right",
  ".gradus-reveal-zoom",
  ".gradus-stagger",
  ".gradus-stagger-flip",
  ".gradus-stagger-swing",
  ".gradus-stagger-pop",
  ".gradus-stagger-track",
  ".gradus-stagger-bounce",
  ".gradus-stagger-rise",
  ".gradus-stagger-tilt",
  ".gradus-stagger-photo",
].join(", ");

export default function ScrollRevealInit() {
  useEffect(() => {
    if (typeof document === "undefined") return;

    const markVisible = (element) => {
      element.classList.add("is-visible");
    };

    const collectTargets = (root) => {
      if (!(root instanceof Element || root instanceof Document)) {
        return [];
      }

      const targets = [];
      if (root instanceof Element && root.matches(REVEAL_SELECTOR)) {
        targets.push(root);
      }

      root.querySelectorAll(REVEAL_SELECTOR).forEach((element) => {
        targets.push(element);
      });

      return targets;
    };

    if (typeof IntersectionObserver === "undefined") {
      collectTargets(document).forEach((element) => markVisible(element));
      return;
    }

    const seen = new WeakSet();

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            markVisible(entry.target);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.01, rootMargin: "0px 0px -24% 0px" }
    );

    const observeTargets = (root) => {
      collectTargets(root).forEach((element) => {
        if (seen.has(element) || element.classList.contains("is-visible")) {
          return;
        }

        seen.add(element);
        observer.observe(element);
      });
    };

    observeTargets(document);

    const mutationObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node instanceof Element) {
            observeTargets(node);
          }
        });
      });
    });

    if (document.body) {
      mutationObserver.observe(document.body, { childList: true, subtree: true });
    }

    const handlePageShow = () => {
      observeTargets(document);
    };
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      window.removeEventListener("pageshow", handlePageShow);
      mutationObserver.disconnect();
      observer.disconnect();
    };
  }, []);

  return null;
}
