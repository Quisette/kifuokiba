import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createApp } from "../src/server/app.js";
import { Bioshogi } from "../src/server/tagger.js";
import { makeKif, SHIKEN_VS_FUNA } from "./fixtures.js";

const MOCK = path.resolve("tools/mock-bioshogi.mjs");
let app: ReturnType<typeof createApp>;
let base = "";
const api = async (method: string, p: string, body?: unknown) => {
  const r = await fetch(base + p, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json();
  if (!r.ok) throw new Error(JSON.stringify(j));
  return j;
};
const settle = async () => {
  for (let i = 0; i < 200; i++) {
    const s = await api("GET", "/api/tagger");
    if (!s.running) return s;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error("tagging did not finish");
};

// The mock is started through its shebang, which Windows doesn't have.
describe.skipIf(process.platform === "win32")("bioshogi tags", () => {
  beforeAll(async () => {
    app = createApp({ dbPath: path.join(mkdtempSync(path.join(tmpdir(), "kifu-tags-")), "t.db"), autoBackup: false });
    base = `http://127.0.0.1:${await app.listen()}`;
    await api("PUT", "/api/settings", { myNames: ["me"], autoAnalyze: false });
  });
  afterAll(async () => app.close());

  it("does nothing until it is turned on, then tags old and new games", async () => {
    for (let i = 0; i < 3; i++) await api("POST", "/api/import", { text: makeKif({ moves: SHIKEN_VS_FUNA.split(" ").slice(0, 20 + i).join(" "), black: "me", white: "them", date: `2026/12/0${i + 1}` }) });
    expect(await settle()).toMatchObject({ enabled: false, tagged: 0, untagged: 3 });
    await expect(api("POST", "/api/tagger/run")).rejects.toThrow(/Settings/);

    await api("PUT", "/api/settings", { bioshogi: { enabled: true, path: "", ruby: MOCK } });
    expect(await settle()).toMatchObject({ enabled: true, tagged: 3, untagged: 0, error: "" });
    const id = (await api("POST", "/api/import", { text: makeKif({ moves: SHIKEN_VS_FUNA, black: "me", white: "them", date: "2026/12/04" }) })).results[0].id;
    expect(await settle()).toMatchObject({ tagged: 4 });

    const g = await api("GET", `/api/games/${id}`);
    expect(g.autoTags).toEqual([
      { name: "飛車先の歩", kind: "technique", side: "black", ply: 5, times: 1 },
      { name: "四間飛車", kind: "attack", side: "white", ply: 8, times: 1 },
      { name: "短手数", kind: "note", side: "black", ply: null, times: 0 },
    ]);
    // They work as tags: filter, search, facets. My own tags stay separate.
    expect(await api("GET", `/api/games?tag=${encodeURIComponent("四間飛車")}`)).toHaveLength(4);
    expect(await api("GET", `/api/games?q=${encodeURIComponent("飛車先")}`)).toHaveLength(4);
    expect(g.tags).toEqual([]);
    expect((await api("GET", "/api/facets")).autoTags[0]).toMatchObject({ n: 4 });
    const s = await api("GET", "/api/stats");
    expect(s.myTags).toMatchObject([{ name: "飛車先の歩", kind: "technique", games: 4 }]);
    expect(s.theirTags).toMatchObject([{ name: "四間飛車", games: 4 }]);
  });

  it("goes on past a game bioshogi can't replay, and doesn't ask again", async () => {
    const id = (await api("POST", "/api/import", { text: makeKif({ moves: "7g7f 3c3d 9i9h 9a9b", black: "me", white: "odd", date: "2026/12/05" }) })).results[0].id;
    expect(await settle()).toMatchObject({ untagged: 0, error: "" });
    expect((await api("GET", `/api/games/${id}`)).autoTags).toEqual([]);
  });

  it("reports what is wrong when it can't start", async () => {
    expect(await api("POST", "/api/tagger/test", { path: "", ruby: MOCK })).toMatchObject({ ok: true, version: "mock-1" });
    expect(await api("POST", "/api/tagger/test", { path: "/broken", ruby: MOCK })).toMatchObject({ ok: false, error: expect.stringContaining("no lib/bioshogi.rb") });
    expect(await api("POST", "/api/tagger/test", { path: "", ruby: "/no/such/ruby" })).toMatchObject({ ok: false, error: expect.stringContaining("Ruby wasn't found") });
  });
});

// Against the real thing, where it is installed: BIOSHOGI_PATH=/path/to/bioshogi npm test
describe.skipIf(!process.env.BIOSHOGI_PATH)("the real bioshogi", () => {
  it("tags a game move by move", async () => {
    const b = await Bioshogi.start({ enabled: true, path: process.env.BIOSHOGI_PATH!, ruby: process.env.RUBY ?? "ruby" });
    const r = await b.tag("position startpos moves " + SHIKEN_VS_FUNA);
    b.stop();
    if ("error" in r) throw new Error(r.error);
    expect(r.tags.find((t) => t.name === "四間飛車")).toMatchObject({ kind: "attack", side: "white", ply: 8 });
    expect(r.tags.some((t) => t.kind === "defense" && t.side === "black")).toBe(true);
  }, 60_000);
});
