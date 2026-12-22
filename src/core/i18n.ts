// The app's texts are in src/locales, one file per language, by page. The page
// reads them through vue-i18n (renderer/lang.ts); code that runs in the server
// or in both reads them here, with the same message syntax:
//
//   t("today.lastGames", { form: 5 })     {form} in the message
//   t("prep.game", { games }, games)      "one | many" by the last number
import { compile, createCoreContext, registerMessageCompiler, registerMessageResolver, resolveValue, translate } from "@intlify/core-base";
import type { Lang } from "./lang.js";
import en from "../locales/en.json" with { type: "json" };
import ja from "../locales/ja.json" with { type: "json" };
import zh from "../locales/zh.json" with { type: "json" };

registerMessageCompiler(compile);
registerMessageResolver(resolveValue);

export const messages = { ja, en, zh };
/** Looks a text up by its key. */
export type Translate = (key: string, named?: Record<string, unknown>, plural?: number) => string;

export function translator(lang: Lang): Translate {
  const context = createCoreContext({ locale: lang, fallbackLocale: "en", messages: { ...messages } });
  return (key, named = {}, plural) => {
    const s = plural === undefined ? translate(context, key, named) : translate(context, key, named, plural);
    return typeof s === "string" ? s : key;
  };
}
