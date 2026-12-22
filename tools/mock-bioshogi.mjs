#!/usr/bin/env node
// Stands in for `ruby -e <driver>` in tests (see src/server/tagger.ts): speaks
// the same line protocol and tags by simple rules on the move list.
import { createInterface } from "node:readline";

const say = (o) => console.log(JSON.stringify(o));
if (process.argv.at(-1) === "/broken") {
  say({ ready: false, error: "no lib/bioshogi.rb in /broken" });
  process.exit(1);
}
say({ ready: true, version: "mock-1" });
createInterface({ input: process.stdin }).on("line", (line) => {
  const { id, usi } = JSON.parse(line);
  const moves = (usi.split(" moves ")[1] ?? "").split(" ").filter(Boolean);
  if (moves.includes("9i9h")) return say({ id, error: "mock: cannot replay" });
  const tags = [];
  const at = (move, name, kind, side) => {
    const i = moves.indexOf(move);
    if (i >= 0) tags.push({ name, kind, side, ply: i + 1, times: 1 });
  };
  at("8b4b", "四間飛車", "attack", "white");
  at("2f2e", "飛車先の歩", "technique", "black");
  tags.push({ name: "短手数", kind: "note", side: "black", ply: null, times: 0 });
  say({ id, tags });
});
