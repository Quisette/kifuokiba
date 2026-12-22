// The course in the language chosen.
import { computed } from "vue";
import { CHAPTERS } from "../core/lessons/index";
import { translate } from "../core/lessons/translate";
import { LANGS, lang } from "./lang";

const byLang = Object.fromEntries(LANGS.map((l) => [l.id, CHAPTERS.map((c) => translate(c, l.id))]));
export const chapters = computed(() => byLang[lang.value]);
export const lessons = computed(() => chapters.value.flatMap((c) => c.lessons));
