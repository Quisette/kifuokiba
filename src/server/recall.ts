// Replaying a game from memory: what each attempt remembered.
import { Library } from "./library.js";

export class RecallError extends Error {}

export type RecallSide = "both" | "black" | "white";
export type Recall = { at: number; side: RecallSide; asked: number; missed: number[] };

/** `missed` are the plies not found at the first try; `asked` is how many moves were tried. */
export function saveRecall(lib: Library, gameId: number, body: { side?: unknown; asked?: unknown; missed?: unknown }, now = Date.now()): Recall {
  const game = lib.db.get<{ move_count: number }>("SELECT move_count FROM games WHERE id = ?", gameId);
  if (!game) throw new RecallError("no such game");
  const plies = Array.isArray(body.missed) ? [...new Set(body.missed.map(Number))].sort((a, b) => a - b) : [];
  const asked = Number(body.asked);
  const side = (["both", "black", "white"] as const).find((s) => s === body.side);
  if (!side || !Number.isInteger(asked) || asked < 1 || asked > game.move_count || plies.length > asked || plies.some((p) => !Number.isInteger(p) || p < 1 || p > game.move_count)) {
    throw new RecallError("bad result");
  }
  lib.db.run("INSERT INTO recalls (game_id, at, side, asked, missed) VALUES (?,?,?,?,?)", gameId, now, side, asked, plies.join(","));
  return { at: now, side, asked, missed: plies };
}

/** Earlier attempts at a game, latest first. */
export function recalls(lib: Library, gameId: number): Recall[] {
  return lib.db
    .all<{ at: number; side: RecallSide; asked: number; missed: string }>("SELECT at, side, asked, missed FROM recalls WHERE game_id = ? ORDER BY at DESC, id DESC", gameId)
    .map((r) => ({ ...r, missed: r.missed ? r.missed.split(",").map(Number) : [] }));
}

/** My latest games (or anyone's, when the library doesn't know me), each with its last attempt. */
export function recallGames(lib: Library, limit = 30) {
  const all = lib.listGames().filter((g) => g.move_count > 0);
  const mine = all.filter((g) => g.mySide);
  return (mine.length ? mine : all)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id))
    .slice(0, limit)
    .map((g) => ({ id: g.id, black: g.black, white: g.white, date: g.date, moves: g.move_count, myResult: g.myResult, last: recalls(lib, g.id)[0] ?? null }));
}
