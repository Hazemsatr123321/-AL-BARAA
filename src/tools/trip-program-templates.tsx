"use client";
import ArabicEditor from "./_iq-docs/ArabicEditor";
import type { ToolProps } from "./kit";

export default function TripProgramTemplates(p: ToolProps) {
  return <ArabicEditor {...p} mode="templates" set="travel" />;
}
