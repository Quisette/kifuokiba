// A demo library for design work: ~40 games over three months against a handful
// of opponents. The games start from real openings and go on with greedy,
// slightly random moves, and their evals are made up (a random walk with a few
// blunders), so everything looks right from a distance and means nothing.
// Usage: npx tsx tools/demo.ts <dataDir> [count], then
//        KIFU_STUDY_DATA=<dataDir> node dist/server/main.mjs
import { mkdirSync } from "node:fs";
import path from "node:path";
import { Record, RecordMetadataKey, SpecialMoveType, exportKIF } from "tsshogi";
import { createApp } from "../src/server/app.js";
import { UsiEngine } from "../src/server/engine/usi.js";

const OPENINGS = [
  "7g7f 3c3d 2g2f 4c4d 2f2e 2b3c 3i4h 8b4b 5i6h 5a6b 6h7h 6b7b 5g5f 7b8b 4i5h 7a7b",
  "7g7f 3c3d 6g6f 8c8d 2h6h 8d8e 8h7g 7a6b 5i4h 5a4b 4h3h 4b3b 3h2h 6a5b 3i3h",
  "5g5f 8c8d 2h5h 8d8e 7g7f 3c3d 5f5e 7a6b 5i4h 5a4b 4h3h 4b3b 3h2h",
  "2g2f 8c8d 2f2e 8d8e 6i7h 4a3b 2e2d 2c2d 2h2d 8e8f 8g8f 8b8f",
  "7g7f 8c8d 6g6f 3c3d 6i7h 6a5b 5g5f 5a4b 3i4h 7a6b 5i6i 4b3b 4i5h 5c5d",
  "7g7f 3c3d 7f7e 8c8d 2h7h 8d8e 5i4h 5a4b 4h3h 4b3b 3h2h 7a6b 3i3h",
];
const OPPONENTS = ["tsubame_7", "hayate88", "金沢 圭", "mikan_dojo", "shirokuma", "森下 遼"];
let seed = 7;
const rand = () => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x80000000);

const [dir, countArg] = process.argv.slice(2);
if (!dir) throw new Error("usage: npx tsx tools/demo.ts <dataDir> [count]");
mkdirSync(dir, { recursive: true });
const mock = path.resolve(process.platform === "win32" ? "tools/mock-usi-engine.cmd" : "tools/mock-usi-engine.mjs");
const engine = new UsiEngine(mock);
await engine.start();
const count = Number(countArg ?? 40);
const files: { name: string; data: string }[] = [];
for (let g = 0; g < count; g++) {
  const moves = OPENINGS[Math.floor(rand() * rand() * OPENINGS.length)].split(" ");
  const len = 58 + Math.floor(rand() * 70);
  let resigned = false;
  while (moves.length < len) {
    const r = await engine.search("startpos moves " + moves.join(" "), { depth: 2 }, { multipv: 8 });
    if (r.bestmove === "resign" || r.bestmove === "win") {
      resigned = true;
      break;
    }
    // Mostly one of the equally good moves; now and then a slip.
    const top = r.lines.filter((l) => (l.scoreCP ?? 0) >= (r.lines[0].scoreCP ?? 0) - (rand() < 0.03 ? 300 : 20));
    moves.push(top[Math.floor(rand() * top.length)]?.pv[0] ?? r.bestmove);
  }
  const rec = Record.newByUSI("position startpos moves " + moves.join(" "));
  if (rec instanceof Error) throw rec;
  const black = rand() < 0.5;
  const opp = OPPONENTS[Math.floor(rand() * OPPONENTS.length)];
  const meta = rec.metadata;
  meta.setStandardMetadata(RecordMetadataKey.BLACK_NAME, black ? "Q 三段" : `${opp} 二段`);
  meta.setStandardMetadata(RecordMetadataKey.WHITE_NAME, black ? `${opp} 二段` : "Q 三段");
  const d = new Date(Date.now() - (count - g) * 2.2 * 86_400_000);
  const p2 = (n: number) => String(n).padStart(2, "0");
  meta.setStandardMetadata(RecordMetadataKey.START_DATETIME, `${d.getFullYear()}/${p2(d.getMonth() + 1)}/${p2(d.getDate())} 21:${p2(10 + (g % 45))}:00`);
  meta.setStandardMetadata(RecordMetadataKey.TOURNAMENT, g % 3 ? "将棋ウォーズ(10分切れ負け)" : "81Dojo");
  for (let ply = 1; ply <= moves.length; ply++) {
    rec.goto(ply);
    rec.current.setElapsedMs(Math.round(((ply <= 20 ? 2 : ply <= 80 ? 12 : 6) + rand() * 9) * 1000));
  }
  rec.goto(Number.MAX_SAFE_INTEGER);
  rec.append(resigned || rand() < 0.95 ? SpecialMoveType.RESIGN : SpecialMoveType.REPETITION_DRAW);
  files.push({ name: `demo${p2(g + 1)}.kif`, data: Buffer.from(exportKIF(rec)).toString("base64") });
}
await engine.quit();

