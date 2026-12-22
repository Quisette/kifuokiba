// A tsume solver: finds forced mates in which every attacking move is check.
// Works without an engine, in the page or on the server. The attacker is the
// side to move; it may have no king, as in most tsume.
//
// The search deepens two plies at a time, so the mate it finds is the shortest.
// An interposed drop is futile (無駄合), and isn't counted, when it can be
// taken with check and the mate still comes as fast without using what was taken.
import { Color, PieceType, Position } from "tsshogi";

const P = 1, L = 2, N = 3, S = 4, G = 5, B = 6, R = 7, K = 8;
const LETTERS = ".PLNSGBRK";
const TOTAL = [0, 18, 4, 4, 4, 4, 2, 2];
// Eight directions clockwise from ☗'s forward. The opposite one is 4 away, which also turns them round for ☖.
const DX = [0, 1, 1, 1, 0, -1, -1, -1];
const DY = [-1, -1, 0, 1, 1, 1, 0, -1];
const GOLD = 0b11010111;
const STEP = new Uint8Array(16);
const SLIDE = new Uint8Array(16);
STEP[P] = 0b1; STEP[S] = 0b10101011; STEP[G] = GOLD; STEP[K] = 0xff;
STEP[P + 8] = STEP[L + 8] = STEP[N + 8] = STEP[S + 8] = GOLD;
STEP[B + 8] = 0b01010101; STEP[R + 8] = 0b10101010;
SLIDE[L] = 0b1; SLIDE[B] = SLIDE[B + 8] = 0b10101010; SLIDE[R] = SLIDE[R + 8] = 0b01010101;

/** Squares from each square outward, per direction. */
const RAYS: number[][][] = Array.from({ length: 81 }, (_, sq) =>
  DX.map((dx, d) => {
    const out: number[] = [];
    for (let x = (sq % 9) + dx, y = ((sq / 9) | 0) + DY[d]; x >= 0 && x < 9 && y >= 0 && y < 9; x += dx, y += DY[d]) out.push(y * 9 + x);
    return out;
  }),
);
/** Where a knight on each square jumps to, for ☗ and ☖. */
const JUMPS: number[][][] = [-2, 2].map((dy) =>
  Array.from({ length: 81 }, (_, sq) => {
    const y = ((sq / 9) | 0) + dy;
    return y < 0 || y > 8 ? [] : [(sq % 9) - 1, (sq % 9) + 1].filter((x) => x >= 0 && x < 9).map((x) => y * 9 + x);
  }),
);

// Position keys: two 32-bit halves, joined to a 53-bit number for the table.
let seed = 0x9e3779b9;
const rnd = () => {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  return seed | 0;
};
const table = (n: number) => Int32Array.from({ length: n }, rnd);
const Z1 = table(81 * 32), Z2 = table(81 * 32), H1 = table(2 * 8 * 19), H2 = table(2 * 8 * 19);

// A move: from (81 + type for a drop) << 8 | to << 1 | promotes.
const mk = (from: number, to: number, pro: number) => (from << 8) | (to << 1) | pro;
const usiSq = (sq: number) => String(9 - (sq % 9)) + "abcdefghi"[(sq / 9) | 0];
const usiOf = (m: number) => {
  const from = m >> 8;
  return (from > 81 ? LETTERS[from - 81] + "*" : usiSq(from)) + usiSq((m >> 1) & 127) + (m & 1 ? "+" : "");
};

class Budget extends Error {}
const MATE = 1;
/** No mate within the depth searched. */
const CUT = 0;
/** No mate at any depth: the checks run out. */
const NONE = -1;

class Search {
  // Pieces are type + 16 * side (0 for ☗, 1 for ☖); 0 is empty.
  readonly b = new Uint8Array(81);
  readonly hands = [new Uint8Array(8), new Uint8Array(8)];
  readonly kings = [-1, -1];
  readonly turn: number;
  nodes = 0;
  limit = Infinity;
  private k1 = 0;
  private k2 = 0;
  private readonly undo: number[] = [];
  /** Per position with the attacker to move: 128 * (mate within) + (no mate within), 127 for never. */
  private readonly tt = new Map<number, number>();

