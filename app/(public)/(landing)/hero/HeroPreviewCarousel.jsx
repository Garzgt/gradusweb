"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import styles from "./section.module.css";

const AUTO_ADVANCE_MS = 7000;

const workflowSlides = [
  {
    src: "/images/carousell/Scheduling.png",
    alt: "Scheduling workflow view in GRADUS",
    title: "Scheduling",
    description: "Step 1 of 4: Build class schedules with conflict checks for rooms, teachers, and sections.",
    motionClass: "carouselMotionScheduling",
  },
  {
    src: "/images/carousell/Enrollment.png",
    alt: "Enrollment workflow view in GRADUS",
    title: "Enrollment",
    description: "Step 2 of 4: Review requests, validate loads, and approve enrollment digitally.",
    motionClass: "carouselMotionEnrollment",
  },
  {
    src: "/images/carousell/Grade-posting.png",
    alt: "Grade posting workflow view in GRADUS",
    title: "Grade Posting",
    description: "Step 3 of 4: Encode, validate, and post grades with role-based safeguards.",
    motionClass: "carouselMotionGradePosting",
  },
  {
    src: "/images/carousell/Recognition.png",
    alt: "Recognition workflow view in GRADUS",
    title: "Recognition",
    description: "Step 4 of 4: Publish approved recognition results inside the student system.",
    motionClass: "carouselMotionRecognition",
  },
];

function getWrappedIndex(index) {
  const total = workflowSlides.length;
  return ((index % total) + total) % total;
}

export default function HeroPreviewCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((current) => getWrappedIndex(current + 1));
    }, AUTO_ADVANCE_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [isPaused]);

  const activeSlide = workflowSlides[activeIndex];

  return (
    <div
      className={styles.previewImageWrap}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className={styles.carouselViewport}>
        {workflowSlides.map((slide, index) => {
          const isActive = index === activeIndex;
          const imageClassName = `${styles.previewImage} ${styles[slide.motionClass]}`;

          return (
            <figure
              aria-hidden={!isActive}
              className={`${styles.carouselSlide} ${isActive ? styles.carouselSlideActive : ""}`}
              key={slide.title}
            >
              <Image
                alt={slide.alt}
                className={imageClassName}
                fill
                priority={index === 0}
                sizes="(max-width: 979px) 92vw, 44vw"
                src={slide.src}
              />
            </figure>
          );
        })}
      </div>

      <div className={styles.previewImageOverlay}>
        <small className={styles.carouselStepTag}>{`Step ${activeIndex + 1} of ${workflowSlides.length}`}</small>
        <strong>{activeSlide.title}</strong>
        <p>{activeSlide.description}</p>
      </div>

      <button
        aria-label="Previous workflow slide"
        className={`${styles.carouselNavButton} ${styles.carouselPrevButton}`}
        onClick={() => setActiveIndex((current) => getWrappedIndex(current - 1))}
        type="button"
      >
        <span aria-hidden="true">&#8249;</span>
      </button>

      <button
        aria-label="Next workflow slide"
        className={`${styles.carouselNavButton} ${styles.carouselNextButton}`}
        onClick={() => setActiveIndex((current) => getWrappedIndex(current + 1))}
        type="button"
      >
        <span aria-hidden="true">&#8250;</span>
      </button>

      <div className={styles.carouselFooterControls}>
        <button
          aria-label={isPaused ? "Resume slideshow" : "Pause slideshow"}
          className={styles.carouselPauseButton}
          onClick={() => setIsPaused((current) => !current)}
          type="button"
        >
          {isPaused ? "Play" : "Pause"}
        </button>

        <ol aria-label="Workflow slides" className={styles.carouselDotList}>
          {workflowSlides.map((slide, index) => {
            const isActive = index === activeIndex;

            return (
              <li key={slide.title}>
                <button
                  aria-current={isActive ? "true" : undefined}
                  aria-label={`Show workflow slide ${index + 1}: ${slide.title}`}
                  className={`${styles.carouselDot} ${isActive ? styles.carouselDotActive : ""}`}
                  onClick={() => setActiveIndex(index)}
                  type="button"
                >
                  {index + 1}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
