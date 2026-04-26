"use client";
import dynamic from "next/dynamic";

const SetupForm = dynamic(() => import("./SetupForm"), { ssr: false });

export default function SetupFormWrapper(props) {
  return <SetupForm {...props} />;
}
