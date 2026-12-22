// Opening lines (定跡) to browse and drill. lines.json holds move sequences
// only, read from the pages named as each opening's source: no text, no
// diagrams and no judgement of who stands better. The names here are ours.
import { MoveTree, parseTree } from "../movetree.js";
import data from "./lines.json";

export const JOSEKI_SOURCE = "将棋大図書館";
export type Joseki = {
  id: string;
  title: string;
  jp: string;
  /** The side whose opening it is, drilled first. */
  side: "black" | "white";
  /** The page the moves were read from. */
  source: string;
  /** The tree in the text form of core/movetree. */
  moves: string;
  /** Ways through it from start to end, and moves in all. */
  lines: number;
  count: number;
};
export type JosekiGroup = { title: string; jp: string; items: Joseki[] };

const lines = data as Record<string, { source: string; moves: string }>;
const size = (n: MoveTree): [number, number] => {
  if (!n.children.length) return [1, 0];
  return n.children.map(size).reduce<[number, number]>(([l, m], [cl, cm]) => [l + cl, m + 1 + cm], [0, 0]);
};
const o = (id: string, title: string, jp: string, side: Joseki["side"] = "black"): Joseki => {
  const [l, m] = size(parseTree(lines[id].moves));
  return { id, title, jp, side, ...lines[id], lines: l, count: m };
};

export const JOSEKI: JosekiGroup[] = [
  {
    title: "Against the fourth-file rook",
    jp: "対四間飛車",
    items: [
      o("shiken-bogin", "Climbing silver", "棒銀"),
      o("shiken-naname-bogin", "Diagonal climbing silver", "斜め棒銀"),
      o("shiken-45fu", "Early ☗4五歩", "▲4五歩早仕掛け"),
      o("shiken-yamada", "Yamada's attack", "山田定跡"),
      o("shiken-saginomiya", "Saginomiya attack", "鷺宮定跡"),
      o("shiken-ponpon", "Jumping knight", "ポンポン桂"),
      o("shiken-migi-shiken", "Right fourth-file rook", "右四間飛車"),
      o("shiken-torisashi", "Bird-catcher", "鳥刺し"),
    ],
  },
  {
    title: "Third-file rook",
    jp: "三間飛車",
    items: [
      o("sangen-koyan", "Koyan style", "コーヤン流"),
      o("sangen-bogin", "Against climbing silver", "対棒銀", "white"),
      o("sangen-35fu", "Against the early ☗3五歩", "対▲3五歩早仕掛け", "white"),
      o("sangen-45fu", "Against the early ☗4五歩", "対▲4五歩早仕掛け", "white"),
      o("sangen-37kei", "Against the early ☗3七桂", "対▲3七桂早仕掛け", "white"),
    ],
  },
  {
    title: "Central and opposing rook",
    jp: "中飛車・向かい飛車",
    items: [
      o("naka-genshi", "Simple central rook", "原始中飛車"),
      o("naka-gokigen-24fu", "Gokigen central rook against ☗2四歩", "ゴキゲン中飛車対▲2四歩", "white"),
      o("mukai-onigoroshi", "Demon-slayer opposing rook", "鬼殺し向かい飛車", "white"),
    ],
  },
  {
    title: "Bishop exchange",
    jp: "角換わり",
    items: [
      o("kakugawari-bogin", "Climbing silver", "棒銀"),
      o("kakugawari-hayakuri", "Quick silver", "早繰り銀"),
      o("kakugawari-45kei", "Early ☗4五桂", "▲4五桂急戦"),
      o("kakugawari-65fu", "Gold 4八, rook 2九 against the ☖6五歩 advance", "対△6五歩位取り"),
      o("kakugawari-dokei", "Gold 4八, rook 2九: the mirror position", "対先後同型"),
      o("kakugawari-sennichite", "Gold 4八, rook 2九 against waiting", "対千日手型"),
    ],
  },
  {
    title: "Double wing attack",
    jp: "相掛かり",
    items: [
      o("aigakari-bogin", "Climbing silver", "棒銀"),
      o("aigakari-37gin", "Silver to 3七", "▲3七銀戦法"),
      o("aigakari-37kei", "Knight to 3七", "▲3七桂戦法"),
    ],
  },
];
