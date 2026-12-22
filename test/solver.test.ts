// The tsume solver, checked against tsshogi's rules and against brute force.
import { describe, expect, it } from "vitest";
import { Color, Position } from "tsshogi";
import { legalMoves } from "../src/core/lesson.js";
import { checkTsume, defendTsume, solveTsume, tsumeMoves, withDefenderHand } from "../src/core/tsume.js";

/** A repeatable random source. */
function random(seed: number) {
  return () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
}
const at = (sfen: string) => {
  const p = Position.newBySFEN(sfen);
  if (!p) throw new Error("bad SFEN: " + sfen);
  return p;
};
const after = (sfen: string, ...usis: string[]) => {
  const p = at(sfen);
  for (const u of usis) if (!p.doMove(p.createMoveByUSI(u)!)) throw new Error(`${u} isn't legal in ${p.sfen}`);
  return p.sfen;
};
/** What the rules library says: checks if not in check, else every legal move. */
function byRules(sfen: string): string[] {
  const p = at(sfen);
  const all = legalMoves(p).map((m) => m.usi);
  return (p.checked ? all : all.filter((u) => at(after(sfen, u)).checked)).sort();
}
/** The definition, with nothing clever: is there a mate within `d` plies? */
function brute(sfen: string, d: number): boolean {
  return legalMoves(at(sfen)).some((m) => {
    const q = at(after(sfen, m.usi));
    if (!q.checked) return false;
    const replies = legalMoves(q);
    return !replies.length || (d > 2 && replies.every((e) => brute(after(q.sfen, e.usi), d - 2)));
  });
}

describe("move generation", () => {
  it("agrees with the rules library in random games", () => {
    const next = random(7);
    let checks = 0;
    let evasions = 0;
    for (let g = 0; g < 8; g++) {
      const p = at("lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1");
      for (let i = 0; i < 120; i++) {
        const moves = legalMoves(p);
        if (!moves.length) break;
        const want = byRules(p.sfen);
        expect(tsumeMoves(p.sfen).sort(), p.sfen).toEqual(want);
        checks += want.length;
        if (p.checked) evasions++;
        // Captures and checks more often, to reach open positions with full hands.
        const sharp = moves.filter((m) => m.capturedPieceType || want.includes(m.usi));
        const pool = sharp.length && next() < 0.5 ? sharp : moves;
        p.doMove(pool[Math.floor(next() * pool.length)]);
      }
    }
    expect(checks).toBeGreaterThan(1000);
    expect(evasions).toBeGreaterThan(30);
  }, 60_000);
});

describe("solving", () => {
  it("agrees with brute force where the defender has nothing to drop", () => {
    const next = random(11);
    const pick = <T>(a: T[]) => a[Math.floor(next() * a.length)];
    let mates = 0;
    for (let i = 0; i < 200; i++) {
      // A king in the corner with a few pieces of each side around it.
      const cells: string[] = Array(81).fill("1");
      cells[Math.floor(next() * 2) * 9 + 6 + Math.floor(next() * 3)] = "k";
      for (const c of [pick(["+R", "R", "G"]), pick(["+B", "S", "G"]), pick(["+P", "S"]), pick(["p", "l"]), pick(["s", "g", "n"])]) {
        const sq = Math.floor(next() * 4) * 9 + 4 + Math.floor(next() * 5);
        if (cells[sq] === "1") cells[sq] = c;
      }
      const ranks = Array.from({ length: 9 }, (_, y) => cells.slice(y * 9, y * 9 + 9).join("").replace(/1+/g, (r) => String(r.length)));
      const sfen = `${ranks.join("/")} b ${pick(["G", "S", "GS", "N", "R", "BP"])} 1`;
      const turned = at(sfen);
      turned.setColor(Color.WHITE);
      if (turned.checked) continue; // ☖ would already be in check
      const want = [1, 3].find((d) => brute(sfen, d));
      const got = solveTsume(sfen, { maxPlies: 3 });
      expect(got.result === "mate" ? got.plies : undefined, sfen).toBe(want);
      if (!want) continue;
      mates++;
      expect(got.line.length, sfen).toBe(want);
      expect(legalMoves(at(after(sfen, ...got.line))), sfen).toEqual([]);
    }
    expect(mates).toBeGreaterThan(20);
  }, 60_000);

  it("doesn't count drops that are just taken", () => {
    // ☗1一飛打 checks along the first rank and the golds keep the king in: mate in one, whatever is dropped between.
    const sfen = withDefenderHand("k8/2G6/1G7/9/9/9/9/9/9 b R 1");
    expect(sfen.split(" ")[2]).toMatch(/18p/);
    const checked = after(sfen, "R*1a");
    const replies = legalMoves(at(checked));
    expect(replies.length).toBeGreaterThan(10);
    expect(replies.every((m) => m.usi[1] === "*")).toBe(true);
    expect(defendTsume(checked).result).toBe("mated");
    expect(solveTsume(sfen)).toMatchObject({ result: "mate", plies: 1 });
  });

  it("defends: mated, or the way out", () => {
    const two = "8k/9/8P/9/9/9/9/9/9 b 2G 1";
    expect(defendTsume(after(two, "G*1b")).result).toBe("mated");
    expect(defendTsume(after(two, "G*2a"))).toMatchObject({ reply: "1a2a" });
    expect(["escapes", "unknown"]).toContain(defendTsume(after(two, "G*2a")).result);
    expect(defendTsume(after(two, "G*5e")).result).toBe("quiet");
  });

  it("checks an answer", () => {
    const one = "8k/9/8P/9/9/9/9/9/9 b G 1";
    expect(checkTsume(one, ["G*1b"])).toMatchObject({ status: "ok", note: "" });
    expect(checkTsume(one, [])).toMatchObject({ status: "ok", solved: ["G*1b"] });
    expect(checkTsume(one, ["G*2a"]).note).toMatch(/doesn't end in mate/);
    expect(checkTsume(one, ["G*5e"]).note).toMatch(/Move 1 .* isn't check/);
    expect(checkTsume(one, ["G*1a"]).note).toMatch(/Move 1 .* isn't legal/);
    expect(checkTsume("8k/9/9/9/9/9/9/9/9 b G 1", []).note).toMatch(/no mate/);
  });
});