  /** Per position with the defender to move: the answer that last held. */
  private readonly refuted = new Map<number, number>();
  /** Per position with the defender to move: mated within this many plies. */
  private readonly mated = new Map<number, number>();

  constructor(sfen: string) {
    const [board, turn, hand] = sfen.split(" ");
    let sq = 0;
    for (const [t] of board.matchAll(/\+?[A-Za-z]|\d/g)) {
      if (/\d/.test(t)) sq += Number(t);
      else {
        const c = t.at(-1)!;
        const side = c === c.toUpperCase() ? 0 : 1;
        const type = LETTERS.indexOf(c.toUpperCase());
        if (type === K) this.kings[side] = sq;
        this.put(sq++, type + (t.length > 1 ? 8 : 0) + 16 * side);
      }
    }
    this.turn = turn === "w" ? 1 : 0;
    for (const [, n, c] of (hand === "-" ? "" : hand).matchAll(/(\d*)([A-Za-z])/g)) this.hold(c === c.toUpperCase() ? 0 : 1, LETTERS.indexOf(c.toUpperCase()), Number(n || 1));
  }

  private put(sq: number, piece: number) {
    const old = this.b[sq];
    if (old) { this.k1 ^= Z1[sq * 32 + old]; this.k2 ^= Z2[sq * 32 + old]; }
    if (piece) { this.k1 ^= Z1[sq * 32 + piece]; this.k2 ^= Z2[sq * 32 + piece]; }
    this.b[sq] = piece;
  }
  private hold(side: number, type: number, by: number) {
    const h = this.hands[side];
    const at = (side * 8 + type) * 19;
    if (h[type]) { this.k1 ^= H1[at + h[type]]; this.k2 ^= H2[at + h[type]]; }
    h[type] += by;
    if (h[type]) { this.k1 ^= H1[at + h[type]]; this.k2 ^= H2[at + h[type]]; }
  }

  make(side: number, m: number) {
    const from = m >> 8, to = (m >> 1) & 127;
    const taken = this.b[to];
    this.undo.push(taken);
    if (from > 81) {
      this.hold(side, from - 81, -1);
      this.put(to, from - 81 + 16 * side);
      return;
    }
    const piece = this.b[from];
    if (taken) this.hold(side, taken & 7, 1);
    this.put(from, 0);
    this.put(to, piece + (m & 1 ? 8 : 0));
    if ((piece & 15) === K) this.kings[side] = to;
  }
  unmake(side: number, m: number) {
    const from = m >> 8, to = (m >> 1) & 127;
    const taken = this.undo.pop()!;
    if (from > 81) {
      this.put(to, 0);
      this.hold(side, from - 81, 1);
      return;
    }
    const piece = this.b[to] - (m & 1 ? 8 : 0);
    this.put(to, taken);
    this.put(from, piece);
    if (taken) this.hold(side, taken & 7, -1);
    if ((piece & 15) === K) this.kings[side] = from;
  }

  /** The squares of `by`'s pieces that attack a square; stops at `max`. */
  attackers(sq: number, by: number, max = 1): number[] {
    const out: number[] = [];
    const { b } = this;
    for (let d = 0; d < 8 && out.length < max; d++) {
      const ray = RAYS[sq][d];
      // The way the attacker faces when it looks back along the ray, seen from its own side.
      const bit = 1 << (by ? d : (d + 4) & 7);
      for (let i = 0; i < ray.length; i++) {
        const q = b[ray[i]];
        if (!q) continue;
        if (q >> 4 === by && ((SLIDE[q & 15] & bit) || (i === 0 && STEP[q & 15] & bit))) out.push(ray[i]);
        break;
      }
    }
    if (out.length < max) for (const s of JUMPS[1 - by][sq]) if (b[s] === N + 16 * by) out.push(s);
    return out;
  }
  inCheck(side: number) {
    return this.kings[side] >= 0 && this.attackers(this.kings[side], 1 - side).length > 0;
  }

