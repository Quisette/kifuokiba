// Chapter 7: weighing up a position. Rules of thumb in the text; the questions
// only ask what can be counted or proved on the board.
import type { Chapter } from "../lesson.js";

export const judging: Chapter = {
  title: "Judging a position",
  jp: "形勢判断",
  lessons: [
    {
      id: "material",
      title: "Counting material",
      jp: "駒の損得",
      summary: "What has been traded, and who came out ahead",
      steps: [
        {
          kind: "text",
          sfen: "lnsgk1snl/6gb1/p1pppp2p/6R2/9/1rP6/P2PPPP1P/1BG6/LNS1KGSNL w 3P2p 1",
          text: "How do you tell who is doing better? Many players run through four questions. Who has won material, 駒の損得? Whose pieces do more, 駒の効率? Whose king is safer, 玉の安全度? And whose move is it, 手番?\n\nThis is a rule of thumb, not a formula. Roughly, material counts for most early in a game, and king safety and the move count for most near the end.",
        },
        {
          kind: "choose",
          sfen: "lnsgk1snl/6gb1/p1pppp2p/6R2/9/1rP6/P2PPPP1P/1BG6/LNS1KGSNL w 3P2p 1",
          prompt: "Start with material. Everything captured is still there, in someone's hand. Who is ahead?",
          gained: { P: 1 },
          choices: [
            { text: "☗, by one pawn", right: true, why: "☗ has taken three pawns and ☖ two. Nothing else has been traded, so ☗ is one pawn up." },
            { text: "☗, by three pawns", why: "☗ does hold three, but ☖ holds two of ☗'s. Compare both hands." },
            { text: "Nobody", why: "Count the pawns in each hand again: they aren't the same." },
          ],
        },
        {
          kind: "choose",
          sfen: "lnsgkg2l/1r5b1/p1pppp1pp/6p2/1p7/2P4P1/PP1PPPP1P/7R1/LNSGKGSNL b SNb 1",
          prompt: "Another game. What has ☗ given, and what did ☗ get for it?",
          gained: { S: 1, N: 1, B: -1 },
          choices: [
            { text: "Gave a bishop, got a silver and a knight", right: true, why: "The bishop is in ☖'s hand, the silver and the knight in yours. Two pieces for one is a trade players look at carefully: the bishop is the stronger piece, but you have more pieces to work with." },
            { text: "Gave a silver and a knight, got a bishop", why: "The other way round. Pieces in your hand are the ones you won." },
            { text: "Gave a bishop, got nothing", why: "Look at your own hand too." },
          ],
        },
        {
          kind: "play",
          sfen: "4k4/2p6/2g3s2/9/4B4/9/9/9/4K4 b - 1",
          prompt: "Your bishop can take the gold or the silver. Take the one that costs you nothing.",
          turns: [
            {
              goal: { type: "moves", usis: ["5e3c+", "5e3c"] },
              hint: "Before you take a piece, see what can take back.",
              wrong: {
                "5e7c+": "The pawn on 7二 takes back. A bishop for a gold is usually a bad trade.",
                "5e7c": "The pawn on 7二 takes back. A bishop for a gold is usually a bad trade.",
              },
              free: true,
            },
          ],
          done: "A whole silver for nothing. The gold is usually worth a little more, but it was guarded. What you win is the piece you take less the piece you lose.",
        },
      ],
      reading: [{ label: "将棋・序盤のStrategy: a columnist's own way of judging positions (in Japanese)", href: "https://ameblo.jp/shogi-strategy/entry-10744478785.html" }],
    },
    {
      id: "activity",
      title: "Pieces that work",
      jp: "駒の効率",
      summary: "The same pieces can do a lot or nothing",
      steps: [
        {
          kind: "choose",
          sfen: "lnsgkgsnl/1r5b1/pppppp1pp/6p2/9/7P1/PPPPPPP1P/1B5R1/LNSGKGSNL b - 1",
          prompt: "Material is even. Compare the two bishops: how many squares can each move to?",
          mobility: { "8h": 0, "2b": 5 },
          choices: [
            { text: "Yours none, ☖'s five", right: true, why: "Your bishop is shut in by its own pawns. ☖'s looks down the long diagonal as far as your pawn on 7七." },
            { text: "The same", why: "They stand on matching squares, but look at the pawns in front of them." },
            { text: "Yours five, ☖'s none", why: "The other way round. ☖ has moved the pawn on the third file, and you haven't opened a diagonal." },
          ],
        },
        {
          kind: "play",
          sfen: "lnsgkgsnl/1r5b1/pppppp1pp/6p2/9/7P1/PPPPPPP1P/1B5R1/LNSGKGSNL b - 1",
          prompt: "Put your bishop to work: open the long diagonal.",
          turns: [{ goal: { type: "moves", usis: ["7g7f"] }, hint: "The pawn diagonally in front of the bishop, towards the middle.", wrong: { "9g9f": "That opens the short side: the bishop gets one square, on the edge." } }],
          done: "One pawn move, and the bishop reaches across the board. Moves that wake a sleeping piece are often good ones.",
        },
        {
          kind: "text",
          sfen: "4kg3/3s5/4p4/g2S5/5N3/9/9/9/4K4 b - 1",
          arrows: ["6d5c+", "4e5c+"],
          text: "A piece can also be left behind by the game. ☖'s gold on 9四 is far from its king and from the fight. Players call it 遊び駒 (asobigoma), an idle piece.\n\nYour silver and knight both aim at 5三. On paper ☖ has three generals to answer them.",
        },
        {
          kind: "choose",
          sfen: "4kg3/3s5/4p4/g2S5/5N3/9/9/9/4K4 b - 1",
          prompt: "How many of ☖'s pieces really guard the pawn on 5三?",
          counts: { square: "5c", black: 2, white: 1 },
          choices: [
            { text: "One", right: true, why: "Only the silver on 6二. The gold on 4一 is two ranks away, and the one on 9四 may as well not be there. Two attackers against one." },
            { text: "Two", why: "The gold on 4一 reaches 4二 and 5二, not 5三." },
            { text: "Three", why: "Check each one: can it move to 5三 right now?" },
          ],
        },
        {
          kind: "play",
          sfen: "4kg3/3s5/4p4/g2S5/5N3/9/9/9/4K4 b - 1",
          prompt: "So go in, with the cheaper piece first, and promote it.",
          turns: [
            {
              goal: { type: "moves", usis: ["4e5c+"] },
              hint: "The first piece will be taken. The knight is the cheaper one.",
              wrong: { "6d5c+": "It gets in, but you give up the silver first. The knight costs less.", "4e5c": "The right piece, but turn it over: a promoted knight moves like a gold." },
              reply: "6b5c",
            },
            { prompt: "Take back.", goal: { type: "capture", square: "5c" }, hint: "The silver was waiting for this.", free: true },
          ],
          done: "A knight for a pawn and a silver, while the gold on 9四 watched. When you count an attack, count only the pieces that can join in.",
        },
      ],
    },
    {
      id: "safety",
      title: "Safety and the move",
      jp: "玉の安全度・手番",
      summary: "Near the end, one move decides",
      steps: [
        {
          kind: "choose",
          sfen: "4k4/9/4P4/9/9/9/4p4/9/4K4 b Gg 1",
          prompt: "Both sides have a pawn in front of the enemy king and a gold in hand. Whose king could be mated with the very next drop, if the attacker had the move?",
          mateNext: { black: true, white: true },
          choices: [
            { text: "Both", right: true, why: "It is the same position from either side: a gold on the king's head, held up by the pawn." },
            { text: "Only ☖'s", why: "That one can. Now turn the board round in your mind and look at your own king." },
            { text: "Neither", why: "Remember the gold on the head, from the mates chapter." },
          ],
        },
        {
          kind: "play",
          sfen: "4k4/9/4P4/9/9/9/4p4/9/4K4 b Gg 1",
          prompt: "Material, pieces and kings are all equal. But it is your move.",
          turns: [{ goal: { type: "mate" }, hint: "Gold on the head." }],
          done: "The only difference was 手番 (teban), the move, and it was the whole game. That is why players ask, near the end, how many moves each king is from mate.",
        },
        {
          kind: "play",
          sfen: "4k4/7r1/9/9/9/9/4p4/1B7/4K4 b g 1",
          prompt: "Your bishop could take a rook. But first look at your own king, and play a move after which ☖ has no mate in one.",
          turns: [
            {
              goal: { type: "defend" },
              hint: "The threat is a gold on 5八. Move the king away from it, or guard that square.",
              wrong: { "8h2b+": "A rook up, and mated: ☖ drops the gold on 5八.", "8h2b": "A rook up, and mated: ☖ drops the gold on 5八." },
            },
          ],
          done: "No mate next move, and the rook may still be there later. Early on, a free rook is hard to refuse; here it cost the game.",
        },
        {
          kind: "text",
          sfen: "4k4/9/4P4/9/9/9/4p4/9/4K4 b Gg 1",
          text: "There are two ways to look for a move. You can read forwards from the position: I go there, they go there. Or start from what you want, such as a gold on 5二, and work back to what has to happen first.\n\nWhen you go through your own games, try the four questions before you ask the engine, and see where you disagree.",
        },
      ],
      related: [
        { label: "Judge positions from your own analysed games", href: "#/judge" },
        { label: "Go through one of your games", href: "#/library" },
        { label: "Practise mates", href: "#/puzzles?tab=tsume" },
      ],
      reading: [
        { label: "将棋・序盤のStrategy: reading forwards and backwards, part 1 (in Japanese)", href: "https://ameblo.jp/shogi-strategy/entry-10718234800.html" },
        { label: "将棋・序盤のStrategy: reading forwards and backwards, part 2 (in Japanese)", href: "https://ameblo.jp/shogi-strategy/entry-10718281743.html" },
        { label: "将棋・序盤のStrategy: index of columns (in Japanese)", href: "https://ameblo.jp/shogi-strategy/entry-10744486999.html" },
      ],
    },
  ],
};
