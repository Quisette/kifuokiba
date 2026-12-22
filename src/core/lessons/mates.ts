// Chapter 3: the basic mates. Every problem here was composed for this app.
import type { Chapter } from "../lesson.js";

export const mates: Chapter = {
  title: "Basic mates",
  jp: "詰みの形",
  lessons: [
    {
      id: "head-gold",
      title: "Gold on the head",
      jp: "頭金",
      summary: "The mate behind most mates",
      steps: [
        {
          kind: "text",
          sfen: "3k5/3G5/2S6/9/9/9/9/9/4K4 w - 1",
          mated: true,
          text: "You have met 頭金: a gold straight in front of a king on the back rank, with something guarding the gold. Learn to see it from far away, because most attacks end in it.\n\nIt needs three things: the king at the edge, a gold in hand, and a guard for the square in front of the king.",
        },
        {
          kind: "play",
          sfen: "4k4/9/3S5/9/9/9/9/9/4K4 b G 1",
          prompt: "A silver is the guard this time. Mate.",
          turns: [
            {
              goal: { type: "mate" },
              hint: "The silver reaches one square further than you might think: diagonally forward.",
              wrong: { "G*6b": "The silver guards it, but the king slips out on the other side." },
            },
          ],
          done: "The silver on 6三 guards 5二, and the gold does the rest.",
        },
        {
          kind: "choose",
          sfen: "9/4k4/9/4P4/9/9/9/9/4K4 b G 1",
          prompt: "Here the king is one rank up. Is a gold on 5三 mate?",
          choices: [
            { text: "No: the king steps back", right: true, why: "The gold covers nothing behind the king. This mate needs the edge of the board to do half the work." },
            { text: "Yes: the pawn guards the gold", why: "It does, so the king can't take the gold. But it can step back to the first rank." },
          ],
        },
        {
          kind: "play",
          sfen: "9/4k4/9/3PPP3/9/9/9/9/4K4 b 2G 1",
          prompt: "Now you have two golds and three pawns in a row. Drive the king back so that the second gold mates, wherever it goes.",
          matesIn: 3,
          turns: [
            {
              goal: { type: "moves", usis: ["G*5c"] },
              hint: "The check from the last question, with more help behind it.",
              reply: "5b4a",
            },
            { prompt: "The king went to 4一. Finish it.", goal: { type: "mate" }, hint: "Gold on the head." },
          ],
          done: "It could also have gone to 5一 or 6一, and a gold in front of it mates there too. Checking every reply like this is what 読み (yomi, reading) means.",
        },
      ],
      related: [{ label: "Mate problems in one move and up", href: "#/puzzles?tab=tsume" }],
    },
    {
      id: "side-gold",
      title: "Gold at the side and behind",
      jp: "腹金・尻金",
      summary: "The same gold from other directions",
      steps: [
        {
          kind: "text",
          sfen: "9/7Gk/6S2/8P/9/9/9/9/4K4 w - 1",
          mated: true,
          text: "A gold beside the king is 腹金 (haragane, belly gold). It covers the side and what is ahead of it, but not the squares diagonally behind it, so something else has to watch those. Here the pawn on 1四 does.",
        },
        {
          kind: "play",
          sfen: "k8/9/1S7/P8/9/9/9/9/4K4 b G 1",
          prompt: "The king is in the other corner. Mate.",
          turns: [{ goal: { type: "mate" }, hint: "Next to the king or in front of it, but the silver has to guard the square." }],
          done: "Whenever the king is on an edge, look at the squares beside it and in front of it first.",
        },
        {
          kind: "play",
          sfen: "9/8k/6S2/8P/9/9/9/9/4K4 b G 1",
          prompt: "The king has left the back rank. Mate with the belly gold.",
          turns: [{ goal: { type: "mate" }, hint: "The silver guards one square beside the king." }],
          done: "The gold covers 1一 and 2一, the pawn covers 1三.",
        },
        {
          kind: "play",
          sfen: "9/7pk/7N1/7PP/9/9/9/9/4K4 b G 1",
          prompt: "The front is closed off. Come from behind: 尻金 (shirigane).",
          turns: [
            {
              goal: { type: "mate" },
              hint: "The knight guards a square behind the king.",
              wrong: { "G*1c": "Guarded by the pawn, but the king runs back to 2一." },
            },
          ],
          done: "Rare, but easy to miss. A gold attacks straight backwards too.",
        },
      ],
      related: [{ label: "Mate problems in one move and up", href: "#/puzzles?tab=tsume" }],
    },
    {
      id: "rook-mates",
      title: "Mates with the rook",
      jp: "飛・竜の詰み",
      summary: "Cut off a rank, or bring a dragon close",
      steps: [
        {
          kind: "play",
          sfen: "4k4/9/4G4/9/9/9/9/9/K6R1 b - 1",
          prompt: "Your gold already holds the second rank. Mate with the rook.",
          turns: [{ goal: { type: "mate" }, hint: "The king can't go forward. What if it can't stay on the first rank either?" }],
          done: "The gold took the second rank and the rook the first. ☖ had nothing in hand to block with; a piece in hand could have held out a little longer.",
        },
        {
          kind: "play",
          sfen: "4k4/9/4G4/9/9/9/9/9/4K4 b R 1",
          prompt: "The same gold, with the rook in hand. Where do you drop it?",
          turns: [
            {
              goal: { type: "mate" },
              hint: "On the first rank, but not where the king can reach it.",
              wrong: { "R*4a": "Too close: the king takes it.", "R*6a": "Too close: the king takes it." },
            },
          ],
          done: "Rooks work from a distance, so keep them out of the king's reach.",
        },
        {
          kind: "play",
          sfen: "8k/6+R2/9/9/9/9/9/9/4K4 b G 1",
          prompt: "A dragon this close needs only one gold. There is more than one mate; find any of them.",
          turns: [{ goal: { type: "mate" }, hint: "The dragon guards its rank and the squares diagonally next to it." }],
          done: "The dragon both guards the gold and takes away the king's squares. That is why it is worth so much to bring one near the king.",
        },
      ],
      related: [{ label: "Mate problems in one move and up", href: "#/puzzles?tab=tsume" }],
    },
    {
      id: "other-mates",
      title: "Silver, knight and lance",
      jp: "銀・桂・香の詰み",
      summary: "When there is no gold in hand",
      steps: [
        {
          kind: "play",
          sfen: "7nk/9/6S1P/9/9/9/9/9/4K4 b S 1",
          prompt: "A silver in hand. Mate.",
          turns: [{ goal: { type: "mate" }, hint: "The silver doesn't attack sideways, so your pawn has to watch the square it misses." }],
          done: "A silver mates less often than a gold because it leaves both sides open. Here ☖'s own knight and your pawn filled in.",
        },
        {
          kind: "play",
          sfen: "6nkl/7pp/5S3/9/9/9/9/9/4K4 b N 1",
          prompt: "☖'s king is hemmed in by its own pieces. Mate with the knight.",
          turns: [
            {
              goal: { type: "mate" },
              hint: "A knight's check can't be blocked. Pick the side where it can't be taken either.",
              wrong: { "N*1c": "The pawn on 1二 takes it." },
            },
          ],
          done: "A crowded king has nowhere to go, and no piece could reach the knight.",
        },
        {
          kind: "play",
          sfen: "7lk/6G2/9/9/9/6b2/9/9/4K4 b L 1",
          prompt: "Mate with the lance. Think about how far away to drop it.",
          turns: [
            {
              goal: { type: "mate" },
              hint: "Too close and the king takes it. Too far and something gets in between.",
              wrong: { "L*1b": "Too close: nothing guards it, so the king takes it.", "L*1d": "The bishop on 3六 takes it.", "L*1e": "Too far: the bishop slides to 1四 and blocks." },
            },
          ],
          done: "From 1三 it is out of the king's reach, and the bishop has no square to block on.",
        },
      ],
      related: [{ label: "Mate problems in one move and up", href: "#/puzzles?tab=tsume" }],
    },
    {
      id: "mate-in-three",
      title: "Mate in three",
      jp: "三手詰",
      summary: "Check, answer, mate",
      steps: [
        {
          kind: "text",
          sfen: "4k4/9/4P4/9/9/9/9/9/4K4 b G 1",
          text: "Mate problems, 詰将棋 (tsume shōgi), are the classic way to get stronger. The rules are simple: every move of yours gives check, ☖ makes the best defence, and you mate.\n\nA mate in three, 三手詰, is your check, one reply, and your mate. Don't guess the first move. Picture the final position, then look for the check that forces it.",
        },
        {
          kind: "play",
          sfen: "8l/8k/6G2/9/9/9/9/9/4K4 b 2G 1",
          prompt: "Mate in three.",
          matesIn: 3,
          turns: [
            { goal: { type: "moves", usis: ["G*2c"] }, hint: "Where would the king have to stand for a gold on its head?", reply: "1b2a" },
            { prompt: "Its only move. Now mate.", goal: { type: "mate" }, hint: "Any gold in front of the king, as long as something guards it." },
          ],
          done: "The first gold drove the king to the back rank, where 頭金 was waiting.",
        },
        {
          kind: "play",
          sfen: "7nk/9/6G2/9/9/9/9/9/4K4 b 2S 1",
          prompt: "Mate in three with two silvers.",
          matesIn: 3,
          turns: [
            { goal: { type: "moves", usis: ["S*2b"] }, hint: "The gold on 3三 guards one square next to the king.", reply: "1a1b" },
            { prompt: "It stepped out past the silver. Mate.", goal: { type: "mate" }, hint: "Attack diagonally from below." },
          ],
          done: "The two silvers and the gold cover everything around 1二.",
        },
        {
          kind: "play",
          sfen: "7k1/5s3/6G2/9/9/9/9/9/4K4 b SN 1",
          prompt: "Mate in three with a silver and a knight.",
          matesIn: 3,
          turns: [
            { goal: { type: "moves", usis: ["S*2b"] }, hint: "Start with the silver and keep the knight for the end.", reply: "2a1b" },
            { prompt: "Now mate.", goal: { type: "mate" }, hint: "The knight attacks from two ranks away, where nothing can touch it." },
          ],
          done: "Saving the right piece for the last move is half of solving mate problems.",
        },
        {
          kind: "play",
          sfen: "7kl/6g2/6pN+B/9/9/9/9/9/4K4 b S 1",
          prompt: "Mate in three. This one starts with a sacrifice.",
          matesIn: 3,
          turns: [
            { goal: { type: "moves", usis: ["2c1a+"] }, hint: "Give up the knight to pull the king into the corner.", reply: "2a1a" },
            { prompt: "The horse is waiting. Mate.", goal: { type: "mate" }, hint: "The horse on 1三 guards the square in front of the king." },
          ],
          done: "Giving up a piece to move the king where you want it is called 捨て駒 (sutegoma). When the king is mated, material no longer counts.",
        },
      ],
      related: [{ label: "Mate problems in three moves and up", href: "#/puzzles?tab=tsume" }],
    },
  ],
};
