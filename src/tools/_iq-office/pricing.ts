// Selling-price maths for shops, in whole dinars. Pure and tested.
export const roundUp = (n: number, step: number) => (step > 1 ? Math.ceil(n / step - 1e-9) * step : Math.round(n));
export type PriceIn = { cost: number; margin?: number; markup?: number; vat?: number; step: number };
/** Margin = profit / selling price; markup = profit / cost. Exactly one of them is used (margin wins). */
export function sellingPrice(i: PriceIn) {
  const pre = i.margin !== undefined && i.margin > 0 ? (i.margin < 100 ? i.cost / (1 - i.margin / 100) : NaN) : i.cost * (1 + (i.markup ?? 0) / 100);
  const withVat = pre * (1 + (i.vat ?? 0) / 100);
  const price = roundUp(withVat, i.step);
  const net = price / (1 + (i.vat ?? 0) / 100);
  const profit = net - i.cost;
  return { price, profit, marginPct: net ? (profit / net) * 100 : 0, markupPct: i.cost ? (profit / i.cost) * 100 : 0, vatAmount: price - net };
}
export const discountPrice = (price: number, pct: number, step = 1) => roundUp(price * (1 - pct / 100), step);