const app = createApp({ dbPath: path.join(dir, "library.db"), autoBackup: false });
const base = `http://127.0.0.1:${await app.listen()}`;
const call = async (method: string, p: string, body?: unknown) => {
  const r = await fetch(base + p, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error(`${p}: ${await r.text()}`);
  return r.json();
};
await call("PUT", "/api/settings", { myNames: ["Q"], autoAnalyze: true, engine: { path: mock, options: {}, movetimeMs: 100, nodes: 0, multipv: 1, verifyFactor: 1 } });
const { results } = await call("POST", "/api/import", { files });
console.log(`${results.filter((r: { status: string }) => r.status === "added").length} games added`);
for (;;) {
  const s = await call("GET", "/api/analysis");
  if (!s.running && !s.queued.length) break;
  await new Promise((r) => setTimeout(r, 500));
}
// Made-up evals: a walk that ends on the winner's side, with a few big slips.
for (const g of app.db.all<{ id: number; result: string; move_count: number }>("SELECT id, result, move_count FROM games")) {
  const target = g.result === "black" ? 1900 : g.result === "white" ? -1900 : 0;
  const slips = new Map(Array.from({ length: 2 + Math.floor(rand() * 4) }, () => [18 + Math.floor(rand() * (g.move_count - 20)), 450 + rand() * 900]));
  let score = 60;
  for (let ply = 1; ply <= g.move_count; ply++) {
    const t = ply / g.move_count;
    score += (rand() - 0.5) * (60 + 160 * t) + (target * t * t - score) * 0.07;
    // A slip costs whoever moved.
    if (slips.has(ply)) score += (ply % 2 ? -1 : 1) * slips.get(ply)!;
    app.db.run("UPDATE plies SET score = ?, mate = NULL WHERE game_id = ? AND ply = ?", Math.round(score), g.id, ply);
  }
  app.lib.regrade(g.id);
}
// A little history: past reviews, tags, a study and a note.
const cards = await call("GET", "/api/cards");
console.log(`${cards.length} cards`);
for (const c of cards.slice(0, Math.floor(cards.length * 0.6))) await call("POST", `/api/cards/${c.id}/rate`, { rating: rand() < 0.75 ? "good" : "again" });
app.db.run("UPDATE reviews SET at = at - (id * 7919 % 60) * 86400000");
const games = await call("GET", "/api/games");
for (const g of games.slice(0, 5)) await call("PATCH", `/api/games/${g.id}`, { tags: [["研究", "時間切迫", "要復習"][g.id % 3]] });
await call("POST", "/api/studies", {
  title: "四間飛車 ▲4五歩早仕掛け",
  start_sfen: "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1",
  tree: { usi: "", children: [{ usi: "7g7f", children: [{ usi: "3c3d", children: [{ usi: "2g2f", comment: "居飛車を明示する。", children: [{ usi: "4c4d", children: [] }] }] }] }] },
});
await call("POST", "/api/notes/weekly");
await app.close();
console.log(`library ready: KIFU_STUDY_DATA=${dir}`);
