"use client";
import { OfficeReports } from "./_iq-office/CustomTools";
import type { ToolProps } from "./kit";

export default function Tool(p: ToolProps) {
  return <OfficeReports {...p} />;
}
