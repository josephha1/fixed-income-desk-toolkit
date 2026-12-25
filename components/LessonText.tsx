import Link from "next/link";
import type { Token, Tokens } from "marked";
import Notes from "./Notes";
import Ticks from "./Ticks";
import { LESSONS } from "@/lib/lessonList";
import { CODE } from "@/lib/owner";
import { PAGES } from "@/lib/pages";

/* Turns the Markdown of a lesson into the elements of this site. It knows the parts of Markdown that the lessons use,
   and stops the build at any other, so nothing can go missing without a word. */

const FILE = /^(analytics|app|components|docs|lib|scripts|tests)\/[\w./-]+\.\w+$/;
const outside = { target: "_blank", rel: "noreferrer" };
const unknown = (token: Token): never => { throw new Error(`components/LessonText.tsx cannot show "${token.type}" yet: ${token.raw}`); };

/** The words of a line. A page of this site in bold becomes a link to it, and a file becomes a link to its code. */
function inline(tokens: Token[] = []): React.ReactNode[] {
  return tokens.map((token, i) => {
    switch (token.type) {
      case "text": case "escape": return token.text.split(/(Day \d+)/).map((part: string, n: number) => {
        const lesson = LESSONS.find(({ slug }) => slug === part.toLowerCase().replace(" ", "-"));
        return lesson ? <Link key={`${i}-${n}`} href={`/lessons/${lesson.slug}`}>{part}</Link> : part;
      });
      case "em": return <em key={i}>{inline(token.tokens)}</em>;
      case "strong": {
        const page = PAGES.find((p) => p.name === token.text);
        return page ? <Link key={i} href={page.href}><b>{page.name}</b></Link> : <b key={i}>{inline(token.tokens)}</b>;
      }
      case "codespan": return FILE.test(token.text)
        ? <a key={i} className="file" href={CODE + token.text} {...outside}>{token.text}</a>
        : <code key={i}>{token.text}</code>;
      case "link": return <a key={i} href={token.href} {...outside}>{inline(token.tokens)}</a>;
      default: return unknown(token);
    }
  });
}

/** A list item holds plain words, or paragraphs when its list has empty lines in it. */
const item = ({ tokens }: Tokens.ListItem) => tokens.flatMap((t) => (t.type === "space" ? [] : inline((t as Tokens.Text).tokens)));

function block(token: Token, key: number) {
  switch (token.type) {
    case "paragraph": return <p key={key}>{inline(token.tokens)}</p>;
    case "code": return <pre key={key} tabIndex={0}><code>{token.text.trimEnd()}</code></pre>;
    case "list": {
      const { ordered, items } = token as Tokens.List, List = ordered ? "ol" : "ul";
      return <List key={key}>{items.map((each, i) => <li key={i}>{item(each)}</li>)}</List>;
    }
    case "table": {
      const { header, rows, align } = token as Tokens.Table, number = (i: number) => align[i] === "right" || undefined; // "---:" in the Markdown
      return (
        <table key={key}>
          <thead><tr>{header.map((cell, i) => <th key={i} scope="col" data-number={number(i)}>{inline(cell.tokens)}</th>)}</tr></thead>
          <tbody>{rows.map((row, r) => <tr key={r}>{row.map((cell, i) => <td key={i} data-number={number(i)}>{inline(cell.tokens)}</td>)}</tr>)}</tbody>
        </table>
      );
    }
    default: return unknown(token);
  }
}

/** `tries` names the lesson when these blocks are things to try. A list then gets boxes to tick, and a task gets room for an answer. */
export default function LessonText({ blocks, tries }: { blocks: Token[]; tries?: string }) {
  const shown: React.ReactNode[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const token = blocks[i];
    if (token.type === "space") continue;
    if (token.type === "html") { // the answers, which stay folded until someone asks for them
      const summary = /^<details><summary>(.+)<\/summary>/.exec(token.text) ?? unknown(token);
      const end = blocks.findIndex((later, at) => at > i && later.type === "html");
      shown.push(<details key={i}><summary>{summary[1]}</summary><div><LessonText blocks={blocks.slice(i + 1, end)} /></div></details>);
      i = end;
    } else if (tries && token.type === "list") shown.push(<Ticks key={i} of={tries} lines={(token as Tokens.List).items.map(item)} />);
    else shown.push(block(token, i));
  }
  if (tries && blocks.every((token) => token.type === "paragraph")) shown.push(<Notes key="notes" lesson={tries} />);
  return <>{shown}</>;
}
