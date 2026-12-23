"use client";
import { FileOrganizer } from "./_iq-office/CustomTools";
import type { ToolProps } from "./kit";

export default function Tool(p: ToolProps) {
  return <FileOrganizer {...p} />;
}
