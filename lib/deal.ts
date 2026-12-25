// Shapes returned by analytics/lbo.py. Money is in $ millions, rates and shares in %.
import type { Rules } from "./share";

export type Deal = {
  revenue: number; margin: number; growth: number; margin_gain: number; capex: number; depreciation: number;
  working_capital: number; tax: number; entry_multiple: number; exit_multiple: number; hold: number; min_cash: number;
  deal_fee: number; financing_fee: number; loan_turns: number; loan_spread: number; loan_price: number; floor: number;
  amortization: number; sweep: number; secured_turns: number; secured_spread: number; unsecured_turns: number;
  unsecured_spread: number; revolver_size: number; revolver_spread: number; undrawn_fee: number;
  covenant_cushion: number; follow_forwards: boolean;
};
export type Company = { name: string; company: string; about: string; deal: Deal };
export type Year = {
  year: number; revenue: number; ebitda: number; tax: number; capex: number; interest: number; base_rate: number;
  loan_rate: number; free_cash: number; scheduled: number; sweep: number; draw: number; repaid: number; gap: number;
  loan: number; revolver: number; secured: number; unsecured: number; cash: number; debt: number; leverage: number;
  net_leverage: number; first_lien_leverage: number; interest_cover: number; fixed_charge_cover: number;
  fcf_to_debt: number; liquidity: number; covenant_tested: boolean; headroom: number;
};
export type Run = {
  ebitda: number; price: number; equity: number; debt: number; covenant: number;
  sources: Record<string, number>; uses: Record<string, number>; coupons: { secured: number; unsecured: number };
  years: Year[]; exits: { year: number; value: number; equity: number; moic: number; irr: number }[];
};
export type Case = {
  miss: number; rate: number; irr: number; moic: number; cover: number; fixed_cover: number; leverage: number;
  liquidity: number; first: { year: number; text: string } | null;
};
export type DealResult = {
  plan: Run; stressed: Run; bridge: Record<string, number>; grid: Case[];
  stressed_problems: { year: number; text: string }[];
  breaks: { name: string; miss: number | null }[];
  recovery: { name: string; owed: number; paid: number; share: number | null }[];
};
export type Table = { rows: number[]; columns: number[]; cells: (number | null)[][] };
export type Tables = Record<"entry_exit" | "growth_margin" | "leverage_rates" | "leverage_irr", Table | null>;

export const million = (v: number) => `${v <= -0.5 ? "−" : ""}$${Math.round(Math.abs(v)).toLocaleString("en-US")}m`;
/** "n/m" means not meaningful: a ratio to EBITDA says nothing once EBITDA is zero or negative. */
export const times = (v: number, digits = 1) => (Math.abs(v) > 9999 ? "n/m" : `${v.toFixed(digits)}x`);
export const percent = (v: number, digits = 1) => `${v < 0 ? "−" : ""}${Math.abs(v).toFixed(digits)}%`;
/** For sentences: "$1.01 billion", "$380 million". */
export const big = (v: number) => (Math.abs(v) >= 999.5 ? `$${(v / 1000).toFixed(2)} billion` : `$${Math.round(v)} million`);
/** 100 basis points is "1 point", 25 is "0.25 points". */
export const points = (bp: number) => { const size = Math.abs(bp) / 100; return `${size} ${size === 1 ? "point" : "points"}`; };

/* ---------- Inputs ---------- */

/** A case: the deal, the company it belongs to, the stress test, and what is on screen. */
export type DealCase = Deal & { company: string; miss: number; shock: number; distress: number; stress: boolean; tab: string };
export const TABS: Record<string, string> = {
  structure: "Structure", cash: "Cash flow", returns: "Returns", stress: "Stress test", tables: "Sensitivity", memo: "Credit memo",
};
/** `short` is the name of the input in a copied link. */
export type Field = [key: Exclude<keyof Deal, "follow_forwards">, short: string, label: string, unit: string, min: number, max: number, step: number];
export const GROUPS: Record<string, Field[]> = {
  Company: [
    ["revenue", "rv", "Revenue", "$ million", 50, 5000, 10], ["margin", "mg", "EBITDA margin", "%", 3, 60, 0.5],
    ["growth", "gr", "Revenue growth", "% a year", -10, 25, 0.5], ["margin_gain", "mi", "Margin gain", "points a year", -3, 3, 0.1],
    ["capex", "cx", "Capex", "% of revenue", 0, 20, 0.5], ["depreciation", "dp", "Depreciation", "% of revenue", 0, 20, 0.5],
    ["working_capital", "wc", "Working capital", "% of revenue", -20, 40, 1], ["tax", "tx", "Tax rate", "%", 0, 40, 1],
  ],
  Price: [
    ["entry_multiple", "in", "Buy at", "x EBITDA", 4, 20, 0.25], ["exit_multiple", "out", "Sell at", "x EBITDA", 4, 20, 0.25],
    ["hold", "yr", "Hold for", "years", 3, 7, 1], ["min_cash", "mc", "Minimum cash", "$ million", 0, 300, 5],
    ["deal_fee", "df", "Deal fees", "% of price", 0, 5, 0.25], ["financing_fee", "ff", "Financing fees", "% of debt", 0, 5, 0.25],
  ],
  "Term loan": [
    ["loan_turns", "tl", "Size", "x EBITDA", 0, 7, 0.25], ["loan_spread", "ts", "Margin over SOFR", "bp", 150, 900, 25],
    ["loan_price", "tp", "Issue price", "of 100", 90, 100, 0.25], ["floor", "fl", "SOFR floor", "%", 0, 4, 0.25],
    ["amortization", "am", "Scheduled payments", "% a year", 0, 10, 0.5], ["sweep", "sw", "Cash sweep", "% of spare cash", 0, 100, 5],
  ],
  Notes: [
    ["secured_turns", "sn", "Secured notes", "x EBITDA", 0, 4, 0.25], ["secured_spread", "ss", "Secured spread", "bp over Treasury", 100, 900, 25],
    ["unsecured_turns", "un", "Unsecured notes", "x EBITDA", 0, 4, 0.25], ["unsecured_spread", "us", "Unsecured spread", "bp over Treasury", 100, 1200, 25],
  ],
  Revolver: [
    ["revolver_size", "rc", "Size", "$ million", 0, 600, 5], ["revolver_spread", "rs", "Margin over SOFR", "bp", 100, 700, 25],
    ["undrawn_fee", "uf", "Fee on unused part", "%", 0, 1, 0.125], ["covenant_cushion", "cc", "Covenant cushion", "%", 10, 60, 5],
  ],
};
export const MISS = { min: 0, max: 60, step: 1 }, SHOCK = { min: -200, max: 400, step: 25 }, DISTRESS = { min: 2, max: 10, step: 0.25 };

