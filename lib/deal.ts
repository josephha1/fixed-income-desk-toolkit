// Shapes returned by analytics/lbo.py. Money is in $ millions, rates and shares in %.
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