  private rank(side: number, sq: number) {
    const y = (sq / 9) | 0;
    return side ? 8 - y : y;
  }
  /** A piece may not land where it could never move again. */
  private stuck(side: number, type: number, to: number) {
    const y = this.rank(side, to);
    return ((type === P || type === L) && y === 0) || (type === N && y < 2);
  }
  private moveTo(side: number, from: number, to: number, out: number[]) {
    const type = this.b[from] & 15;
    if (type < K && type !== G && (this.rank(side, from) < 3 || this.rank(side, to) < 3)) out.push(mk(from, to, 1));
    if (!this.stuck(side, type, to)) out.push(mk(from, to, 0));
  }
  private targets(side: number, from: number): number[] {
    const { b } = this;
    const type = b[from] & 15;
    const out: number[] = [];
    if (type === N) {
      for (const to of JUMPS[side][from]) if (!b[to] || b[to] >> 4 !== side) out.push(to);
      return out;
    }
    for (let d = 0; d < 8; d++) {
      const bit = 1 << (side ? (d + 4) & 7 : d);
      const far = SLIDE[type] & bit;
      if (!far && !(STEP[type] & bit)) continue;
      for (const to of RAYS[from][d]) {
        if (!b[to] || b[to] >> 4 !== side) out.push(to);
        if (b[to] || !far) break;
      }
    }
    return out;
  }
  private canDrop(side: number, type: number, to: number) {
    if (this.stuck(side, type, to)) return false;
    if (type === P) for (let s = to % 9; s < 81; s += 9) if (this.b[s] === P + 16 * side) return false;
    return true;
  }
  /** Whether a move leaves its own king safe and isn't mate by a dropped pawn (打ち歩詰め). */
  private legal(side: number, m: number, mustCheck: boolean) {
    this.make(side, m);
    let ok = !this.inCheck(side);
    if (ok && (mustCheck || m >> 8 === 81 + P)) {
      const check = this.inCheck(1 - side);
      if (mustCheck && !check) ok = false;
      else if (check && m >> 8 === 81 + P && !this.evasions(1 - side, true).length) ok = false;
    }
    this.unmake(side, m);
    return ok;
  }

  /** Every legal move that gives check. */
  checks(side: number): number[] {
    const king = this.kings[1 - side];
    if (king < 0) return [];
    const cand: number[] = [];
    for (let s = 0; s < 81; s++) if (this.b[s] && this.b[s] >> 4 === side) for (const to of this.targets(side, s)) this.moveTo(side, s, to, cand);
    const hand = this.hands[side];
    for (let d = 0; d < 8; d++) {
      const bit = 1 << (side ? d : (d + 4) & 7);
      const ray = RAYS[king][d];
      for (let i = 0; i < ray.length && !this.b[ray[i]]; i++)
        for (let t = R; t >= P; t--) if (hand[t] && (SLIDE[t] & bit || (i === 0 && STEP[t] & bit)) && this.canDrop(side, t, ray[i])) cand.push(mk(81 + t, ray[i], 0));
    }
    if (hand[N]) for (const s of JUMPS[1 - side][king]) if (!this.b[s] && this.canDrop(side, N, s)) cand.push(mk(81 + N, s, 0));
    return cand.filter((m) => this.legal(side, m, true));
  }

