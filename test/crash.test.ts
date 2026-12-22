import { afterAll, beforeAll, expect, it } from "vitest";
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { optionsKey, UsiEngine } from "../src/server/engine/usi.js";
import { createApp } from "../src/server/app.js";
import { makeKif } from "./fixtures.js";

const dir = mkdtempSync(path.join(tmpdir(), "kifu-crash-"));
const MOCK = path.resolve("tools/mock-usi-engine.mjs");
// Windows cannot spawn a .mjs file directly; the settings use the .cmd wrapper there.
const ENGINE = path.resolve(process.platform === "win32" ? "tools/mock-usi-engine.cmd" : "tools/mock-usi-engine.mjs");
let app: ReturnType<typeof createApp>;
let base = "";
const api = async (method: string, p: string, body?: unknown) => {
  const r = await fetch(base + p, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  return r.json();
};
const waitIdle = async () => {
  for (let i = 0; i < 200; i++) {
    const s = await api("GET", "/api/analysis");
    if (!s.running && !s.queued.length) return s;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error("analysis did not finish");
};

beforeAll(async () => {
  app = createApp({ dbPath: path.join(dir, "t.db"), autoBackup: false });
  base = `http://127.0.0.1:${await app.listen()}`;
});
afterAll(async () => app.close());

it.skipIf(process.platform === "win32")("recovers when the engine dies mid-analysis", async () => {
  // A wrapper around the mock engine that exits on its 4th search.
  const crashy = path.join(dir, "crashy.mjs");
  writeFileSync(
    crashy,
    `#!/usr/bin/env node
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
const child = spawn(process.execPath, [${JSON.stringify(MOCK)}], { stdio: ["pipe", "inherit", "inherit"] });
let gos = 0;
createInterface({ input: process.stdin }).on("line", (l) => {
  if (l.startsWith("go") && ++gos === 4) process.exit(3);
  child.stdin.write(l + "\\n");
});
`,
  );
  chmodSync(crashy, 0o755);
  await api("PUT", "/api/settings", { myNames: ["me"], autoAnalyze: false, engine: { path: crashy, options: {}, movetimeMs: 30, nodes: 0, multipv: 1 } });
  const ids = [];
  for (const [i, moves] of ["7g7f 3c3d 2g2f 8c8d 2f2e", "2g2f 8c8d 7g7f 3c3d 6i7h"].entries()) {
    const r = await api("POST", "/api/import", { text: makeKif({ moves, black: "me", white: "x" + i, date: "2026/09/1" + i }) });
    ids.push(r.results[0].id);
  }
  await api("POST", "/api/analysis", { ids });
  // It dies on every fourth search; each restart goes on from the evals already found.
  const s = await waitIdle();
  expect(s.error).toBe("");
  for (const id of ids) expect((await api("GET", `/api/games/${id}`)).analysis_status).toBe("done");
}, 30000);

// An engine script that answers the handshake; `onGo` is the code run for "go".
function fakeEngine(name: string, onGo: string) {
  const file = path.join(dir, name);
  writeFileSync(
    file,
    `#!/usr/bin/env node
import { createInterface } from "node:readline";
import { appendFileSync } from "node:fs";
let position = "";
let gos = 0;
appendFileSync(${JSON.stringify(path.join(dir, name + ".log"))}, "start\\n");
createInterface({ input: process.stdin }).on("line", (l) => {
  if (l === "usi") console.log("id name ${name}\\nusiok");
  else if (l === "isready") console.log("readyok");
  else if (l.startsWith("position")) position = l;
  else if (l === "quit") process.exit(0);
  else if (l.startsWith("go") || l === "stop") { ${onGo} }
});
`,
  );
  chmodSync(file, 0o755);
  return file;
}
const starts = (name: string) => readFileSync(path.join(dir, name + ".log"), "utf8").trim().split("\n").length;

it.skipIf(process.platform === "win32")("gives up after a few games when the engine always crashes, leaving nothing queued", async () => {
  const bad = fakeEngine("always-dies.mjs", "process.exit(9);");
  await api("PUT", "/api/settings", { autoAnalyze: false, engine: { path: bad, options: {}, movetimeMs: 30, nodes: 0, multipv: 1 } });
  const ids = [];
  for (let i = 0; i < 5; i++) {
    const moves = ["1g1f", "9g9f", "5g5f", "3g3f", "4g4f"][i] + " 3c3d 2g2f 8c8d";
    ids.push((await api("POST", "/api/import", { text: makeKif({ moves, black: "me", white: "z" + i, date: "2026/10/1" + i }) })).results[0].id);
  }
  await api("POST", "/api/analysis", { ids });
  const s = await waitIdle();
  expect(s.error).toMatch(/stopped unexpectedly/);
  for (const id of ids) expect((await api("GET", `/api/games/${id}`)).analysis_status).toBe("none");
  expect(starts("always-dies.mjs")).toBeLessThanOrEqual(9); // 3 tries for each of 3 games, not all 5
}, 30000);

it.skipIf(process.platform === "win32")("never gives one position another's late answer", async () => {
  // Ignores its time limit; after "stop" it answers for the position it was searching.
  const slow = fakeEngine(
    "slow.mjs",
    `if (l !== "stop") return;
     const first = position.includes("startpos");
     setTimeout(() => console.log("info depth 1 score cp " + (first ? 111 : 222) + " pv 7g7f\\nbestmove 7g7f"), 60);`,
  );
  const e = new UsiEngine(slow, {}, { overrunMs: 50, graceMs: 2000 });
  await e.start();
  const [a, b] = await Promise.all([e.search("startpos", { movetimeMs: 10 }), e.search("sfen other", { movetimeMs: 10 })]);
  expect([a.lines[0].scoreCP, b.lines[0].scoreCP]).toEqual([111, 222]);
  await e.quit();

  // One that never answers is killed rather than left to answer the next question.
  const hung = new UsiEngine(fakeEngine("hung.mjs", ""), {}, { overrunMs: 30, graceMs: 50 });
  await hung.start();
  await expect(hung.search("startpos", { movetimeMs: 10 })).rejects.toThrow(/timeout/);
  await new Promise((r) => setTimeout(r, 100));
  expect(hung.running).toBe(false);
}, 15000);

it.skipIf(process.platform === "win32")("starts one engine when two questions come at once", async () => {
  const one = fakeEngine("once.mjs", `if (l !== "stop") console.log("info depth 1 score cp 5 pv 7g7f\\nbestmove 7g7f");`);
  await api("PUT", "/api/settings", { engine: { path: one, options: {}, movetimeMs: 10, nodes: 0, multipv: 1 } });
  const sfen = "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1";
  const rs = await Promise.all([1, 2, 3].map(() => api("POST", "/api/analyze-position", { sfen })));
  expect(rs.map((r) => r.best)).toEqual(["7g7f", "7g7f", "7g7f"]);
  expect(starts("once.mjs")).toBe(1);
}, 15000);

it("keeps evals from different engine settings apart, but not for speed settings", () => {
  expect(optionsKey({ USI_Hash: 1024, Threads: 8 })).toBe("");
  expect(optionsKey({ Threads: 8, EvalDir: "eval2", FV_SCALE: 24 })).toBe("|EvalDir=eval2,FV_SCALE=24");
});

it("re-checks flagged moves with a deeper search and drops cards that no longer qualify", async () => {
  await api("PUT", "/api/settings", { myNames: ["me"], cardMinLevel: 3, engine: { path: ENGINE, options: {}, movetimeMs: 30, nodes: 0, multipv: 1, verifyFactor: 4 } });
  // ▲3三角成?? drops the bishop.
  const r = await api("POST", "/api/import", { text: makeKif({ moves: "7g7f 3c3d 8h3c+ 2a3c 2g2f", black: "me", white: "y", date: "2026/09/20" }) });
  const id = r.results[0].id;
  await api("POST", "/api/analysis", { ids: [id] });
  await waitIdle();
  // The positions around the blunder were searched again at 4x the time.
  const deep = app.db.all<{ n: number }>("SELECT COUNT(*) n FROM evals WHERE limit_key = 'movetime:120'")[0].n;
  expect(deep).toBeGreaterThanOrEqual(2);
  const cards = (await api("GET", "/api/cards")).filter((c: { game_id: number }) => c.game_id === id);
  expect(cards.length).toBe(1);
  // Only 大悪手 make cards now: the untouched 悪手 card goes away on re-grade.
  const level = (await api("GET", `/api/games/${id}`)).plies[3].level;
  await api("PUT", "/api/settings", { cardMinLevel: level + 1 });
  const after = (await api("GET", "/api/cards")).filter((c: { game_id: number }) => c.game_id === id);
  expect(after).toHaveLength(0);
}, 30000);
