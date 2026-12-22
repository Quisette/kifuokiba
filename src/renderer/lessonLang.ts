// The language of the course: English or Traditional Chinese, chosen per device
// like the theme. The rest of the app is in English.
import { computed, ref } from "vue";
import { CHAPTERS } from "../core/lessons/index";
import { inChinese } from "../core/lessons/zh";

export type LessonLang = "en" | "zh";
const KEY = "kifu.lessonLang";

function read(): LessonLang {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "en" || v === "zh") return v;
  } catch {
    /* storage unavailable */
  }
  return navigator.language.startsWith("zh") ? "zh" : "en";
}

export const lessonLang = ref<LessonLang>(read());
export function switchLessonLang() {
  lessonLang.value = lessonLang.value === "zh" ? "en" : "zh";
  try {
    localStorage.setItem(KEY, lessonLang.value);
  } catch {
    /* the choice lasts for this visit */
  }
}

const zhChapters = CHAPTERS.map(inChinese);
export const chapters = computed(() => (lessonLang.value === "zh" ? zhChapters : CHAPTERS));
export const lessons = computed(() => chapters.value.flatMap((c) => c.lessons));
/** For the lang attribute; undefined leaves the page's own. */
export const htmlLang = computed(() => (lessonLang.value === "zh" ? "zh-Hant" : undefined));
/** One of two wordings, by the course's language. */
export const say = (en: string, zh: string) => (lessonLang.value === "zh" ? zh : en);