  /** Every legal answer to a check: king moves and captures first, drops last. */
  evasions(side: number, one = false): number[] {
    const king = this.kings[side];
    const from = this.attackers(king, 1 - side, 3);
    const out: number[] = [];
    const tryAll = (cand: number[]) => {
      for (const m of cand) if (this.legal(side, m, false)) { out.push(m); if (one) return true; }
      return false;
    };
    const kingMoves: number[] = [];
    for (const to of this.targets(side, king)) kingMoves.push(mk(king, to, 0));
    if (tryAll(kingMoves) || from.length !== 1) return out;
    const between = this.between(king, from[0]);
    const goal = new Set([from[0], ...between]);
    const moves: number[] = [];
    for (let s = 0; s < 81; s++)
      if (s !== king && this.b[s] && this.b[s] >> 4 === side) for (const to of this.targets(side, s)) if (goal.has(to)) this.moveTo(side, s, to, moves);
    moves.sort((x, y) => Number(((y >> 1) & 127) === from[0]) - Number(((x >> 1) & 127) === from[0]));
    if (tryAll(moves)) return out;
    const drops: number[] = [];
    for (const to of between) for (let t = P; t <= R; t++) if (this.hands[side][t] && this.canDrop(side, t, to)) drops.push(mk(81 + t, to, 0));
    tryAll(drops);
    return out;
  }
  private between(a: number, z: number): number[] {
    for (const ray of RAYS[a]) {
      const i = ray.indexOf(z);
      if (i >= 0) return ray.slice(0, i);
    }
    return [];
  }

  private count() {
    if (++this.nodes > this.limit) throw new Budget();
  }
  private key() {
    return (this.k1 >>> 0) * 0x200000 + (this.k2 >>> 11);
  }

  /** Attacker to move: is there a mate in at most `d` plies (odd)? */
  attack(a: number, d: number): number {
    const key = this.key();
    const known = this.tt.get(key) ?? 127 * 128;
    if (known >> 7 <= d) return MATE;
    if ((known & 127) >= d) return (known & 127) === 127 ? NONE : CUT;
    this.count();
    let result = NONE;
    let checks = this.checks(a);
    // The check that leaves the fewest ways out first.
    if (d > 1 && checks.length > 1) {
      const out = new Map(checks.map((m) => {
        this.make(a, m);
        const n = this.evasions(1 - a).length;
        this.unmake(a, m);
        return [m, n];
      }));
      checks = checks.sort((x, y) => out.get(x)! - out.get(y)!);
    }
    for (const m of checks) {
      this.make(a, m);
      let r;
      try { r = this.defend(a, d - 1); } finally { this.unmake(a, m); }
      if (r === MATE) { result = MATE; break; }
      if (r === CUT) result = CUT;
    }
    const was = this.tt.get(key) ?? 127 * 128;
    this.tt.set(key, result === MATE ? d * 128 + (was & 127) : (was >> 7) * 128 + (result === NONE ? 127 : d));
    return result;
  }

  /** Defender in check: do all answers still lose within `d` plies (even)? */
  defend(a: number, d: number): number {
    const key = this.key();
    if ((this.mated.get(key) ?? 127) <= d) return MATE;
    this.count();
    if (d === 0) {
      // Any answer will do, except a futile drop; those come last.
      const first = this.evasions(1 - a, true)[0];
      if (first === undefined) return MATE;
      if (first >> 8 <= 81) return CUT;
    }
    const all = this.evasions(1 - a);
    // What refuted this check last time probably still does.
    const i = all.indexOf(this.refuted.get(key) ?? -1);
    if (i > 0) all.unshift(...all.splice(i, 1));
    for (const m of all) {
      const r = this.answer(a, m, d);
      if (r === MATE) continue;
      this.refuted.set(key, m);
      return r;
    }
    this.mated.set(key, d);
    return MATE;
  }
  /** The same for one answer. */
  answer(a: number, m: number, d: number): number {
    let r = CUT;
    if (d > 0) {
      this.make(1 - a, m);
      try { r = this.attack(a, d - 1); } finally { this.unmake(1 - a, m); }
    }
    return r === CUT && this.futile(a, m, d) ? MATE : r;
  }
  /** A drop that is just taken with check, mating as fast without the piece taken. */
  futile(a: number, m: number, d: number): boolean {
    if (m >> 8 <= 81) return false;
    const type = (m >> 8) - 81, to = (m >> 1) & 127;
    this.make(1 - a, m);
    try {
      const takes: number[] = [];
      for (const from of this.attackers(to, a, 8)) if (from !== this.kings[a]) this.moveTo(a, from, to, takes);
      for (const t of takes) {
        if (!this.legal(a, t, true)) continue;
        this.make(a, t);
        this.hold(a, type, -1);
        try {
          // First as if the defender still had the piece: that can only help the
          // defence, and drops along a long line then lead to the same few positions.
          this.hold(1 - a, type, 1);
          let r;
          try { r = this.defend(a, d); } finally { this.hold(1 - a, type, -1); }
          if (r === MATE || this.defend(a, d) === MATE) return true;
        } finally {
          this.hold(a, type, 1);
          this.unmake(a, t);
        }
      }
      return false;
    } finally {
      this.unmake(1 - a, m);
    }
  }
}

