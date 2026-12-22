// How far each lesson of the course (core/lessons) has been taken.
import { Db } from "./db.js";
import { findLesson } from "../core/lessons/index.js";

export type LessonProgress = { lesson: string; step: number; done_at: number | null; updated_at: number };

export class Lessons {
  constructor(private readonly db: Db) {}

  list(): LessonProgress[] {
    return this.db.all<LessonProgress>("SELECT lesson, step, done_at, updated_at FROM lesson_progress ORDER BY updated_at DESC, lesson");
  }

  /** Records the furthest step reached; it never goes back, and a finished lesson stays finished. Null for an unknown lesson. */
  reach(id: string, step: number, done: boolean): LessonProgress | null {
    const lesson = findLesson(id);
    if (!lesson) return null;
    if (!Number.isInteger(step) || step < 0 || step >= lesson.steps.length) throw new Error("no such step");
    const now = Date.now();
    mergeProgress(this.db, { lesson: id, step, done_at: done ? now : null, updated_at: now });
    return this.db.get<LessonProgress>("SELECT lesson, step, done_at, updated_at FROM lesson_progress WHERE lesson = ?", id)!;
  }
}

/** Adds one record, keeping the further step and the first time it was finished. True if anything changed. */
export function mergeProgress(db: Db, p: LessonProgress): boolean {
  const cur = db.get<LessonProgress>("SELECT * FROM lesson_progress WHERE lesson = ?", p.lesson);
  const dates = [cur?.done_at, p.done_at].filter((d): d is number => typeof d === "number");
  const next = { step: Math.max(cur?.step ?? 0, p.step), done_at: dates.length ? Math.min(...dates) : null, updated_at: Math.max(cur?.updated_at ?? 0, p.updated_at) };
  db.run(
    `INSERT INTO lesson_progress (lesson, step, done_at, updated_at) VALUES (?,?,?,?)
     ON CONFLICT(lesson) DO UPDATE SET step = excluded.step, done_at = excluded.done_at, updated_at = excluded.updated_at`,
    p.lesson, next.step, next.done_at, next.updated_at,
  );
  return !cur || cur.step !== next.step || cur.done_at !== next.done_at;
}
