"use client";

import { useEffect, useState } from "react";
import styles from "../section.module.css";

function getInitials(name) {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

// A plain <img onError> loses the race on a server-rendered page: the
// browser starts fetching the image the instant it parses the raw HTML,
// which can fail (and fire the error event) before React finishes
// hydrating and attaches the onError listener. The failure is missed and
// the broken-image icon sticks forever. Probing with a detached Image()
// object instead means the load/error handlers are wired up client-side
// *before* the fetch starts, so no event can be missed.
//
// Both states render at once into a fixed-size frame and cross-fade,
// rather than being swapped. The swap used to be a hard replace, so every
// avatar that resolved to a real photo visibly popped from initials to
// image the moment its probe finished. With 25 rows finishing at slightly
// different times that read as the whole list flickering. Stacking them
// also means the row never reflows when a photo lands.
export default function AchieverAvatar({ avatarUrl, displayName }) {
  // The url is tracked alongside the status so a changed avatarUrl resets
  // the probe during render, rather than through a setState in the effect
  // body (which costs an extra cascading render on every single row).
  const [probe, setProbe] = useState(() => ({
    url: avatarUrl,
    status: avatarUrl ? "loading" : "failed",
  }));

  if (probe.url !== avatarUrl) {
    setProbe({ url: avatarUrl, status: avatarUrl ? "loading" : "failed" });
  }

  useEffect(() => {
    if (!avatarUrl) return undefined;

    let cancelled = false;
    const image = new window.Image();
    image.onload = () => {
      if (!cancelled) setProbe({ url: avatarUrl, status: "loaded" });
    };
    image.onerror = () => {
      if (!cancelled) setProbe({ url: avatarUrl, status: "failed" });
    };
    image.src = avatarUrl;

    return () => {
      cancelled = true;
    };
  }, [avatarUrl]);

  const status = probe.url === avatarUrl ? probe.status : "loading";

  return (
    <span className={styles.avatarFrame} data-status={status}>
      <span aria-hidden="true" className={styles.avatarFallback}>
        {getInitials(displayName)}
      </span>
      {status === "loaded" && (
        // eslint-disable-next-line @next/next/no-img-element -- external Google/Supabase URLs, not local assets
        <img alt="" className={styles.avatarImage} src={avatarUrl} />
      )}
    </span>
  );
}
