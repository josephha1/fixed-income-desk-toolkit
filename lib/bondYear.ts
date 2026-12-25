// What a bond is worth a year from now, one step at a time. All prices are for each $100 of face value.

/** One payment: when it arrives in years, how much it is, and what it is worth today. */
export type Flow = [years: number, cash: number, today: number];

/** Every payment still to come after `when`, discounted to that day. The same sum as in analytics/bonds.py. */
export const worth = (flows: Flow[], yieldPct: number, when = 0) =>
  flows.reduce((sum, [t, cash]) => (t > when + 1e-9 ? sum + cash / (1 + yieldPct / 200) ** (2 * (t - when)) : sum), 0);

/**
 * From today's price to the value in a year. Coupons are kept as cash and not invested again.
 * A bond that ends within the year is paid back in full, so a change in yields no longer touches it.
 */
export function yearAhead(flows: Flow[], yieldPct: number, shiftBp: number) {
  const end = flows[flows.length - 1][0], when = Math.min(1, end), repaid = end <= 1;
  const paid = flows.filter(([t]) => t <= when + 1e-9);
  const coupons = paid.reduce((sum, [, cash]) => sum + cash, 0) - (repaid ? 100 : 0);
  const today = worth(flows, yieldPct), same = repaid ? 100 : worth(flows, yieldPct, when), moved = repaid ? 100 : worth(flows, yieldPct + shiftBp / 100, when);
  return { repaid, today, time: same - today, coupons, payments: paid.length, shift: moved - same, price: moved, end: moved + coupons };
}
