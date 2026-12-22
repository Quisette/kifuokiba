// Proves the course: every position, answer, reply and claim in core/lessons.
import { translator } from "../src/core/i18n.js";
import { describe, expect, it } from "vitest";
import { Color, PieceType, Position, Square } from "tsshogi";
import { CHAPTERS, LESSONS } from "../src/core/lessons/index.js";
import { IllegalReason, PlayStep, afterMove, answers, legalMoves, meets, missText, withTurn } from "../src/core/lesson.js";
import { eachText, markOf, textsOf, translate, translated } from "../src/core/lessons/translate.js";
import { endsInMate } from "../src/core/threat.js";
import { setupProblems } from "../src/core/setup.js";
import { moveText } from "../src/core/notation.js";

const at = (sfen: string) => {
  const p = Position.newBySFEN(sfen);
  if (!p) throw new Error("bad SFEN: " + sfen);
  return p;
};
/** Whether the piece on `from` could go to `to`, whoever's turn it is (tsshogi keeps this private). */
const reaches = (p: Position, from: Square, to: Square): boolean => (p as unknown as { isMovable(f: Square, t: Square): boolean }).isMovable(from, to);
const usis = (sfen: string) => legalMoves(at(sfen)).map((m) => m.usi);
const played = (sfen: string, usi: string) => {
  const p = afterMove(sfen, usi);
  if (!p) throw new Error(`${usi} isn't legal in ${sfen}`);
  return p.sfen;
};
/** Where the side not to move could go next if it were its turn, so what the piece it just moved attacks. */
const attacksFrom = (sfen: string, from: string, target: string) => {
  const p = at(sfen);
  const sq = Square.newByUSI(from)!;
  const t = Square.newByUSI(target)!;
  return p.board.at(t)?.color === p.color && p.board.hasPower(t, p.color === Color.BLACK ? Color.WHITE : Color.BLACK) && reaches(p, sq, t);
};
/** First moves that mate in at most three against every defence. */
const forcedInThree = (sfen: string) =>
  usis(sfen).filter((u) => {
    const s = played(sfen, u);
    if (!at(s).checked) return false;
    return usis(s).every((d) => answers(played(s, d), { type: "mate" }).length > 0);
  });

/** The rule a move breaks, worked out without the library's own legality check where it can be. */
function broken(sfen: string, usi: string): IllegalReason | null {
  const p = at(sfen);
  const m = p.createMoveByUSI(usi);
  if (!m) throw new Error(`${usi} makes no sense in ${sfen}`);
  if (p.isValidMove(m)) return null;
  const last = p.color === Color.BLACK ? m.to.rank : 10 - m.to.rank;
  const drop = !(m.from instanceof Square);
  if (last <= (m.pieceType === PieceType.KNIGHT ? 2 : 1) && [PieceType.PAWN, PieceType.LANCE, PieceType.KNIGHT].includes(m.pieceType)) return "dead";
  if (drop && m.pieceType === PieceType.PAWN) {
    if (Square.all.some((s) => s.file === m.to.file && p.board.at(s)?.type === PieceType.PAWN && p.board.at(s)?.color === p.color)) return "nifu";
    const q = p.clone();
    q.doMove(m, { ignoreValidation: true });
    if (q.checked && !legalMoves(q).length) return "uchifuzume";
  }
  const q = p.clone();
  q.doMove(m, { ignoreValidation: true });
  q.setColor(p.color);
  if (q.checked) return "self-check";
  throw new Error(`${usi} is illegal in ${sfen} for no known reason`);
}