/** A company's own plan, before anyone moves an input. data/defaults.json is worked out with the same stress test. */
export const planOf = (companies: Company[], name: string): DealCase => ({
  ...companies.find((c) => c.name === name)!.deal, company: name, miss: 20, shock: 100, distress: 6, stress: false, tab: "structure",
});
/** What a link is compared with: the plan of the company on screen. The company itself is written too, unless it is the first one. */
export const startOf = (companies: Company[]) => (now: DealCase): DealCase => ({ ...planOf(companies, now.company), company: companies[0].name });

/** What each input may be when it is read from an address. */
export function dealRules(companies: string[]): Rules<DealCase> {
  const amounts = Object.values(GROUPS).flat().map(([key, name, , , min, max, step]) => [key, { name, min, max, step, whole: key === "hold" }]);
  return {
    ...(Object.fromEntries(amounts) as Rules<Omit<Deal, "follow_forwards">>), follow_forwards: { name: "fw", onOff: true },
    company: { name: "co", options: companies }, tab: { name: "t", options: Object.keys(TABS) }, stress: { name: "st", onOff: true },
    miss: { name: "ms", ...MISS }, shock: { name: "sh", ...SHOCK }, distress: { name: "ds", ...DISTRESS },
  };
}

/** Cases to try. Each one changes the company's own plan, so it works for all three. */
export const CASES: { name: string; hint: (plan: Deal) => string; change: (plan: Deal) => Partial<DealCase>; says: (plan: Deal, now: DealCase) => string }[] = [
  {
    name: "As planned", hint: (p) => `Sales grow ${p.growth}% a year`, change: () => ({}),
    says: (p) => `This is what the owners hope for: sales grow ${p.growth}% a year, and a buyer later pays ${p.exit_multiple} times yearly profit.`,
  },
  {
    name: "Rates jump 2 points", hint: () => "The loan costs more", change: () => ({ stress: true, miss: 0, shock: 200 }),
    says: () => "Rates are 2 points higher than markets expect, from the first year. The loan gets dearer at once. The notes do not, because their rate is fixed.",
  },
  {
    name: "Sales fall short", hint: () => "They shrink 3% a year", change: () => ({ growth: -3, margin_gain: 0 }),
    says: (p) => `Sales shrink 3% a year instead of growing ${p.growth}%, and the company gets no better at turning sales into profit.`,
  },
  {
    name: "Too much debt", hint: (p) => `A loan of ${Math.min(7, p.loan_turns + 2.5)} years of profit`, change: (p) => ({ loan_turns: Math.min(7, p.loan_turns + 2.5) }),
    says: (p, now) => `The loan is ${now.loan_turns} times yearly profit instead of ${p.loan_turns}, so the owners put in less of their own money.`,
  },
  {
    name: "Pay too much", hint: (p) => `A price of ${p.entry_multiple + 4} years of profit`, change: (p) => ({ entry_multiple: p.entry_multiple + 4 }),
    says: (p, now) => `The owners pay ${now.entry_multiple} times yearly profit instead of ${p.entry_multiple}. The company itself is exactly the same.`,
  },
];

/* ---------- Results ---------- */

/**
 * Where the owners' gain came from. The same sum as value_bridge in analytics/lbo.py, which covers only the plan.
 * It uses nothing but the finished run, so the parts always add up to the gain. `lenders` is a loss that the lenders take,
 * because the owners cannot lose more than they put in.
 */
export function bridgeOf(run: Run) {
  const last = run.years[run.years.length - 1], end = run.exits[run.exits.length - 1], paid = run.price / run.ebitda;
  const growth = (last.ebitda - run.ebitda) * paid, multiple = last.ebitda > 0 ? end.value - last.ebitda * paid : 0;
  const debt = run.debt - run.uses["Cash kept"] - (last.debt - last.cash);
  const fees = -(run.uses["Deal fees"] + run.uses["Financing costs"]);
  const left = end.equity - run.equity - growth - multiple - debt - fees;
  return { growth, multiple, debt, fees, lenders: left > 1e-6 ? left : 0 };
}
