// The course in other languages. ja.json and zh.json hold each lesson's texts in
// the order eachText visits them, with a mark of the English they were made from:
// after changing a lesson, the tests ask for its translations to be gone over.
import type { Chapter, Lesson, Step } from "../lesson.js";
import type { Lang } from "../lang.js";
import ja from "./ja.json" with { type: "json" };
import zh from "./zh.json" with { type: "json" };

type Texts = { chapters: Record<string, string>; lessons: Record<string, { of: string; text: string[] }> };
const TEXTS: Record<Exclude<Lang, "en">, Texts> = { ja, zh };

/** A copy of a lesson with every text put through `f`. */
export function eachText(l: Lesson, f: (text: string) => string): Lesson {
  const step = (s: Step): Step => {
    if (s.kind === "text") return { ...s, text: f(s.text) };
    const prompt = f(s.prompt);
    if (s.kind === "choose") return { ...s, prompt, choices: s.choices.map((c) => ({ ...c, ...(c.text && { text: f(c.text) }), why: f(c.why) })) };
    const turns = s.turns.map((t) => ({
      ...t,
      ...(t.prompt && { prompt: f(t.prompt) }),
      hint: f(t.hint),
      ...(t.wrong && { wrong: Object.fromEntries(Object.entries(t.wrong).map(([usi, why]) => [usi, f(why)])) }),
    }));
    return { ...s, prompt, turns, done: f(s.done) };
  };
  const link = (r: { label: string; href: string }) => ({ ...r, label: f(r.label) });
  return {
    ...l,
    title: f(l.title),
    summary: f(l.summary),
    steps: l.steps.map(step),
    ...(l.related && { related: l.related.map(link) }),
    ...(l.reading && { reading: l.reading.map(link) }),
  };
}

export function textsOf(l: Lesson): string[] {
  const out: string[] = [];
  eachText(l, (t) => (out.push(t), t));
  return out;
}

/** Marks a version of a lesson's English. */
export function markOf(l: Lesson): string {
  let h = 0;
  for (const c of textsOf(l).join("\n")) h = (Math.imul(h, 31) + c.codePointAt(0)!) | 0;
  return (h >>> 0).toString(36);
}

export const translated = (id: string, lang: Exclude<Lang, "en">) => TEXTS[lang].lessons[id];

/** The chapter in that language; a text without a translation stays English. */
export function translate(c: Chapter, lang: Lang): Chapter {
  if (lang === "en") return c;
  const t = TEXTS[lang];
  return {
    ...c,
    title: t.chapters[c.title] ?? c.title,
    lessons: c.lessons.map((l) => {
      const texts = t.lessons[l.id]?.text ?? [];
      let i = 0;
      return eachText(l, (text) => texts[i++] ?? text);
    }),
  };
}
