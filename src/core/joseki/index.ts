// Opening lines (定跡) to browse and drill. lines.json holds move sequences,
// read from the pages named as each opening's sources, with none of their text
// or diagrams. notes.json holds the reasons for the moves in Traditional Chinese,
// written for this app with those pages as reference. The names here are ours.
import { MoveTree, movesInOrder, parseTree } from "../movetree.js";
import data from "./lines.json";

/** The sites the moves were read from, by address. */
export const JOSEKI_SITES = [
  { name: "将棋大図書館", href: "https://www.shogilounge.com/" },
  { name: "将棋・序盤のStrategy", href: "https://ameblo.jp/shogi-strategy/" },
];
export const siteOf = (url: string) => JOSEKI_SITES.find((s) => url.startsWith(s.href))!.name;
/** Moves from a position later in the game. Some leave out pieces that don't matter, a king included. */
export type JosekiPosition = { sfen: string; moves: string };
export type Joseki = {
  id: string;
  title: string;
  jp: string;
  /** The side whose opening it is, drilled first. */
  side: "black" | "white";
  /** The pages the moves were read from. */
  sources: string[];
  /** Where the game starts: the usual position, or one with a handicap. */
  start: string;
  /** The tree from there in the text form of core/movetree; empty if there are only positions. */
  moves: string;
  positions: JosekiPosition[];
  /** Ways through it from start to end, and moves in all. */
  lines: number;
  count: number;
};
export type JosekiGroup = { title: string; jp: string; items: Joseki[] };

const START = "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1";
const lines = data as Record<string, { sources: string[]; start?: string; moves: string; positions?: JosekiPosition[] }>;
const size = (n: MoveTree): [number, number] => {
  if (!n.children.length) return [1, 0];
  return n.children.map(size).reduce<[number, number]>(([l, m], [cl, cm]) => [l + cl, m + 1 + cm], [0, 0]);
};
const o = (id: string, title: string, jp: string, side: Joseki["side"] = "black"): Joseki => {
  const { sources, start = START, moves, positions = [] } = lines[id];
  const sizes = [moves, ...positions.map((p) => p.moves)].filter(Boolean).map((t) => size(parseTree(t)));
  return { id, title, jp, side, sources, start, moves, positions, lines: sizes.reduce((n, s) => n + s[0], 0), count: sizes.reduce((n, s) => n + s[1], 0) };
};

/** The reasons for an opening's moves, by the move's place in the text form and the move: "12 4c4d", or "b3 4c4d" in its second later position. 0 is the start. */
export type JosekiNotes = Record<string, string>;
const place = (at: number | undefined, n: number) => (at === undefined ? "" : "abcdefghijklmnopqrstuvwxyz"[at]) + n;
/** An opening's tree, or that of one of its later positions, with the reasons as comments. */
export function josekiTree(j: Joseki, notes: JosekiNotes = {}, at?: number): MoveTree {
  const root = parseTree(at === undefined ? j.moves : j.positions[at].moves);
  const start = notes[place(at, 0)];
  if (start) root.comment = start;
  movesInOrder(root).forEach((m, i) => {
    const text = notes[`${place(at, i + 1)} ${m.usi}`];
    if (text) m.comment = text;
  });
  return root;
}
/** The reasons are loaded when first needed: they are larger than the moves. */
export async function josekiNotes(id: string): Promise<JosekiNotes> {
  const all = (await import("./notes.json")).default as Record<string, JosekiNotes>;
  return all[id] ?? {};
}
export const findJoseki = (id: string) => JOSEKI.flatMap((g) => g.items).find((j) => j.id === id);

