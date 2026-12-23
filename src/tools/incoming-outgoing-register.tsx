"use client";
import RecordsTool from "./_iq-office/RecordsTool";
import { CONFIGS } from "./_iq-office/configs";
import type { ToolProps } from "./kit";

export default function Tool(p: ToolProps) {
  return <RecordsTool {...p} cfg={CONFIGS["incoming-outgoing-register"]} />;
}
