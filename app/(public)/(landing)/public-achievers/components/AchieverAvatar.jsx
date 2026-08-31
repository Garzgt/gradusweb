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
// hydrating and attaches the onError listener — the failure is missed
// and the broken-image icon sticks forever. Probing with a detached
// Image() object instead means the load/error handlers are wired up
// client-side *before* the fetch starts, so no event can be missed.
export default function AchieverAvatar({ avatarUrl, displayName }) {
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    if (!avatarUrl) {
      setStatus("failed");
      return;
    }
    setStatus("loading");
    let cancelled = false;
    const probe = new window.Image();
    probe.onload = () => {
      if (!cancelled) setStatus("loaded");
    };
    probe.onerror = () => {
      if (!cancelled) setStatus("failed");
    };
    probe.src = avatarUrl;
    return () => {
      cancelled = true;
    };
  }, [avatarUrl]);

  if (status === "loaded") {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- external Google/Supabase URLs, not local assets
      <img alt="" className={styles.avatar} src={avatarUrl} />
    );
  }

  return (
    <span className={styles.avatar} aria-hidden="true">
      {getInitials(displayName)}
    </span>
  );
}
