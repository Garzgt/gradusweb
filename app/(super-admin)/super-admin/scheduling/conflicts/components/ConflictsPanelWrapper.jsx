"use client";
import dynamic from "next/dynamic";

const ConflictsPanel = dynamic(() => import("./ConflictsPanel"), { ssr: false });

export default function ConflictsPanelWrapper(props) {
  return <ConflictsPanel {...props} />;
}
