import { describe, expect, it } from "vitest";
import { explainMistake } from "../src/core/why.js";

const kinds = (w: Parameters<typeof explainMistake>[0]) => explainMistake(w).map((f) => f.kind);
const START = "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1";

describe("why a move was a mistake", () => {
  it("names a piece left where it is taken for nothing", () => {
    // ☗5五銀 steps in front of a rook on the open 5 file; nothing guards it.
    const sfen = "4k4/4r4/9/9/9/5S3/9/9/4K4 b - 1";
    const f = explainMistake({ sfen, played: "4f5e", bestPv: "4f4e 5a4a", replyPv: "5b5e 5i4i" });
    expect(f[0]).toMatchObject({ kind: "hanging", text: "☖５五飛 takes ５五銀 and can't be recaptured." });
    // The loss is said once, not again as a material count.
    expect(f.map((x) => x.kind)).not.toContain("material");
  });

  it("says nothing of a capture that can be answered", () => {
    // The same, with a pawn behind the silver.
    const sfen = "4k4/4r4/9/9/9/4PS3/9/9/4K4 b - 1";
    expect(kinds({ sfen, played: "4f5e", bestPv: "4f4e 5a4a", replyPv: "5b5e 5f5e" })).toEqual([]);
  });

  it("notices that the moved piece was the guard", () => {
    // The gold on 6八 guards the silver on 7七; it walks off and the bishop takes.
    const sfen = "4k4/9/9/9/3b5/9/2S6/3G5/7K1 b - 1";
    const f = explainMistake({ sfen, played: "6h5h", bestPv: "7g6f 5a4a", replyPv: "6e7d 2i2h" });
    expect(f).toEqual([]); // the bishop went elsewhere: the engine doesn't agree, so not a word
    const sfen2 = "4k4/9/9/9/4b4/9/2S6/3G5/7K1 b - 1";
    expect(explainMistake({ sfen: sfen2, played: "6h5h", bestPv: "7g6f 5a4a", replyPv: "5e7g+ 2i2h" })[0]).toMatchObject({
      kind: "unguarded",
      text: "The piece that moved was the only one guarding ７七銀: ☖７七角成 takes it for nothing.",
    });
  });

  it("names a fork only if the line cashes it in and the forking piece is safe", () => {
    // ☖5五角打 hits the rook on 2八 and the loose lance on 9九.
    const sfen = "4k4/9/9/9/9/9/9/5K1R1/L8 b Pb 1";
    const w = { sfen, played: "P*1e", bestPv: "2h2f 5a4a", replyPv: "B*5e 4h3h 5e2h+ 3h2h" };
    expect(explainMistake(w)[0]).toMatchObject({ kind: "fork", text: expect.stringMatching(/^☖５五角打? is a fork \(両取り\) of (２八飛 and ９九香|９九香 and ２八飛)\.$/) });
    expect(kinds({ ...w, replyPv: "B*5e 4h3h 5a5b" })).not.toContain("fork");
    // With a rook that can take the bishop it is no fork.
    expect(kinds({ ...w, sfen: "4k4/9/9/9/8R/9/9/5K1R1/L8 b Pb 1" })).not.toContain("fork");
  });

  it("counts material only when the best line does better, and never in mid-exchange", () => {
    // 8八角成 銀 takes back: an even trade of bishops is nobody's mistake.
    const sfen = "lnsgkgsnl/1r5b1/pppppp1pp/6p2/9/2P6/PP1PPPPPP/1B5R1/LNSGKGSNL b - 1";
    expect(kinds({ sfen, played: "2g2f", bestPv: "8h2b+ 3a2b", replyPv: "2b8h+ 7i8h" })).not.toContain("material");
    // The line stops right after a capture that could be answered: no verdict.
    expect(kinds({ sfen, played: "2g2f", bestPv: "3i4h 8c8d", replyPv: "2b8h+" })).not.toContain("material");
  });

  it("puts mates first", () => {
    const f = explainMistake({ sfen: START, played: "7g7f", bestPv: "2g2f", replyPv: "3c3d", mateMissed: 5, mateAllowed: 3 });
    expect(f.map((x) => x.kind)).toEqual(["missed-mate", "mate"]);
    expect(f[1].text).toBe("It lets ☖ mate in 3, starting with ☖３四歩.");
  });

  it("copes with missing and broken lines", () => {
    expect(explainMistake({ sfen: START, played: "7g7f", bestPv: "", replyPv: "" })).toEqual([]);
    expect(explainMistake({ sfen: START, played: "9i1a", bestPv: "x", replyPv: "y" })).toEqual([]);
    expect(explainMistake({ sfen: "junk", played: "7g7f", bestPv: "", replyPv: "" })).toEqual([]);
  });
});
