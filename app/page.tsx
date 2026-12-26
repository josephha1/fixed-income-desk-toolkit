import Hero from "@/components/Hero";
import HomeFigures from "@/components/HomeFigures";
import Join from "@/components/Join";
import Reasons, { type Reason } from "@/components/Reasons";
import Reveal from "@/components/Reveal";
import RingLink, { Ring } from "@/components/RingLink";
import Stories, { type Slide } from "@/components/Stories";
import { CandleKey, GapPicture, MovePicture, RangePicture, StepsPicture } from "@/components/StoryPictures";
import ToolIndex from "@/components/ToolIndex";
import * as Pictures from "@/components/ToolPictures";
import Words from "@/components/Words";
import defaults from "@/data/defaults.json";
import projections from "@/data/projections.json";
import { latest } from "@/lib/data";
import { formatDate, formatYield } from "@/lib/format";
import * as home from "@/lib/home";
import { IMAGES, type ImageName } from "@/lib/images";
import { LESSONS } from "@/lib/lessonList";
import { CHAPTERS, LENGTHS } from "@/lib/lessons";
import { letterOpen } from "@/lib/letter/settings";
import { PAGES } from "@/lib/pages";
import { SITE } from "@/lib/site";
import { longDate, monthOf } from "@/lib/stories";

const today = longDate(latest.date);

function storySlides(): Slide[] {
  const { range, move, inflation, company, wire } = home;
  return [
    {
      topic: "Long rates", label: `10-year Treasury, ${longDate(range.date)}`, ...range.words, href: "/charts", link: "Open the chart desk",
      how: "Each candle is one week of the past year. Filled means the yield rose, so bond prices fell. Hollow means it fell. The thin line reaches the highest and lowest daily numbers.",
      picture: <RangePicture image="floor" bars={range.bars} low={range.low} high={range.high} value={`${range.now.toFixed(2)}%`}>10-year yield</RangePicture>,
    },
    move && {
      topic: "The curve", label: `The curve over a month, ${longDate(move.date)}`, ...move.words, href: "/rates", link: "Compare the whole curve",
      how: `Each candle is one maturity, from a 1-month bill to a 30-year bond. It opens on ${longDate(move.from)} and closes on ${longDate(move.date)}. Filled means the yield rose, hollow means it fell.`,
      picture: <MovePicture image="offices" bars={move.bars} value={move.gap}>2s10s gap</MovePicture>,
    },
    inflation && {
      topic: "Inflation", label: `Breakeven inflation, ${longDate(inflation.date)}`, ...inflation.words, href: "/rates", link: "See real yields",
      how: "The top edge is the ordinary 10-year yield over the past year. The bottom edge is the inflation-protected one. The space between them is the inflation the market has priced in.",
      picture: <GapPicture image="bills" weeks={inflation.weeks} value={`${inflation.breakeven.toFixed(2)}%`}>a year</GapPicture>,
    },
    {
      topic: "Companies", label: `Corporate bonds, ${monthOf(company.date)}`, ...company.words, href: "/credit", link: "See credit conditions",
      how: `Each candle is one year since ${company.bars[0][0].slice(0, 4)}, made of monthly averages. The taller the hill, the more companies paid over Treasuries. Filled means the gap grew that year.`,
      picture: <RangePicture image="chrysler" bars={company.bars} low={0} high={Math.max(...company.bars.map((b) => b[2]))} value={`${Math.round(company.spread)} bp`}>over Treasuries</RangePicture>,
    },
    wire && {
      topic: "News", label: "Official headline to read first", ...wire.words, href: wire.item.link, link: "Read it at the source",
      how: `Each step up is one of the ${wire.days.length} headlines saved on this site, from ${longDate(wire.days[0])} to ${longDate(wire.days[wire.days.length - 1])}.`,
      picture: <StepsPicture image="newspaper" days={wire.days}>headlines</StepsPicture>,
    },
  ].filter((s) => s != null);
}

const { exits } = defaults.deal_lab.result.plan;
const outlook = projections.recession.series[projections.recession.series.length - 1]; // the last month the New York Fed gives odds for, then the odds

const reasons: Reason[] = [
  {
    ask: "See where rates are today", image: "treasury", value: formatYield(latest.yields["10Y"]), about: `10-year Treasury yield, ${today}`,
    text: "A Treasury yield is what the US government pays to borrow. Many other rates, such as mortgage rates, tend to follow it.",
    links: [["/rates", "Compare today with the past year"], ["/charts", "Read the candle charts"], ["/projections", "See what could come next"]],
  },
  {
    ask: "See what savings could earn", image: "coins", value: formatYield(home.oneYear), about: `a year on a 1-year Treasury, ${today}`,
    text: "Lend money to the US government for a month, a year or longer, and see what it would pay you. The same page shows what could go wrong.",
    links: [["/money", "Try your own amount"], ["/rates", "See every rate, 1 month to 30 years"]],
  },
  {
    ask: "Read the news", image: "newspaper", value: String(home.saved.count), about: `headlines from ${home.saved.offices} official offices, saved ${longDate(home.newsChecked)}`,
    text: "Headlines come straight from the offices that make the news, such as the Federal Reserve and the US Treasury. Each one opens at its source.",
    links: [["/news", "Read the headlines"], ["/brief", "Get today's market on one page"]],
  },
  {
    ask: "Learn it from zero", image: "ticker", value: String(LESSONS.length), about: `short lessons, about ${Math.round(LENGTHS.reduce((sum, length) => sum + length, 0))} minutes of reading in all`,
    text: "Start with what a yield is and end with a decision to lend. Each lesson takes a few minutes and has something to try on this site.",
    links: [["/lessons", "Start the first lesson"], ["/glossary", "Look up a word"], ["/trainer", "Practice on real moves"]],
  },
  {
    ask: "Prepare for an interview", image: "hidden", value: String(CHAPTERS.flatMap((chapter) => chapter.talks).length), about: "questions to answer out loud, against a clock",
    text: "Speak while a candle burns down, then see which points of a strong answer you made. The morning brief gets you ready to talk about the market.",
    links: [["/trainer?game=interview", "Start the interview"], ["/brief", "Read the morning brief"], ["/methodology", "See every formula"]],
  },
  {
    ask: "Test a buyout", image: "chrysler", value: `${exits[exits.length - 1].irr.toFixed(1)}%`, about: "a year for the buyer, if everything goes to plan. The company is made up",
    text: "Buy a company with borrowed money, then see which promise to its lenders breaks first when business gets worse.",
    links: [["/deal-lab", "Open the deal lab"], ["/credit", "See what companies pay to borrow"]],
  },
];

