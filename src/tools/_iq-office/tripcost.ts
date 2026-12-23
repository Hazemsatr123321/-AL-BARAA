// Trip cost with a margin, in dinars (USD lines use the exchange rate the user types; no rate is assumed). Pure and tested.
export type Line = { name: string; amount: number; cur: "IQD" | "USD"; mode: "per_person" | "flat"; qty: number };
export function tripCost(lines: Line[], usdRate: number, travelers: number, marginPct: number) {
  const t = Math.max(1, Math.floor(travelers) || 1);
  const rows = lines.map((l) => {
    const unit = l.cur === "USD" ? l.amount * usdRate : l.amount;
    const total = unit * (l.qty || 1) * (l.mode === "per_person" ? t : 1);
    return { ...l, unitIqd: unit, totalIqd: total };
  });
  const cost = rows.reduce((a, r) => a + r.totalIqd, 0);
  const profit = (cost * marginPct) / 100;
  const total = cost + profit;
  return { rows, cost, profit, total, perPerson: total / t, travelers: t };
}
