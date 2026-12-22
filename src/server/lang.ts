// Text the server writes (reasons, observations, notes, errors) follows the
// language of the request, which the page sends along. English without one, as
// for a script calling the API.
import { AsyncLocalStorage } from "node:async_hooks";
import type { IncomingMessage } from "node:http";
import { translator, type Translate } from "../core/i18n.js";
import { isLang, type Lang } from "../core/lang.js";

const store = new AsyncLocalStorage<Lang>();
export const withLang = <T>(lang: Lang, run: () => T): T => store.run(lang, run);
export const currentLang = (): Lang => store.getStore() ?? "en";
const translators: Record<Lang, Translate> = { ja: translator("ja"), en: translator("en"), zh: translator("zh") };
/** A text from src/locales, in the language of the request. */
export const t: Translate = (...args) => translators[currentLang()](...args);
/** From the header the page sends, or ?lang= where it can't send one (EventSource, downloads). */
export function langOf(req: IncomingMessage, url: URL): Lang {
  const v = req.headers["x-kifu-lang"] ?? url.searchParams.get("lang");
  return isLang(v) ? v : "en";
}
