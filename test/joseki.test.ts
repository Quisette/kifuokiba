// Every opening line has to replay legally from the starting position.
import { describe, expect, it } from "vitest";
import { Position, formatMove } from "tsshogi";
import { JOSEKI, siteOf } from "../src/core/joseki/index.js";
import lines from "../src/core/joseki/lines.json";
import { formatTree, parseTree, pruneIllegal } from "../src/core/movetree.js";
import { drillPositionsOf } from "../src/server/drill.js";

const START = "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1";
const items = JOSEKI.flatMap((g) => g.items);

describe("opening lines", () => {
  it("lists every set of moves once", () => {
    expect(items.map((j) => j.id).sort()).toEqual(Object.keys(lines).sort());
    const names = JOSEKI.flatMap((g) => g.items.map((j) => `${g.title}: ${j.title}`));
    expect(new Set(names).size).toBe(names.length); // a drill finds its study by name
    expect(new Set(items.map((j) => JSON.stringify([j.moves, j.positions]))).size).toBe(items.length);
  });
  it.each(items)("$id is legal throughout and names its source", (j) => {
    const trees = [...(j.moves ? [{ sfen: j.start, moves: j.moves }] : []), ...j.positions];
    expect(trees.length).toBeGreaterThan(0);
    for (const t of trees) {
      const pos = Position.newBySFEN(t.sfen);
      expect(pos?.sfen).toBe(t.sfen);
      expect(formatTree(pruneIllegal(parseTree(t.moves), t.sfen))).toBe(t.moves);
      // Moves only: nothing but USI and brackets.
      expect(t.moves).toMatch(/^[1-9a-iPLNSGBR*+() ]+$/);
    }
    expect(j.sources.length).toBeGreaterThan(0);
    for (const s of j.sources) expect(siteOf(s)).toBeTruthy();
    expect(j.count).toBeGreaterThan(9);
    if (j.moves) expect(drillPositionsOf(j.start, parseTree(j.moves), j.side).length).toBeGreaterThan(2);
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
