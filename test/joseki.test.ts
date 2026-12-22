// Every opening line has to replay legally from the starting position.
import { describe, expect, it } from "vitest";
import { Position, formatMove } from "tsshogi";
import { JOSEKI, josekiTree, siteOf, type JosekiNotes } from "../src/core/joseki/index.js";
import notes from "../src/core/joseki/notes.json";
import lines from "../src/core/joseki/lines.json";
import { addComments, formatTree, movesInOrder, parseTree, pruneIllegal } from "../src/core/movetree.js";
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
  it.each(Object.entries(notes as Record<string, JosekiNotes>))("the reasons for %s are at its moves", (id, own) => {
    const j = items.find((x) => x.id === id)!;
    const trees = [...(j.moves ? [josekiTree(j, own)] : []), ...j.positions.map((_, i) => josekiTree(j, own, i))];
    const found = trees.flatMap((t) => [t, ...movesInOrder(t)]).filter((m) => m.comment);
    expect(found.length).toBe(Object.keys(own).length); // a note that found no move belongs to an older tree
    for (const m of found) {
      expect(m.comment).toMatch(/[一-鿿]/);
      expect(m.comment!.length).toBeLessThanOrEqual(125);
      expect(m.comment!.replace(/「[^」]*」|と金/g, "")).not.toMatch(/[ぁ-んァ-ヶ]/);
    }
  });
  it("gives a saved study the reasons without touching its own comments", () => {
    const j = items.find((x) => x.id === "shiken-bogin")!;
    const withNotes = josekiTree(j, (notes as Record<string, JosekiNotes>)[j.id]);
    const saved = parseTree(j.moves);
    movesInOrder(saved)[26].comment = "mine";
    expect(addComments(saved, withNotes)).toBe(true);
    expect(movesInOrder(saved)[26].comment).toBe("mine");
    expect(movesInOrder(saved)[27].comment).toBe(movesInOrder(withNotes)[27].comment);
    expect(addComments(saved, withNotes)).toBe(false);
    expect(formatTree(saved)).toBe(j.moves);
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