export const JOSEKI: JosekiGroup[] = [
  {
    title: "Yagura",
    jp: "矢倉",
    items: [
      o("yagura-77gin", "Fifth move ☗7七銀", "5手目▲7七銀"),
      o("yagura-66fu", "Fifth move ☗6六歩", "5手目▲6六歩"),
      o("yagura-kyusen-bogin", "Against the quick climbing silver", "対△急戦棒銀"),
      o("yagura-yodo", "Against the feint ranging rook", "対△陽動振り飛車"),
      o("yagura-kani", "Crab silvers", "カニカニ銀"),
      o("yagura-46gin-95fu", "Silver 4六, knight 3七 against ☖9五歩", "▲4六銀・▲3七桂型 対△9五歩型"),
      o("yagura-46gin-85fu", "Silver 4六, knight 3七 against ☖8五歩", "▲4六銀・▲3七桂型 対△8五歩型"),
      o("yagura-muriyari", "Forced Yagura", "無理矢理矢倉"),
      o("yagura-migi-32kin", "Right fourth-file rook, gold 3二", "△右四間飛車 △3二金型", "white"),
      o("yagura-migi-nakagawa", "Right fourth-file rook, Nakagawa's attack", "△右四間飛車 中川流", "white"),
      o("yagura-45fu", "Early ☖4五歩", "△4五歩 塚田流", "white"),
      o("yagura-morishita", "Morishita system against ☖9五歩", "森下システム 対△9五歩型"),
      o("yagura-fujii", "Fujii's quick castle", "藤井流早囲い"),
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
      o("kakugawari-koshikake", "Reclining silver: getting there", "腰掛け銀 基本手順"),
      o("kakugawari-tomioka", "Reclining silver, mirror: Tomioka's line", "同形腰掛け銀 富岡流"),
      o("kakugawari-nakata", "Reclining silver, mirror: Nakata's ☖8六歩", "同形腰掛け銀 中田宏樹新手", "white"),
      o("kakugawari-42173", "Reclining silver, mirror: the 4-2-1-7-3 pawn attack", "同形腰掛け銀 42173"),
      o("kakugawari-42kin", "Reclining silver against gold 4二", "腰掛け銀 対△4二金型"),
      o("kakugawari-koshi-65fu", "Reclining silver against ☖6五歩", "腰掛け銀 対△6五歩型"),
      o("kakugawari-gote-bogin", "Climbing silver as ☖", "後手棒銀", "white"),
      o("kakugawari-migigyoku", "Right-side king", "後手右玉", "white"),
      o("kakugawari-ittezon", "Tempo-loss exchange on move four", "一手損角換わり 4手目角交換", "white"),
      o("kakugawari-koten", "A classical line", "古典定跡"),
    ],
  },
  {
    title: "Side pawn",
    jp: "横歩取り",
    items: [
      o("yoko-aono", "Aono style", "青野流"),
      o("yoko-33kaku-nakazumai", "☖3三角, rook 8四: both kings central", "△3三角 △8四飛 対▲中住まい", "white"),
      o("yoko-33kaku-68gyoku", "☖3三角, rook 8四 against king 6八", "△3三角 △8四飛 対▲6八玉型", "white"),
      o("yoko-33kaku-nakahara", "☖3三角 against Nakahara's castle", "△3三角 対▲中原囲い", "white"),
      o("yoko-yamasaki", "☖3三角: Yamasaki's rook to 2四", "△3三角 山崎流△2四飛", "white"),
      o("yoko-85hi-96kaku", "☖8五飛 against ☗9六角", "△8五飛 対▲9六角", "white"),
      o("yoko-85hi", "☖8五飛 against a central king", "△8五飛 対▲中住まい", "white"),
      o("yoko-33kei-58", "☖3三桂 against king 5八", "△3三桂 対▲5八玉型", "white"),
      o("yoko-33kei-36", "☖3三桂 against rook 3六", "△3三桂 対▲3六飛型", "white"),
      o("yoko-33kei-48", "☖3三桂 against king 4八", "△3三桂 対▲4八玉型", "white"),
      o("yoko-33kei-87", "☖3三桂 against pawn 8七", "△3三桂 対▲8七歩型", "white"),
      o("yoko-33kei-24", "☖3三桂 against rook 2四", "△3三桂 対▲2四飛型", "white"),
      o("yoko-45kaku-66gin", "☖4五角: ☗3六香 ☖6六銀", "△4五角 ▲3六香△6六銀型", "white"),
      o("yoko-45kaku-dokaku", "☖4五角: ☗3六香 ☖同角", "△4五角 ▲3六香△同角型", "white"),
      o("yoko-45kaku-87gin", "☖4五角: ☗3六香 ☖8七銀", "△4五角 ▲3六香△8七銀型", "white"),
      o("yoko-45kaku-35hi", "☖4五角: ☗3五飛", "△4五角 ▲3五飛型", "white"),
      o("yoko-45kaku-88hi", "☖4五角: ☖3三桂 ☗8八飛", "△4五角 △3三桂に▲8八飛", "white"),
      o("yoko-45kaku-new", "☖4五角: later findings", "△4五角 最新研究", "white"),
      o("yoko-23fu-85fu", "☖2三歩: ☖8五歩", "△2三歩型 △8五歩", "white"),
      o("yoko-23fu-42gyoku", "☖2三歩: ☖4二玉", "△2三歩型 △4二玉", "white"),
      o("yoko-ai", "Both take the side pawn: ☗7七銀", "相横歩取り ▲7七銀型"),
      o("yoko-toyoshima", "☗ offers the pawn: Toyoshima's ☖2三歩", "▲横歩取らせ 豊島新手"),
      o("yoko-nagaoka", "Side lines after a book: double static rook", "相居飛車の変化"),
      o("yoko-maruhi", "Side lines after a book: rare moves", "マル秘定跡の先の変化"),
      o("yoko-45kaku-segawa", "☖4五角: Segawa's answer", "△4五角 瀬川流対策"),
    ],
  },
  {
    title: "Double wing attack",
    jp: "相掛かり",
    items: [
      o("aigakari-bogin", "Climbing silver", "棒銀"),
      o("aigakari-37gin", "Silver to 3七", "▲3七銀戦法"),
      o("aigakari-37kei", "Knight to 3七", "▲3七桂戦法"),
      o("aigakari-uchu", "Space strategy", "宇宙戦法"),
      o("aigakari-26hi", "Rook 2六 without the side pawn", "横歩を取らず▲2六飛"),
      o("aigakari-58gyoku", "King 5八", "▲5八玉戦法"),
      o("aigakari-37kei-b", "Knight to 3七, second source", "▲3七桂戦法 その2"),
    ],
  },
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
      o("shiken-tomizawa", "Jumping knight, second source", "富沢キック（ポンポン桂）"),
      o("shiken-saginomiya-69", "Saginomiya attack, gold 6九", "鷺宮定跡 ▲6九金型"),
      o("shiken-72hi", "☖7二飛 semi-quick attack", "△7二飛亜急戦", "white"),
      o("shiken-65fu-41", "Early ☖6五歩, gold 4一", "△6五歩早仕掛け △4一金型", "white"),
      o("shiken-65fu-nimai", "Early ☖6五歩, two silvers", "△6五歩早仕掛け 二枚銀", "white"),
      o("shiken-65fu-66fu", "Early ☖6五歩: a new ☖6六歩", "△6五歩早仕掛け 新手△6六歩", "white"),
      o("shiken-sente-bogin", "Climbing silver, second source", "▲棒銀 その2"),
    ],
  },
  {
    title: "Fourth-file rook and Anaguma",
    jp: "四間飛車・穴熊・藤井システム",
    items: [
      o("shii-45fu", "Attack on the Anaguma with ☖4五歩", "▲居飛車穴熊 対△4五歩型急戦", "white"),
      o("shii-matsuo", "Matsuo's Anaguma against silver 4四", "松尾流穴熊 対△4四銀型"),
      o("shii-fujii-93", "Fujii system, pawn 9三", "藤井システム △9三歩型", "white"),
      o("shii-fujii-43", "Fujii system, silver 4三, against the right silver", "藤井システム △4三銀型 対右銀急戦", "white"),
      o("shii-fujii-35", "Fujii system against the early ☗3五歩", "藤井システム 対▲3五歩早仕掛け", "white"),
      o("shii-fujii-32", "Fujii system, silver 3二, against the right silver", "藤井システム △3二銀型 対右銀急戦", "white"),
      o("shii-fujii-64", "Fujii system with ☖6四歩", "藤井システム △6四歩型", "white"),
      o("shii-murooka", "Murooka system", "室岡システム"),
      o("shii-kakukokan", "Bishop-exchange fourth-file rook against ☖8五歩", "▲角交換四間飛車 対△8五歩型"),
      o("shii-kakukokan-taisaku", "Against the bishop-exchange fourth-file rook", "△角交換四間飛車対策"),
      o("shii-open", "Open-diagonal fourth-file rook against ☗3六歩", "角道オープン四間飛車 対▲3六歩型", "white"),
      o("shii-kadokura", "Kadokura's open diagonal against Anaguma", "門倉流 穴熊対策", "white"),
      o("shii-kyusen-mukai", "Anaguma against the quick opposing rook", "△居飛車穴熊 対▲急戦向かい飛車", "white"),
      o("shii-ana-ginkan", "Ranging-rook Anaguma against silver crown", "四間飛車穴熊 対△銀冠"),
      o("shii-ana-44", "Ranging-rook Anaguma against Anaguma with ☖4四歩", "四間飛車穴熊 対△4四歩型居飛車穴熊"),
      o("shii-ana-66", "Anaguma with ☗6六歩 against ranging-rook Anaguma", "▲6六歩型穴熊 対△四間飛車穴熊"),
      o("shii-aiana", "Both dig in", "相穴熊"),
      o("shii-hirose", "Both dig in: silver 6六, Hirose's way", "相穴熊 ▲6六銀型 広瀬流", "white"),
      o("shii-furimodoshi", "Anaguma against the rook switched to the third file", "居飛車穴熊 対三間飛車振り戻し"),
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
      o("sangen-37kei-b", "Against the early ☗3七桂, second source", "対▲3七桂早仕掛け その2", "white"),
      o("sangen-45fu-b", "Against the fastest ☗4五歩", "対最速▲4五歩早仕掛け", "white"),
      o("sangen-koyan-ana", "Koyan style against Anaguma", "コーヤン流 対居飛車穴熊", "white"),
      o("sangen-koyan-koshi", "Koyan style with a reclining silver", "腰掛銀型コーヤン流", "white"),
      o("sangen-ishida-henka", "Third-file rook into Ishida, against Anaguma", "ノーマル三間から石田流 穴熊対策"),
      o("sangen-sugai32", "Sugai's fourth move ☖3二飛", "菅井流4手目△3二飛", "white"),
      o("sangen-2te", "Second move ☖3二飛", "2手目△3二飛", "white"),
      o("sangen-78hi", "First move ☗7八飛", "初手▲7八飛"),
      o("sangen-kubo", "Kubo system", "久保システム"),
      o("sangen-43", "Fourth file, then third", "4→3戦法"),
      o("sangen-nagase", "Nagase's third-file rook", "永瀬流三間飛車"),
    ],
  },
  {
    title: "Ishida style",
    jp: "石田流",
    items: [
      o("ishida-sugai", "Sugai's ☗7六飛", "菅井新手▲7六飛"),
      o("ishida-14fu", "Against ☖1四歩", "対△1四歩型"),
      o("ishida-hidarimino", "Against the left Mino", "対左美濃"),
    ],
  },
  {
    title: "Central rook",
    jp: "中飛車",
    items: [
      o("naka-genshi", "Simple central rook", "原始中飛車"),
      o("naka-gokigen-24fu", "Gokigen central rook against ☗2四歩", "ゴキゲン中飛車対▲2四歩", "white"),
      o("goki-choso-32gin", "Fast silver against silver 3二", "超速 対△3二銀型"),
      o("goki-choso-32gin-kessen", "Fast silver against silver 3二: all-out line", "超速 対△3二銀 決戦型"),
      o("goki-choso-32gin-igyoku", "Fast silver against silver 3二, king at home", "超速 対△3二銀 居玉型"),
      o("goki-choso-32kin-kurai", "Fast silver against gold 3二: holding the centre", "超速 対△3二金 位取り型"),
      o("goki-choso-32kin-hi", "Fast silver against gold 3二: trapping the rook", "超速 対△3二金 飛捕獲型"),
      o("goki-choso-32kin-44kaku", "Fast silver against gold 3二: ☖4四角", "超速 対△3二金 △4四角型"),
      o("goki-choso-32kin-53gin", "Fast silver against gold 3二: ☖5三銀", "超速 対△3二金 △5三銀型"),
      o("goki-choso-sugai24", "Fast silver against Sugai's ☖2四歩", "超速 対△3二金 菅井流△2四歩"),
      o("goki-choso-sugai44", "Fast silver against Sugai's ☖4四歩", "超速 対菅井新手△4四歩"),
      o("goki-choso-42gin", "Fast silver against silver 4二, king at home", "超速 対△4二銀 居玉型"),
      o("goki-choso-71", "Fast silver against king 7一", "超速 対△7一玉型"),
      o("goki-choso-kaku", "Fast silver with a bishop exchange", "超速 角交換型"),
      o("goki-choso-yashiki", "Fast silver: Yashiki's ☗3七桂", "超速 屋敷新手▲3七桂"),
      o("goki-choso-66fu", "Fast silver with ☗6六歩", "超速 ▲6六歩型"),
      o("goki-chokyu", "All-out attack with ☗5八金右", "超急戦▲5八金右"),
      o("goki-chokyu-gps", "All-out attack: the ☗4四角 line", "超急戦 ▲4四角"),
      o("goki-chokyu-33kyo", "All-out attack: answers to ☗3三香", "超急戦 ▲3三香対策", "white"),
      o("goki-chokyu-kaihi", "Avoiding the all-out attack: both dig in", "超急戦回避 相穴熊", "white"),
      o("goki-maruyama", "Maruyama vaccine", "丸山ワクチン"),
      o("goki-78kin", "Against gold 7八", "対▲7八金型", "white"),
      o("goki-itodani", "Against Itodani's right-side king", "対糸谷流右玉", "white"),
      o("goki-33kaku", "Sidestepping with ☖3三角", "研究外しの△3三角", "white"),
      o("goki-sente-anaguma", "As ☗, fifth file traded, against Anaguma", "▲5筋交換型 対△居飛車穴熊"),
      o("goki-sente-kurai", "As ☗, holding the fifth file, against Anaguma", "▲5筋位取り型 対△居飛車穴熊"),
      o("goki-sente-63gin", "As ☗ against the silver 6三 attack", "▲中飛車 対△6三銀型急戦"),
      o("naka-yagura", "Yagura's central rook", "矢倉流中飛車", "white"),
      o("naka-anaguma", "Central-rook Anaguma against Anaguma", "中飛車穴熊 対居飛車穴熊"),
      o("naka-anaguma-ginkan", "Central-rook Anaguma against silver crown", "中飛車穴熊 対銀冠"),
      o("naka-tsuno", "Horned silvers against Anaguma", "ツノ銀中飛車 対居飛車穴熊", "white"),
    ],
  },
  {
    title: "Opposing rook",
    jp: "向かい飛車",
    items: [
      o("mukai-onigoroshi", "Demon-slayer opposing rook", "鬼殺し向かい飛車", "white"),
      o("mukai-meriken", "American opposing rook against ☖6四歩", "メリケン向かい飛車 対△6四歩型"),
      o("mukai-sakata", "Sakata's opposing rook", "阪田流向かい飛車", "white"),
      o("mukai-direct-65", "Direct opposing rook: ☗6五角", "ダイレクト向かい飛車 ▲6五角型", "white"),
      o("mukai-direct-9", "Direct opposing rook holding the ninth file", "ダイレクト向かい飛車 9筋位取り型", "white"),
      o("mukai-kakukokan", "Attacking ideas after a bishop exchange", "角交換振り飛車の仕掛け", "white"),
      o("mukai-anaguma", "Against Anaguma", "△向かい飛車 対▲居飛車穴熊", "white"),
    ],
  },
  {
    title: "Double ranging rook",
    jp: "相振り飛車",
    items: [
      o("aifuri-mukai", "Attacking with the opposing rook", "向かい飛車の攻め方"),
      o("aifuri-sangen", "Attacking with the third-file rook", "三間飛車の攻め方"),
      o("aifuri-kinmuso", "Opposing rook against the Kinmuso", "▲向かい飛車 対金無双"),
      o("aifuri-mino", "Opposing rook against the Mino", "▲向かい飛車 対美濃"),
      o("aifuri-anaguma", "Opposing rook against the Anaguma", "▲向かい飛車 対穴熊"),
      o("aifuri-nishikawa", "Nishikawa's opposing rook", "西川流向かい飛車"),
      o("aifuri-sugai", "Sugai's third-file rook", "△三間飛車 菅井流", "white"),
      o("aifuri-san-san", "Third-file rook with Mino against Kinmuso", "▲三間飛車美濃 対△三間飛車金無双"),
      o("aifuri-san-54", "Third-file rook with Mino against ☖5四歩", "▲三間飛車美濃 対△5四歩型"),
      o("aifuri-san-ana", "Third-file rook with Anaguma", "▲三間飛車穴熊 対△四間飛車矢倉"),
      o("aifuri-san-mukai", "Third-file rook against the opposing rook", "▲三間飛車 対△向かい飛車"),
      o("aifuri-aisangen", "Both on the third file", "相三間飛車 ▲金無双"),
      o("aifuri-75fu", "☗7五歩 met by a bishop exchange", "▲7五歩に角交換", "white"),
      o("aifuri-abe", "Against Abe's line", "阿部流対策"),
      o("aifuri-shi-san", "Fourth-file against third-file rook", "▲四間飛車 対△三間飛車"),
      o("aifuri-tome", "Both close the diagonal", "角筋を止め合う序盤"),
      o("aifuri-ainaka", "Both in the centre", "相中飛車"),
    ],
  },
  {
    title: "Bishop to the third rank",
    jp: "3手目▲7七角・4手目△3三角",
    items: [
      o("san77-kaku", "Third move ☗7七角: bishops exchanged", "3手目▲7七角 角交換型"),
      o("san77-84", "Third move ☗7七角 against ☖8四歩", "3手目▲7七角 △8四歩型"),
      o("san77-62", "Third move ☗7七角 against ☖6二銀", "3手目▲7七角 △6二銀型"),
      o("san77-44", "Third move ☗7七角 against ☖4四歩", "3手目▲7七角 △4四歩型"),
      o("san77-42", "Third move ☗7七角 against ☖4二飛", "3手目▲7七角 △4二飛型"),
      o("san77-35", "Third move ☗7七角 against ☖3五歩", "3手目▲7七角 △3五歩型"),
      o("yon33-25", "Fourth move ☖3三角 against ☗2五歩", "4手目△3三角 ▲2五歩型", "white"),
      o("yon33-68", "Fourth move ☖3三角 against ☗6八玉", "4手目△3三角 ▲6八玉型", "white"),
      o("yon33-45", "Fourth move ☖3三角: taking on ☖4五桂", "4手目△3三角 △4五桂を受けて立つ"),
    ],
  },
  {
    title: "Surprise openings",
    jp: "奇襲・初手",
    items: [
      o("kishu-sujichigai", "Against the off-line bishop", "筋違い角対策", "white"),
      o("kishu-74fu", "☖7四歩 strategy", "△7四歩戦法", "white"),
      o("shote-58gyoku", "First move ☗5八玉", "初手▲5八玉"),
      o("shote-16fu", "First move ☗1六歩", "初手▲1六歩"),
      o("shote-78gin", "First move ☗7八銀", "初手▲7八銀"),
      o("shote-68gin", "First move ☗6八銀", "初手▲6八銀"),
      o("shote-58kin", "First move ☗5八金左", "初手▲5八金左"),
      o("shote-48kin", "First move ☗4八金", "初手▲4八金"),
      o("shote-38kin", "First move ☗3八金", "初手▲3八金"),
      o("shote-46fu", "First move ☗4六歩", "初手▲4六歩"),
      o("shote-18kyo", "First move ☗1八香", "初手▲1八香"),
    ],
  },
  {
    title: "Handicap games",
    jp: "駒落ち",
    items: [
      o("koma-kyo-hatobi", "Lance: rook to the edge", "香落ち 下手端飛廻り"),
      o("koma-kyo-34gin", "Lance: ☖3四銀", "香落ち 上手△3四銀留"),
      o("koma-kyo-42kaku", "Lance: early ☖4二角", "香落ち 上手△4二角早引"),
      o("koma-kyo-54fu", "Lance: ☖5四歩", "香落ち 上手△5四歩突"),
      o("koma-kyo-shiken", "Lance: ☖ fourth-file rook", "香落ち 上手四間飛車"),
      o("koma-kyo-torisashi", "Lance: bird-catcher", "香落ち 鳥指"),
      o("koma-kyo-82gyoku", "Lance: king 8二, gold 4一", "香落ち 上手△8二玉△4一金型"),
      o("koma-hi-migishiken", "Rook: right fourth-file rook", "飛車落ち 右四間飛車"),
      o("koma-hikyo", "Rook and lance", "飛香落ち"),
      o("koma-hikyo-24fu", "Rook and lance: ☖2四歩", "飛香落ち 上手△2四歩型"),
      o("koma-2-nifu", "Two pieces: both pawns advanced", "二枚落ち 二歩突き切り 上手△2四歩"),
      o("koma-2-fukushima", "Two pieces: Fukushima's four games", "二枚落ち 将棋独稽古"),
      o("koma-6-9suji", "Six pieces: attack on the ninth file", "六枚落ち 9筋攻め"),
    ],
  },
  {
    title: "Lines from Edo-period books",
    jp: "江戸時代の古典定跡",
    items: [
      o("koten-shogikomoku", "Shōgi kōmoku: even games", "象戯綱目 平手定跡"),
      o("koten-zuikokan", "Shōgi zui kōkan", "将棊図彙考鑑 定跡"),
    ],
  },
];
