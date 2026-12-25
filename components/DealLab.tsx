"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import CreditMemo, { type Memo } from "./CreditMemo";
import { CashPipes, DebtTanks, HeatTable, PressureDial, Ratio, RecoveryCups, SourcesAndUses, lower } from "./DealCharts";
import { Figure, Fills, Part, Segmented, Swatch } from "./DealParts";
import Hero from "./Hero";
import LabBridge, { type Step } from "./LabBridge";
import LabCase, { LabNumber, LabSay } from "./LabCase";
import Slider from "./Slider";
import Term from "./Term";
import Words from "./Words";
import {
  CASES, DISTRESS, GROUPS, MISS, SHOCK, TABS, big, bridgeOf, dealRules, million, percent, planOf, points, startOf, times,
  type Company, type Deal, type DealCase, type DealResult, type Run, type Tables, type Year,
} from "@/lib/deal";
import { usePython } from "@/lib/engine";
import { formatBp, formatDate, formatYield } from "@/lib/format";
import { signed } from "@/lib/money";
import { saveCsv, useCase } from "@/lib/share";
import type { Curve } from "@/lib/types";

type Props = { latest: Curve; sofr: { date: string; sofr: number }; companies: Company[]; opening: DealResult; openingTables: Tables; openingMemo: Memo };

const RUNS = ["On plan", "Under stress"];

