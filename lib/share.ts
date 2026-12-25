"use client";

// Keeps a lab's inputs in the page address, so a copied link opens the exact same case.
// Only inputs that differ from the opening case are written, under short names. Anyone can type anything into
// an address, so each value is checked when it is read, and kept between the ends of its slider.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { animateWhileVisible, useMotion } from "./motion";

type Value = number | string | boolean;
type NumberRule = { name: string; min: number; max: number; step: number; whole?: boolean };
/** What an input may be: a number between two ends, one of a list, a day such as 2021-11-05, or on and off. */
export type Rule = NumberRule | { name: string; options: readonly string[] } | { name: string; day: true } | { name: string; onOff: true };
export type Rules<T> = { [Key in keyof T]: Rule };
type Inputs<T> = { [Key in keyof T]: Value };

const PLAIN_NUMBER = /^-?\d{1,7}(\.\d{1,6})?$/; // so "1e9", "Infinity" and "0x10" are ignored
const WRITE_AFTER = 300; // milliseconds after the last change
const TRAVEL = 0.9; // seconds the sliders take to reach a case

/** A day that is really on the calendar. */
export const isDay = (text: string) => /^20\d\d-\d\d-\d\d$/.test(text) && new Date(`${text}T00:00:00Z`).toJSON()?.slice(0, 10) === text;

/** Keeps a number between its ends. Some inputs, such as years, must be whole. */
function fit(rule: NumberRule, value: number): number {
  const inside = Math.min(rule.max, Math.max(rule.min, value));
  return rule.whole ? Math.round(inside) : Number(inside.toFixed(6));
}

function check(rule: Rule, text: string): Value | undefined {
  if ("options" in rule) return rule.options.includes(text) ? text : undefined;
  if ("day" in rule) return isDay(text) ? text : undefined;
  if ("onOff" in rule) return text === "1" ? true : text === "0" ? false : undefined;
  return PLAIN_NUMBER.test(text) ? fit(rule, Number(text)) : undefined;
}

/** Reads a case. An input that is missing, or makes no sense, keeps its opening value. */
export function readCase<T extends Inputs<T>>(rules: Rules<T>, query: URLSearchParams, opening: T): T {
  const found = { ...opening };
  for (const key in rules) {
    const text = query.get(rules[key].name), value = text == null ? undefined : check(rules[key], text);
    if (value !== undefined) found[key] = value as T[typeof key];
  }
  return found;
}

/**
 * The present address with this case in it. Names that are not ours stay as they are.
 * Some copies of the site keep the page and its query behind the #, so only the part before a "?" there is kept.
 */
export function caseLink<T extends Inputs<T>>(rules: Rules<T>, inputs: T, opening: T): string {
  const query = new URL(location.href).searchParams;
  for (const key in rules) {
    const { name } = rules[key], value = inputs[key];
    if (value === opening[key]) query.delete(name);
    else query.set(name, String(typeof value === "boolean" ? Number(value) : value));
  }
  const text = query.toString(), { href, hash } = new URL(location.href);
  return `${href.split(/[?#]/)[0]}${text && `?${text}`}${hash.split("?")[0]}`;
}

/** Changes the address without adding to the browser's history. Returns the address that now holds the case. */
function showLink(link: string): string {
  try {
    if (link !== location.href) history.replaceState(null, "", link);
    return location.href;
  } catch { return link; } // some embedded pages forbid it. The copied link still works
}

/** Part of the way from one case to another. Numbers stop on the marks of their sliders, and the rest changes at once. */
function between<T extends Inputs<T>>(rules: Rules<T>, from: T, to: T, t: number): T {
  const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
  const mixed = { ...to };
  for (const key in rules) {
    const rule = rules[key], a = from[key], b = to[key];
    if (typeof a !== "number" || typeof b !== "number" || !("step" in rule) || a === b) continue;
    mixed[key] = fit(rule, Math.round((a + (b - a) * eased) / rule.step) * rule.step) as T[typeof key];
  }
  return mixed;
}

/**
 * The inputs of a lab. They start at `opening`, or at the case in the address.
 * `startOf` gives the case that inputs are compared with. That is `opening`, unless a lab has several starting points.
 */
export function useCase<T extends Inputs<T>>(rules: Rules<T>, opening: T, startOf: (inputs: T) => T = () => opening) {
  const moving = useMotion();
  const [inputs, setInputs] = useState(opening);
  const [heading, setHeading] = useState<T | null>(null); // the case the sliders are traveling to
  const newest = useRef(opening), goal = useRef<T | null>(null), stop = useRef(() => {});
  const start = useRef(startOf);
  start.current = startOf;

  const put = useCallback((next: T) => { newest.current = next; setInputs(next); }, []);
  /** Ends a journey at once, exactly where it was going. */
  const arrive = useCallback(() => {
    stop.current();
    if (goal.current) { put(goal.current); setHeading(null); }
    goal.current = null;
  }, [put]);

  /** Changes one or more inputs. */
  const set = useCallback((change: Partial<T>) => {
    arrive();
    const next = { ...newest.current, ...change };
    for (const key in change) {
      const rule = rules[key], value = next[key];
      if ("step" in rule && typeof value === "number") next[key] = fit(rule, value) as T[typeof key];
    }
    put(next);
  }, [arrive, put, rules]);

  /** Moves every slider to a new case. They travel together for a moment, so you can see what changes. */
  const go = useCallback((to: T) => {
    stop.current();
    if (!moving) { goal.current = null; setHeading(null); put(to); return; }
    const from = newest.current;
    let t = 0;
    goal.current = to; setHeading(to);
    const halt = animateWhileVisible(document.querySelector("main")!, (dt) => {
      if (goal.current !== to) return;
      t += dt / TRAVEL;
      if (t < 1) put(between(rules, from, to, t));
      else { goal.current = null; setHeading(null); put(to); queueMicrotask(halt); }
    });
    stop.current = halt;
  }, [moving, put, rules]);
  useEffect(() => { if (!moving) arrive(); }, [moving, arrive]);

  useLayoutEffect(() => {
    const query = new URL(location.href).searchParams;
    put(readCase(rules, query, start.current(readCase(rules, query, opening))));
    return () => {
      stop.current();
      // On a site that keeps its pages behind the #, the query would follow the visitor to the next page
      setTimeout(() => showLink(caseLink(rules, opening, opening)));
    };
    // The address is read once, when the lab opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => showLink(caseLink(rules, inputs, start.current(inputs))), WRITE_AFTER);
    return () => clearTimeout(timer);
  }, [inputs, rules]);

  /** Puts the case in the address at once, and returns it. For the copy button. */
  const link = useCallback(() => { const now = goal.current ?? newest.current; return showLink(caseLink(rules, now, start.current(now))); }, [rules]);
  /** `aim` is where the inputs are going. It equals the inputs when nothing travels, so a tapped case is marked at once. */
  return { inputs, aim: heading ?? inputs, set, go, link };
}

type Cell = string | number | null;
/** Writes a table as comma-separated text. Numbers stay plain, so a spreadsheet can add them up. */
export function toCsv(rows: Cell[][]): string {
  const write = (cell: Cell) => {
    const text = cell == null ? "" : typeof cell === "number" ? String(Number(cell.toFixed(4))) : cell;
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return rows.map((row) => `${row.map(write).join(",")}\r\n`).join("");
}

export function saveCsv(name: string, rows: Cell[][]) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv" }));
  link.download = `${name}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
