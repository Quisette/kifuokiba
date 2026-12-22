import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { exportKIF, Record as Rec, RecordMetadataKey } from "tsshogi";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createApp } from "../src/server/app.js";
import { bandOf, judge, judgeStats, materialDiff, nextPosition } from "../src/server/judge.js";
import { recallGames, recalls, saveRecall } from "../src/server/recall.js";

const START = "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1";
const dir = mkdtempSync(path.join(tmpdir(), "kifu-practice-"));
let app: ReturnType<typeof createApp>;
let base = "";
const call = async (method: string, p: string, body?: unknown) => {
  const r = await fetch(base + p, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json() };
};
/** A quiet game of `n` moves (rooks stepping back and forth), me as `side`. */
const importGame = async (n: number, side: "black" | "white", date: string) => {
  const loop = ["2h3h", "8b7b", "3h2h", "7b8b"];
  const moves = Array.from({ length: n }, (_, i) => loop[i % 4]).join(" ");
  const rec = Rec.newByUSI(`position sfen ${START} moves ${moves}`) as Rec;
  rec.metadata.setStandardMetadata(RecordMetadataKey.BLACK_NAME, side === "black" ? "me" : "rival");
  rec.metadata.setStandardMetadata(RecordMetadataKey.WHITE_NAME, side === "black" ? "rival" : "me");
  rec.metadata.setStandardMetadata(RecordMetadataKey.START_DATETIME, date);
  return (await call("POST", "/api/import", { text: exportKIF(rec) })).body.results[0].id as number;
};

beforeAll(async () => {
  app = createApp({ dbPath: path.join(dir, "t.db"), autoBackup: false });
  base = `http://127.0.0.1:${await app.listen()}`;
  await call("PUT", "/api/settings", { autoAnalyze: false, myNames: ["me"] });
});
afterAll(async () => app.close());

it("sorts winning chances into five bands and compares material", () => {
  expect([0, 19.9, 20, 39, 50, 60, 79, 80, 100].map(bandOf)).toEqual([0, 0, 1, 1, 2, 3, 3, 4, 4]);
  expect(materialDiff(START, "black")).toEqual([]);
  // ☗ has taken a bishop and two pawns; a promoted rook is still a rook.
  const sfen = "lnsgkgsnl/1+R7/ppppppp2/9/9/9/PPPPPPPPP/1B7/LNSGKGSNL b Br2P 1";
  expect(materialDiff(sfen, "black")).toEqual([
    { piece: "角", mine: 2, theirs: 0 },
    { piece: "歩", mine: 11, theirs: 7 },
  ]);
  expect(materialDiff(sfen, "white")[0]).toEqual({ piece: "角", mine: 0, theirs: 2 });
});

it("asks for a judgement without giving the evaluation away, and scores it for my side", async () => {
  const id = await importGame(40, "white", "2026/11/01");
  expect((await call("GET", "/api/judge")).body.position).toBeNull(); // nothing analysed
  // +2000 for ☗ everywhere: clearly worse for me as ☖. The first moves are never asked.
  app.lib.db.run("UPDATE plies SET score = 2000 WHERE game_id = ?", id);
  const { position } = (await call("GET", "/api/judge?phase=opening")).body;
  expect(position).toMatchObject({ gameId: id, side: "white", phase: "opening" });
  expect(position.ply).toBeGreaterThanOrEqual(16);
  expect(position.ply).toBeLessThanOrEqual(30);
  expect(JSON.stringify(position)).not.toMatch(/2000|score|win|mate|band/);

  const a = (await call("POST", "/api/judge", { gameId: id, ply: position.ply, guess: 2 })).body;
  expect(a).toMatchObject({ guess: 2, actual: 0, score: 2000, material: [] });
  expect(a.win).toBeLessThan(5);
  expect(a.stats).toMatchObject({ total: 1, right: 0, near: 0, bias: 2 });
  // Judging it again with the answer known changes nothing.
  expect((await call("POST", "/api/judge", { gameId: id, ply: position.ply, guess: 0 })).body.stats).toMatchObject({ total: 1, right: 0 });
  for (const bad of [{ guess: 5 }, { guess: 1.5 }, {}, { guess: 1, ply: 999 }]) {
    expect((await call("POST", "/api/judge", { gameId: id, ply: position.ply, ...bad })).status).toBe(400);
  }
});

it("never asks the same position twice, and draws from every band", async () => {
  const lib = app.lib;
  const id = lib.db.get<{ id: number }>("SELECT id FROM games")!.id;
  // Nearly all even, with two positions where ☖ (me) is winning.
  lib.db.run("UPDATE plies SET score = 0 WHERE game_id = ?", id);
  lib.db.run("UPDATE plies SET score = -3000 WHERE game_id = ? AND ply IN (35, 36)", id);
  const seen = new Set<number>();
  for (let i = 0; i < 6; i++) {
    const p = nextPosition(lib, "middlegame", () => 0.99)!;
    expect(seen.has(p.ply)).toBe(false);
    seen.add(p.ply);
    judge(lib, id, p.ply, p.ply === 35 || p.ply === 36 ? 4 : 2);
  }
  expect(seen.has(35) && seen.has(36)).toBe(true);
  expect(judgeStats(lib).phases[1]).toMatchObject({ phase: "middlegame", total: 6, right: 6, bias: 0 });
  for (let p; (p = nextPosition(lib, "middlegame")); ) judge(lib, id, p.ply, 2);
  expect(nextPosition(lib, "middlegame")).toBeNull();
});

it("keeps what was remembered of a game", async () => {
  const id = await importGame(12, "black", "2026/11/02");
  expect((await call("POST", `/api/games/${id}/recall`, { side: "both", asked: 12, missed: [9, 5, 5] })).body).toMatchObject({ asked: 12, missed: [5, 9] });
  saveRecall(app.lib, id, { side: "black", asked: 6, missed: [] }, Date.now() + 1000);
  expect(recalls(app.lib, id).map((r) => [r.side, r.asked, r.missed])).toEqual([["black", 6, []], ["both", 12, [5, 9]]]);
  const list = recallGames(app.lib);
  expect(list[0]).toMatchObject({ id, moves: 12, last: { asked: 6 } });
  expect(list[1].last).toBeNull();
  for (const bad of [{}, { side: "both", asked: 13, missed: [] }, { side: "x", asked: 2, missed: [] }, { side: "both", asked: 2, missed: [0] }, { side: "both", asked: 1, missed: [1, 2] }]) {
    expect((await call("POST", `/api/games/${id}/recall`, bad)).status).toBe(400);
  }
  expect((await call("POST", "/api/games/9999/recall", { side: "both", asked: 1, missed: [] })).status).toBe(400);
});

it("brings practice results back from a backup, once", async () => {
  const copy = path.join(dir, "copy.db");
  app.lib.db.run("VACUUM INTO ?", copy);
  const other = createApp({ dbPath: path.join(dir, "other.db"), autoBackup: false });
  const to = `http://127.0.0.1:${await other.listen()}`;
  for (let i = 0; i < 2; i++) {
    const r = await fetch(`${to}/api/restore`, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: readFileSync(copy) });
    expect(r.status).toBe(200);
    expect(judgeStats(other.lib)).toEqual(judgeStats(app.lib));
    expect(other.lib.db.get("SELECT COUNT(*) n FROM recalls")).toEqual({ n: 2 });
  }
  await other.close();
});
