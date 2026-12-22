// The course in Traditional Chinese. zh.json holds each lesson's texts in the
// order eachText visits them, with a mark of the English they were made from:
// after changing a lesson, the tests ask for its translation to be gone over.
import type { Chapter, Lesson, Step } from "../lesson.js";
import data from "./zh.json" with { type: "json" };

const ZH: { chapters: Record<string, string>; lessons: Record<string, { of: string; text: string[] }> } = data;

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

export const translated = (id: string) => ZH.lessons[id];

/** The chapter in Chinese; a text without a translation stays English. */
export function inChinese(c: Chapter): Chapter {
  return {
    ...c,
    title: ZH.chapters[c.title] ?? c.title,
    lessons: c.lessons.map((l) => {
      const texts = ZH.lessons[l.id]?.text ?? [];
      let i = 0;
      return eachText(l, (t) => texts[i++] ?? t);
    }),
  };
}
