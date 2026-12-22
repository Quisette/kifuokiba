// Every opening line has to replay legally from the starting position.
import { describe, expect, it } from "vitest";
import { Position, formatMove } from "tsshogi";
import { JOSEKI } from "../src/core/joseki/index.js";
import lines from "../src/core/joseki/lines.json";
import { formatTree, parseTree, pruneIllegal } from "../src/core/movetree.js";
import { drillPositionsOf } from "../src/server/drill.js";

const START = "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1";
const items = JOSEKI.flatMap((g) => g.items);

describe("opening lines", () => {
  it("lists every set of moves once", () => {
    expect(items.map((j) => j.id).sort()).toEqual(Object.keys(lines).sort());
    expect(new Set(items.map((j) => j.moves)).size).toBe(items.length);
  });
  it.each(items)("$id is legal throughout and names its source", (j) => {
    const tree = parseTree(j.moves);
    expect(formatTree(pruneIllegal(tree, START))).toBe(j.moves);
    expect(j.source).toMatch(/^https:\/\/www\.shogilounge\.com\/entry\//);
    expect(j.count).toBeGreaterThan(30);
    expect(j.lines).toBeGreaterThan(1);
    // Moves only: nothing but USI and brackets.
    expect(j.moves).toMatch(/^[1-9a-iPLNSGBR*+() ]+$/);
    expect(drillPositionsOf(START, tree, j.side).length).toBeGreaterThan(15);
  });
  it("reads a line the way the page has it", () => {
    // 初手から ▲7六歩 △3四歩 ▲2六歩 △4四歩 ▲4八銀 △4二飛
    const pos = Position.newBySFEN(START)!;
    const text = items.find((j) => j.id === "shiken-bogin")!.moves.split(" ").slice(0, 6).map((u) => {
      const m = pos.createMoveByUSI(u)!;
      const t = formatMove(pos, m);
      pos.doMove(m);
      return t;
    });
    expect(text).toEqual(["☗７六歩", "☖３四歩", "☗２六歩", "☖４四歩", "☗４八銀", "☖４二飛"]);
  });
});