export type TsumeResult = {
  /** mate: forced. none: the checks run out. unknown: no mate within `plies`, and the search stopped there. */
  result: "mate" | "none" | "unknown";
  /** The length of the mate, or how deep the search got. */
  plies: number;
  /** The mate against the longest defence, in USI. */
  line: string[];
};
export type SolveOptions = { maxPlies?: number; nodes?: number };
const LIMITS = { maxPlies: 25, nodes: 150_000 };

/** The shortest mate for the side to move. */
export function solveTsume(sfen: string, opts: SolveOptions = {}): TsumeResult {
  const { maxPlies, nodes } = { ...LIMITS, ...opts };
  const s = new Search(sfen);
  const a = s.turn;
  if (s.kings[1 - a] < 0) return { result: "none", plies: 0, line: [] };
  s.limit = nodes;
  let d = 1;
  try {
    for (; d <= maxPlies; d += 2) {
      const r = s.attack(a, d);
      if (r === NONE) return { result: "none", plies: d, line: [] };
      if (r === MATE) return { result: "mate", plies: d, line: mateLine(s, a, d) };
    }
  } catch (e) {
    if (!(e instanceof Budget)) throw e;
  }
  return { result: "unknown", plies: d - 2, line: [] };
}

/** The moves of a mate already proved, each defence the one that lasts longest. */
function mateLine(s: Search, a: number, d: number): string[] {
  const line: string[] = [];
  s.limit = s.nodes + 200_000;
  try {
    for (; d > 0; d -= 2) {
      const m = s.checks(a).find((m) => {
        s.make(a, m);
        try { return s.defend(a, d - 1) === MATE; } finally { s.unmake(a, m); }
      });
      if (m === undefined) break;
      s.make(a, m);
      line.push(usiOf(m));
      const reply = d > 1 ? s.evasions(1 - a).find((e) => s.answer(a, e, d - 3) !== MATE) : undefined;
      if (reply === undefined) break;
      s.make(1 - a, reply);
      line.push(usiOf(reply));
    }
  } catch (e) {
    if (!(e instanceof Budget)) throw e;
  }
  return line;
}

export type Defence = {
  /**
   * mated: no answer, or only futile drops. holds: the mate is still there, in `plies` more.
   * escapes: after `reply` there is no mate. quiet: the last move wasn't check.
   * unknown: no mate within `plies` after `reply`, and the search stopped there.
   */
  result: "mated" | "holds" | "escapes" | "quiet" | "unknown";
  reply: string;
  plies: number;
};

/** The best answer for the side to move, which has just been checked. */
export function defendTsume(sfen: string, opts: SolveOptions = {}): Defence {
  const { maxPlies, nodes } = { ...LIMITS, ...opts };
  const s = new Search(sfen);
  const a = 1 - s.turn;
  if (!s.inCheck(1 - a)) return { result: "quiet", reply: "", plies: 0 };
  s.limit = nodes;
  let open = s.evasions(1 - a);
  let last = -1;
  let d = 0;
  try {
    for (; d <= maxPlies; d += 2) {
      const left: number[] = [];
      for (const m of open) {
        const r = s.answer(a, m, d);
        if (r === NONE) return { result: "escapes", reply: usiOf(m), plies: 0 };
        if (r === CUT) left.push(m);
      }
      if (!left.length) return d ? { result: "holds", reply: usiOf(last), plies: d } : { result: "mated", reply: "", plies: 0 };
      open = left;
      last = left[0];
    }
  } catch (e) {
    if (!(e instanceof Budget)) throw e;
  }
  return { result: "unknown", reply: usiOf(open[0]), plies: Math.max(0, d - 3) };
}

