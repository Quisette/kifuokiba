// 形勢判断: judge who is better in a position from your own games, then compare
// with the stored evaluation. A judgement is one of five bands of winning chance,
// seen from your side (or the side to move when the library doesn't know you).
import { winRate } from "../core/grading.js";
import { moveText } from "../core/notation.js";
import { Library } from "./library.js";

export const PHASES = ["opening", "middlegame", "endgame"] as const;
export type Phase = (typeof PHASES)[number];
/** Upper bounds of the bands: clearly worse, worse, even, better, clearly better. */
const BOUNDS = [20, 40, 60, 80];
const BANDS = BOUNDS.length + 1;
/** The first moves are always about even; not worth asking. */
const FIRST_PLY = 16;
const SAMPLE_GAMES = 40;

export class JudgeError extends Error {}

export const bandOf = (win: number) => BOUNDS.filter((b) => win >= b).length;
/** The same phases as review cards. */
export const phaseOf = (ply: number): Phase => (ply <= 30 ? "opening" : ply <= 80 ? "middlegame" : "endgame");

type PlyRow = { game_id: number; ply: number; sfen: string; usi: string; score: number | null; mate: number | null; best_usi: string };
const toMove = (sfen: string) => (sfen.split(" ")[1] === "w" ? "white" : "black");
const winFor = (p: PlyRow, side: "black" | "white") => {
  const black = winRate({ score: p.score ?? undefined, mate: p.mate ?? undefined })!;
  return side === "black" ? black : 100 - black;
};

/** Piece kinds the two sides don't have equally many of, on the board and in hand; promoted pieces count as what they were. */
export function materialDiff(sfen: string, side: "black" | "white"): { piece: string; mine: number; theirs: number }[] {
  const [board, , hand] = sfen.split(" ");
  const count: Record<string, number> = {};
  for (const c of board.replace(/[^A-Za-z]/g, "")) count[c] = (count[c] ?? 0) + 1;
  for (const m of hand.matchAll(/(\d*)([A-Za-z])/g)) count[m[2]] = (count[m[2]] ?? 0) + (Number(m[1]) || 1);
  const names: Record<string, string> = { R: "飛", B: "角", G: "金", S: "銀", N: "桂", L: "香", P: "歩" };
  return Object.entries(names).flatMap(([k, piece]) => {
    const [b, w] = [count[k] ?? 0, count[k.toLowerCase()] ?? 0];
    return b === w ? [] : [{ piece, mine: side === "black" ? b : w, theirs: side === "black" ? w : b }];
  });
}

/** A position to judge, without its evaluation, or null when there is none left. */
export function nextPosition(lib: Library, phase?: Phase, random = Math.random) {
  const [from, to] = phase === "opening" ? [FIRST_PLY, 30] : phase === "middlegame" ? [31, 80] : phase === "endgame" ? [81, 9999] : [FIRST_PLY, 9999];
  const sides = new Map(lib.listGames().map((g) => [g.id, g.mySide]));
  const games = lib.db.all<{ game_id: number }>(
    `SELECT DISTINCT game_id FROM plies p WHERE ply BETWEEN ? AND ? AND (score IS NOT NULL OR mate IS NOT NULL)
       AND NOT EXISTS (SELECT 1 FROM judgements j WHERE j.game_id = p.game_id AND j.ply = p.ply)`,
    from,
    to,
  ).map((r) => r.game_id);
  // My own games first; others only when there are none.
  const mine = games.filter((id) => sides.get(id));
  const pool = mine.length ? mine : games;
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const byBand: { p: PlyRow; side: "black" | "white" }[][] = Array.from({ length: BANDS }, () => []);
  for (const id of pool.slice(0, SAMPLE_GAMES)) {
    const plies = lib.db.all<PlyRow>(
      `SELECT game_id, ply, sfen, usi, score, mate, best_usi FROM plies p WHERE game_id = ? AND ply BETWEEN ? AND ? AND (score IS NOT NULL OR mate IS NOT NULL)
         AND NOT EXISTS (SELECT 1 FROM judgements j WHERE j.game_id = p.game_id AND j.ply = p.ply)`,
      id,
      from,
      to,
    );
    for (const p of plies) {
      const side = sides.get(id) || toMove(p.sfen);
      byBand[bandOf(winFor(p, side))].push({ p, side });
    }
  }
  // The band is drawn first, so that "about even" isn't nearly always the answer.
  const filled = byBand.filter((b) => b.length);
  if (!filled.length) return null;
  const band = filled[Math.floor(random() * filled.length)];
  const { p, side } = band[Math.floor(random() * band.length)];
  const prev = lib.db.get<{ sfen: string }>("SELECT sfen FROM plies WHERE game_id = ? AND ply = ?", p.game_id, p.ply - 1);
  return { gameId: p.game_id, ply: p.ply, sfen: p.sfen, side, phase: phaseOf(p.ply), lastMove: prev && p.usi ? { prevSfen: prev.sfen, usi: p.usi } : null };
}

/** Records a judgement (0 clearly worse … 4 clearly better, for `side`) and gives the answer. */
export function judge(lib: Library, gameId: number, ply: number, guess: number, now = Date.now()) {
  if (!Number.isInteger(guess) || guess < 0 || guess >= BANDS) throw new JudgeError("bad judgement");
  const p = lib.db.get<PlyRow>("SELECT game_id, ply, sfen, usi, score, mate, best_usi FROM plies WHERE game_id = ? AND ply = ?", gameId, ply);
  if (!p || (p.score === null && p.mate === null)) throw new JudgeError("no evaluated position there");
  const side = lib.listGames().find((g) => g.id === gameId)?.mySide || toMove(p.sfen);
  const win = Math.round(winFor(p, side) * 10) / 10;
  const actual = bandOf(win);
  // Only the first judgement of a position counts; after that the answer is known.
  lib.db.run("INSERT OR IGNORE INTO judgements (game_id, ply, at, guess, actual) VALUES (?,?,?,?,?)", gameId, ply, now, guess, actual);
  const game = lib.db.get<{ black: string; white: string; date: string }>("SELECT black, white, date FROM games WHERE id = ?", gameId)!;
  return {
    guess,
    actual,
    win,
    score: p.score,
    mate: p.mate,
    side,
    toMove: toMove(p.sfen),
    material: materialDiff(p.sfen, side),
    best: p.best_usi ? { usi: p.best_usi, text: moveText(p.sfen, p.best_usi) } : null,
    game,
  };
}

/** How well I judge, over all and by phase. `bias` above 0: I think I'm better off than I am. */
export function judgeStats(lib: Library) {
  const rows = lib.db.all<{ ply: number; guess: number; actual: number }>("SELECT ply, guess, actual FROM judgements");
  const sum = (xs: typeof rows) => ({
    total: xs.length,
    right: xs.filter((r) => r.guess === r.actual).length,
    near: xs.filter((r) => Math.abs(r.guess - r.actual) === 1).length,
    bias: xs.length ? xs.reduce((a, r) => a + r.guess - r.actual, 0) / xs.length : 0,
  });
  return { ...sum(rows), phases: PHASES.map((phase) => ({ phase, ...sum(rows.filter((r) => phaseOf(r.ply) === phase)) })) };
}
