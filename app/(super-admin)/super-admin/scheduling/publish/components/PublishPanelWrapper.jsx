"use client";
import dynamic from "next/dynamic";

const PublishPanel = dynamic(() => import("./PublishPanel"), { ssr: false });

export default function PublishPanelWrapper(props) {
  return <PublishPanel {...props} />;
}
