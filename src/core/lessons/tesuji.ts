// Chapter 4: the tactics that come up in every game.
import type { Chapter } from "../lesson.js";

export const tesuji: Chapter = {
  title: "Tactics",
  jp: "手筋",
  lessons: [
    {
      id: "counting",
      title: "Counting attackers",
      jp: "数の攻め",
      summary: "Is it safe to take?",
      steps: [
        {
          kind: "text",
          sfen: "4k4/9/4p4/4s4/5S3/9/9/4R4/4K4 b - 1",
          arrows: ["4e5d", "5h5d"],
          text: "Before you start trading on a square, count. How many of your pieces can take there, and how many of the opponent's can take back? With more attackers than defenders you usually come out ahead.\n\nHere your silver and rook both reach 5四. Only the pawn on 5三 guards it.",
        },
        {
          kind: "play",
          sfen: "4k4/9/4p4/4s4/5S3/9/9/4R4/4K4 b - 1",
          prompt: "Two attackers against one defender. Take the silver, with the right piece first.",
          turns: [
            {
              goal: { type: "moves", usis: ["4e5d"] },
              hint: "The first piece to go in may be lost. Which would you rather lose?",
              wrong: { "5h5d": "The pawn takes your rook, and you have paid a rook for a silver. Lead with the cheaper piece." },
              reply: "5c5d",
            },
            { prompt: "The pawn took back. Now the second attacker.", goal: { type: "capture", square: "5d" }, hint: "The file is open for the rook.", free: true },
          ],
          done: "You gave a silver and took a silver and a pawn, and your rook stands right in front of the king with check.",
        },
        {
          kind: "choose",
          sfen: "4k4/9/3sp4/4s4/5S3/9/9/4R4/4K4 b - 1",
          counts: { square: "5d", black: 2, white: 2 },
          prompt: "Now ☖ has another silver on 6三. If both sides keep taking on 5四, who gets the last capture?",
          choices: [
            { text: "☖", right: true, why: "Two attackers, two defenders. Silver takes, pawn takes, rook takes, silver takes: your rook is gone. Bring a third attacker first." },
            { text: "☗", why: "Count again: the pawn on 5三 and the silver on 6三 both guard 5四. That is two defenders for your two attackers." },
          ],
        },
      ],
    },
    {
      id: "forks",
      title: "Forks",
      jp: "両取り",
      summary: "One move, two threats",
      steps: [
        {
          kind: "text",
          sfen: "9/6k2/3g1s3/9/4N4/9/9/9/4K4 w - 1",
          text: "A fork, 両取り (ryōdori), attacks two pieces at once. The opponent can save only one. Drops make forks far more common than in chess, because the forking piece can appear out of nowhere.",
        },
        {
          kind: "play",
          sfen: "9/6k2/3g1s3/9/9/9/9/9/4K4 b N 1",
          prompt: "Fork the gold and the silver with your knight.",
          turns: [{ goal: { type: "moves", usis: ["N*5e"] }, hint: "The square from which a knight jumps to both 6三 and 4三.", attacks: ["6c", "4c"] }],
          done: "This is ふんどしの桂 (fundoshi no kei), the knight fork. Two pieces on the same rank with one square between them are the sign to look for.",
        },
        {
          kind: "play",
          sfen: "7nl/4g1gk1/4ppppp/9/9/9/9/9/4K4 b S 1",
          prompt: "Two golds, one square between them. Fork them with the silver, from behind.",
          turns: [{ goal: { type: "moves", usis: ["S*4a"] }, hint: "A silver attacks diagonally backwards. A gold doesn't.", attacks: ["5b", "3b"] }],
          done: "This is 割り打ちの銀 (wariuchi no gin). Neither gold can take the silver, since a gold can't move diagonally back.",
        },
        {
          kind: "play",
          sfen: "lnsg1gsnl/1r5k1/pp1ppp1pp/9/9/9/PPPPPPPPP/7R1/LNSGKGSNL b B 1",
          prompt: "The most painful fork: king and rook together. Find the square for the bishop.",
          turns: [
            { goal: { type: "moves", usis: ["B*5e"] }, hint: "The rook is on 8二 and the king on 2二. Where do their diagonals cross?", attacks: ["8b", "2b"], reply: "2a3c" },
            { prompt: "☖ had to answer the check and blocked with the knight. Collect.", goal: { type: "capture", square: "8b" }, hint: "Down the other diagonal." },
          ],
          done: "王手飛車 (ōte bisha), king-and-rook. When bishops have been traded, check these diagonals before every king or rook move.",
        },
      ],
    },
    {
      id: "pins",
      title: "Pins and skewers",
      jp: "ピン・田楽刺し",
      summary: "Two pieces on one line",
      steps: [
        {
          kind: "play",
          sfen: "6k2/4r4/9/4g4/9/9/9/9/6K2 b L 1",
          prompt: "☖'s gold and rook stand on one file. Drop the lance where it hits both and can't be taken.",
          turns: [
            {
              goal: { type: "moves", usis: ["L*5f", "L*5g", "L*5h", "L*5i"] },
              hint: "The lance works from a distance, so there is no need to stand next to the gold.",
              wrong: { "L*5e": "Right file, but the gold just takes it there. Drop it from further back." },
              attacks: ["5d"],
            },
          ],
          done: "A skewer, 田楽刺し (dengaku-zashi), named after food on a stick. If the gold steps off the file, the rook behind it falls.",
        },
        {
          kind: "text",
          sfen: "9/6k2/5s3/9/9/2B6/9/9/4K4 b P 1",
          text: "A pin is the same thing with the king behind. Your bishop on 7六 looks through 4三 at the king on 3二. If the silver leaves the diagonal, the king is in check, so it is not allowed to.",
        },
        {
          kind: "choose",
          sfen: "9/6k2/5s3/5P3/9/2B6/9/9/4K4 w - 1",
          prompt: "You have dropped a pawn in front of the pinned silver. Which of these can ☖ not play?",
          choices: [
            { usi: "4c4d", illegal: "self-check", right: true, why: "Taking the pawn would open the bishop's line to the king." },
            { usi: "4c5d", why: "Legal: 5四 is still on the bishop's diagonal. But the bishop can take it there." },
            { usi: "3b2b", why: "Legal: the king steps off the diagonal. Then your pawn takes the silver." },
          ],
        },
        {
          kind: "play",
          sfen: "9/6k2/5s3/9/9/2B6/9/9/4K4 b P 1",
          prompt: "Your turn: attack the pinned piece with the cheapest thing you have.",
          turns: [{ goal: { type: "moves", usis: ["P*4d"] }, hint: "Right in front of it.", attacks: ["4c"] }],
          done: "A pinned piece can't run and can't fight, so attack it again. A pawn for a silver is an excellent trade.",
        },
      ],
    },
    {
      id: "pawn-strikes",
      title: "Striking and dangling pawns",
      jp: "たたきの歩・垂れ歩",
      summary: "What a single pawn in hand can do",
      steps: [
        {
          kind: "text",
          sfen: "4k4/9/9/9/9/9/9/9/4K4 b P 1",
          text: "一歩千金, says a proverb: one pawn is worth a thousand gold coins. A pawn in hand is cheap to give away, and there are dozens of ways to use one. Here are the first two to learn.",
        },
        {
          kind: "play",
          sfen: "l1s2gsnl/1r2k4/p2gppppp/3p5/9/9/P1PPPPPPP/1B5R1/LNSGKGSNL b NP 1",
          prompt: "Hit the rook on the head with a pawn.",
          turns: [
            { goal: { type: "moves", usis: ["P*8c"] }, hint: "The square right in front of the rook.", attacks: ["8b"], reply: "8b8c" },
            { prompt: "The rook took it, and now it stands on the same rank as the gold. Use your knight.", goal: { type: "moves", usis: ["N*7e"] }, hint: "You know this fork.", attacks: ["8c", "6c"] },
          ],
          done: "たたきの歩 (tataki no fu), the striking pawn, drags a piece to where you want it. You gave a pawn for a fork of rook and gold.",
        },
        {
          kind: "play",
          sfen: "1nsgkgs2/lr7/pppppp3/9/9/9/PPPPPP3/1B5R1/LNSGKGSNL b P 1",
          prompt: "☖'s right side is empty. Drop a pawn on the third file where it can promote on its next move, without being taken.",
          turns: [
            {
              goal: { type: "moves", usis: ["P*3d"] },
              hint: "One step short of the enemy camp.",
              wrong: { "P*3c": "Already in the camp, but dropped pieces land unpromoted, and it can only turn over on its next move at 3二, right next to ☖'s pieces." },
              reply: "8c8d",
            },
            { prompt: "☖ played on the other side. Promote.", goal: { type: "moves", usis: ["3d3c+"] }, hint: "Forward, and turn it over.", wrong: { "3d3c": "Promote it! That was the point." } },
          ],
          done: "垂れ歩 (tarefu), the dangling pawn. The threat of a tokin is often as good as the tokin, because ☖ has to spend a move on it.",
        },
      ],
    },
    {
      id: "pawn-lines",
      title: "Joining and bottom pawns",
      jp: "合わせの歩・底歩",
      summary: "Open a file, close a rank",
      steps: [
        {
          kind: "play",
          sfen: "lnsgk1snl/1r4gb1/p1pppp1pp/6p2/1p7/9/PPPPPPP1P/1BG4R1/LNS1KGSNL b P 1",
          prompt: "Your rook is held up by the pawn on 2三. Offer a pawn right in front of it.",
          turns: [
            { goal: { type: "moves", usis: ["P*2d"] }, hint: "Pawn against pawn, on the second file.", reply: "2c2d", attacks: ["2c"] },
            { prompt: "It took. Bring the rook out.", goal: { type: "moves", usis: ["2h2d"] }, hint: "Take the pawn back.", attacks: ["3d"], reply: "P*2c" },
            { prompt: "☖ shuts the file again and hits your rook. But the rook isn't stuck: win a pawn.", goal: { type: "capture", square: "3d" }, hint: "The rook moves sideways too.", free: true },
          ],
          done: "合わせの歩 (awase no fu), the joining pawn: give a pawn to get a piece where it wants to be. You got it back, and one more.",
        },
        {
          kind: "play",
          sfen: "4k4/9/9/9/9/9/PPPP2PPP/4G4/LNK4+r1 b P 1",
          prompt: "A dragon checks along your back rank. Block it with a pawn directly under your gold.",
          turns: [
            {
              goal: { type: "moves", usis: ["P*5i"] },
              hint: "The square straight behind the gold is one it guards.",
              wrong: { "P*4i": "The gold doesn't guard diagonally backwards, so the dragon takes it with check." },
            },
          ],
          done: "底歩 (soko-fu), the bottom pawn. If the dragon takes it, the gold takes the dragon. The proverb says a pawn under a gold is harder than rock.",
        },
      ],
    },
  ],
};
