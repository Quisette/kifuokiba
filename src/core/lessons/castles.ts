// Chapter 5: the first castles.
import type { Chapter } from "../lesson.js";

export const castles: Chapter = {
  title: "Castles",
  jp: "囲い",
  lessons: [
    {
      id: "mino",
      title: "Mino castle",
      jp: "美濃囲い",
      summary: "Quick, strong, and the usual partner of the swinging rook",
      steps: [
        {
          kind: "text",
          sfen: "4k4/9/9/9/9/9/PPPPPPPPP/1B1R5/LNSGKGSNL b - 1",
          text: "The king starts in the middle, where attacks from both sides reach it. So before the fighting starts, players walk it to one side and put golds and silvers around it. That is a castle, 囲い (kakoi).\n\nA rule of thumb: king and rook go to opposite sides. The rook's side is where the fighting will be.",
        },
        {
          kind: "play",
          sfen: "ln1gkgsnl/1r1s3b1/p1pppp1pp/1p4p2/9/2PP5/PP2PPPPP/1B1R5/LNSGKGSNL b - 1",
          prompt: "The rook has moved to 6八, so the king goes the other way, to where the rook was. Start with 4八.",
          turns: [
            { goal: { type: "moves", usis: ["5i4h"] }, hint: "The king steps diagonally up to the right.", reply: "5a4b" },
            { prompt: "On to 3八.", goal: { type: "moves", usis: ["4h3h"] }, hint: "One to the right.", reply: "4b3b" },
            { prompt: "And 2八, the rook's old square.", goal: { type: "moves", usis: ["3h2h"] }, hint: "One more to the right.", reply: "5c5d" },
            { prompt: "Close the door with the silver, on 3八.", goal: { type: "moves", usis: ["3i3h"] }, hint: "Straight up from 3九.", reply: "9c9d" },
            { prompt: "Last, the left gold: bring it to 5八.", goal: { type: "moves", usis: ["6i5h"] }, hint: "The gold on 6九, diagonally up to the right.", wrong: { "4i5h": "The other gold. That one stays home on 4九 and guards the silver." } },
          ],
          done: "The Mino castle, 美濃囲い. Silver on 3八, golds on 4九 and 5八, each guarded by another. Five moves for a very solid house.",
        },
        {
          kind: "choose",
          sfen: "4k4/9/9/9/9/9/4PPPPP/4G1SK1/5G1NL b - 1",
          prompt: "Which of your pieces guards the silver on 3八, besides the king?",
          choices: [
            { text: "The gold on 4九", right: true, why: "Diagonally forward. That is why this gold should stay where it is." },
            { text: "The gold on 5八", why: "It is two files away. It guards 4八, one short of the silver." },
            { text: "The knight on 2九", why: "Knights only jump forward: this one guards 3七 and 1七." },
          ],
        },
        {
          kind: "text",
          sfen: "4k4/9/9/9/9/6P1P/4PP1P1/4G1SK1/5G1NL b - 1",
          text: "Mino is strong against attacks along the ranks, from the side. It is weaker against attacks from above and along the edge.\n\nPushing the edge pawn to 1六 is a common extra: it gives the king a way out, so it is harder to mate on the back rank.",
        },
      ],
      reading: [{ label: "将棋大図書館: 振り飛車の戦法、指し方、定跡まとめ (ranging rook openings, in Japanese)", href: "https://www.shogilounge.com/entry/2017/12/04/144326" }],
    },
    {
      id: "boat",
      title: "Boat castle",
      jp: "舟囲い",
      summary: "Three moves, for the player who keeps the rook at home",
      steps: [
        {
          kind: "text",
          sfen: "lnsgkgsnl/5r1b1/ppppp2pp/5pp2/9/2P4P1/PP1PPPP1P/1B3S1R1/LNSGKG1NL b - 1",
          text: "Here ☖ has swung the rook to the fourth file, and you keep yours on the second. A player with the rook at home is 居飛車 (ibisha); one who moves it across is 振り飛車 (furibisha).\n\nYour rook is on the right, so your king goes left.",
        },
        {
          kind: "play",
          sfen: "lnsgkgsnl/5r1b1/ppppp2pp/5pp2/9/2P4P1/PP1PPPP1P/1B3S1R1/LNSGKG1NL b - 1",
          prompt: "Walk the king towards the left: 6八 first.",
          turns: [
            { goal: { type: "moves", usis: ["5i6h"] }, hint: "Diagonally up to the left.", reply: "5a6b" },
            { prompt: "Then 7八.", goal: { type: "moves", usis: ["6h7h"] }, hint: "One to the left.", reply: "6b7b" },
            { prompt: "Bring the right gold closer, to 5八.", goal: { type: "moves", usis: ["4i5h"] }, hint: "The gold on 4九.", wrong: { "6i5h": "That gold is already doing its job next to the king. Use the other one." } },
          ],
          done: "The boat castle, 舟囲い (funagakoi). It isn't as hard as Mino, but it took only three moves, so you are ready to attack sooner.",
        },
      ],
      reading: [{ label: "将棋大図書館: 居飛車の戦法、指し方、定跡まとめ (static rook openings, in Japanese)", href: "https://www.shogilounge.com/entry/2017/12/06/131112" }],
    },
    {
      id: "yagura",
      title: "Yagura castle",
      jp: "矢倉囲い",
      summary: "A fortress against attacks from above",
      steps: [
        {
          kind: "text",
          sfen: "4k4/9/9/9/9/2PPP4/PPSG1PPPP/1KGB3R1/LN4SNL b - 1",
          text: "When both players keep their rooks at home, the attack comes from straight above the king. The Yagura, 矢倉, is built for that: silver on 7七, golds on 7八 and 6七, king on 8八.\n\nIt takes many moves, and the bishop has to get out of the way first. Here you play the second half.",
        },
        {
          kind: "play",
          sfen: "ln3ksnl/1r1sg1gb1/p1p2p1pp/1p1pp1p2/9/2PPP4/PPS2PPPP/1BG1G2R1/LN1K2SNL b - 1",
          prompt: "The silver and one gold are in place. Bring the other gold up to 6七.",
          turns: [
            { goal: { type: "moves", usis: ["5h6g"] }, hint: "Diagonally up to the left.", reply: "3a4b" },
            { prompt: "The bishop stands where the king wants to be. Step back to 7九.", goal: { type: "moves", usis: ["8h7i"] }, hint: "Diagonally back to the right.", reply: "7c7d" },
            { prompt: "It is in the way there too. Move it on to 6八.", goal: { type: "moves", usis: ["7i6h"] }, hint: "Diagonally up to the right.", reply: "8d8e" },
            { prompt: "Now the king: 7九.", goal: { type: "moves", usis: ["6i7i"] }, hint: "One to the left.", reply: "4b3c" },
            { prompt: "And in.", goal: { type: "moves", usis: ["7i8h"] }, hint: "Diagonally up to the left, to 8八." },
          ],
          done: "A finished Yagura. Both golds guard the silver, and the king sits behind them. From the side it is less solid.",
        },
      ],
    },
  ],
};
