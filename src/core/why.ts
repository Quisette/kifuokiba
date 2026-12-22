// Why a move was a mistake, as facts that can be checked on the board. Each one
// is shown only when the board and the engine's own line agree on it; otherwise
// nothing is said.
import { Color, Move, Piece, PieceType, Position, Square, formatMove, pieceTypeToStringForMove } from "tsshogi";

import { passedPosition } from "./threat.js";

export type WhyKind = "tsumero" | "mate" | "missed-mate" | "hanging" | "unguarded" | "fork" | "material" | "best-check" | "best-fork" | "best-takes";
export type WhyFact = { kind: WhyKind; text: string };

const VALUE: { [type in PieceType]: number } = {
  pawn: 1, lance: 3, knight: 3, silver: 5, gold: 6, bishop: 8, rook: 10, king: 100,
  promPawn: 6, promLance: 6, promKnight: 6, promSilver: 6, horse: 11, dragon: 12,
};
/** How much worse the played line must come out than the best one before material is mentioned. */
const MATERIAL_GAP = 2;
/** How far into the engine's line material is counted. */
const HORIZON = 9;

const RANKS = "一二三四五六七八九";
const squareText = (s: Square) => "１２３４５６７８９"[s.file - 1] + RANKS[s.rank - 1];
const pieceText = (t: PieceType) => pieceTypeToStringForMove(t);
const mark = (c: Color) => (c === Color.BLACK ? "☗" : "☖");
const other = (c: Color) => (c === Color.BLACK ? Color.WHITE : Color.BLACK);

function attackers(pos: Position, to: Square, color: Color): Square[] {
  return pos.listAttackers(to).filter((s) => pos.board.at(s)?.color === color);
}

/** Can the side to move legally take on this square? */
function canTake(pos: Position, to: Square): boolean {
  return attackers(pos, to, pos.color).some((from) => {
    const m = pos.createMove(from, to);
    return !!m && (pos.isValidMove(m) || pos.isValidMove(m.withPromote()));
  });
}

type Step = { before: Position; move: Move; after: Position };

function replay(sfen: string, usis: string[]): Step[] {
  const pos = Position.newBySFEN(sfen);
  const steps: Step[] = [];
  if (!pos) return steps;
  for (const usi of usis) {
    const before = pos.clone();
    const move = pos.createMoveByUSI(usi);
    if (!move || !pos.doMove(move)) break;
    steps.push({ before, move, after: pos.clone() });
  }
  return steps;
}

/** What a line wins and loses for `side`, counted up to a point where no exchange is under way. */
function material(steps: Step[], side: Color) {
  let end = Math.min(steps.length, HORIZON);
  while (end > 0) {
    const s = steps[end - 1];
    const next = steps[end];
    const open = s.move.capturedPieceType && (next ? next.move.to.equals(s.move.to) : canTake(s.after, s.move.to));
    if (!open) break;
    end--;
  }
  const won: PieceType[] = [];
  const lost: PieceType[] = [];
  let net = 0;
  for (const s of steps.slice(0, end)) {
    const t = s.move.capturedPieceType;
    if (!t) continue;
    const mine = s.before.color === side;
    (mine ? won : lost).push(t);
    net += mine ? VALUE[t] : -VALUE[t];
  }
  return { won, lost, net, moves: end };
}

/**
 * The pieces a move forks: at least two (pawns don't count), each the king,
 * undefended, or worth more than the attacker, by a piece that can't be taken.
 */
function forkTargets(s: Step): Square[] {
  const forker = s.after.board.at(s.move.to);
  if (!forker || canTake(s.after, s.move.to)) return [];
  const targets = s.after.board.listNonEmptySquares().filter((sq) => {
    const p = s.after.board.at(sq) as Piece;
    if (p.color === forker.color || p.type === PieceType.PAWN) return false;
    if (!s.after.listAttackersByPiece(sq, forker).some((f) => f.equals(s.move.to))) return false;
    return p.type === PieceType.KING || VALUE[p.type] > VALUE[forker.type] || !attackers(s.after, sq, p.color).length;
  });
  return targets.length >= 2 ? targets : [];
}

/** A fork by the first move of a line that then takes one of the targets. */
function forkInLine(steps: Step[]): Square[] {
  const targets = steps.length >= 3 ? forkTargets(steps[0]) : [];
  const take = steps[2]?.move;
  const took = take && take.from instanceof Square && take.from.equals(steps[0].move.to) && targets.some((t) => t.equals(take.to));
  return took ? targets : [];
}