export default function DealLab({ latest, sofr, companies, opening, openingTables, openingMemo }: Props) {
  const rules = useMemo(() => dealRules(companies.map((c) => c.name)), [companies]);
  const [first] = useState(() => planOf(companies, companies[0].name));
  const { inputs, aim, set, go, link } = useCase<DealCase>(rules, first, startOf(companies));
  const [group, setGroup] = useState("Term loan");
  const { company: name, miss, shock, distress, stress: wanted, tab, ...deal } = inputs;
  const company = companies.find((c) => c.name === name)!, own = planOf(companies, name);

  const market = { par_yields: latest.yields, sofr: sofr.sofr };
  const { result: r, error, ready } = usePython<DealResult>("deal_lab", { deal, ...market, ebitda_shock: miss, rate_shock: shock, distress_multiple: distress }, opening);

  const matches = (goal: DealCase) => (Object.keys(goal) as (keyof DealCase)[]).every((key) => key === "tab" || goal[key] === aim[key]);
  const isOpening = name === first.company && (Object.keys(deal) as (keyof Deal)[]).every((key) => deal[key] === first[key]);
  const isFirstTest = isOpening && miss === first.miss && shock === first.shock && distress === first.distress;
  const waiting = !ready && !error && !isFirstTest;     // a case came with the link, and Python is not here yet

  const { plan, stressed } = r;
  const stress = wanted && (miss !== 0 || shock !== 0);
  const run = stress ? stressed : plan;                 // everything above the tabs shows this run
  const year1 = run.years[0], last = run.years[run.years.length - 1], end = run.exits[run.exits.length - 1], planned = plan.exits[plan.exits.length - 1];
  const hold = `${run.years.length} years`, going = [miss && `profits ${miss}% below plan`, shock && `rates ${points(shock)} ${shock > 0 ? "higher" : "lower"}`].filter(Boolean).join(" and ");
  const lowestCover = (years: Year[]) => Math.min(...years.map((y) => y.interest_cover));
  const mostDebt = Math.max(plan.debt / plan.ebitda, Math.min(last.leverage, 25), 1);
  const testStress = (change: Partial<DealCase>) => set({ ...change, stress: true });
  const changed = (Object.keys(own) as (keyof DealCase)[]).filter((key) => key !== "tab" && key !== "stress" && own[key] !== aim[key]).length;

  const gain = end.equity >= run.equity, rate = <LabNumber value={Math.abs(end.irr)} format={percent} />;
  const outcome = end.equity <= 0 ? ["All of it is gone."] : [gain ? "That is " : "That is a loss of ", rate, stress ? ` a year, not ${percent(planned.irr)}.` : " a year."];
  const say = waiting
    ? <LabSay shape="wait">Python is loading. It works out the case in your link next.</LabSay>
    : <LabSay shape={stress ? "stress" : "plan"}>
        The owners put in <LabNumber value={run.equity} format={big} />. {stress ? `With ${going}, they get back` : `After ${hold} they get back`} <LabNumber value={end.equity} format={big} />{stress ? ` after ${hold}. ` : ". "}{outcome}
      </LabSay>;

  function save() {
    const years = (title: string, one: Run) => [[title, ...one.years.map((y) => `Year ${y.year}`)], ...YEAR_ROWS.map(([label, value]) => [label, ...one.years.map(value)])];
    const both = (label: string, value: (one: Run) => number) => [label, value(plan), value(stressed)];
    const sources: [string, keyof ReturnType<typeof bridgeOf>][] = [["EBITDA growth", "growth"], ["Change in multiple", "multiple"], ["Debt paid down", "debt"], ["Fees", "fees"], ["Loss left with lenders", "lenders"]];
    saveCsv(`deal-lab-${company.company.toLowerCase().replaceAll(" ", "-")}`, [
      [`${company.company} is a made-up company. The interest rates are real.`], [`SOFR on ${formatDate(sofr.date)}, %`, sofr.sofr], [`Treasury curve of ${formatDate(latest.date)}, 10-year yield, %`, latest.yields["10Y"] ?? null], [],
      ["Input", "This case", "The plan", "Unit"], ...Object.entries(GROUPS).flatMap(([title, fields]) => fields.map(([key, , label, unit]) => [`${title}: ${label}`, deal[key], own[key], unit])),
      ["Rates follow Treasury forwards", deal.follow_forwards ? "yes" : "no", own.follow_forwards ? "yes" : "no", ""],
      ["Stress test: EBITDA misses the plan by", miss, 0, "%"], ["Stress test: rates rise by", shock, 0, "bp"], [],
      ["Money in $ million", "On plan", "Under stress"], both("Owners put in", (o) => o.equity), both("Lenders put in", (o) => o.debt), both("Owners get back", (o) => o.exits[o.exits.length - 1].equity),
      both("Return a year (IRR), %", (o) => o.exits[o.exits.length - 1].irr), both("Money back, times", (o) => o.exits[o.exits.length - 1].moic), ...sources.map(([label, key]) => both(label, (o) => bridgeOf(o)[key])), [],
      ...years("On plan", plan), [], ...years("Under stress", stressed),
    ]);
  }

  return (
    <>
      <Hero title={"Buy the company.\nSurvive the debt."} image="woolworth">
        Buy a company with mostly borrowed money, priced off today&apos;s real interest rates, and find out what breaks first.
      </Hero>
      <Fills />
      <div className="lab-made">
        <Segmented label="Made-up company" className="companies" options={companies.map((c) => c.company)} value={company.company} disabled={!ready}
          onPick={(picked) => go({ ...planOf(companies, companies.find((c) => c.company === picked)!.name), tab })} />
        <p><b>{company.company} is made up.</b> {company.about} The interest rates are real: <Term id="sofr">SOFR</Term> was {formatYield(sofr.sofr)} on {formatDate(sofr.date)}, and Treasury yields are from {formatDate(latest.date)}.</p>
      </div>
      {error && <p className="problem" role="alert">{error}</p>}

      <LabCase
        say={say} now={aim} disabled={!ready} link={link} save={save} restart={() => go({ ...own, tab })}
        choices={CASES.map((c) => { const goal = { ...own, ...c.change(own), tab }; return { name: c.name, hint: c.hint(own), says: c.says(own, aim), on: matches(goal), pick: () => go(goal) }; })}
        own={changed ? `This is your own case. ${changed} ${changed === 1 ? "input differs" : "inputs differ"} from the plan.` : "You are looking at the plan under stress."}
      >
        {!waiting && <p>
          {plan.debt > 0.5 ? <>Lenders put in the other {big(plan.debt)}. That is {(plan.debt / plan.ebitda).toFixed(1)} times the company&apos;s yearly profit before interest, tax and depreciation (<Term id="ebitda">EBITDA</Term>).</> : "There are no lenders in this case."}{" "}
          {room(r.breaks, shock)}
        </p>}
      </LabCase>

      <section className="lab-band deep">
        <div className="title"><Words>From money in to money out</Words><Segmented label="Which case to show" options={RUNS} value={RUNS[Number(stress)]} disabled={!ready}
          onPick={(picked) => set(picked === RUNS[0] ? { stress: false } : { stress: true, ...(!miss && !shock && { miss: first.miss, shock: first.shock }) })} /></div>
        <p className="lab-look">
          Look for the tallest bar in the middle. That is where the return comes from. Each bar opens where the one before it closed: lime adds to the owners&apos; money, hollow white takes away.
          {stress && ` This is the case with ${going}.`} Tap a bar for the sum behind it.
        </p>
        <LabBridge steps={sourcesOf(run)} write={million} tick={million} />
      </section>

      <section className="lab-part vitals">
        <Words>What lenders look at first</Words>
        <p className="lab-look">Look for a small dark circle at the end. The less debt for each dollar of profit, the safer the loan.{stress && ` This is with ${going}.`}</p>
        <div className="vital"><Ratio inner={1} outer={Math.min(plan.debt / plan.ebitda, 25)} most={mostDebt} solid="outer" />
          <div><span>Debt on day one</span><b><Figure value={plan.debt / plan.ebitda} format={times} /></b><small>{million(plan.debt)}, or {(plan.debt / plan.ebitda).toFixed(1)} years of profit</small></div></div>
        <div className="vital"><Ratio inner={1} outer={Math.min(last.leverage, 25)} most={mostDebt} solid="outer" />
          <div><span>Debt after {hold}</span><b><Figure value={last.leverage} format={times} /></b><small>{plan.debt ? repaid(plan.debt, last.debt) : "No debt used"}</small></div></div>
        <div className="vital"><Ratio inner={1} outer={year1.interest_cover} most={Math.max(year1.interest_cover, 1)} solid="inner" />
          <div><span>Interest cover, year 1</span><b><Figure value={year1.interest_cover} format={times} /></b><small>Profit for each dollar of interest</small></div></div>
        <p className="lead">An outlined circle is one year of EBITDA. A solid circle is the debt, or the interest, set against it. The areas are to scale.</p>
      </section>

      <div className="deal lab-bench">
        <section className="dials">
          <h2>Change the deal</h2>
          <Segmented label="Inputs" className="small" options={Object.keys(GROUPS)} value={group} onPick={setGroup} />
          {GROUPS[group].map(([key, , label, unit, min, max, step]) => (
            <Slider key={key} label={label} unit={unit} value={deal[key]} min={min} max={max} step={step} disabled={!ready} onChange={(v) => set({ [key]: v })} />
          ))}
          {group === "Term loan" && (
            <label className="check">
              <input type="checkbox" checked={deal.follow_forwards} disabled={!ready} onChange={(e) => set({ follow_forwards: e.target.checked })} />
              Let rates follow Treasury forwards
            </label>
          )}
        </section>

        <div className="stack">
          <Segmented label="Results" className="views" options={Object.values(TABS)} value={TABS[tab]} onPick={(picked) => set({ tab: Object.keys(TABS).find((key) => TABS[key] === picked)! })} />

          {tab === "structure" && <>
            <Part deep title="Sources and uses" look="Look at how much of the left side is lime. That is the owners' own money, and it is lost first.">
              <SourcesAndUses run={plan} />
              <p className="lead">The height of each layer is its true share of the money. Both sides always reach the same level, because every dollar raised is a dollar used.</p>
            </Part>
            <Part title="What each lender charges" look="Compare the last column. Lenders who stand further back in the line usually ask for more.">
              <div className="scroll"><table className="charges">
                <thead><tr><th>Lender</th><th>Amount</th><th>Built from</th><th>Rate, year 1</th></tr></thead>
                <tbody>
                  <tr><td><Swatch fill="revolver" />Revolver</td><td>{million(deal.revolver_size)} limit</td><td>SOFR {formatYield(plan.years[0].base_rate)} {formatBp(deal.revolver_spread)}</td><td><b>{formatYield(plan.years[0].base_rate + deal.revolver_spread / 100)}</b></td></tr>
                  <tr><td><Swatch fill="loan" />Term loan</td><td>{million(plan.sources["Term loan"])}</td><td>SOFR {formatYield(Math.max(plan.years[0].base_rate, deal.floor))} {formatBp(deal.loan_spread)}</td><td><b>{formatYield(plan.years[0].loan_rate)}</b></td></tr>
                  <tr><td><Swatch fill="secured" />Secured notes</td><td>{million(plan.sources["Secured notes"])}</td><td>Treasury {formatYield(plan.coupons.secured - deal.secured_spread / 100)} {formatBp(deal.secured_spread)}</td><td><b>{formatYield(plan.coupons.secured)}</b></td></tr>
                  <tr><td><Swatch fill="unsecured" />Unsecured notes</td><td>{million(plan.sources["Unsecured notes"])}</td><td>Treasury {formatYield(plan.coupons.unsecured - deal.unsecured_spread / 100)} {formatBp(deal.unsecured_spread)}</td><td><b>{formatYield(plan.coupons.unsecured)}</b></td></tr>
                </tbody>
              </table></div>
              <p className="lead">A revolver is a credit line the company can draw on, like a credit card. {deal.follow_forwards
                ? "Year 1 uses the average rate that Treasury forwards imply for the year. They stand in for the SOFR curve, which needs a paid license."
                : "SOFR is held at its latest level for the whole deal."}</p>
            </Part>
          </>}

          {tab === "cash" && <>
            <CashFlow run={plan} />
            <YearTable years={plan.years} covenant={plan.covenant} />
          </>}

          {tab === "returns" && <>
            <Part deep title="The owners' share, year by year" look="Look for a year that adds less than the one before. Waiting longer then earns less a year. Each bar is the change in what the owners would get by selling at the end of that year.">
              <LabBridge steps={yearsOf(run)} write={million} tick={million} />
            </Part>
            <Part title="When to sell" look="Compare the last two columns. The same money back earned sooner is a higher return a year.">
              <div className="scroll"><table>
                <thead><tr><th>Sell after</th><th>Company value</th><th>Owners get</th><th>Money back</th><th>Return a year</th></tr></thead>
                <tbody>{run.exits.map((e) => <tr key={e.year}><td>Year {e.year}</td><td>{million(e.value)}</td><td>{million(e.equity)}</td><td>{times(e.moic, 2)}</td><td><b>{percent(e.irr)}</b></td></tr>)}</tbody>
              </table></div>
              <p className="lead">{stress ? `Both pictures show the case with ${going}. ` : ""}The desk calls the return a year the <Term id="irr">IRR</Term>, and the money back the <Term id="moic">multiple of money</Term>.</p>
            </Part>
          </>}

          {tab === "stress" && <>
            <Part deep title="What breaks first?" look="Look for the mark nearest to zero. The further round the dial it sits, the more can go wrong.">
              <p className="verdict" role="status">{verdict(r.breaks, miss, shock)}</p>
              <div className="chart"><PressureDial breaks={r.breaks} miss={miss} disabled={!ready} onMiss={(v) => testStress({ miss: v })} /></div>
              <div className="deal-two">
                <Slider label="EBITDA misses the plan by" unit="%" value={miss} {...MISS} disabled={!ready} onChange={(v) => testStress({ miss: v })} />
                <Slider label="Rates rise by" unit="bp" value={shock} {...SHOCK} disabled={!ready} onChange={(v) => testStress({ shock: v })} />
              </div>
              <p className="lead">Each numbered mark is a limit, placed at the EBITDA miss that breaks it. The miss applies every year, starting in year 1. The circle in the middle fills as you use up the room before the first break. You can drag the round handle on the dial.</p>
            </Part>
            <Part title={r.stressed_problems.length ? `First problem: year ${r.stressed_problems[0].year}` : "The deal survives this case"}
              look="Look for where the cards turn dark. Each card is one case, and a tap loads it.">
              <p>{r.stressed_problems.length ? `${r.stressed_problems[0].text}.` : "Interest, scheduled payments and liquidity all hold."}{" "}
                The owners&apos; return goes from {percent(planned.irr)} to {percent(stressed.exits[stressed.exits.length - 1].irr)} a year, and the lowest interest cover is {times(lowestCover(stressed.years), 2)}.{" "}
                {r.stressed_problems.length > 0 && "This is the most serious problem in the earliest year that has one. The dial above asks a different question: which limit goes at the smallest miss."}</p>
              <div className="cases">
                {[0, 100, 200].map((rate) => (
                  <div key={rate}><h3>{rate ? `Rates ${points(rate)} higher` : "Rates as expected"}</h3>
                    {r.grid.filter((g) => g.rate === rate).map((g) => (
                      <button key={g.miss} className={g.first ? "fails" : g.fixed_cover < 1.2 ? "tight" : "holds"} aria-pressed={g.miss === miss && rate === shock} disabled={!ready} onClick={() => go({ ...inputs, miss: g.miss, shock: rate, stress: true })}>
                        <span>{g.miss ? `EBITDA −${g.miss}%` : "On plan"}</span><b>{percent(g.irr)} a year</b>
                        <small>{g.first ? `Year ${g.first.year}: ${g.first.text}` : g.fixed_cover < 1.2 ? `Tight, covers charges ${times(g.fixed_cover, 2)}` : `Covers charges ${times(g.fixed_cover, 2)}`}</small>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </Part>
            <Part deep title="If it is sold in distress" look="Look for the first cup that is not full. Those lenders lose money, and everyone after them gets nothing.">
              <Slider label="Distressed price" unit="x stressed EBITDA" value={distress} {...DISTRESS} disabled={!ready} onChange={(v) => set({ distress: v })} />
              <RecoveryCups rows={r.recovery} />
              <p className="lead">Senior lenders are paid first, after 5% for the cost of the process. Only money left over spills into the next cup. This uses the stressed case at the end of year {deal.hold}.</p>
            </Part>
            <YearTable years={stressed.years} covenant={stressed.covenant} title="The stressed case, year by year" />
          </>}

          {tab === "tables" && <Sensitivity args={{ deal, ...market }} opening={openingTables} isOpening={isOpening} blocked={error} />}

          {tab === "memo" && (
            <CreditMemo
              opening={openingMemo} blocked={error} isOpening={isFirstTest}
              args={{ deal, company: company.company, result: r, ebitda_shock: miss, rate_shock: shock, distress_multiple: distress, curve_date: latest.date, sofr_date: sofr.date, sofr: sofr.sofr }}
            />
          )}
        </div>
      </div>

      <section className="lab-notes">
        <div><h2>The idea of an LBO</h2><p>In a <Term id="lbo">leveraged buyout</Term> the owners, called the sponsor, buy a company mostly with borrowed money. The company&apos;s own cash repays the lenders, and the sponsor keeps what is left when it sells.</p></div>
        <div><h2>Tests that sleep</h2><p>Most large term loans have no regular test of how much debt there is. The revolver usually has one, a <Term id="covenant">covenant</Term> that switches on only when a lot is drawn. Here that is 40% of the limit.</p></div>
        <div><h2>What this leaves out</h2><p>Quarterly payments, call protection, extra acquisitions and management options. Interest is charged on opening balances, which slightly overstates it while debt falls.</p></div>
      </section>
    </>
  );
}

/** The bars of the bridge by source: growth, price, debt and fees. */
function sourcesOf(run: Run): Step[] {
  const { growth, multiple, debt, fees, lenders } = bridgeOf(run), last = run.years[run.years.length - 1], end = run.exits[run.exits.length - 1];
  const paid = run.price / run.ebitda, sold = last.ebitda > 0 ? end.value / last.ebitda : 0, adds = (v: number) => `${v < 0 ? "takes away" : "adds"} ${million(Math.abs(v))}`;
  const before = run.debt - run.uses["Cash kept"], after = last.debt - last.cash;
  return [
    { name: "Money in", desk: "Sponsor equity", value: run.equity, whole: true, about: `This is the owners' own money. The lenders put in the other ${million(run.debt)}.` },
    { name: growth < 0 ? "Profits shrink" : "Profits grow", desk: "EBITDA growth", value: growth, about: `Yearly profit goes from ${million(run.ebitda)} to ${million(last.ebitda)}. Valued at the price the owners paid, ${times(paid, 2)} a year's profit, that ${adds(growth)}.` },
    { name: "Resale price", desk: "Change in multiple", value: multiple, about: last.ebitda <= 0 ? "There is no profit in the last year, so there is no price for it either." : Math.abs(multiple) < 0.5
      ? `The company is bought and sold for the same ${times(paid, 2)} a year's profit, so this step is flat.`
      : `The company is bought for ${times(paid, 2)} a year's profit and sold for ${times(sold, 2)}. On a last year's profit of ${million(last.ebitda)}, that ${adds(multiple)}.` },
    { name: debt < 0 ? "Debt grows" : "Debt paid down", desk: "Deleveraging", value: debt, about: `Debt less cash goes from ${million(before)} to ${million(after)}. ${debt < 0 ? "Whatever the company still owes comes off the owners' share." : "The company's own cash paid that off, and what is no longer owed belongs to the owners."}` },
    { name: "Fees", desk: "Deal and loan costs", value: fees, about: "Paid on day one to bankers, lawyers and lenders. No buyer gives this money back later." },
    { name: "Lenders lose too", desk: "Loss left with lenders", value: lenders, rare: true, about: "The company is worth less than its debt. The owners cannot lose more than they put in, so the lenders take the rest of the loss." },
    { name: "Money out", desk: "Equity at the sale", value: end.equity, whole: true, about: `The company is sold for ${million(end.value)}. The owners keep what is left after its debt is repaid.` },
  ];
}

/** The bars of the bridge by year: what one more year of waiting adds. */
const yearsOf = (run: Run): Step[] => [
  { name: "Money in", value: run.equity, whole: true, about: "What the owners put in on day one." },
  ...run.exits.map((e, i) => ({
    name: `Year ${e.year}`, value: e.equity - (i ? run.exits[i - 1].equity : run.equity),
    about: `Sold after year ${e.year}, the company brings ${million(e.value)} and the owners keep ${million(e.equity)}. That is ${times(e.moic, 2)} their money, or ${percent(e.irr)} a year.`,
  })),
  { name: "Money out", value: run.exits[run.exits.length - 1].equity, whole: true, about: "What the owners get if they hold on to the end of the plan." },
];

const repaid = (before: number, after: number) => {
  const share = Math.round((1 - after / before) * 100);
  return share < 0 ? `Debt grew by ${-share}%` : `${share}% repaid`;
};

/** How much can go wrong before the first limit breaks, in one sentence. */
function room(breaks: DealResult["breaks"], shock: number) {
  const { name, miss } = breaks[0], rates = shock ? `With rates ${points(shock)} ${shock > 0 ? "higher" : "lower"}` : "With rates as expected";
  if (miss == null) return `${rates}, nothing breaks even if profits come in 95% below plan.`;
  if (miss < 1) return `${rates}, there is no room for error: even with profits on plan, ${lower(name)}.`;
  return `${rates}, profits can come in ${Math.floor(miss)}% below plan before ${lower(name)}.`;
}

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
    <>
      <Part deep title="Paying down the debt" look="Look at how fast the level falls. Tap a year to follow its cash below."
        side={<button className="btn" onClick={() => { if (!playing) setYear(picked === last ? 0 : picked); setPlaying(!playing); }}>{playing ? "Pause" : "Play the years"}</button>}>
        <DebtTanks run={run} picked={picked} onPick={(n) => { setPlaying(false); setYear(n); }} />
      </Part>
      <Part deep title={`Where the cash goes in year ${flowYear}`} look="Follow the widest pipe. Whatever does not go to lenders, tax or the business itself is kept.">
        <CashPipes run={run} year={flowYear} />
      </Part>
    </>
  );
}

/** Four tables, each cell a full run of the model. They are worked out only while this tab is open, which keeps the sliders quick on the others. */
function Sensitivity({ args, opening, isOpening, blocked }: { args: object; opening: Tables; isOpening: boolean; blocked: string | null }) {
  // The headline figures are drawn first. The hundred cells follow a moment later, so a drag never waits for them.
  const text = useDeferredValue(JSON.stringify(args));
  const { result: tables, ready } = usePython<Tables>("sensitivities", useMemo(() => JSON.parse(text) as object, [text]), opening);
  if (blocked) return <Part title="No tables for these inputs">The model cannot run this deal. The message above says why.</Part>;
  if (!ready && !isOpening) return <Part title="Working out the tables">Python is still loading.</Part>;
  return (
    <>
      {tables.entry_exit && <HeatTable title="Price paid and price sold" note="Look down a column to see what a higher purchase price costs. Each cell is the owners' return a year. The outlined one is your deal." table={tables.entry_exit} rowName="Buy at" columnName="Sell at" row={times} column={times} />}
      {tables.leverage_irr && <HeatTable title="More debt, more return?" note="Look down a column to see what more debt does to the return a year. All layers of debt grow or shrink together." table={tables.leverage_irr} rowName="Debt" columnName="Sell at" row={(v) => times(v, 2)} column={times} />}
      {tables.leverage_rates && <HeatTable title="And what it does to safety" note="Look for figures below 1.00x. There, cash flow does not cover interest and scheduled payments. Each cell is the lowest cover in any year." table={tables.leverage_rates} rowName="Debt" columnName="Change in rates" row={(v) => times(v, 2)} column={(v) => (v ? formatBp(v) : "None")} show="cover" />}
      {tables.growth_margin && <HeatTable title="Is the plan realistic?" note="Look at how much of the return disappears when growth is slower. Each cell is the owners' return a year." table={tables.growth_margin} rowName="Growth" columnName="Margin gain a year" row={(v) => percent(v)} column={(v) => `${signed(v, 1)} pts`} />}
    </>
  );
}

/** Each row of the yearly table: its name, its number, how to write it, and when it is a bad sign. */
const YEAR_ROWS: [string, (y: Year) => number, (v: number) => string, ((v: number) => boolean)?][] = [
  ["EBITDA", (y) => y.ebitda, million], ["Taxes", (y) => -y.tax, million], ["Capex", (y) => -y.capex, million], ["Interest", (y) => -y.interest, million],
  ["Free cash flow", (y) => y.free_cash, million, (v) => v < 0], ["Scheduled payments", (y) => -y.scheduled, million], ["Cash sweep", (y) => -y.sweep, million],
  ["Revolver drawn (repaid)", (y) => y.draw - y.repaid, million], ["Debt to EBITDA", (y) => y.leverage, times],
  ["Interest cover", (y) => y.interest_cover, (v) => times(v, 2), (v) => v < 1], ["Fixed charge cover", (y) => y.fixed_charge_cover, (v) => times(v, 2), (v) => v < 1],
  ["Free cash flow to debt", (y) => y.fcf_to_debt, percent], ["Cash plus unused revolver", (y) => y.liquidity, million, (v) => v < 1],
  ["EBITDA cushion to covenant", (y) => y.headroom, (v) => (v < -9999 ? "n/m" : percent(v, 0)), (v) => v < 0],
];

function YearTable({ years, covenant, title = "Year by year" }: { years: Year[]; covenant: number; title?: string }) {
  return (
    <Part title={title} look="Read across a row to see how a line changes over time. An underlined figure is a warning.">
      <div className="scroll">
        <table>
          <thead><tr><th>$ million</th>{years.map((y) => <th key={y.year}>Year {y.year}</th>)}</tr></thead>
          <tbody>{YEAR_ROWS.map(([name, value, write, bad]) => (
            <tr key={name} className={name === "Free cash flow" ? "sum" : ""}><td>{name}</td>{years.map((y) => <td key={y.year} className={bad?.(value(y)) ? "down" : ""}>{write(value(y))}</td>)}</tr>
          ))}</tbody>
        </table>
      </div>
      <p className="lead">
        The working capital change is included in free cash flow.{" "}
        {covenant <= 0 ? "There is no first lien debt beyond cash at closing, so the revolver has no covenant to test." : `The revolver covenant is first lien debt, less cash, of no more than ${times(covenant)} EBITDA.`}
        {covenant > 0 && (years.some((y) => y.covenant_tested) ? " It is being tested in this case, because over 40% of the revolver is drawn." : " It is not being tested here, because 40% or less of the revolver is drawn.")}
        {years.some((y) => y.ebitda <= 0) && " n/m means not meaningful, because EBITDA is zero or negative."}
      </p>
    </Part>
  );
}