/** Legal moves that give check, or that answer one, in USI. For tests against the rules library. */
export function tsumeMoves(sfen: string): string[] {
  const s = new Search(sfen);
  return (s.inCheck(s.turn) ? s.evasions(s.turn) : s.checks(s.turn)).map(usiOf);
}

/**
 * Tsume are often written without the defender's hand, which by convention holds
 * every piece not on the board or in the attacker's hand. Fills it in when it is empty.
 */
export function withDefenderHand(sfen: string): string {
  const pos = Position.newBySFEN(sfen);
  if (!pos) return sfen;
  const defender = pos.color === Color.BLACK ? Color.WHITE : Color.BLACK;
  const hand = pos.hand(defender);
  let held = 0;
  hand.forEach((_, n) => (held += n));
  if (held) return sfen;
  const s = new Search(sfen);
  const used = new Uint8Array(8);
  for (const q of s.b) if (q && (q & 15) !== K) used[q & 7]++;
  const types = [PieceType.PAWN, PieceType.LANCE, PieceType.KNIGHT, PieceType.SILVER, PieceType.GOLD, PieceType.BISHOP, PieceType.ROOK];
  types.forEach((t, i) => hand.set(t, Math.max(0, TOTAL[i + 1] - used[i + 1] - s.hands[0][i + 1] - s.hands[1][i + 1])));
  return pos.sfen;
}

export type AnswerCheck = {
  /** ok: proved. unproved: the answer mates, but the search ran out before showing that no defence does better. doubt: see the note. */
  status: "ok" | "unproved" | "doubt";
  note: string;
  /** The mate found when no answer was given. */
  solved: string[];
};

/**
 * Checks a problem's answer: legal, all checks, ending in mate, and as long as
 * the shortest forced mate. It shows whether the answer fits the position, not
 * that the position is the one in the book.
 */
export function checkTsume(sfen: string, answer: string[], opts: SolveOptions = {}): AnswerCheck {
  const full = withDefenderHand(sfen);
  const bad = (note: string): AnswerCheck => ({ status: "doubt", note, solved: [] });
  if (!answer.length) {
    const r = solveTsume(full, opts);
    if (r.result === "none") return bad("There is no mate in this position");
    return r.result === "mate" ? { status: "ok", note: "", solved: r.line } : bad(`No answer given, and no mate found within ${r.plies} moves`);
  }
  const pos = Position.newBySFEN(full)!;
  for (const [i, usi] of answer.entries()) {
    const m = pos.createMoveByUSI(usi);
    if (!m || !pos.doMove(m)) return bad(`Move ${i + 1} of the answer isn't legal`);
    if (i % 2 === 0 && !pos.checked) return bad(`Move ${i + 1} of the answer isn't check`);
  }
  if (answer.length % 2 === 0 || defendTsume(pos.sfen, { ...opts, maxPlies: 0 }).result !== "mated") return bad("The answer doesn't end in mate");
  const r = solveTsume(full, { ...opts, maxPlies: answer.length });
  if (r.result === "mate" && r.plies < answer.length) return bad(`There is a mate in ${r.plies}, shorter than the answer's ${answer.length}`);
  if (r.result === "none" || (r.result === "unknown" && r.plies >= answer.length)) return bad(`The defence can hold out longer than the answer's ${answer.length} moves`);
  return { status: r.result === "mate" ? "ok" : "unproved", note: "", solved: [] };
}
