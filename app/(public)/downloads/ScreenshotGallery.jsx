"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import styles from "./platformDetail.module.css";

const SWIPE_DISMISS_THRESHOLD = 90;
const SWIPE_NAV_THRESHOLD = 45;

export default function ScreenshotGallery({ screenshots, orientation }) {
  const [openIndex, setOpenIndex] = useState(null);
  const itemClass = orientation === "portrait" ? styles.screenshotPortrait : styles.screenshotLandscape;
  const touchStart = useRef(null);

  const close = useCallback(() => setOpenIndex(null), []);

  const showPrev = useCallback(() => {
    setOpenIndex((current) => (current === null ? null : (current - 1 + screenshots.length) % screenshots.length));
  }, [screenshots.length]);

  const showNext = useCallback(() => {
    setOpenIndex((current) => (current === null ? null : (current + 1) % screenshots.length));
  }, [screenshots.length]);

  useEffect(() => {
    if (openIndex === null) {
      return undefined;
    }

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        close();
      }

      if (event.key === "ArrowLeft") {
        showPrev();
      }

      if (event.key === "ArrowRight") {
        showNext();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    // overflow:hidden alone is unreliable for locking background scroll on
    // mobile Safari/Chrome — pinning body via position:fixed (restoring the
    // scroll offset on close) is the standard robust fix.
    const scrollY = window.scrollY;
    const body = document.body;
    const previousStyle = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
    };

    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      body.style.position = previousStyle.position;
      body.style.top = previousStyle.top;
      body.style.left = previousStyle.left;
      body.style.right = previousStyle.right;
      body.style.width = previousStyle.width;
      window.scrollTo(0, scrollY);
    };
  }, [openIndex, close, showPrev, showNext]);

  const handleTouchStart = (event) => {
    const touch = event.touches[0];
    touchStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  };

  const handleTouchEnd = (event) => {
    if (!touchStart.current) {
      return;
    }

    const touch = event.changedTouches[0];
    const deltaX = (touch?.clientX ?? touchStart.current.x) - touchStart.current.x;
    const deltaY = (touch?.clientY ?? touchStart.current.y) - touchStart.current.y;
    touchStart.current = null;

    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      if (deltaX <= -SWIPE_NAV_THRESHOLD) {
        showNext();
      } else if (deltaX >= SWIPE_NAV_THRESHOLD) {
        showPrev();
      }

      return;
    }

    if (deltaY > SWIPE_DISMISS_THRESHOLD) {
      close();
    }
  };

  return (
    <>
      <div
        className={`${styles.screenshotStrip} gradus-stagger-track`}
        style={{ "--gradus-stagger-step": "90ms" }}
      >
        {screenshots.map((shot, index) => (
          <button
            aria-label={`View screenshot: ${shot.alt}`}
            className={styles.screenshotButton}
            key={shot.alt}
            onClick={() => setOpenIndex(index)}
            style={{ "--gradus-index": index }}
            type="button"
          >
            <figure className={`${styles.screenshotItem} ${itemClass}`}>
              <Image
                alt={shot.alt}
                className={styles.screenshotImage}
                height={orientation === "portrait" ? 400 : 220}
                src={shot.src}
                width={orientation === "portrait" ? 200 : 340}
              />
            </figure>
          </button>
        ))}
      </div>

      {openIndex !== null
        ? createPortal(
            <div
              aria-label={screenshots[openIndex].alt}
              aria-modal="true"
              className={styles.lightbox}
              onClick={close}
              onTouchEnd={handleTouchEnd}
              onTouchStart={handleTouchStart}
              role="dialog"
            >
              <button aria-label="Close" className={styles.lightboxClose} onClick={close} type="button">
                ×
              </button>

              {screenshots.length > 1 ? (
                <button
                  aria-label="Previous screenshot"
                  className={`${styles.lightboxNav} ${styles.lightboxNavPrev}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    showPrev();
                  }}
                  type="button"
                >
                  ‹
                </button>
              ) : null}

              <div className={styles.lightboxImageWrap} onClick={(event) => event.stopPropagation()}>
                <Image
                  alt={screenshots[openIndex].alt}
                  className={styles.lightboxImage}
                  fill
                  priority
                  sizes="100vw"
                  src={screenshots[openIndex].src}
                />
              </div>

              {screenshots.length > 1 ? (
                <button
                  aria-label="Next screenshot"
                  className={`${styles.lightboxNav} ${styles.lightboxNavNext}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    showNext();
                  }}
                  type="button"
                >
                  ›
                </button>
              ) : null}

              <p className={styles.lightboxCaption}>
                {screenshots[openIndex].alt} · {openIndex + 1} / {screenshots.length}
              </p>

              <button className={styles.lightboxCloseBar} onClick={close} type="button">
                Close
              </button>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
