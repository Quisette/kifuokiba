// Chapter 1: the board and how each piece moves.
import type { Chapter } from "../lesson.js";

const START = "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1";

export const pieces: Chapter = {
  title: "The pieces",
  jp: "駒",
  lessons: [
    {
      id: "board",
      title: "The board",
      jp: "盤",
      summary: "Sides, squares and your first move",
      steps: [
        {
          kind: "text",
          sfen: START,
          text: "Two players take turns moving one piece on a board of nine by nine squares. You win by trapping the opponent's king so that nothing can save it.\n\nBoth sides have the same pieces in the same colour. Which way a piece points tells you whose it is: yours point up the board.",
        },
        {
          kind: "text",
          sfen: START,
          text: "The side at the bottom here is ☗, called 先手 (sente): it moves first. The other is ☖, 後手 (gote).\n\nA square has two numbers. The file comes first, counted 1 to 9 from the right. The rank comes second, counted 一 to 九 (1 to 9) from the top. Both are written along the edge of the board.",
        },
        {
          kind: "choose",
          sfen: START,
          prompt: "Which square is ☖'s king on?",
          choices: [
            { text: "5一", right: true, why: "Fifth file, first rank. Your own king is on 5九, at the other end of the same file." },
            { text: "1五", why: "The file comes first, so 1五 is on the right edge, halfway up." },
            { text: "5九", why: "That is your own king: rank 九 is the bottom row." },
          ],
        },
        {
          kind: "play",
          sfen: START,
          prompt: "Make a first move: push the pawn on 7七 to 7六. Click the pawn, then the square, or drag it.",
          turns: [
            {
              goal: { type: "moves", usis: ["7g7f"] },
              hint: "The seventh file from the right, third row from the bottom.",
              wrong: { "3g3f": "That is the third file. Files count from the right, so the seventh is on the left half." },
            },
          ],
          done: "It is one of the most common first moves: it opens the long diagonal for the bishop behind it.",
        },
      ],
    },
    {
      id: "pawn-lance-knight",
      title: "Pawn, lance and knight",
      jp: "歩・香・桂",
      summary: "The three that only go forward",
      steps: [
        {
          kind: "text",
          sfen: "4k4/9/9/9/9/4P4/9/9/4K4 b - 1",
          arrows: ["5f5e"],
          text: "The pawn, 歩 (fu), moves one square straight forward. It captures the same way. There is no diagonal capture as in chess, so two pawns facing each other can take each other.",
        },
        {
          kind: "play",
          sfen: "4k4/9/9/9/4p4/4P4/9/9/4K4 b - 1",
          prompt: "Take the pawn.",
          turns: [{ goal: { type: "capture", square: "5e" }, hint: "Move onto the square the enemy piece is on." }],
          done: "The captured piece goes to the stand beside the board. It is yours now, and later you will put it back into play.",
        },
        {
          kind: "text",
          sfen: "4k4/9/9/9/9/9/9/9/L3K4 b - 1",
          arrows: ["9i9h", "9i9g", "9i9f", "9i9e", "9i9d"],
          text: "The lance, 香 (kyō), goes any distance straight forward, but never back or sideways, and it can't jump over anything.",
        },
        {
          kind: "play",
          sfen: "4k4/9/9/p8/9/9/9/9/L3K4 b - 1",
          prompt: "Take the pawn with the lance.",
          turns: [{ goal: { type: "capture", square: "9d" }, hint: "The lance reaches all the way up an open file." }],
          done: "In one move across the board. Keep in mind that it can't come home again.",
        },
        {
          kind: "text",
          sfen: "4k4/9/9/9/9/4P4/4N4/9/4K4 b - 1",
          arrows: ["5g4e", "5g6e"],
          text: "The knight, 桂 (kei), jumps: two squares forward and one to the side. It has only these two moves, and nothing in between can stop it. Unlike a chess knight it can't go sideways or back.",
        },
        {
          kind: "play",
          sfen: "4k4/9/9/9/5p3/4P4/4N4/9/4K4 b - 1",
          prompt: "Take the pawn with the knight.",
          turns: [{ goal: { type: "capture", square: "4e" }, hint: "Two up, one to the right. Your own pawn is not in the way." }],
          done: "It jumped past your pawn.",
        },
        {
          kind: "choose",
          sfen: "4k4/9/9/9/9/9/4P4/9/L3K2N1 b - 1",
          prompt: "Which of the pawn, the lance and the knight can move backwards?",
          choices: [
            { text: "None of them", right: true, why: "So think before pushing one: it can't come back." },
            { text: "The lance", why: "It goes far, but only forward." },
            { text: "The knight", why: "Its two jumps both go forward." },
          ],
        },
      ],
    },
    {
      id: "silver-gold",
      title: "Silver and gold",
      jp: "銀・金",
      summary: "The generals, and how to tell them apart",
      steps: [
        {
          kind: "text",
          sfen: "4k4/9/9/9/4G4/9/9/9/4K4 b - 1",
          arrows: ["5e5d", "5e6d", "5e4d", "5e6e", "5e4e", "5e5f"],
          text: "The gold, 金 (kin), moves one square: any of the three forward, to either side, or straight back. Six squares in all. The two it can't reach are diagonally behind it.",
        },
        {
          kind: "play",
          sfen: "4k4/9/9/9/3pG4/9/9/9/4K4 b - 1",
          prompt: "Take the pawn with the gold.",
          turns: [{ goal: { type: "capture", square: "6e" }, hint: "It is right beside the gold." }],
          done: "Sideways moves are what make the gold a good guard for the king.",
        },
        {
          kind: "text",
          sfen: "4k4/9/9/9/4S4/9/9/9/4K4 b - 1",
          arrows: ["5e5d", "5e6d", "5e4d", "5e6f", "5e4f"],
          text: "The silver, 銀 (gin), also moves one square: the three forward, or diagonally back. Five squares. It can't go sideways or straight back.",
        },
        {
          kind: "play",
          sfen: "4k4/9/9/9/4S4/5p3/9/9/4K4 b - 1",
          prompt: "Take the pawn with the silver.",
          turns: [{ goal: { type: "capture", square: "4f" }, hint: "Diagonally backwards." }],
          done: "Being able to step back like this makes the silver a good attacker: it goes in and comes out again.",
        },
        {
          kind: "play",
          sfen: "4k4/9/9/9/3S1G3/4p4/9/9/4K4 b - 1",
          prompt: "A silver and a gold stand either side. Only one of them can take the pawn. Take it.",
          turns: [{ goal: { type: "capture", square: "5f" }, hint: "The pawn is diagonally behind both of them." }],
          done: "The silver can, the gold can't. A piece diagonally behind a gold is safe from it.",
        },
      ],
    },
    {
      id: "bishop-rook-king",
      title: "Bishop, rook and king",
      jp: "角・飛・玉",
      summary: "The two big pieces, and the one that matters most",
      steps: [
        {
          kind: "text",
          sfen: "4k4/9/9/9/4B4/9/9/9/4K4 b - 1",
          arrows: ["5e8b", "5e2b", "5e9i", "5e1i"],
          text: "The bishop, 角 (kaku), goes any distance along the diagonals. Moving only diagonally, it can never reach half of the squares, until it promotes.",
        },
        {
          kind: "play",
          sfen: "4k4/9/9/1p7/9/9/9/5B3/4K4 b - 1",
          prompt: "Take the pawn with the bishop.",
          turns: [{ goal: { type: "capture", square: "8d" }, hint: "Follow the diagonal from 4八 up to the left." }],
          done: "Bishops strike from far away, so look down the long diagonals before every move.",
        },
        {
          kind: "text",
          sfen: "4k4/9/9/9/2R6/9/9/9/4K4 b - 1",
          arrows: ["7e7a", "7e7i", "7e9e", "7e1e"],
          text: "The rook, 飛 (hi), goes any distance forward, back or sideways. It is the strongest attacker you have.",
        },
        {
          kind: "play",
          sfen: "4k4/9/9/1p7/9/1R1P2p2/9/9/4K4 b - 1",
          prompt: "The rook can take one of the two pawns. Take it.",
          turns: [{ goal: { type: "capture", square: "8d" }, hint: "The rook can't jump over your own pawn on 6六." }],
          done: "Your own pawn blocked the way to the other one. Much of the opening is about clearing lines for the rook and bishop.",
        },
        {
          kind: "text",
          sfen: "4k4/9/9/9/4K4/9/9/9/9 b - 1",
          arrows: ["5e5d", "5e6d", "5e4d", "5e6e", "5e4e", "5e5f", "5e6f", "5e4f"],
          text: "The king, 玉 (gyoku), moves one square in any direction. It may never step onto a square the opponent attacks. Lose the king and you lose the game, whatever else you have.",
        },
        {
          kind: "play",
          sfen: "4k4/9/9/9/9/9/9/4p4/4K4 b - 1",
          prompt: "An enemy pawn has come right up to your king. Nothing guards it. Take it with the king.",
          turns: [{ goal: { type: "capture", square: "5h" }, hint: "Kings capture like any other piece.", wrong: {} }],
          done: "A lone attacker next to the king can simply be taken. That is why attackers come in pairs, as you will see with checkmate.",
        },
      ],
    },
    {
      id: "promotion",
      title: "Promotion",
      jp: "成り",
      summary: "Pieces get stronger in the enemy camp",
      steps: [
        {
          kind: "text",
          sfen: "4k4/9/9/3P5/9/9/9/9/4K4 b - 1",
          arrows: ["6d6c+"],
          text: "The three ranks furthest from you are the enemy camp. When a piece moves into it, inside it or out of it, you may turn it over. That is promotion, 成り (nari). Promoted pieces are written in red.\n\nA promoted pawn, lance, knight or silver moves exactly like a gold.",
        },
        {
          kind: "play",
          sfen: "4k4/9/9/3P5/9/9/9/9/4K4 b - 1",
          prompt: "Move the pawn into the camp and promote it. The board asks which you want; pick the red one.",
          turns: [{ goal: { type: "promote" }, hint: "Push the pawn from 6四 to 6三.", wrong: { "6d6c": "You kept it a pawn. A promoted one does everything a pawn does and more, so there is hardly ever a reason not to." } }],
          done: "A promoted pawn is と (tokin). It moves like a gold, but if the opponent captures it they only get a pawn.",
        },
        {
          kind: "text",
          sfen: "4k4/9/9/9/2+R3+B2/9/9/9/4K4 b - 1",
          arrows: ["7e8d", "7e6d", "7e8f", "7e6f", "3e3d", "3e3f", "3e4e", "3e2e"],
          text: "The rook and the bishop keep their own moves and gain the king's. The promoted rook, 竜 (ryū, dragon), can also step one square diagonally. The promoted bishop, 馬 (uma, horse), can also step one square straight, so it is no longer tied to half the board.\n\nThe gold and the king don't promote.",
        },
        {
          kind: "play",
          sfen: "4k4/9/9/9/9/9/9/7R1/4K4 b - 1",
          prompt: "Make a dragon.",
          turns: [{ goal: { type: "promote" }, hint: "Send the rook up its file into the last three ranks." }],
          done: "Getting a dragon into the enemy camp is a goal of many attacks.",
        },
        {
          kind: "text",
          sfen: "4k4/9/9/9/9/9/9/9/4K4 b - 1",
          text: "Promotion is your choice, with one exception: a piece may not be left where it could never move again. A pawn or lance that reaches the last rank, and a knight that reaches either of the last two, must promote.\n\nAnd a captured piece goes back to being unpromoted.",
        },
        {
          kind: "play",
          sfen: "3k5/9/9/9/5N3/9/9/9/4K4 b - 1",
          prompt: "Sometimes the old move is the one you need. Give check with the knight.",
          turns: [
            {
              goal: { type: "check" },
              hint: "From 5三, which squares does a knight attack? And a gold?",
              wrong: { "4e5c+": "Right square, but it moves like a gold now and no longer reaches 6一." },
            },
          ],
          done: "Promoted, it would have moved like a gold and missed the king. Knights and silvers are the pieces you will most often leave as they are.",
        },
      ],
    },
  ],
};
