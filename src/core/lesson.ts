// Lessons: what a lesson is made of, and how an answer on the board is judged.
// The content itself is in core/lessons/, one file per chapter, as plain data.
import { Color, Move, PieceType, Position, Square } from "tsshogi";
import { moveText } from "./notation.js";

/** What a move must do to be right. Everything but `moves` is worked out on the board, so every move that does it counts. */
export type Goal =
  | { type: "moves"; usis: string[] }
  | { type: "mate" }
  | { type: "check" }
  | { type: "capture"; square: string }
  | { type: "promote" }
  | { type: "drop" }
  /** The opponent is left without a mate in one. */
  | { type: "defend" }
  | { type: "any" };

/** Something to read, with a position to look at. */
export type TextStep = {
  kind: "text";
  text: string;
  sfen: string;
  /** Moves drawn on the board; they must be legal there. */
  arrows?: string[];
  /** The side to move is mated here (checked by the tests). */
  mated?: true;
};

/** One move of the learner's, then the opponent's scripted reply. */
export type Turn = {
  /** Asked in place of the step's prompt from the second turn on. */
  prompt?: string;
  goal: Goal;
  hint: string;
  /** What to say about particular wrong moves, by USI. */
  wrong?: Record<string, string>;
  /** The opponent's answer; the last turn has none. */
  reply?: string;
  /** Squares the moved piece must attack afterwards, for the tests: a fork that forks. */
  attacks?: string[];
  /** The capture can't be answered by a recapture (checked by the tests). */
  free?: true;
  /** The first accepted move as kifu write it, when the text quotes it. */
  notation?: string;
};

export type PlayStep = {
  kind: "play";
  sfen: string;
  prompt: string;
  turns: Turn[];
  /** Said once the last move is right. */
  done: string;
  /** The first move is the only one that forces mate in this many moves (proved by the tests). */
  matesIn?: 3;
};

export type IllegalReason = "nifu" | "dead" | "uchifuzume" | "self-check";
export type Choice = {
  /** Shown on the button; a move without one is shown in Japanese notation. */
  text?: string;
  usi?: string;
  right?: true;
  why: string;
  /** The move is against the rules, and why. Any other move must be legal. */
  illegal?: IllegalReason;
};
export type ChooseStep = {
  kind: "choose";
  sfen: string;
  prompt: string;
  choices: Choice[];
  /** How many pieces of each side can go to a square, as the text says; checked by the tests. */
  counts?: { square: string; black: number; white: number };
  /** What ☗ has won (or lost, below zero) in trades since a full starting position; checked by the tests. */
  gained?: Record<string, number>;
  /** How many squares each of these pieces can move to; checked by the tests. */
  mobility?: Record<string, number>;
  /** Who could mate in one if it were their move; checked by the tests. */
  mateNext?: { black: boolean; white: boolean };
};

export type Step = TextStep | PlayStep | ChooseStep;

export type Link = { label: string; href: string };
export type Lesson = {
  /** Kept in the progress table: never change or reuse one. */
  id: string;
  title: string;
  jp: string;
  summary: string;
  steps: Step[];
  /** Where in the app to go on with this. */
  related?: Link[];
  /** Pages elsewhere. */
  reading?: Link[];
};
export type Chapter = { title: string; jp: string; lessons: Lesson[] };

export function legalMoves(pos: Position): Move[] {
  const from: (Square | PieceType)[] = Square.all.filter((s) => pos.board.at(s)?.color === pos.color);
  pos.hand(pos.color).forEach((type, n) => n && from.push(type));
  const out: Move[] = [];
  for (const f of from) {
    for (const to of Square.all) {
      const m = pos.createMove(f, to);
      if (!m) continue;
      if (pos.isValidMove(m)) out.push(m);
      if (f instanceof Square) {
        const p = m.withPromote();
        if (pos.isValidMove(p)) out.push(p);
      }
    }
  }
  return out;
}

/** The position after a legal move, or null. */
export function afterMove(sfen: string, usi: string): Position | null {
  const pos = Position.newBySFEN(sfen);
  const m = pos?.createMoveByUSI(usi);
  return pos && m && pos.doMove(m) ? pos : null;
}

export function meets(sfen: string, usi: string, goal: Goal): boolean {
  const pos = Position.newBySFEN(sfen);
  const move = pos?.createMoveByUSI(usi);
  if (!pos || !move || !pos.isValidMove(move)) return false;
  switch (goal.type) {
    case "any":
      return true;
    case "moves":
      return goal.usis.includes(usi);
    case "drop":
      return !(move.from instanceof Square);
    case "promote":
      return move.promote;
    case "capture":
      return !!move.capturedPieceType && move.to.usi === goal.square;
    case "defend":
      pos.doMove(move);
      return !answers(pos.sfen, { type: "mate" }).length;
    case "check":
    case "mate":
      pos.doMove(move);
      return pos.checked && (goal.type === "check" || !legalMoves(pos).length);
  }
}

/** Every legal move that meets the goal, the author's own first. */
export function answers(sfen: string, goal: Goal): string[] {
  if (goal.type === "moves") return goal.usis.filter((u) => meets(sfen, u, goal));
  const pos = Position.newBySFEN(sfen);
  return pos ? legalMoves(pos).map((m) => m.usi).filter((u) => meets(sfen, u, goal)) : [];
}

/** The same position with that side to move. */
export function withTurn(sfen: string, color: Color): string {
  const pos = Position.newBySFEN(sfen)!;
  pos.setColor(color);
  return pos.sfen;
}

/** Why a legal move doesn't do what was asked, from the board alone. */
export function missText(sfen: string, usi: string, goal: Goal, lang: "ja" | "en" | "zh" = "en"): string {
  const say = (en: string, zh: string, ja: string) => ({ ja, en, zh })[lang];
  if (goal.type === "mate") {
    const pos = afterMove(sfen, usi);
    if (!pos?.checked) return say("That isn't check, so it can't be mate.", "這一手不是王手，所以不可能將死。", "王手ではないので、詰みにはなりません。");
    const out = legalMoves(pos)[0];
    const text = out && moveText(pos.sfen, out.usi);
    return out ? say(`Check, but not mate: the answer is ${text}.`, `是王手，但沒有將死：對方可以走 ${text}。`, `王手ですが、詰みではありません。${text} と応じられます。`) : "";
  }
  if (goal.type === "defend") {
    const next = afterMove(sfen, usi);
    const mate = next && answers(next.sfen, { type: "mate" })[0];
    const text = mate && moveText(next.sfen, mate);
    return mate ? say(`Now ${text} is mate.`, `接著 ${text} 就將死了。`, `次に ${text} で詰まされます。`) : "";
  }
  if (goal.type === "check") return say("The king isn't attacked after that move.", "走完這一手，玉沒有受到攻擊。", "その手では、玉に王手がかかりません。");
  if (goal.type === "promote") return say("A legal move, but nothing promoted.", "這一手合法，但沒有棋子成。", "指せる手ですが、駒が成っていません。");
  if (goal.type === "drop") return say("That moves a piece on the board. Use one from your hand, on the stand beside it.", "這是移動棋盤上的棋子。請用你手上的，就在旁邊的駒台上。", "それは盤上の駒を動かす手です。盤の横の駒台にある持ち駒を使いましょう。");
  if (goal.type === "capture") return say("A legal move, but it doesn't take the piece.", "這一手合法，但沒有吃掉那個棋子。", "指せる手ですが、その駒を取っていません。");
  return say("A legal move, but not the one this is about.", "這一手合法，但不是這裡要練的那一手。", "指せる手ですが、ここで練習したい手ではありません。");
}
