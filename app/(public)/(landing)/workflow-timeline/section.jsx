"use client";

import { useEffect, useRef } from "react";
import styles from "./section.module.css";
import { getWorkflowSteps } from "./services/workflowTimelineService";

export default function WorkflowTimelineSection() {
  const sectionRef = useRef(null);
  const steps = getWorkflowSteps();

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || typeof window === "undefined") {
      return undefined;
    }

    const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobileViewportQuery = window.matchMedia("(max-width: 959px)");
    const DESKTOP_PARALLAX_SPEED = 1.5;
    const MOBILE_PARALLAX_SPEED = 0.45;
    const MOBILE_MAX_DELTA = 22;
    const MIN_WRAP_DISTANCE = 420;
    let ticking = false;
    let lastScrollY = window.scrollY;
    let backgroundOffset = 0;
    let wrapDistance = Math.max(
      section.offsetHeight * 0.75,
      window.innerHeight * 0.65,
      MIN_WRAP_DISTANCE,
    );

    const updateParallax = () => {
      const currentScrollY = window.scrollY;
      const scrollDelta = currentScrollY - lastScrollY;
      const isMobileViewport = mobileViewportQuery.matches;
      const parallaxSpeed = isMobileViewport ? MOBILE_PARALLAX_SPEED : DESKTOP_PARALLAX_SPEED;
      const effectiveDelta = isMobileViewport
        ? Math.max(Math.min(scrollDelta, MOBILE_MAX_DELTA), -MOBILE_MAX_DELTA)
        : scrollDelta;
      lastScrollY = currentScrollY;

      // Opposite-direction parallax: scrolling down pushes image upward and vice versa.
      backgroundOffset -= effectiveDelta * parallaxSpeed;

      // Keep offset bounded so the repeated background loops cleanly.
      if (Math.abs(backgroundOffset) > wrapDistance) {
        backgroundOffset %= wrapDistance;
      }

      section.style.setProperty("--workflow-bg-offset", `${backgroundOffset.toFixed(1)}px`);
      ticking = false;
    };

    const onScrollOrResize = () => {
      if (reduceMotionQuery.matches) {
        section.style.setProperty("--workflow-bg-offset", "0px");
        lastScrollY = window.scrollY;
        backgroundOffset = 0;
        return;
      }

      wrapDistance = Math.max(
        section.offsetHeight * 0.75,
        window.innerHeight * 0.65,
        MIN_WRAP_DISTANCE,
      );

      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateParallax);
      }
    };

    const onMotionPreferenceChange = () => {
      onScrollOrResize();
    };

    onScrollOrResize();

    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize);
    reduceMotionQuery.addEventListener?.("change", onMotionPreferenceChange);

    return () => {
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
      reduceMotionQuery.removeEventListener?.("change", onMotionPreferenceChange);
    };
  }, []);

  return (
    <section
      aria-labelledby="workflow-title"
      className={styles.section}
      id="features"
      ref={sectionRef}
    >
      <div className={styles.container}>
        <header className={`${styles.heading} gradus-reveal`}>
          <p className={styles.kicker}>How GRADUS Works</p>
          <h2 id="workflow-title">A four-step academic flow from planning to recognition.</h2>
        </header>

        <ol className={`${styles.timeline} gradus-stagger-track`} style={{ "--gradus-stagger-step": "140ms" }}>
          {steps.map((step, index) => (
            <li className={styles.item} key={step.id} style={{ "--gradus-index": index }}>
              <span className={styles.marker}>{index + 1}</span>
              <div className={styles.card}>
                <h3>{step.title}</h3>
                <p>{step.summary}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

