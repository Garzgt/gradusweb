"use client";
import dynamic from "next/dynamic";

const HistoryPanel = dynamic(() => import("./HistoryPanel"), { ssr: false });

export default function HistoryPanelWrapper(props) {
  return <HistoryPanel {...props} />;
}
