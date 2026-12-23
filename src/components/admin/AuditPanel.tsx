"use client";
import { useEffect, useState } from "react";
import type { PanelProps } from "./AdminApp";
import { Card } from "./ui";

type L = { id: number; at: string; email: string | null; action: string; entity: string; entity_id: string | null };

/** Who changed what (written by database triggers, so it cannot be skipped from the browser). */
export default function AuditPanel({ sb }: PanelProps) {
  const [rows, setRows] = useState<L[]>([]);
  useEffect(() => { sb.from("audit_log").select("id,at,email,action,entity,entity_id").order("id", { ascending: false }).limit(200).then(({ data }) => setRows((data as L[]) ?? [])); }, [sb]);
  return <Card title="سجل العمليات الإدارية (آخر 200)"><div className="overflow-x-auto"><table className="w-full text-[13px]" dir="ltr"><tbody>{rows.map((r) => <tr key={r.id} className="border-t border-border"><td className="p-1.5 whitespace-nowrap">{new Date(r.at).toLocaleString("en-GB", { timeZone: "Asia/Baghdad" })}</td><td className="p-1.5">{r.email ?? "—"}</td><td className="p-1.5">{r.action}</td><td className="p-1.5">{r.entity}</td><td className="p-1.5">{r.entity_id}</td></tr>)}</tbody></table></div></Card>;
}