it("has unique ids, and every lesson teaches something on the board", () => {
  expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
  for (const l of LESSONS) {
    expect(l.id).toMatch(/^[a-z-]+$/);
    expect(l.steps.some((s) => s.kind !== "text"), l.id).toBe(true);
    for (const r of l.reading ?? []) expect(r.href).toMatch(/^https:\/\//);
    for (const r of l.related ?? []) expect(r.href).toMatch(/^#\//);
  }
});

for (const c of CHAPTERS) {
  describe(c.title, () => {
    for (const l of c.lessons) {
      l.steps.forEach((s, i) => {
        it(`${l.id} ${i + 1} (${s.kind})`, () => {
          expect(setupProblems(s.sfen)).toEqual([]);
          if (s.kind === "text") {
            for (const u of s.arrows ?? []) expect(usis(s.sfen)).toContain(u);
            // Nobody is mated in a picture that doesn't say so.
            expect(at(s.sfen).checked && !legalMoves(at(s.sfen)).length).toBe(!!s.mated);
          } else if (s.kind === "choose") {
            expect(s.choices.filter((x) => x.right)).toHaveLength(1);
            if (s.counts) {
              const reach = (c: Color) => Square.all.filter((q) => at(s.sfen).board.at(q)?.color === c && reaches(at(s.sfen), q, Square.newByUSI(s.counts!.square)!)).length;
              expect({ black: reach(Color.BLACK), white: reach(Color.WHITE) }).toEqual({ black: s.counts.black, white: s.counts.white });
            }
            if (s.gained) {
              const p = at(s.sfen);
              const start = at("lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1");
              const has = (q: Position, c: Color, type: PieceType) => q.board.listNonEmptySquares().filter((x) => q.board.at(x)!.color === c && q.board.at(x)!.unpromoted().type === type).length + q.hand(c).count(type);
              const gained: Record<string, number> = {};
              for (const [letter, type] of Object.entries({ P: PieceType.PAWN, L: PieceType.LANCE, N: PieceType.KNIGHT, S: PieceType.SILVER, G: PieceType.GOLD, B: PieceType.BISHOP, R: PieceType.ROOK })) {
                const n = has(p, Color.BLACK, type) - has(start, Color.BLACK, type);
                expect(has(p, Color.WHITE, type) - has(start, Color.WHITE, type) + n, "a full set of pieces").toBe(0);
                if (n) gained[letter] = n;
              }
              expect(gained).toEqual(s.gained);
            }
            for (const [from, n] of Object.entries(s.mobility ?? {})) {
              const own = withTurn(s.sfen, at(s.sfen).board.at(Square.newByUSI(from)!)!.color);
              expect(new Set(usis(own).filter((u) => u.startsWith(from)).map((u) => u.slice(2, 4))).size, from).toBe(n);
            }
            if (s.mateNext) {
              const mates = (c: Color) => answers(withTurn(s.sfen, c), { type: "mate" }).length > 0;
              expect({ black: mates(Color.BLACK), white: mates(Color.WHITE) }).toEqual(s.mateNext);
            }
            for (const x of s.choices) {
              expect(x.text ?? x.usi).toBeTruthy();
              if (x.usi) expect(broken(s.sfen, x.usi), x.usi).toBe(x.illegal ?? null);
            }
          } else checkPlay(s);
        });
      });
    }
  });
}

function checkPlay(s: PlayStep) {
  if (s.matesIn) {
    expect(answers(s.sfen, { type: "mate" })).toEqual([]);
    expect(forcedInThree(s.sfen)).toEqual(answers(s.sfen, s.turns[0].goal));
    expect(s.turns).toHaveLength(2);
    expect(s.turns[1].goal).toEqual({ type: "mate" });
  }
  let sfen = s.sfen;
  s.turns.forEach((t, i) => {
    const right = answers(sfen, t.goal);
    expect(right.length, "a turn needs an answer").toBeGreaterThan(0);
    if (t.goal.type === "moves") expect(right).toEqual(t.goal.usis);
    const legal = usis(sfen);
    if (t.goal.type === "defend") {
      const p = at(sfen);
      expect(answers(withTurn(sfen, p.color === Color.BLACK ? Color.WHITE : Color.BLACK), { type: "mate" }).length, "there is a mate to stop").toBeGreaterThan(0);
    }
    expect(legal.length > right.length || t.goal.type === "any", "something to get wrong").toBe(true);
    for (const u of right) {
      const p = at(sfen);
      const m = p.createMoveByUSI(u)!;
      const next = played(sfen, u);
      if (t.goal.type === "mate") expect(endsInMate(sfen, [u])).toBe(true);
      for (const a of t.attacks ?? []) expect(attacksFrom(next, m.to.usi, a), `${u} attacks ${a}`).toBe(true);
      if (t.free) {
        expect(m.capturedPieceType).toBeTruthy();
        expect(legalMoves(at(next)).filter((x) => x.to.equals(m.to))).toEqual([]);
      }
      // Whichever right move is played, the scripted reply has to fit, and lead to a turn that can be solved.
      if (t.reply) expect(usis(next)).toContain(t.reply);
      const then = s.turns[i + 1];
      if (then) expect(answers(played(next, t.reply!), then.goal).length).toBeGreaterThan(0);
    }
    if (t.notation) expect(moveText(sfen, right[0])).toBe(t.notation);
    for (const u of Object.keys(t.wrong ?? {})) {
      expect(legal, `the board has to allow ${u}`).toContain(u);
      expect(right).not.toContain(u);
    }
    // Every other move gets an explanation.
    for (const u of legal) if (!right.includes(u)) expect(missText(sfen, u, t.goal)).toBeTruthy();
    expect(!!t.reply).toBe(i < s.turns.length - 1);
    if (t.reply) sfen = played(played(sfen, right[0]), t.reply);
  });
}

describe("judging an answer", () => {
  const HEAD = "4k4/9/4P4/9/9/9/9/9/4K4 b G 1";
  it("accepts every mating move and explains a check that isn't one", () => {
    expect(answers("8k/6+R2/9/9/9/9/9/9/4K4 b G 1", { type: "mate" }).length).toBeGreaterThan(1);
    expect(meets(HEAD, "G*5b", { type: "mate" })).toBe(true);
    expect(meets(HEAD, "G*4b", { type: "mate" })).toBe(false);
    expect(missText(HEAD, "G*4b", { type: "mate" })).toMatch(/Check, but not mate: the answer is ☖/);
    expect(missText(HEAD, "G*9e", { type: "mate" })).toMatch(/isn't check/);
  });
  it("knows when a mate threat has been met", () => {
    const THREAT = "4k4/9/9/9/9/9/4p4/9/4K4 b g 1";
    expect(meets(THREAT, "5i4h", { type: "defend" })).toBe(true);
    expect(meets("4k4/7r1/9/9/9/9/4p4/1B7/4K4 b g 1", "8h2b+", { type: "defend" })).toBe(false);
    expect(missText("4k4/7r1/9/9/9/9/4p4/1B7/4K4 b g 1", "8h2b+", { type: "defend" })).toMatch(/☖５八金.* is mate/);
  });
  it("never accepts an illegal move", () => {
    expect(meets("7nk/9/7G1/9/9/9/9/9/4K4 b P 1", "P*1b", { type: "mate" })).toBe(false);
    expect(meets("4k4/9/9/9/9/9/4P4/9/4K4 b P 1", "P*5d", { type: "drop" })).toBe(false);
    expect(meets("nonsense", "5a5b", { type: "any" })).toBe(false);
  });
});

describe.each([["ja", /[ぁ-ん]/], ["zh", /[一-鿿]/]] as const)("the course in %s", (lang, script) => {
  const set = (s: string, re: RegExp) => [...new Set(s.match(re) ?? [])].sort();
  it.each(LESSONS.map((l) => [l.id, l] as const))("%s is translated from the current English", (id, l) => {
    const own = translated(id, lang);
    const en = textsOf(l);
    // If this fails, go over the lesson in that language's JSON, then set its "of" to the expected mark.
    expect(own?.of).toBe(markOf(l));
    expect(own.text).toHaveLength(en.length);
    en.forEach((s, i) => {
      // The same squares, moves and paragraphs, and Chinese throughout.
      for (const re of [/[1-9][一二三四五六七八九]/g, /[☗☖△][1-9同][^\s?？,.。，、;：:"」]*/g]) expect(set(own.text[i], re), own.text[i]).toEqual(set(s, re));
      expect(own.text[i].split("\n\n").length).toBe(s.split("\n\n").length);
      if (/[a-z]{4}.*[a-z]{4}.*[a-z]{4}/.test(s)) expect(own.text[i]).toMatch(/[ぁ-んァ-ヶ一-鿿]/);
      if (lang === "ja") expect(own.text[i]).not.toMatch(/[這們嗎說麼]/);
    });
  });
  it("is written throughout in its own script", () => {
    const all = LESSONS.map((l) => translated(l.id, lang).text.join("")).join("");
    expect(all).toMatch(script);
  });
  it("changes only the texts", () => {
    const blank = (c: (typeof CHAPTERS)[number]) => ({ ...c, title: "", lessons: c.lessons.map((l) => eachText(l, () => "x")) });
    expect(CHAPTERS.map((c) => translate(c, lang)).map(blank)).toEqual(CHAPTERS.map(blank));
    for (const c of CHAPTERS) expect(translate(c, lang).title).not.toBe(c.title);
  });
  it("says what a move missed too", () => {
    expect(missText("4k4/9/4P4/9/9/9/9/9/9 b G 1", "G*4b", { type: "mate" }, translator(lang))).toMatch(lang === "ja" ? /^王手ですが、詰みではありません。☖/ : /^是王手，但沒有將死：對方可以走 ☖/);
  });
});