const listPieces = (ts: PieceType[]) => ts.map(pieceText).join("・");
const listTargets = (pos: Position, sqs: Square[]) => sqs.map((s) => `${squareText(s)}${pieceText(pos.board.at(s)!.type)}`).join(" and ");

export type WhyInput = {
  /** The position the move was played in, and the move. */
  sfen: string;
  played: string;
  /** The engine's line from that position, best move first. */
  bestPv: string;
  /** The engine's line after the played move, the reply first. */
  replyPv: string;
  /** Forced mates, in moves, for the side that has them; null when there is none. */
  mateMissed?: number | null;
  mateAllowed?: number | null;
  /** The mate the opponent threatened (詰めろ) and the move didn't stop: a line in the position with the mover passing. */
  tsumero?: string;
};

/** At most three facts, the most telling first. Empty when nothing can be said for sure. */
export function explainMistake(w: WhyInput): WhyFact[] {
  const line = replay(w.sfen, [w.played, ...w.replyPv.split(" ").filter(Boolean)]);
  const best = replay(w.sfen, w.bestPv.split(" ").filter(Boolean));
  if (!line.length) return [];
  const me = line[0].before.color;
  const you = other(me);
  const played = line[0];
  const reply = line[1];
  const out: WhyFact[] = [];
  const text = (s: Step) => formatMove(s.before, s.move);

  if (w.mateMissed && best.length) out.push({ kind: "missed-mate", text: `${mark(me)} had a mate in ${w.mateMissed}, starting with ${text(best[0])}.` });
  const passed = w.tsumero ? passedPosition(w.sfen) : null;
  const threat = passed ? replay(passed, w.tsumero!.split(" ")) : [];
  if (threat.length) {
    out.push({ kind: "tsumero", text: `${mark(me)} was under 詰めろ and this didn't stop it: ${mark(you)} threatened mate in ${threat.length} with ${text(threat[0])}.` });
  }
  if (w.mateAllowed) out.push({ kind: "mate", text: `It lets ${mark(you)} mate in ${w.mateAllowed}${reply ? `, starting with ${text(reply)}` : ""}.` });

  if (!w.mateAllowed && reply) {
    const taken = reply.move.capturedPieceType;
    // Pieces worth a pawn are not what makes a move a mistake.
    if (taken && VALUE[taken] > VALUE.pawn && !canTake(reply.after, reply.move.to)) {
      const where = `${squareText(reply.move.to)}${pieceText(taken)}`;
      const guarded = played.move.from instanceof Square && !played.move.to.equals(reply.move.to) && attackers(played.before, reply.move.to, me).some((s) => s.equals(played.move.from as Square));
      const alone = !attackers(played.after, reply.move.to, me).length;
      if (guarded && alone) out.push({ kind: "unguarded", text: `The piece that moved was the only one guarding ${where}: ${text(reply)} takes it for nothing.` });
      else out.push({ kind: "hanging", text: `${text(reply)} takes ${where} and can't be recaptured.` });
    }
    const fork = forkInLine(line.slice(1));
    if (fork.length) out.push({ kind: "fork", text: `${text(reply)} is a fork (両取り) of ${listTargets(reply.after, fork)}.` });

    const got = material(line, me);
    // Compare with the best line, so a loss that was coming anyway isn't blamed on this move.
    if (got.lost.length && line.length > 2 && best.length > 1 && material(best, me).net - got.net >= MATERIAL_GAP && got.net < 0) {
      const first = got.lost.length === 1 && !got.won.length && out.some((f) => f.kind === "hanging" || f.kind === "unguarded");
      if (!first) {
        out.push({ kind: "material", text: `In the engine's line ${mark(me)} loses ${listPieces(got.lost)}${got.won.length ? ` for ${listPieces(got.won)}` : ""} within ${got.moves} moves.` });
      }
    }
  }

  if (!w.mateMissed && best.length && best[0].move.usi !== played.move.usi) {
    const b = best[0];
    const fork = forkInLine(best);
    const takes = b.move.capturedPieceType;
    if (fork.length) out.push({ kind: "best-fork", text: `The best move ${text(b)} was a fork (両取り) of ${listTargets(b.after, fork)}.` });
    else if (takes && VALUE[takes] > VALUE.pawn && !canTake(b.after, b.move.to)) out.push({ kind: "best-takes", text: `The best move ${text(b)} took ${pieceText(takes)} for nothing.` });
    else if (b.after.checked) out.push({ kind: "best-check", text: `The best move ${text(b)} was check.` });
  }
  return out.slice(0, 3);
}
