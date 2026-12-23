// Daily / monthly office report from the local registers (income, expenses, orders, debts). Pure and tested.
import { toNum } from "./store";
import type { Rec } from "./types";

export type Period = { kind: "day"; day: string } | { kind: "month"; month: string };
const inPeriod = (d: string | undefined, p: Period) => !!d && (p.kind === "day" ? d === p.day : d.startsWith(p.month));
export type OfficeReport = {
  income: number; expenses: number; net: number; incomeCount: number; expenseCount: number;
  orders: { received: number; delivered: number; open: number; value: number; paid: number };
  debts: { owedToMe: number; iOwe: number };
  daily: { day: string; income: number; expenses: number; net: number }[];
  byCategory: { category: string; amount: number }[];
};
export function buildReport(s: { income: Rec[]; expenses: Rec[]; orders: Rec[]; debts: Rec[] }, p: Period): OfficeReport {
  const inc = s.income.filter((r) => inPeriod(r.date, p)), exp = s.expenses.filter((r) => inPeriod(r.date, p));
  const sum = (rs: Rec[], k = "amount") => rs.reduce((a, r) => a + toNum(r[k]), 0);
  const ord = s.orders.filter((r) => inPeriod(r.received, p));
  const days = new Map<string, { income: number; expenses: number }>();
  for (const r of inc) days.set(r.date, { income: (days.get(r.date)?.income ?? 0) + toNum(r.amount), expenses: days.get(r.date)?.expenses ?? 0 });
  for (const r of exp) days.set(r.date, { income: days.get(r.date)?.income ?? 0, expenses: (days.get(r.date)?.expenses ?? 0) + toNum(r.amount) });
  const cat = new Map<string, number>();
  for (const r of exp) cat.set(r.category || "—", (cat.get(r.category || "—") ?? 0) + toNum(r.amount));
  const left = (r: Rec) => Math.max(0, toNum(r.amount) - toNum(r.paid));
  return {
    income: sum(inc), expenses: sum(exp), net: sum(inc) - sum(exp), incomeCount: inc.length, expenseCount: exp.length,
    orders: { received: ord.length, delivered: ord.filter((r) => r.status === "delivered").length, open: ord.filter((r) => r.status !== "delivered" && r.status !== "cancelled").length, value: sum(ord, "total"), paid: sum(ord, "paid") },
    debts: { owedToMe: s.debts.filter((r) => r.kind === "owed_to_me").reduce((a, r) => a + left(r), 0), iOwe: s.debts.filter((r) => r.kind === "i_owe").reduce((a, r) => a + left(r), 0) },
    daily: [...days.entries()].map(([day, v]) => ({ day, ...v, net: v.income - v.expenses })).sort((a, b) => (a.day < b.day ? 1 : -1)),
    byCategory: [...cat.entries()].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount),
  };
}
