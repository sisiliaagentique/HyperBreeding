/**
 * Localization: string tables keyed by stable ids. French is the reference
 * language; English is partial and falls back to French.
 * Sim errors and log lines carry keys (+ params), never raw text.
 */
import { fr } from "./fr";
import { en } from "./en";

export type Lang = "fr" | "en";
const TABLES: Record<Lang, Record<string, string>> = { fr, en };
let lang: Lang = "fr";

export function setLang(l: Lang) {
  lang = l;
}
export function getLang(): Lang {
  return lang;
}

export function t(key: string, params?: Record<string, string | number>): string {
  let s = TABLES[lang][key] ?? fr[key] ?? key;
  if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** Log entries are stored as "key|{json params}". */
export function tLog(text: string, resolve?: (k: string, v: string | number) => string | number): string {
  const bar = text.indexOf("|");
  if (bar < 0) return t(text);
  const key = text.slice(0, bar);
  const params = JSON.parse(text.slice(bar + 1)) as Record<string, string | number>;
  if (resolve) for (const k of Object.keys(params)) params[k] = resolve(k, params[k]);
  return t(key, params);
}

export function fmtMoney(n: number): string {
  return `${Math.floor(n).toLocaleString(lang === "fr" ? "fr-FR" : "en-US")} ¢`;
}

export function fmtNum(n: number, digits = 0): string {
  return n.toLocaleString(lang === "fr" ? "fr-FR" : "en-US", { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

export function fmtPct(p: number): string {
  if (p === 0) return "0 %";
  if (p < 0.001) return `${fmtNum(p * 100, 3)} %`;
  if (p < 0.01) return `${fmtNum(p * 100, 2)} %`;
  return `${fmtNum(p * 100, 1)} %`;
}
