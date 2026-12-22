// The course, in the order it is taught.
import type { Chapter, Lesson } from "../lesson.js";
import { pieces } from "./pieces.js";
import { rules } from "./rules.js";
import { mates } from "./mates.js";
import { tesuji } from "./tesuji.js";
import { castles } from "./castles.js";
import { openings } from "./openings.js";
import { judging } from "./judging.js";
import { breaking } from "./breaking.js";

export const CHAPTERS: Chapter[] = [pieces, rules, mates, tesuji, castles, openings, judging, breaking];
export const LESSONS: Lesson[] = CHAPTERS.flatMap((c) => c.lessons);
export const findLesson = (id: string): Lesson | undefined => LESSONS.find((l) => l.id === id);
