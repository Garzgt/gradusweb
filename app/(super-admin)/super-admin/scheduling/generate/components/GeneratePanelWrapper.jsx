"use client";
import dynamic from "next/dynamic";

const GeneratePanel = dynamic(() => import("./GeneratePanel"), { ssr: false });

export default function GeneratePanelWrapper(props) {
  return <GeneratePanel {...props} />;
}
