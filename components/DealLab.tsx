"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import CreditMemo, { type Memo } from "./CreditMemo";
import { Bridge, CashPipes, DebtTanks, HeatTable, PressureDial, Ratio, RecoveryCups, SourcesAndUses, lower } from "./DealCharts";
import { Figure, Fills, Segmented, Swatch } from "./DealParts";
import Hero from "./Hero";
import Slider from "./Slider";
import { million, percent, times, type Company, type Deal, type DealResult, type Run, type Tables, type Year } from "@/lib/deal";
import { usePython } from "@/lib/engine";
import { formatBp, formatDate, formatYield } from "@/lib/format";
import { signed } from "@/lib/money";
import type { Curve } from "@/lib/types";

type Props = { latest: Curve; sofr: { date: string; sofr: number }; companies: Company[]; opening: DealResult; openingTables: Tables; openingMemo: Memo };
type Field = [key: keyof Deal, label: string, unit: string, min: number, max: number, step: number];

const GROUPS: Record<string, Field[]> = {
  Company: [
    ["revenue", "Revenue", "$ million", 50, 5000, 10], ["margin", "EBITDA margin", "%", 3, 60, 0.5],
    ["growth", "Revenue growth", "% a year", -10, 25, 0.5], ["margin_gain", "Margin gain", "points a year", -3, 3, 0.1],
    ["capex", "Capex", "% of revenue", 0, 20, 0.5], ["depreciation", "Depreciation", "% of revenue", 0, 20, 0.5],
    ["working_capital", "Working capital", "% of revenue", -20, 40, 1], ["tax", "Tax rate", "%", 0, 40, 1],
  ],
  Price: [
    ["entry_multiple", "Buy at", "x EBITDA", 4, 20, 0.25], ["exit_multiple", "Sell at", "x EBITDA", 4, 20, 0.25],
    ["hold", "Hold for", "years", 3, 7, 1], ["min_cash", "Minimum cash", "$ million", 0, 300, 5],
    ["deal_fee", "Deal fees", "% of price", 0, 5, 0.25], ["financing_fee", "Financing fees", "% of debt", 0, 5, 0.25],
  ],
  "Term loan": [
    ["loan_turns", "Size", "x EBITDA", 0, 7, 0.25], ["loan_spread", "Margin over SOFR", "bp", 150, 900, 25],
    ["loan_price", "Issue price", "of 100", 90, 100, 0.25], ["floor", "SOFR floor", "%", 0, 4, 0.25],
    ["amortization", "Scheduled payments", "% a year", 0, 10, 0.5], ["sweep", "Cash sweep", "% of spare cash", 0, 100, 5],
  ],
  Notes: [
    ["secured_turns", "Secured notes", "x EBITDA", 0, 4, 0.25], ["secured_spread", "Secured spread", "bp over Treasury", 100, 900, 25],
    ["unsecured_turns", "Unsecured notes", "x EBITDA", 0, 4, 0.25], ["unsecured_spread", "Unsecured spread", "bp over Treasury", 100, 1200, 25],
  ],
  Revolver: [
    ["revolver_size", "Size", "$ million", 0, 600, 5], ["revolver_spread", "Margin over SOFR", "bp", 100, 700, 25],
    ["undrawn_fee", "Fee on unused part", "%", 0, 1, 0.125], ["covenant_cushion", "Covenant cushion", "%", 10, 60, 5],
  ],
};
const TABS = ["Structure", "Cash flow", "Returns", "Stress test", "Sensitivity", "Credit memo"] as const;
const DISTRESS = 6;

