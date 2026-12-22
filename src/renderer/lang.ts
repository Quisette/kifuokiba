// The language of the app: Japanese unless changed, chosen per device like the theme.
import { computed, type Ref } from "vue";
import { createI18n } from "vue-i18n";
import { messages, type Translate } from "../core/i18n";
import { isLang, type Lang } from "../core/lang";

export const LANGS: { id: Lang; name: string; html: string }[] = [
  { id: "ja", name: "日本語", html: "ja" },
  { id: "en", name: "English", html: "en" },
  { id: "zh", name: "中文", html: "zh-Hant" },
];
const KEY = "kifu.lang";

function read(): Lang {
  try {
    // Before the whole app was translated, only the learning pages had a choice.
    const v = localStorage.getItem(KEY) ?? localStorage.getItem("kifu.learnLang");
    return isLang(v) ? v : "ja";
  } catch {
    return "ja"; // storage unavailable
  }
}

export const i18n = createI18n({ legacy: false, locale: read(), fallbackLocale: "en", messages });
export const lang = i18n.global.locale as Ref<Lang>;
/** For the lang attribute, and for dates and numbers. */
export const htmlLang = computed(() => LANGS.find((l) => l.id === lang.value)!.html);
const apply = () => (document.documentElement.lang = htmlLang.value);
export function setLang(v: Lang) {
  lang.value = v;
  apply();
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* the choice lasts for this visit */
  }
}
apply();

/**
 * A text from src/locales, for scripts; templates use $t. Read it where it's shown
 * (function, computed), so it follows a change of language.
 */
export const t = i18n.global.t as Translate;
/** A term from the data (悪手, 大悪手) as the language writes it. */
export const term = (s: string) => (lang.value === "zh" ? s.replaceAll("悪", "惡") : s);
/** "Move 12". English keeps the kifu's own wording. */
export const nth = (ply: number) => t("common.nth", { ply });

// Names the app itself stores, in English, whatever the language: shown translated.
const own: Record<string, () => string> = {
  Notes: () => t("common.notesNotebook"),
  "Game reviews": () => t("common.gameReviewsNotebook"),
  Opponents: () => t("common.opponentsNotebook"),
  Weekly: () => t("common.weeklyNotebook"),
};
export const notebookName = (stored: string) => own[stored]?.() ?? stored;
/** What to store for a notebook name typed in, so a translated name finds the notebook there is. */
export const storedNotebook = (shown: string) => Object.keys(own).find((k) => own[k]() === shown.trim()) ?? shown;
/** Where a game came from: a site's name, or "file". */
export const sourceName = (s: string) => (s === "file" ? t("common.fileSource") : s);
