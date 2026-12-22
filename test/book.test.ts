import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Position, Square } from "tsshogi";
import { afterAll, expect, it } from "vitest";
import { flipKey, flipMove, OpeningBook } from "../src/server/book.js";
import { sfenKey } from "../src/server/db.js";

const dir = mkdtempSync(path.join(tmpdir(), "kifu-bigbook-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const START = "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b -";

/** Positions with ☗ to move, reached by a fixed pseudo-random walk, each with a few legal moves. */
function samplePositions(n: number): Map<string, string[]> {
  let seed = 7;
  const rand = (k: number) => (seed = (seed * 48271) % 2147483647) % k;
  const squares = [..."abcdefghi"].flatMap((r) => [..."123456789"].map((f) => f + r));
  const out = new Map<string, string[]>();
  while (out.size < n) {
    const pos = Position.newBySFEN(`${START} 1`)!;
    for (let ply = 0; ply < 30; ply++) {
      // A few legal moves of one or more pieces, starting from a random square.
      const legal: string[] = [];
      const first = rand(81);
      for (let i = 0; i < 81 && legal.length < 4; i++) {
        const from = squares[(first + i) % 81];
        if (pos.board.at(Square.newByUSI(from)!)?.color !== pos.color) continue;
        for (const to of squares) {
          const m = pos.createMoveByUSI(from + to);
          if (m && pos.isValidMove(m) && legal.length < 4) legal.push(from + to);
        }
      }
      if (!legal.length) break;
      if (ply % 2 === 0) out.set(sfenKey(pos.sfen), legal);
      pos.doMove(pos.createMoveByUSI(legal[0])!);
    }
  }
  return out;
}
const entry = (key: string, moves: string[]) => [`sfen ${key} 0`, ...moves.map((m, i) => `${m} none ${50 - i * 80} 12 0`)].join("\r\n") + "\r\n";

it("turns positions and moves by 180°", () => {
  expect(flipKey("lnsgkgsnl/1r5b1/pppppp1pp/6p2/9/2P6/PP1PPPPPP/1B5R1/LNSGKGSNL w 2Pg3p")).toBe(
    "lnsgkgsnl/1r5b1/pppppp1pp/6p2/9/2P6/PP1PPPPPP/1B5R1/LNSGKGSNL b G3P2p",
  );
  expect(flipKey("4k4/9/9/9/9/9/9/3+r5/4K4 b -")).toBe("4k4/5+R3/9/9/9/9/9/9/4K4 w -");
  expect([flipMove("7g7f"), flipMove("8h2b+"), flipMove("P*5e"), flipMove("G*1a")]).toEqual(["3c3d", "2b8h+", "P*5e", "G*9i"]);
});

it("finds every position of a sorted book on disk, as it would in memory", async () => {
  const positions = samplePositions(600);
  const keys = [...positions.keys()].sort();
  const file = path.join(dir, "sorted.db");
  writeFileSync(file, "#YANEURAOU-DB2016 1.00\r\n" + keys.map((k) => entry(k, positions.get(k)!)).join(""));
  const disk = await OpeningBook.load(file, 0);
  const memory = await OpeningBook.load(file);
  expect([disk.onDisk, memory.onDisk]).toEqual([true, false]);
  expect(Math.abs(disk.size - 600)).toBeLessThan(30);
  for (const k of keys) {
    expect(disk.moves(k).map((m) => m.usi), k).toEqual(positions.get(k));
    expect(disk.moves(k)).toEqual(memory.moves(k));
    // ☖ to move: the same position from the other side.
    expect(disk.moves(flipKey(k)).map((m) => flipMove(m.usi))).toEqual(positions.get(k));
  }
  for (const k of ["9/9/9/9/9/9/9/9/9 b -", "+B8/9/9/9/9/9/9/9/9 b -", "zzz b -"]) expect(disk.moves(k)).toEqual([]);
});

it("reads a big book into memory when it isn't sorted", async () => {
  const positions = samplePositions(600);
  const file = path.join(dir, "unsorted.db");
  writeFileSync(file, "#YANEURAOU-DB2016 1.00\n" + [...positions].map(([k, m]) => entry(k, m)).join(""));
  const book = await OpeningBook.load(file, 0);
  expect(book.onDisk).toBe(false);
  for (const [k, m] of positions) expect(book.moves(k).map((x) => x.usi)).toEqual(m);
});

it("recommends the moves near the best in a book of evaluations, all in a book of played moves", async () => {
  const file = path.join(dir, "small.db");
  writeFileSync(file, `#YANEURAOU-DB2016 1.00\nsfen ${START} 0\n2g2f none 44 30 0\n7g7f none 40 30 0\n5i5h none -200 3 0\n`);
  let book = await OpeningBook.load(file);
  expect(book.moves(START)).toHaveLength(3);
  expect(book.choices(START).map((m) => m.usi)).toEqual(["2g2f", "7g7f"]);
  writeFileSync(file, `#YANEURAOU-DB2016 1.00\nsfen ${START} 1\n2g2f none 44 30 9\n5i5h none -200 3 1\n`);
  book = await OpeningBook.load(file);
  expect(book.choices(START).map((m) => m.usi)).toEqual(["2g2f", "5i5h"]);
});
