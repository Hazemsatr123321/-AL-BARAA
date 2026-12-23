"use client";
import ArabicEditor from "./_iq-docs/ArabicEditor";
import type { ToolProps } from "./kit";

export default function ArabicDocumentEditor(p: ToolProps) {
  return <ArabicEditor {...p} mode="editor" />;
}
