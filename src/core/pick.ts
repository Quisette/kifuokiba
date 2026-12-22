// What Settings can ask the system's file dialog for.
export const PICKS = {
  engine: "file",
  ruby: "file",
  book: "file",
  bioshogi: "folder",
  watch: "folders",
} as const;
export type PickKind = keyof typeof PICKS;
export const isPick = (v: unknown): v is PickKind => typeof v === "string" && Object.hasOwn(PICKS, v);