// What stands beside each tool: what the picture shows, and the picture
const pictures: Record<string, [shows: string, picture: React.ReactNode]> = {
  "/rates": ["Picture: the curve now and a year ago", <Pictures.CurvePicture key="" curves={home.twoCurves} />],
  "/charts": ["Picture: the 10-year yield, last 14 weeks", <Pictures.ChartPicture key="" weeks={home.lately} />],
  "/time-machine": [`Picture: one curve a year since ${home.years[0].year}`, <Pictures.YearsPicture key="" years={home.years} />],
  "/credit": ["Picture: SOFR and the Fed's target range", <Pictures.SofrPicture key="" weeks={home.target} />],
  "/projections": [`Picture: New York Fed recession odds for ${monthOf(String(outlook[0]))}`, <Pictures.OddsPicture key="" odds={Math.round(Number(outlook[1]))} />],
  "/deal-lab": ["Picture: who pays for a made-up buyout", <Pictures.TowerPicture key="" parts={home.tower} />],
  "/bond-lab": ["Picture: a made-up bond, yield up, price down", <Pictures.SeesawPicture key="" tilts={home.tilts} />],
  "/relative-value": ["Picture: 70 made-up bonds against a fair line", <Pictures.GapsPicture key="" bonds={home.gaps} />],
  "/curve-lab": ["Picture: two 5-year steps equal one 10-year step", <Pictures.HopsPicture key="" {...home.hops} />],
  "/paper-desk": [`Picture: a year of one practice trade from ${home.trade.from}`, <Pictures.TradePicture key="" profit={home.trade.profit} />],
  "/news": ["Picture: the headlines to read first", <Pictures.NewsPicture key="" slips={home.slips} />],
  "/brief": ["Picture: a number tied to its source", <Pictures.BriefPicture key="" facts={home.sourced} />],
  "/lessons": ["Picture: every lesson, as tall as it is long", <Pictures.LessonsPicture key="" lengths={LENGTHS} />],
  "/money": [`Picture: a year of interest at ${formatYield(home.oneYear)}`, <Pictures.MoneyPicture key="" interest={home.interest} />],
  "/trainer": ["Picture: the latest real example of each move", <Pictures.MovesPicture key="" moves={home.moves} />],
  "/glossary": ["Picture: four words to start with", <Pictures.GlossaryPicture key="" terms={home.terms} />],
};
const tools = PAGES.flatMap((page) => {
  const found = pictures[page.href];
  return found ? [{ ...page, shows: found[0], picture: found[1] }] : [];
});

const USED: ImageName[] = ["towers", "floor", "hidden", "ticker", "treasury", "chrysler", "bills", "coins", "newspaper"]; // offices has the same credit as towers

export default function Home() {
  return (
    <>
      <Hero title={SITE.headline} image="towers" petals={14}>
        {SITE.introduction}
      </Hero>
      {SITE.notice && <p className="notice">{SITE.noticeLink ? <a href={SITE.noticeLink} target="_blank" rel="noreferrer">{SITE.notice}</a> : SITE.notice}</p>}
      <Stories slides={storySlides()} />
      <section className="close" aria-labelledby="close">
        <div className="close-top">
          <div>
            <p className="pretitle">{today}</p>
            <Words id="close">The close</Words>
            <p>
              Four numbers that bond desks watch, each over its last 26 weeks. Drag across the candles to read any week.
              A basis point, or bp, is 0.01%. When a yield rises, the price of existing bonds falls.
            </p>
          </div>
          <figure>
            <CandleKey />
            <figcaption>How to read a candle: filled means the number rose that week, hollow means it fell, and the thin line reaches the highest and lowest daily numbers.</figcaption>
          </figure>
        </div>
        <HomeFigures figures={home.figures} />
      </section>
      <Reasons reasons={reasons} />
      <Join open={letterOpen()} />
      <section className="latest" aria-labelledby="latest">
        <div className="latest-top">
          <Words id="latest">Read these first</Words>
          <p>Straight from the offices that make the news, with the Fed, prices and jobs on top. Saved on {longDate(home.newsChecked)}. The news page checks again while you read.</p>
          <RingLink href="/news">All news</RingLink>
        </div>
        <Reveal as="ol">
          {home.headlines.map((item) => {
            const day = home.newsDay(item);
            return (
              <li key={item.link}>
                <a href={item.link} target="_blank" rel="noreferrer">
                  <span>{home.officeOf(item)}{day && `, ${longDate(day)}`}</span>
                  <strong className={item.title.length > 120 ? "long" : undefined}>{item.title}</strong>
                  <Ring />
                </a>
              </li>
            );
          })}
        </Reveal>
      </section>
      <ToolIndex tools={tools} curve={home.curve} date={formatDate(latest.date)}>
        Photos on this page: {USED.map((name) => IMAGES[name].credit).join(". ")}.
      </ToolIndex>
    </>
  );
}
