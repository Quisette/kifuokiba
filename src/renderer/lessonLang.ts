// The language of the learning pages (the course, the opening lines and their
// drill): Japanese unless changed, chosen per device like the theme. The rest of
// the app is in English.
import { computed, ref } from "vue";
import { CHAPTERS } from "../core/lessons/index";
import { translate, type Lang } from "../core/lessons/translate";

export const LANGS: { id: Lang; name: string; html: string }[] = [
  { id: "ja", name: "日本語", html: "ja" },
  { id: "en", name: "English", html: "en" },
  { id: "zh", name: "中文", html: "zh-Hant" },
];
const KEY = "kifu.learnLang";

function read(): Lang {
  try {
    return LANGS.find((l) => l.id === localStorage.getItem(KEY))?.id ?? "ja";
  } catch {
    return "ja"; // storage unavailable
  }
}

export const lessonLang = ref<Lang>(read());
export function setLessonLang(lang: Lang) {
  lessonLang.value = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* the choice lasts for this visit */
  }
}

const byLang = Object.fromEntries(LANGS.map((l) => [l.id, CHAPTERS.map((c) => translate(c, l.id))]));
export const chapters = computed(() => byLang[lessonLang.value]);
export const lessons = computed(() => chapters.value.flatMap((c) => c.lessons));
/** For the lang attribute. */
export const htmlLang = computed(() => LANGS.find((l) => l.id === lessonLang.value)!.html);
/** One of three wordings, by the language chosen. */
export const say = (ja: string, en: string, zh: string) => ({ ja, en, zh })[lessonLang.value];
