import { afterAll, beforeAll, expect, it } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Position, Record, exportKIF } from "tsshogi";
import { createApp } from "../src/server/app.js";
import { encodeText } from "../src/core/encode.js";
import { lengthFromPath, parseRepo } from "../src/server/fetchers/github-tsume.js";
import { parseTsume } from "../src/server/tsume.js";

// 1手詰: ▲1二金打.
const ONE = "8k/9/8P/9/9/9/9/9/9 b G 1";
const dir = mkdtempSync(path.join(tmpdir(), "kifu-tsume-"));
// A repository like Crossing-Void/tsume-shogi: Shift_JIS files in a folder per mate length.
const row = (piece = "", rank = "") => `|${piece || " ・ ・ ・ ・ ・ ・ ・ ・ ・"}|${rank}`;
const kif = (moves: string, variation = "") =>
  ["後手の持駒：なし", "  ９ ８ ７ ６ ５ ４ ３ ２ １", "+---------------------------+"]
    .concat([..."一二三四五六七八九"].map((r) => row({ 一: " ・ ・ ・ ・v玉 ・ ・ ・ ・", 三: " ・ ・ ・ ・ 歩 ・ ・ ・ ・" }[r], r)))
    .concat(["+---------------------------+", "先手の持駒：金二", "手数----指手---------消費時間--", moves + variation])
    .join("\n");
const FILES: { [path: string]: string } = {
  "README.md": "x",
  "1/1.kif": kif("   1 ５二金打\n"),
  "3/2.kif": kif("   1 ４二金打\n   2 ６一玉(51)\n", "\n変化：2手\n   2 同　玉(51)\n   3 ５二金打\n"),
  "3/10.kif": kif("   1 ５二金打\n"), // no 3-move line: left out
};
const fetched: string[] = [];
const fetchBytes = async (url: string) => {
  fetched.push(url);
  const reply = (status: number, body: Uint8Array) => ({ ok: status === 200, status, json: async () => JSON.parse(new TextDecoder().decode(body)), arrayBuffer: async () => new Uint8Array(body).buffer });
  if (url === "https://api.github.com/repos/a/tsume/git/trees/HEAD?recursive=1")
    return reply(200, new TextEncoder().encode(JSON.stringify({ sha: "abc", tree: Object.keys(FILES).map((path) => ({ path, type: "blob" })) })));
  const f = FILES[url.replace("https://raw.githubusercontent.com/a/tsume/abc/", "")];
  return f ? reply(200, new Uint8Array(encodeText(f, "SJIS"))) : reply(404, new Uint8Array());
};
let app: ReturnType<typeof createApp>;
let base = "";
const call = async (method: string, p: string, body?: unknown) => {
  const r = await fetch(base + p, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json() };
};
beforeAll(async () => {
  app = createApp({ dbPath: path.join(dir, "t.db"), autoBackup: false, fetchBytes });
  base = `http://127.0.0.1:${await app.listen()}`;
});
afterAll(async () => app.close());

it("reads SFEN lines, JSON, NDJSON and tsume KIF files", () => {
  const lines = parseTsume(`# from shogimap-crawler\nsfen ${ONE} moves G*1b\n${ONE.replace(" 1", "")}\n`, "book1.txt");
  expect(lines.problems).toHaveLength(2);
  expect(lines.problems[0]).toMatchObject({ answer: ["G*1b"], title: "book1 1" });
  expect(lines.problems[1].answer).toEqual([]);
  expect(Position.newBySFEN(lines.problems[0].sfen)).toBeTruthy();

  const json = parseTsume(JSON.stringify([{ sfen: ONE, answer: ["G*1b"], title: "第1問" }, { nope: 1 }]));
  expect(json.problems).toHaveLength(1);
  expect(json.problems[0].title).toBe("第1問");
  expect(json.skipped).toBe(1);

  const nd = parseTsume(`{"position":"sfen ${ONE}","moves":"G*1b","id":7}\n{"sfen":"${ONE}","solution":"G*9i"}\n`);
  expect(nd.problems.map((p) => p.answer)).toEqual([["G*1b"], ["G*9i"]]);
  expect(nd.problems[0].title).toBe("7");

  // An illegal answer move is cut off, not trusted.
  expect(parseTsume(`${ONE} moves 5e5d`).problems[0].answer).toEqual([]);

  const r = Record.newByUSI(`position sfen ${ONE} moves G*1b`) as Record;
  const kif = parseTsume(exportKIF(r), "tsume-001.kif");
  expect(kif.problems).toHaveLength(1);
  expect(kif.problems[0]).toMatchObject({ answer: ["G*1b"], title: "tsume-001" });
});

