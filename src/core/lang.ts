// The languages the app speaks. Japanese is the main one.
export type Lang = "ja" | "en" | "zh";
export const isLang = (v: unknown): v is Lang => v === "ja" || v === "en" || v === "zh";
