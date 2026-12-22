// Every text is in every language with the same placeholders, and every key the
// code asks for exists.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { messages, translator } from "../src/core/i18n.js";

const flat = (m: Record<string, Record<string, string>>) => Object.fromEntries(Object.entries(m).flatMap(([page, texts]) => Object.entries(texts).map(([k, v]) => [`${page}.${k}`, v])));
const en = flat(messages.en);
const holes = (s: string) => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort();
const root = path.resolve(import.meta.dirname, "../src");
const sources = readdirSync(root, { recursive: true, encoding: "utf8" })
  .filter((f) => /\.(ts|vue)$/.test(f) && !f.includes("vendor"))
  .map((f) => [f, readFileSync(path.join(root, f), "utf8")] as const);
const asked = sources.flatMap(([f, s]) => [...s.matchAll(/(?<![\w.])\$?t\((?:[^()"']+\? ["'](\w+\.\w+)["'] : )?["'](\w+\.\w+)["']/g)].flatMap((m) => m.slice(1).filter(Boolean).map((k) => [f, k] as const)));

describe("texts", () => {
  it.each(["ja", "zh"] as const)("%s has every text, with placeholders English also has", (lang) => {
    const own = flat(messages[lang]);
    expect(Object.keys(own).sort()).toEqual(Object.keys(en).sort());
    for (const [k, v] of Object.entries(own)) {
      expect(v.trim(), k).toBeTruthy();
      expect(holes(en[k]), k).toEqual(expect.arrayContaining(holes(v)));
    }
  });
  it("the code asks only for texts there are, and none is left over", () => {
    expect(asked.length).toBeGreaterThan(900);
    expect(asked.filter(([, k]) => !(k in en))).toEqual([]);
    const used = new Set(asked.map(([, k]) => k));
    expect(Object.keys(en).filter((k) => !used.has(k))).toEqual([]);
  });
  it.each(["ja", "en", "zh"] as const)("every %s message compiles", (lang) => {
    const t = translator(lang);
    for (const [k, v] of Object.entries(flat(messages[lang]))) {
      const s = t(k, Object.fromEntries(holes(en[k]).map((h) => [h, "7"])), 7);
      expect(s, k).not.toMatch(/\{|\}/);
      if (v) expect(s, k).not.toBe(k);
    }
  });
  it("counts in English", () => {
    const t = translator("en");
    expect(t("prep.game", { games: 1 }, 1)).toBe("1 game");
    expect(t("prep.game", { games: 2 }, 2)).toBe("2 games");
  });
});