export default function DealLab({ latest, sofr, companies, opening, openingTables, openingMemo }: Props) {
  const [company, setCompany] = useState(companies[0]);
  const [deal, setDeal] = useState(companies[0].deal);
  const [group, setGroup] = useState("Term loan");
  const [tab, setTab] = useState<(typeof TABS)[number]>("Structure");
  const [miss, setMiss] = useState(20);
  const [shock, setShock] = useState(100);
  const [distress, setDistress] = useState(DISTRESS);

  const market = { par_yields: latest.yields, sofr: sofr.sofr };
  const { result: r, error, ready } = usePython<DealResult>("deal_lab", { deal, ...market, ebitda_shock: miss, rate_shock: shock, distress_multiple: distress }, opening);

  const { plan, stressed } = r;
  const first = plan.years[0], last = plan.years[plan.years.length - 1], end = plan.exits[plan.exits.length - 1];
  const set = (key: keyof Deal, value: number | boolean) => setDeal((d) => ({ ...d, [key]: value }));
  const lowestCover = (years: Year[]) => Math.min(...years.map((y) => y.interest_cover));
  const mostDebt = Math.max(plan.debt / plan.ebitda, Math.min(last.leverage, 25), 1);
  const equityShare = (plan.equity / Object.values(plan.uses).reduce((a, b) => a + b, 0)) * 100;

  return (
    <>
      <Hero title={"Buy the company.\nSurvive the debt."} image="woolworth">
        Build a leveraged buyout priced off today&apos;s SOFR and Treasury yields, then find out what breaks first.
      </Hero>
      <Fills />
      <div className="title">
        <Segmented label="Sample company" className="companies" options={companies.map((c) => c.company)} value={company.company} disabled={!ready}
          onPick={(name) => { const c = companies.find((x) => x.company === name)!; setCompany(c); setDeal(c.deal); }} />
        <button className="btn" disabled={!ready || deal === company.deal} onClick={() => setDeal(company.deal)}>Reset inputs</button>
      </div>
      <p className="move"><b>{company.company} is made up.</b> {company.about} The rates are real: SOFR was {formatYield(sofr.sofr)} on {formatDate(sofr.date)}, and Treasuries are from {formatDate(latest.date)}.</p>
      {error && <p className="problem" role="alert">{error}</p>}

      <div className="vitals">
        <div className="vital lead-vital"><span>Sponsor return (IRR)</span><b><Figure value={end.irr} format={percent} /></b><small>{times(end.moic, 2)} money back in {deal.hold} years</small></div>
        <div className="vital"><Ratio inner={1} outer={Math.min(plan.debt / plan.ebitda, 25)} most={mostDebt} solid="outer" />
          <div><span>Debt at close</span><b><Figure value={plan.debt / plan.ebitda} format={times} /></b><small>{million(plan.debt)}, equity is {Math.round(equityShare)}%</small></div></div>
        <div className="vital"><Ratio inner={1} outer={Math.min(last.leverage, 25)} most={mostDebt} solid="outer" />
          <div><span>Debt at exit</span><b><Figure value={last.leverage} format={times} /></b><small>{plan.debt ? repaid(plan.debt, last.debt) : "No debt used"}</small></div></div>
        <div className="vital"><Ratio inner={1} outer={first.interest_cover} most={Math.max(first.interest_cover, 1)} solid="inner" />
          <div><span>Interest cover, year 1</span><b><Figure value={first.interest_cover} format={times} /></b><small>EBITDA divided by interest</small></div></div>
        <p>Circle areas are to scale. An outlined circle is one year of EBITDA. A solid circle is the debt, or the interest, set against it.</p>
      </div>

      <div className="grid inputs deal">
        <section className="panel dials">
          <Segmented label="Inputs" className="small" options={Object.keys(GROUPS)} value={group} onPick={setGroup} />
          {GROUPS[group].map(([key, label, unit, min, max, step]) => (
            <Slider key={key} label={label} unit={unit} value={deal[key] as number} min={min} max={max} step={step} disabled={!ready} onChange={(v) => set(key, v)} />
          ))}
          {group === "Term loan" && (
            <label className="check" style={{ marginTop: 16 }}>
              <input type="checkbox" checked={deal.follow_forwards} disabled={!ready} onChange={(e) => set("follow_forwards", e.target.checked)} />
              Let rates follow Treasury forwards
            </label>
          )}
        </section>

        <div className="stack">
          <Segmented label="Results" className="views" options={[...TABS]} value={tab} onPick={(t) => setTab(t as (typeof TABS)[number])} />

          {tab === "Structure" && <>
            <section className="panel pool"><h2>Sources and uses</h2><SourcesAndUses run={plan} />
              <p className="lead">The height of each layer is its true share of the money. Both sides always reach the same level, because every dollar raised is a dollar used.</p></section>
            <section className="panel soft">
              <h2>What each lender charges</h2>
              <div className="scroll"><table>
                <thead><tr><th>Layer</th><th>Amount</th><th>Built from</th><th>Rate, year 1</th></tr></thead>
                <tbody>
                  <tr><td><Swatch fill="revolver" />Revolver</td><td>{million(deal.revolver_size)} limit</td><td>SOFR {formatYield(first.base_rate)} {formatBp(deal.revolver_spread)}</td><td>{formatYield(first.base_rate + deal.revolver_spread / 100)}</td></tr>
                  <tr><td><Swatch fill="loan" />Term loan</td><td>{million(plan.sources["Term loan"])}</td><td>SOFR {formatYield(Math.max(first.base_rate, deal.floor))} {formatBp(deal.loan_spread)}</td><td>{formatYield(first.loan_rate)}</td></tr>
                  <tr><td><Swatch fill="secured" />Secured notes</td><td>{million(plan.sources["Secured notes"])}</td><td>Treasury {formatYield(plan.coupons.secured - deal.secured_spread / 100)} {formatBp(deal.secured_spread)}</td><td>{formatYield(plan.coupons.secured)}</td></tr>
                  <tr><td><Swatch fill="unsecured" />Unsecured notes</td><td>{million(plan.sources["Unsecured notes"])}</td><td>Treasury {formatYield(plan.coupons.unsecured - deal.unsecured_spread / 100)} {formatBp(deal.unsecured_spread)}</td><td>{formatYield(plan.coupons.unsecured)}</td></tr>
                </tbody>
              </table></div>
              <p className="lead">{deal.follow_forwards
                ? "Year 1 uses the average rate that Treasury forwards imply for the year. They stand in for the SOFR curve, which needs a paid license."
                : "SOFR is held at its latest level for the whole deal."}</p>
            </section>
          </>}

          {tab === "Cash flow" && <>
            <CashFlow run={plan} />
            <YearTable years={plan.years} covenant={plan.covenant} />
          </>}

          {tab === "Returns" && <>
            <section className="panel pool"><h2>Where the return comes from</h2>
              <Bridge start={plan.equity} end={end.equity} parts={Object.entries(r.bridge).filter(([k]) => k !== "Total gain")} />
            </section>
            <section className="panel soft">
              <h2>When to sell</h2>
              <div className="scroll"><table>
                <thead><tr><th>Sell after</th><th>Company value</th><th>Equity</th><th>Money back</th><th>IRR</th></tr></thead>
                <tbody>{plan.exits.map((e) => <tr key={e.year}><td>Year {e.year}</td><td>{million(e.value)}</td><td>{million(e.equity)}</td><td>{times(e.moic, 2)}</td><td><b>{percent(e.irr)}</b></td></tr>)}</tbody>
              </table></div>
              <p className="lead">Money back is the simple multiple. IRR also counts time, so the same multiple earned sooner gives a higher IRR.</p>
            </section>
          </>}

          {tab === "Stress test" && <>
            <section className="panel pool">
              <h2>What breaks first?</h2>
              <p className="verdict" role="status">{verdict(r.breaks, miss, shock)}</p>
              <div className="chart"><PressureDial breaks={r.breaks} miss={miss} disabled={!ready} onMiss={setMiss} /></div>
              <div className="grid even">
                <Slider label="EBITDA misses the plan by" unit="%" value={miss} min={0} max={60} step={1} disabled={!ready} onChange={setMiss} />
                <Slider label="Rates rise by" unit="bp" value={shock} min={-200} max={400} step={25} disabled={!ready} onChange={setShock} />
              </div>
              <p className="lead">Each numbered mark is a limit, placed at the EBITDA miss that breaks it. The miss applies every year, starting in year 1. The circle in the middle fills as you use up the room before the first break. You can drag the round handle on the dial.</p>
            </section>
            <section className="panel soft">
              <h2>{r.stressed_problems.length ? `First problem: year ${r.stressed_problems[0].year}` : "The deal survives this case"}</h2>
              <p>{r.stressed_problems.length ? `${r.stressed_problems[0].text}.` : "Interest, scheduled payments and liquidity all hold."}{" "}
                The sponsor&apos;s IRR goes from {percent(end.irr)} to {percent(stressed.exits[stressed.exits.length - 1].irr)}, and the lowest interest cover is {times(lowestCover(stressed.years), 2)}.{" "}
                {r.stressed_problems.length > 0 && "This is the most serious problem in the earliest year that has one. The dial above asks a different question: which limit goes at the smallest miss."}</p>
              <div className="cases">
                {[0, 100, 200].map((rate) => (
                  <div key={rate}><h3>{rate ? `Rates +${rate} bp` : "Rates as priced"}</h3>
                    {r.grid.filter((g) => g.rate === rate).map((g) => (
                      <button key={g.miss} className={g.first ? "fails" : g.fixed_cover < 1.2 ? "tight" : "holds"} aria-pressed={g.miss === miss && rate === shock} disabled={!ready} onClick={() => { setMiss(g.miss); setShock(rate); }}>
                        <span>{g.miss ? `EBITDA −${g.miss}%` : "On plan"}</span><b>{percent(g.irr)} IRR</b>
                        <small>{g.first ? `Year ${g.first.year}: ${g.first.text}` : g.fixed_cover < 1.2 ? `Tight, covers charges ${times(g.fixed_cover, 2)}` : `Covers charges ${times(g.fixed_cover, 2)}`}</small>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </section>
            <section className="panel pool">
              <h2>If it is sold in distress</h2>
              <Slider label="Distressed price" unit="x stressed EBITDA" value={distress} min={2} max={10} step={0.25} disabled={!ready} onChange={setDistress} />
              <RecoveryCups rows={r.recovery} />
              <p className="lead">Senior lenders are paid first, after 5% for the cost of the process. Only money left over spills into the next cup. This uses the stressed case at the end of year {deal.hold}.</p>
            </section>
            <YearTable years={stressed.years} covenant={stressed.covenant} title="The stressed case, year by year" />
          </>}

          {tab === "Sensitivity" && <Sensitivity args={{ deal, ...market }} opening={openingTables} isOpening={deal === companies[0].deal} blocked={error} />}

          {tab === "Credit memo" && (
            <CreditMemo
              opening={openingMemo} blocked={error}
              isOpening={deal === companies[0].deal && miss === 20 && shock === 100 && distress === DISTRESS}
              args={{ deal, company: company.company, result: r, ebitda_shock: miss, rate_shock: shock, distress_multiple: distress, curve_date: latest.date, sofr_date: sofr.date, sofr: sofr.sofr }}
            />
          )}
        </div>
      </div>

      <section className="panel three ideas">
        <div><h2>The idea of an LBO</h2><p>A sponsor buys a company mostly with borrowed money. The company&apos;s own cash repays the lenders, and the sponsor keeps what is left when it sells.</p></div>
        <div><h2>Maintenance and springing</h2><p>Most large term loans have no regular leverage test. The revolver usually has one that switches on only when a lot is drawn. Here that is 40% of the limit.</p></div>
        <div><h2>What this leaves out</h2><p>Quarterly payments, call protection, extra acquisitions and management options. Interest is charged on opening balances, which slightly overstates it while debt falls.</p></div>
      </section>
    </>
  );
}

const repaid = (before: number, after: number) => {
  const share = Math.round((1 - after / before) * 100);
  return share < 0 ? `Debt grew by ${-share}%` : `${share}% repaid`;
};

/** Names the first limit to break, in words. */
function verdict(breaks: DealResult["breaks"], miss: number, shock: number) {
  const first = breaks[0], rates = shock ? ` with rates ${formatBp(shock)}` : "";
  if (first.miss == null) return `Nothing breaks${rates}, even at a 95% miss.`;
  const name = lower(first.name), broken = breaks.filter((b) => b.miss != null && miss >= b.miss).length;
  if (first.miss === 0) return `Already broken${rates}, before any EBITDA miss: ${name}.`;
  if (broken) return `First to break${rates}: ${name}, at a ${first.miss.toFixed(1)}% miss. ${broken === 1 ? "The other limits hold." : `${broken} of ${breaks.length} limits are now broken.`}`;
  return `Everything holds at a ${miss}% miss${rates}. First to break would be: ${name}, at a ${first.miss.toFixed(1)}% miss.`;
}

/** The debt tanks and, for the year you pick, where that year's cash went. */
function CashFlow({ run }: { run: Run }) {
  const [year, setYear] = useState(1);
  const [playing, setPlaying] = useState(false);
  const last = run.years.length, picked = Math.min(year, last), flowYear = Math.max(picked, 1);

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => { if (picked < last) setYear(picked + 1); else setPlaying(false); }, 1300);
    return () => clearTimeout(timer);
  }, [playing, picked, last]);

  return (
    <section className="panel pool">
      <div className="title"><h2>Paying down the debt</h2>
        <button className="btn" onClick={() => { if (!playing) setYear(picked === last ? 0 : picked); setPlaying(!playing); }}>{playing ? "Pause" : "Play the years"}</button></div>
      <DebtTanks run={run} picked={picked} onPick={(n) => { setPlaying(false); setYear(n); }} />
      <h2 className="second">Where the cash goes in year {flowYear}</h2>
      <CashPipes run={run} year={flowYear} />
    </section>
  );
}

/** Four tables, each cell a full run of the model. They are worked out only while this tab is open, which keeps the sliders quick on the others. */
function Sensitivity({ args, opening, isOpening, blocked }: { args: object; opening: Tables; isOpening: boolean; blocked: string | null }) {
  // The headline figures are drawn first. The hundred cells follow a moment later, so a drag never waits for them.
  const text = useDeferredValue(JSON.stringify(args));
  const { result: tables, ready } = usePython<Tables>("sensitivities", useMemo(() => JSON.parse(text) as object, [text]), opening);
  if (blocked) return <section className="panel soft"><h2>No tables for these inputs</h2><p className="lead">The model cannot run this deal. The message above says why.</p></section>;
  if (!ready && !isOpening) return <section className="panel soft"><h2>Working out the tables</h2><p className="lead">Python is still loading.</p></section>;
  return (
    <>
      {tables.entry_exit && <HeatTable title="Price paid and price sold" note="Sponsor IRR. The outlined cell is your deal." table={tables.entry_exit} rowName="Buy at" columnName="Sell at" row={times} column={times} />}
      {tables.leverage_irr && <HeatTable title="More debt, more return?" note="Sponsor IRR. Every layer of debt is scaled up or down together." table={tables.leverage_irr} rowName="Debt" columnName="Sell at" row={(v) => times(v, 2)} column={times} />}
      {tables.leverage_rates && <HeatTable title="And what it does to safety" note="Lowest fixed charge cover in any year. Below 1.00x, cash flow does not cover interest and scheduled payments." table={tables.leverage_rates} rowName="Debt" columnName="Change in rates" row={(v) => times(v, 2)} column={(v) => (v ? formatBp(v) : "None")} show="cover" />}
      {tables.growth_margin && <HeatTable title="Is the plan realistic?" note="Sponsor IRR under different operating plans." table={tables.growth_margin} rowName="Growth" columnName="Margin gain a year" row={(v) => percent(v)} column={(v) => `${signed(v, 1)} pts`} />}
    </>
  );
}

function YearTable({ years, covenant, title = "Year by year" }: { years: Year[]; covenant: number; title?: string }) {
  const rows: [string, (y: Year) => string, ((y: Year) => boolean)?][] = [
    ["EBITDA", (y) => million(y.ebitda)],
    ["Taxes", (y) => million(-y.tax)],
    ["Capex", (y) => million(-y.capex)],
    ["Interest", (y) => million(-y.interest)],
    ["Free cash flow", (y) => million(y.free_cash), (y) => y.free_cash < 0],
    ["Scheduled payments", (y) => million(-y.scheduled)],
    ["Cash sweep", (y) => million(-y.sweep)],
    ["Revolver drawn (repaid)", (y) => million(y.draw - y.repaid)],
    ["Debt to EBITDA", (y) => times(y.leverage)],
    ["Interest cover", (y) => times(y.interest_cover, 2), (y) => y.interest_cover < 1],
    ["Fixed charge cover", (y) => times(y.fixed_charge_cover, 2), (y) => y.fixed_charge_cover < 1],
    ["Free cash flow to debt", (y) => percent(y.fcf_to_debt)],
    ["Cash plus unused revolver", (y) => million(y.liquidity), (y) => y.liquidity < 1],
    ["EBITDA cushion to covenant", (y) => (y.headroom < -9999 ? "n/m" : percent(y.headroom, 0)), (y) => y.headroom < 0],
  ];
  return (
    <section className="panel soft">
      <h2>{title}</h2>
      <div className="scroll">
        <table>
          <thead><tr><th>$ million</th>{years.map((y) => <th key={y.year}>Year {y.year}</th>)}</tr></thead>
          <tbody>{rows.map(([name, show, bad]) => (
            <tr key={name} className={name === "Free cash flow" ? "sum" : ""}><td>{name}</td>{years.map((y) => <td key={y.year} className={bad?.(y) ? "down" : ""}>{show(y)}</td>)}</tr>
          ))}</tbody>
        </table>
      </div>
      <p className="lead">
        The working capital change is included in free cash flow.{" "}
        {covenant <= 0 ? "There is no first lien debt beyond cash at closing, so the revolver has no covenant to test." : `The revolver covenant is first lien debt, less cash, of no more than ${times(covenant)} EBITDA.`}
        {covenant > 0 && (years.some((y) => y.covenant_tested) ? " It is being tested in this case, because over 40% of the revolver is drawn." : " It is not being tested here, because 40% or less of the revolver is drawn.")}
        {years.some((y) => y.ebitda <= 0) && " n/m means not meaningful, because EBITDA is zero or negative."}
      </p>
    </section>
  );
}
