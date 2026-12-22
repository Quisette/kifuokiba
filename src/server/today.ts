// "Today": a short study plan built from what is waiting: due cards, recent
// losses without a review note, mates you missed, and weak opening moves.
import { Drill } from "./drill.js";
import { Library } from "./library.js";
import { Cards } from "./cards.js";
import { winRate } from "../core/grading.js";
import { findPuzzles } from "./puzzles.js";
import { repertoire } from "./repertoire.js";
import type { OpeningBook } from "./book.js";

const CURVE_POINTS = 48;

/** The latest games with a small eval curve each: my winning chances (black's when neither side is me). */
function recentGames(lib: Library, count = 8) {
  const games = lib.listGames({ sort: "date", desc: true }).slice(0, count);
  return games.map((g) => {
    const plies = lib.db.all<{ score: number | null; mate: number | null }>("SELECT score, mate FROM plies WHERE game_id = ? ORDER BY ply", g.id);
    const evals = plies.map((p) => (p.score === null && p.mate === null ? undefined : winRate({ score: p.score ?? undefined, mate: p.mate ?? undefined }, lib.settings.grading)));
    const known = evals.filter((w) => w !== undefined).length;
    const step = Math.max(1, (evals.length - 1) / (CURVE_POINTS - 1));
    const curve: number[] = [];
    if (known > 2) {
      let last = 50;
      for (let i = 0; i < evals.length - 0.5; i += step) {
        last = evals[Math.round(i)] ?? last;
        curve.push(Math.round(g.mySide === "white" ? 100 - last : last));
      }
    }
    return { ...g, curve };
  });
}

export function todayPlan(lib: Library, cards: Cards, book: OpeningBook | null, now = Date.now(), drill?: Drill) {
  const counts = cards.counts(now);
  const since = new Date(now - 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  // A game counts as reviewed once a notebook page points a board at it (weekly reports don't count).
  const noted = new Set<number>();
  for (const p of lib.db.all<{ body: string }>("SELECT body FROM pages WHERE notebook != 'Weekly'")) {
    for (const m of p.body.matchAll(/game[=:](\d+)/g)) noted.add(Number(m[1]));
  }
  const losses = lib
    .listGames({ result: "loss", sort: "date", desc: true })
    .filter((g) => g.date.slice(0, 10) >= since && !noted.has(g.id))
    .slice(0, 3)
    .map((g) => ({ id: g.id, opponent: g.opponent, date: g.date, strategy: g.strategy, mistakes: g.mistakes, analysed: g.analysis_status === "done" }));
  const missedMates = lib.cached("puzzles:mine", () => findPuzzles(lib, { mineOnly: true })).filter((p) => p.missed).length;
  const weakOpenings = (["black", "white"] as const).reduce(
    (n, side) => n + lib.cached(`repertoire:${side}:counts:${book?.mtimeMs ?? ""}`, () => repertoire(lib, { side, book, withText: false })).filter((p) => p.problem).length,
    0,
  );
  // Tsume problems failed last time, in the collection with the most of them.
  const retry = lib.db.get<{ collection: string; n: number }>(
    "SELECT collection, COUNT(*) n FROM tsume WHERE last_result = 'failed' GROUP BY collection ORDER BY n DESC LIMIT 1",
  );
  const tsumeRetry = retry ? { collection: retry.collection, count: retry.n } : null;
  // The saved deck with the most due cards, to suggest working through it.
  const top = cards.decks(now).sort((a, b) => b.due - a.due)[0];
  const deck = top?.due ? { id: top.id, name: top.name, due: top.due } : null;
  // The drilled study with the most positions due.
  const topDrill = drill?.due(now)[0];
  const study = topDrill?.due ? { id: topDrill.id, title: topDrill.title, side: topDrill.side, due: topDrill.due } : null;
  // The first due card, to solve right on the Today page.
  const c = cards.list({ due: true }, now)[0];
  const next = c
    ? { id: c.id, sfen: c.sfen, side: c.side, gameId: c.game_id, ply: c.ply, black: c.black, white: c.white, opponent: c.opponent, date: c.date, kind: c.kind }
    : null;
  return { next, recent: recentGames(lib), due: counts.due, reviewedToday: counts.reviewedToday, losses, missedMates, weakOpenings, tsumeRetry, deck, study };
}
