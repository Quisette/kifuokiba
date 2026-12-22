// Chapter 8: taking castles apart. Each lesson shows one weak point, with small
// positions made up for it; what is claimed is a mate, a capture or a count.
import type { Chapter } from "../lesson.js";

export const breaking: Chapter = {
  title: "Breaking castles",
  jp: "囲い崩し",
  lessons: [
    {
      id: "edge-attack",
      title: "The edge attack",
      jp: "端攻め",
      summary: "Where every castle is thin",
      steps: [
        {
          kind: "text",
          sfen: "ln1g5/1ks1g4/1pppp4/p8/9/P8/1PPPP4/L8/R7K b - 1",
          arrows: ["9f9e"],
          text: "This chapter is harder than the ones before it. Each castle has its own weak spots, and knowing them tells you where to aim.\n\nOne spot is common to most: the edge. The golds and silvers stand towards the middle, so a lance is often the edge's only firm guard. Here you have lined up a lance and a rook behind your edge pawn.",
        },
        {
          kind: "play",
          sfen: "ln1g5/1ks1g4/1pppp4/p8/9/P8/1PPPP4/L8/R7K b - 1",
          prompt: "Start the edge attack with the pawn.",
          turns: [
            { goal: { type: "moves", usis: ["9f9e"] }, hint: "Pawn against pawn on the ninth file.", reply: "9d9e" },
            { prompt: "Take back.", goal: { type: "capture", square: "9e" }, hint: "The lance is first in line.", reply: "P*9d" },
            { prompt: "☖ blocks with the pawn just won. Count: your lance and rook against one lance. Go on.", goal: { type: "capture", square: "9d" }, hint: "The lance again.", reply: "9a9d" },
            { prompt: "And the rook.", goal: { type: "capture", square: "9d" }, hint: "The file is clear.", free: true },
          ],
          done: "You gave a pawn and a lance, and took two pawns and a lance. More important, your rook now stands on an open file beside the king.",
        },
        {
          kind: "choose",
          sfen: "ln1g5/1ks1g4/1pppp4/9/p8/9/1PPPP4/1BN6/L7K b P 1",
          prompt: "A pawn dropped on 9三 is a favourite follow-up. How many of ☖'s pieces can take it?",
          counts: { square: "9c", black: 0, white: 3 },
          choices: [
            { text: "Three: lance, knight and king", right: true, why: "And each capture costs something: the lance leaves its corner, the knight leaves the king's side, or the king walks out to the edge." },
            { text: "One: the lance", why: "The lance can. So can a knight, which jumps from 8一, and the king, which is next to the square." },
            { text: "None", why: "Nothing of yours guards the pawn, so anything next to it may take." },
          ],
        },
        {
          kind: "play",
          sfen: "ln1g5/1ks1g4/1pppp4/9/p8/9/1PNPP4/1B7/L7K b P 1",
          prompt: "So the pawn is bait. Pull the lance up, then hit it.",
          turns: [
            { goal: { type: "moves", usis: ["P*9c"] }, hint: "On 9三, where it threatens to promote next move.", reply: "9a9c" },
            { prompt: "The lance took it. Which piece can jump at it?", goal: { type: "moves", usis: ["7g8e"] }, hint: "Your knight on 7七.", attacks: ["9c", "7c"] },
          ],
          done: "The knight now hits 9三 and 7三 at once. Count your pawns before you start something like this: with none in hand, there is no bait.",
        },
      ],
      reading: [{ label: "将棋・序盤のStrategy: index of castle-breaking columns (in Japanese)", href: "https://ameblo.jp/shogi-strategy/entry-10664867496.html" }],
    },
    {
      id: "breaking-mino",
      title: "Against the Mino",
      jp: "美濃崩し",
      summary: "The knight that hits 8二",
      steps: [
        {
          kind: "text",
          sfen: "ln1g5/1ks1g4/1pppp4/p8/9/9/9/9/7K1 b N 1",
          text: "☖'s Mino is strong from the side: the golds and the silver guard one another along the ranks. It is weaker from above, and the king has few squares to run to.\n\nSo look for checks that come from the front and that no piece can block. Which piece gives those?",
        },
        {
          kind: "choose",
          sfen: "ln1g5/1ks1g4/1pppp4/p8/9/9/9/9/7K1 b N 1",
          prompt: "You hold a knight. Which drop gives check?",
          choices: [
            { usi: "N*7d", right: true, why: "From 7四 it jumps to 8二 and 6二. 9四 would work as well, if ☖'s pawn weren't there. As it stands, though, the pawn on 7三 simply takes it." },
            { usi: "N*8d", why: "From 8四 it hits 9二 and 7二, but not the king." },
            { usi: "N*6d", why: "From 6四 it hits the silver on 7二 and the gold on 5二." },
          ],
        },
        {
          kind: "play",
          sfen: "ln1g5/1ks1g4/1pppp4/P2+B5/9/9/9/9/7K1 b GN 1",
          matesIn: 3,
          prompt: "Now you have a horse on 6四, and ☖'s edge pawn is gone. Mate in three.",
          turns: [
            { goal: { type: "moves", usis: ["N*7d"] }, hint: "The same knight. Look at what the horse does to the pawn on 7三.", reply: "8b7a" },
            { prompt: "The king ran to 7一.", goal: { type: "mate" }, hint: "The knight still guards 8二." },
          ],
          done: "The pawn on 7三 couldn't take the knight, because it was pinned by the horse. Then the gold landed on the square the knight guards.",
        },
        {
          kind: "play",
          sfen: "ln1+R5/1ks6/1pppp4/P8/9/9/9/9/7K1 b B 1",
          matesIn: 3,
          prompt: "The golds have been traded off, and your dragon is on the back rank. Mate in three.",
          turns: [
            { goal: { type: "moves", usis: ["B*7a"] }, hint: "A bishop next to the dragon, on its rank, can't be taken.", reply: "8b9b" },
            { prompt: "The king stepped to the edge.", goal: { type: "mate" }, hint: "The dragon can take something with check." },
          ],
          done: "Without its golds a Mino falls from the side too. That is why trading off the gold next to the silver is so often the first goal.",
        },
      ],
      related: [{ label: "Practise mates", href: "#/puzzles?tab=tsume" }],
      reading: [{ label: "将棋・序盤のStrategy: attacking the Mino with an opposing rook (in Japanese)", href: "https://ameblo.jp/shogi-strategy/entry-10711947324.html" }],
    },
    {
      id: "breaking-muso",
      title: "Against the Kinmuso",
      jp: "金無双崩し",
      summary: "A silver in its own king's way",
      steps: [
        {
          kind: "text",
          sfen: "ln2+R4/1skgg4/1pppp4/p8/9/9/9/9/7K1 b - 1",
          text: "The Kinmuso, 金無双, turns up when both players swing their rooks. The king stands on 7二 with two golds in a row beside it and the silver on 8二.\n\nIt is solid along the second rank. But the silver stands on the very square the king would like to run to.",
        },
        {
          kind: "choose",
          sfen: "ln2+R4/1skgg4/1pppp4/p8/9/9/9/9/7K1 b - 1",
          prompt: "Your dragon has got in behind. 7一 is the square to hit. How many of ☖'s pieces guard it?",
          counts: { square: "7a", black: 1, white: 2 },
          choices: [
            { text: "Two: the king and the silver", right: true, why: "The gold on 6二 doesn't: a gold can't move diagonally backwards. The dragon alone isn't enough, so you need one more attacker." },
            { text: "Three: king, silver and gold", why: "Remember how the gold moves. From 6二 it can go straight back to 6一, but not diagonally." },
            { text: "One: the king", why: "A silver moves diagonally backwards, so the one on 8二 covers 7一 too." },
          ],
        },
        {
          kind: "play",
          sfen: "ln2+R4/1skgg4/Bpppp4/p8/9/9/9/9/7K1 b 2G 1",
          matesIn: 3,
          prompt: "Your bishop on 9三 is the extra attacker, but the silver is in its way. Mate in three.",
          turns: [
            { goal: { type: "moves", usis: ["G*7a"] }, hint: "Make the silver move.", reply: "8b7a" },
            { prompt: "The silver took, and the diagonal is open.", goal: { type: "mate" }, hint: "Take on 7一." },
          ],
          done: "Dragon and bishop both reached 7一 once the silver had stepped off 8二. One gold bought the whole castle.",
        },
        {
          kind: "play",
          sfen: "ln2+R4/1skgg4/1pppp4/p3B4/9/9/9/9/7K1 b N 1",
          prompt: "This time the bishop is on 5四. Find mate in one.",
          turns: [
            {
              goal: { type: "mate" },
              hint: "A knight check can't be blocked. Which pawn is pinned?",
              wrong: { "N*8d": "Check, but the pawn on 8三 takes the knight. Nothing pins that one." },
            },
          ],
          done: "From 6四 the knight hits the king on 7二. The pawn on 6三 stands between your bishop and the king, so it can't take, and the king is boxed in by its own pieces and your dragon.",
        },
      ],
      reading: [
        { label: "将棋・序盤のStrategy: attacking the Kinmuso with an opposing rook (in Japanese)", href: "https://ameblo.jp/shogi-strategy/entry-10711246174.html" },
        { label: "将棋・序盤のStrategy: the opposing rook, for and against (in Japanese)", href: "https://ameblo.jp/shogi-strategy/entry-10714982047.html" },
      ],
    },
    {
      id: "breaking-yagura",
      title: "Against the Yagura",
      jp: "矢倉崩し",
      summary: "Trade the silver, or come from the side",
      steps: [
        {
          kind: "choose",
          sfen: "ln7/1kg6/1psg5/p1pp5/1S7/9/9/9/1R5K1 b P 1",
          prompt: "The Yagura was built to face attacks from above. Besides the king, which of ☖'s pieces guards the pawn on 8三?",
          counts: { square: "8c", black: 0, white: 2 },
          choices: [
            { text: "The gold on 7二", right: true, why: "Diagonally forward. With the king, that makes two guards." },
            { text: "The silver on 7三", why: "A silver can't move sideways. From 7三 it guards 8四, one square further on." },
            { text: "The gold on 6三", why: "Two files away. It guards the silver on 7三." },
          ],
        },
        {
          kind: "play",
          sfen: "ln7/1kg6/1psg5/p1pp5/1S7/9/9/9/1R5K1 b P 1",
          prompt: "Your silver and rook are lined up on the eighth file, as in Climbing silver. Open the file.",
          turns: [
            { goal: { type: "moves", usis: ["P*8d"] }, hint: "Offer a pawn, right in front of ☖'s pawn.", attacks: ["8c"], reply: "8c8d" },
            { prompt: "The pawn has stepped forward. Take it.", goal: { type: "capture", square: "8d" }, hint: "The silver goes first.", reply: "7c8d" },
            { prompt: "The silver took back.", goal: { type: "capture", square: "8d" }, hint: "The rook was waiting behind.", free: true },
          ],
          done: "A pawn and a silver each. But one of the Yagura's guards is gone, and your rook gives check down an open file.",
        },
        {
          kind: "play",
          sfen: "ln7/1kg+R5/1psg5/R1pp5/9/9/9/9/7K1 b S 1",
          prompt: "From the side the Yagura is much thinner. One rook holds the edge, a dragon has come in on 6二. Mate in one.",
          turns: [{ goal: { type: "mate" }, hint: "Where can the gold on 7二 not reach?" }],
          done: "The silver on 7一 checks from behind. The gold can't move diagonally back, the dragon guards the silver, and the rook covers the edge.",
        },
      ],
      reading: [{ label: "将棋・序盤のStrategy: attacking the Yagura with an opposing rook (in Japanese)", href: "https://ameblo.jp/shogi-strategy/entry-10713266921.html" }],
    },
    {
      id: "breaking-anaguma",
      title: "Against the Anaguma",
      jp: "穴熊崩し",
      summary: "The king that can't move",
      steps: [
        {
          kind: "text",
          sfen: "kng6/lsg6/pppp5/9/9/9/9/9/7K1 b - 1",
          text: "Anaguma, 穴熊, means a badger in its hole. The king sits in the corner with everything piled around it. It is very hard to give check at all, so an attacker usually has to peel it layer by layer.",
        },
        {
          kind: "choose",
          sfen: "kng6/lsg6/pppp5/9/9/9/9/9/7K1 b - 1",
          prompt: "How many squares can ☖'s king move to?",
          mobility: { "9a": 0 },
          choices: [
            { text: "None", right: true, why: "Its own pieces fill every square around it. That is the strength and the weakness: a check that can't be blocked or captured is mate." },
            { text: "One", why: "Look at 9二, 8二 and 8一. Who stands there?" },
            { text: "Three", why: "Three squares touch the corner, but all of them are taken." },
          ],
        },
        {
          kind: "play",
          sfen: "kng6/ls7/p2pp4/3B5/9/9/9/9/7K1 b N 1",
          prompt: "A gold and two pawns have been peeled away, and your bishop looks along the diagonal. Mate in one.",
          turns: [{ goal: { type: "mate" }, hint: "The piece that jumps. The silver on 8二 is pinned." }],
          done: "The king is smothered. The silver can't leave the bishop's line to take the knight, and there is nothing to block.",
        },
        {
          kind: "play",
          sfen: "kng6/lsg6/1ppp5/9/L8/9/9/9/L6K1 b - 1",
          prompt: "The edge again: you have two lances on one file, and ☖'s edge pawn is gone. Mate in one.",
          turns: [{ goal: { type: "mate" }, hint: "The second lance guards the first." }],
          done: "The silver on 8二 can't move sideways, and the king can't take because of the lance behind. However thick an Anaguma is, 9二 is often held by a single lance.",
        },
      ],
      related: [
        { label: "Practise mates", href: "#/puzzles?tab=tsume" },
        { label: "Look for castles in your own games", href: "#/library" },
      ],
      reading: [{ label: "将棋・序盤のStrategy: attacking the Anaguma with an opposing rook (in Japanese)", href: "https://ameblo.jp/shogi-strategy/entry-10714895015.html" }],
    },
  ],
};
