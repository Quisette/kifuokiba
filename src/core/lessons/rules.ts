// Chapter 2: captures, drops, check, mate and what the rules forbid.
import type { Chapter } from "../lesson.js";

export const rules: Chapter = {
  title: "The rules",
  jp: "ルール",
  lessons: [
    {
      id: "drops",
      title: "Captures and drops",
      jp: "持ち駒",
      summary: "Pieces you take fight for you",
      steps: [
        {
          kind: "text",
          sfen: "4k4/9/9/9/9/9/9/9/4K4 b GSP 1",
          text: "This is the rule that makes shogi what it is. A piece you capture goes into your hand, 持ち駒 (mochigoma), on the stand beside the board. On any later turn you may put it on an empty square instead of moving. That is a drop, 打つ (utsu).",
        },
        {
          kind: "play",
          sfen: "4k4/9/9/1g7/9/9/1L7/9/4K4 b - 1",
          prompt: "Take the gold with your lance.",
          turns: [
            { goal: { type: "capture", square: "8d" }, hint: "Straight up the eighth file.", reply: "5a4b" },
            {
              prompt: "The gold is in your hand. Drop it anywhere: click it on the stand, then an empty square.",
              goal: { type: "drop" },
              hint: "The stand is at the lower right of the board, or just below it on a phone.",
            },
          ],
          done: "A drop is a whole move. Nothing ever leaves the game for good, so shogi gets sharper as it goes on, not quieter.",
        },
        {
          kind: "choose",
          sfen: "4k4/9/9/4p4/9/9/9/9/4K4 b S 1",
          prompt: "A dropped piece can do almost anything. What can't it do?",
          choices: [
            { text: "Capture a piece as it lands", right: true, why: "Drops go on empty squares only. The silver can land next to the pawn and take it next turn." },
            { text: "Give check", why: "It can, and that is how most games end." },
            { text: "Land in the enemy camp", why: "It can. But it lands unpromoted, and can promote on a later move." },
          ],
        },
        {
          kind: "text",
          sfen: "4k4/9/9/9/9/9/9/9/4K4 b RB2G2S2N2L9P 1",
          text: "What are pieces worth? A rough order, from least to most: pawn, lance, knight, silver, gold, bishop, rook. Giving a silver for a gold is usually a fair trade; giving a rook for a silver usually isn't.\n\nRemember that every trade puts a piece in the opponent's hand as well as yours.",
        },
      ],
    },
    {
      id: "check",
      title: "Check",
      jp: "王手",
      summary: "Three ways to answer it",
      steps: [
        {
          kind: "text",
          sfen: "4k4/9/9/9/4R4/9/9/9/4K4 w - 1",
          text: "A move that attacks the king is check, 王手 (ōte). It has to be answered at once. There are three ways: take the attacker, put something in between, or move the king to a safe square.",
        },
        {
          kind: "play",
          sfen: "4k4/9/9/9/4r4/9/9/1B7/4K4 b - 1",
          prompt: "You are in check from the rook. Take it.",
          turns: [{ goal: { type: "capture", square: "5e" }, hint: "Look along the bishop's diagonal." }],
          done: "The best answer when you can get it: the check is gone and you have won a rook.",
        },
        {
          kind: "play",
          sfen: "4k4/9/9/9/4r4/9/9/9/4K4 b P 1",
          prompt: "This time, block the check with the pawn in your hand.",
          turns: [{ goal: { type: "drop" }, hint: "Any square between the rook and your king will do." }],
          done: "Blocking like this is 合駒 (aigoma). It works against rooks, bishops and lances, which attack from a distance.",
        },
        {
          kind: "play",
          sfen: "4k4/9/9/9/9/9/5n3/9/4K4 b P 1",
          prompt: "A knight gives check. Get out of it.",
          turns: [{ goal: { type: "any" }, hint: "Nothing can stand between a knight and its target, so the king has to move." }],
          done: "A knight jumps, so a knight's check can't be blocked. You can only take it or run.",
        },
        {
          kind: "play",
          sfen: "4k4/9/9/9/9/9/9/7R1/4K4 b - 1",
          prompt: "Your turn to attack. Give check with the rook.",
          turns: [{ goal: { type: "check" }, hint: "Get onto the king's file or its rank." }],
          done: "You don't have to say anything when you give check. But check for its own sake gains nothing, and it can chase the king to safety.",
        },
      ],
    },
    {
      id: "mate",
      title: "Checkmate",
      jp: "詰み",
      summary: "Check with no answer",
      steps: [
        {
          kind: "text",
          sfen: "4k4/4G4/4P4/9/9/9/9/9/4K4 w - 1",
          mated: true,
          text: "Checkmate, 詰み (tsumi), is a check that can't be answered, and it wins the game. Here the gold attacks the king and all the squares around it. The king can't take the gold, because the pawn behind guards it.",
        },
        {
          kind: "choose",
          sfen: "4k4/4G4/9/9/9/9/9/9/4K4 w - 1",
          prompt: "The same gold, without the pawn. Is ☖ mated?",
          choices: [
            { text: "No: the king takes the gold", usi: "5a5b", right: true, why: "Nothing guards the gold. An attacker next to the king needs a friend behind it." },
            { text: "Yes: every square is covered", why: "Every empty square is, but the gold itself can be taken." },
          ],
        },
        {
          kind: "play",
          sfen: "4k4/9/4P4/9/9/9/9/9/4K4 b G 1",
          prompt: "Drop the gold and mate.",
          turns: [
            {
              goal: { type: "mate" },
              hint: "Which square next to the king does your pawn guard?",
              wrong: { "G*4b": "Check, but the king just takes the gold: nothing guards 4二.", "G*6b": "Check, but the king just takes the gold: nothing guards 6二." },
            },
          ],
          done: "This is 頭金 (atamakin), the gold on the king's head: the most common mate of all.",
        },
        {
          kind: "text",
          sfen: "4k4/9/4P4/9/9/9/9/9/4K4 b G 1",
          arrows: ["G*5b"],
          text: "In real games players resign when they see mate coming, usually with 負けました (makemashita), \"I have lost\". The king itself is never captured.\n\nA position where you will be mated next move unless you do something is 詰めろ (tsumero). Here ☗ is a move away from mating, so if it were ☖'s turn, ☖ would have to act.",
        },
      ],
    },
    {
      id: "illegal",
      title: "Illegal moves",
      jp: "反則",
      summary: "Two pawns, stuck pieces, pawn-drop mate",
      steps: [
        {
          kind: "text",
          sfen: "4k4/9/9/9/9/9/4P4/9/4K4 b P 1",
          text: "An illegal move, 反則 (hansoku), loses the game on the spot under the usual rules. Most apps, this one included, won't let you play one, but over a real board you have to know them.\n\nThe first and most common: two pawns on one file, 二歩 (nifu). You may not drop a pawn on a file where you already have an unpromoted one.",
        },
        {
          kind: "choose",
          sfen: "4k4/9/9/9/9/9/4P4/9/4K4 b P 1",
          prompt: "Which of these pawn drops is illegal?",
          choices: [
            { usi: "P*5d", illegal: "nifu", right: true, why: "二歩: your pawn on 5七 is on the same file, however far away it is." },
            { usi: "P*4d", why: "Legal. You have no pawn on the fourth file." },
            { usi: "P*6b", why: "Legal. The enemy camp is no obstacle, and from 6二 the pawn can still move up." },
          ],
        },
        {
          kind: "choose",
          sfen: "4k4/9/4+P4/9/9/9/9/9/4K4 b P 1",
          prompt: "Now the pawn on the fifth file is a tokin. Is dropping a pawn on 5五 allowed?",
          choices: [
            { text: "Yes", usi: "P*5e", right: true, why: "Only unpromoted pawns count. A tokin leaves its file free for another pawn." },
            { text: "No, that is 二歩", why: "A promoted pawn doesn't count, so this one is fine." },
          ],
        },
        {
          kind: "choose",
          sfen: "4k4/9/9/9/9/9/9/9/4K4 b N 1",
          prompt: "A piece may not be put where it could never move. Which knight drop is illegal?",
          choices: [
            { usi: "N*3b", illegal: "dead", right: true, why: "From the second rank a knight would have to jump off the board. The same goes for the first." },
            { usi: "N*3c", why: "Legal: from 3三 it can jump to 2一 or 4一." },
            { usi: "N*3i", why: "Legal: it has the whole board in front of it." },
          ],
        },
        {
          kind: "choose",
          sfen: "4k4/4r4/9/9/9/9/9/4G4/4K4 b - 1",
          prompt: "You may not leave your king in check, or walk it into one. Which move is illegal?",
          choices: [
            { usi: "5h4h", illegal: "self-check", right: true, why: "The gold was all that stood between the rook and your king." },
            { usi: "5h5g", why: "Legal: the gold still blocks the file." },
            { usi: "5i4i", why: "Legal: the king steps out of the rook's line." },
          ],
        },
        {
          kind: "choose",
          sfen: "7nk/9/7G1/9/9/9/9/9/4K4 b P 1",
          prompt: "The strangest rule: you may not give mate by dropping a pawn. It is called 打ち歩詰め (uchifuzume). Which drop is illegal?",
          choices: [
            { usi: "P*1b", illegal: "uchifuzume", right: true, why: "The gold guards the pawn and the king's only way out, so this would be mate, and a dropped pawn may not do that." },
            { usi: "P*2b", why: "Legal. It isn't even check." },
            { usi: "P*1c", why: "Legal, and next turn the pawn can move up." },
          ],
        },
        {
          kind: "play",
          sfen: "7nk/9/7GP/9/9/9/9/9/4K4 b - 1",
          prompt: "But a pawn already on the board may give mate. Finish it.",
          turns: [{ goal: { type: "mate" }, hint: "Push the pawn. Moving it is not dropping it." }],
          done: "Only the drop is forbidden. Checking with a dropped pawn is fine too, as long as it isn't mate.",
        },
        {
          kind: "text",
          sfen: "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1",
          text: "One more rule, about repetition. If the same position, with the same hands and the same side to move, comes up four times, the game is 千日手 (sennichite): no result, and it is played again with the sides swapped.\n\nThe exception: if one side did it by giving check every time, that side loses.",
        },
      ],
      related: [{ label: "Play against the engine from the first move", href: "#/practice?sfen=lnsgkgsnl%2F1r5b1%2Fppppppppp%2F9%2F9%2F9%2FPPPPPPPPP%2F1B5R1%2FLNSGKGSNL%20b%20-%201&back=learn" }],
    },
  ],
};