it("imports a collection, records results and puts failed ones first", async () => {
  const text = [`${ONE} moves G*1b`, "4k4/9/4P4/9/9/9/9/9/9 b G 1 moves G*5b"].join("\n");
  const imp = await call("POST", "/api/tsume/import", { text, collection: "1手詰 drills" });
  expect(imp.body).toMatchObject({ collection: "1手詰 drills", found: 2, added: 2 });
  // Again: duplicates are skipped.
  expect((await call("POST", "/api/tsume/import", { text, collection: "1手詰 drills" })).body).toMatchObject({ added: 0, duplicates: 2 });

  const list = (await call("GET", "/api/tsume/problems?collection=" + encodeURIComponent("1手詰 drills"))).body;
  expect(list).toHaveLength(2);
  expect(list[0]).toMatchObject({ mate_len: 1, firstText: "☗１二金" });

  await call("POST", `/api/tsume/${list[0].id}/result`, { solved: true });
  await call("POST", `/api/tsume/${list[1].id}/result`, { solved: false });
  const again = (await call("GET", "/api/tsume/problems?collection=" + encodeURIComponent("1手詰 drills"))).body;
  expect(again[0].id).toBe(list[1].id);
  expect(again[0].last_result).toBe("failed");
  expect((await call("GET", "/api/today")).body.tsumeRetry).toEqual({ collection: "1手詰 drills", count: 1 });
  const cols = (await call("GET", "/api/tsume")).body;
  expect(cols[0]).toMatchObject({ collection: "1手詰 drills", problems: 2, solved: 1, tried: 2 });

  expect((await call("DELETE", "/api/tsume?collection=" + encodeURIComponent("1手詰 drills"))).body.deleted).toBe(2);
  expect((await call("GET", "/api/tsume")).body).toEqual([]);
});

it("downloads a repository of problems into a collection per mate length, once", async () => {
  const done = async () => {
    for (let i = 0; i < 200; i++) {
      const s = (await call("GET", "/api/tsume/github")).body;
      if (!s.running) return s;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error("still running");
  };
  expect((await call("POST", "/api/tsume/github", { repo: "not a repo" })).status).toBe(400);
  await call("POST", "/api/tsume/github", { repo: "https://github.com/a/tsume" });
  expect(await done()).toMatchObject({ total: 3, added: 2, skipped: 1, error: "" });
  const names = (await call("GET", "/api/tsume")).body.map((c: { collection: string }) => c.collection).filter((n: string) => n.startsWith("tsume "));
  expect(names).toEqual(["tsume 1手詰", "tsume 3手詰"]);
  // The main line stops short; the 3-move variation is the answer.
  const three = (await call("GET", `/api/tsume/problems?collection=${encodeURIComponent("tsume 3手詰")}`)).body;
  expect(three).toMatchObject([{ title: "2", mate_len: 3, answer: "G*4b 5a4b G*5b" }]);
  // Again: only the file that wasn't usable is fetched.
  fetched.length = 0;
  await call("POST", "/api/tsume/github", { repo: "a/tsume" });
  expect(await done()).toMatchObject({ total: 1, added: 0 });
  expect(fetched).toHaveLength(2);
  await call("POST", "/api/tsume/github", { repo: "a/none" });
  expect((await done()).error).toMatch(/no public repository/);
});

it("imports a whole book from shogimap-crawler, checks the answers and keeps its doubts", async () => {
  const problem = (n: number, o: object) => ({ number: n, kind: "tsume", sfen: ONE, moves: ["G*1b"], source: "book", bookCorrections: [], uncertainCells: [], warnings: [], ...o });
  const text = JSON.stringify({
    isPdf: true,
    totalPages: 4,
    problems: [
      problem(1, {}),
      problem(2, { sfen: "4k4/9/4P4/9/9/9/9/9/9 b G 1", moves: ["G*5b"], bookCorrections: [{ ply: 1, raw: "x", fixed: "y" }] }),
      problem(3, { sfen: "k8/9/P8/9/9/9/9/9/9 b G 1", moves: ["G*8b"] }),
      problem(4, { sfen: "3k5/9/3P5/9/9/9/9/9/9 b G 1", moves: [], source: "none" }),
      problem(5, { sfen: "2k6/9/2P6/9/9/9/9/9/9 b G 1", moves: ["G*7b", "9i9h"] }),
      problem(6, { kind: "必至" }),
    ],
  });
  expect((await call("POST", "/api/tsume/import", { text, collection: "book" })).body).toMatchObject({ found: 5, added: 5, skipped: 1 });
  const unchecked = async () => (await call("GET", "/api/tsume")).body.find((c: { collection: string }) => c.collection === "book").unchecked;
  for (let i = 0; i < 100 && (await unchecked()); i++) await new Promise((r) => setTimeout(r, 50));
  const list = (await call("GET", "/api/tsume/problems?collection=book")).body;
  expect(list.map((t: { title: string }) => t.title)).toEqual(["第1問", "第2問", "第3問", "第4問", "第5問"]);
  expect(list[0]).toMatchObject({ checked: "ok", note: "", source_note: "" });
  // The answer plays through, but the reader had to change it to get there.
  expect(list[1]).toMatchObject({ checked: "ok", note: "" });
  expect(list[1].source_note).toMatch(/Compare with the book: moves of the answer were corrected/);
  expect(list[2]).toMatchObject({ checked: "doubt", note: "The answer doesn't end in mate" });
  // No answer in the book: the app's own.
  expect(list[3]).toMatchObject({ checked: "ok", answer: "G*6b", mate_len: 1 });
  expect(list[4].source_note).toMatch(/Move 2 of the answer, 9i9h, isn't legal here/);
});

it("reads repository names and folder names", () => {
  expect(parseRepo(" https://github.com/Crossing-Void/tsume-shogi/ ")).toBe("Crossing-Void/tsume-shogi");
  expect(parseRepo("a/b.git")).toBe("a/b");
  for (const bad of ["a", "a/..", "https://example.com/a/b", "a/b/c", "a/b?x"]) expect(parseRepo(bad)).toBeNull();
  expect([lengthFromPath("3/12.kif"), lengthFromPath("x/5手詰/a.kif"), lengthFromPath("4/1.kif"), lengthFromPath("a.kif")]).toEqual([3, 5, 0, 0]);
});
