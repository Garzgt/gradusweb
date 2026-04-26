"use client";
import dynamic from "next/dynamic";

const ManagePanel = dynamic(() => import("./ManagePanel"), { ssr: false });

export default function ManagePanelWrapper(props) {
  return <ManagePanel {...props} />;
}
