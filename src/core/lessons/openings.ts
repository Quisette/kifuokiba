// Chapter 6: getting a game started, and reading other people's.
import type { Chapter } from "../lesson.js";

const START = "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1";

export const openings: Chapter = {
  title: "First openings",
  jp: "戦法",
  lessons: [
    {
      id: "principles",
      title: "What to do first",
      jp: "序盤の考え方",
      summary: "Open a line, mind the bishop, move the king",
      steps: [
        {
          kind: "text",
          sfen: START,
          text: "You don't need to memorise openings to start playing. A plan is enough: open lines for the rook or bishop, move the king out of the middle, bring a silver up to help the rook, and only then attack.\n\nAn attack by the rook alone rarely works. Rook, silver and a pawn in hand together often do.",
        },
        {
          kind: "play",
          sfen: START,
          prompt: "Play a first move that helps your rook or your bishop.",
          turns: [
            {
              goal: { type: "moves", usis: ["7g7f", "2g2f"] },
              hint: "Which pawn stands in the bishop's way? Which one stands in front of the rook?",
              wrong: { "9g9f": "It opens a diagonal for the bishop, but only to the edge of the board.", "5i4h": "Moving the king is part of the plan, but the lines come first." },
            },
          ],
          done: "☗7六歩 opens the bishop's diagonal and ☗2六歩 starts the rook's pawn. Most games start with one of the two.",
        },
        {
          kind: "choose",
          sfen: "lnsgkgsnl/1r5b1/pppppp1pp/6p2/9/2P6/PP1PPPPPP/1B5R1/LNSGKGSNL b - 1",
          prompt: "Both diagonals are open, so the bishops face each other. Which of these moves loses yours for nothing?",
          choices: [
            { usi: "7i6h", right: true, why: "The silver was the only piece guarding the bishop." },
            { usi: "2g2f", why: "Fine. If ☖ takes the bishop, the silver on 7九 takes back." },
            { usi: "6g6f", why: "Fine: it even closes the diagonal." },
          ],
        },
        {
          kind: "play",
          sfen: "lnsgkgsnl/1r5b1/pppppp1pp/6p2/9/2P6/PP1PPPPPP/1B1S3R1/LN1GKGSNL w - 1",
          prompt: "See it from the other side. You are ☖ now, and ☗ has just moved the silver away. Punish it.",
          turns: [{ goal: { type: "capture", square: "8h" }, hint: "Look down the long diagonal.", free: true }],
          done: "A whole bishop, and nothing can take back. Before every move, ask what your piece was guarding.",
        },
        {
          kind: "text",
          sfen: START,
          text: "Two more habits.\n\nDon't fight with the king still on its starting square. That is called 居玉 (igyoku), and there is a proverb against it.\n\nAnd after each of the opponent's moves, ask what it threatens before you go on with your own plan.",
        },
      ],
      related: [{ label: "Your own openings, once you have games in the library", href: "#/explorer" }],
    },
    {
      id: "opening-map",
      title: "A map of the openings",
      jp: "居飛車と振り飛車",
      summary: "What the names mean, and which to try first",
      steps: [
        {
          kind: "text",
          sfen: "lnsgkgsnl/5r1b1/ppppp2pp/5pp2/9/2P4P1/PP1PPPP1P/1B3S1R1/LNSGKG1NL b - 1",
          text: "Openings, 戦法 (senpō), fall into two families by what the rook does. If it stays on its own side, that is 居飛車 (ibisha, static rook). If it swings across, that is 振り飛車 (furibisha, ranging rook).\n\nIn this position ☗ is static and ☖ has swung to the fourth file.",
        },
        {
          kind: "text",
          sfen: "lnsgkgsnl/1r5b1/pppppp1pp/6p2/9/4P4/PPPP1PPPP/1B2R4/LNSGKGSNL w - 1",
          text: "Ranging rook openings are named after the file the rook lands on, counted from that player's own left edge.\n\n中飛車 (nakabisha): the centre, as here. 四間飛車 (shikenbisha): the fourth file. 三間飛車 (sankenbisha): the third. 向かい飛車 (mukaibisha): the second, facing the other rook.",
        },
        {
          kind: "choose",
          sfen: "lnsgkgsnl/1r5b1/p1pppp1pp/1p4p2/9/2PP5/PP2PPPPP/1B1R5/LNSGKGSNL w - 1",
          prompt: "Which opening is ☗ playing?",
          choices: [
            { text: "四間飛車, fourth-file rook", right: true, why: "Count from ☗'s left: ninth, eighth, seventh, sixth. The rook is on the fourth of them." },
            { text: "三間飛車, third-file rook", why: "That would be one square further left, on 7八." },
            { text: "中飛車, central rook", why: "That would be on 5八, in the middle." },
          ],
        },
        {
          kind: "play",
          sfen: "lnsgkgsnl/1r5b1/p1pppp1pp/1p4p2/9/2PP5/PP2PPPPP/1B5R1/LNSGKGSNL b - 1",
          prompt: "Make this a third-file rook, 三間飛車.",
          turns: [{ goal: { type: "moves", usis: ["2h7h"] }, hint: "Third from your left edge: 9, 8, 7.", wrong: { "2h3h": "Third from the right. The count starts at your left edge." } }],
          done: "The rook goes to the left, and the king will castle on the right.",
        },
        {
          kind: "text",
          sfen: "lnsgkgsnl/1r5b1/p1ppppppp/9/1p5P1/9/PPPPPPP1P/1B5R1/LNSGKGSNL b - 1",
          text: "When both sides stay static, the names describe the shape. 相掛かり (aigakari): both push their rook pawns, as here. 矢倉 (yagura): both build that castle. 角換わり (kakugawari): the bishops are traded early.\n\nPick one opening and stay with it for a while. The next three lessons are three good first choices: climbing silver, fourth-file rook and central rook.",
        },
      ],
      reading: [
        { label: "将棋大図書館: 居飛車の戦法、指し方、定跡まとめ (static rook openings, in Japanese)", href: "https://www.shogilounge.com/entry/2017/12/06/131112" },
        { label: "将棋大図書館: 振り飛車の戦法、指し方、定跡まとめ (ranging rook openings, in Japanese)", href: "https://www.shogilounge.com/entry/2017/12/04/144326" },
      ],
    },
    {
      id: "climbing-silver",
      title: "Climbing silver",
      jp: "棒銀",
      summary: "Rook, silver and pawn, straight ahead",
      steps: [
        {
          kind: "text",
          sfen: "lnsgk1snl/1r4gb1/p1pppp1pp/6p2/1p7/9/PPPPPPP1P/1BG4R1/LNS1KGSNL b P 1",
          text: "棒銀 (bōgin) is the best first attack to learn: the silver climbs the rook's file like a stick being pushed, and breaks through on 2三 together with the rook.\n\n☗ has already traded the pawns on the second file. The rook has an open line, and there is a pawn in hand for later.",
        },
        {
          kind: "play",
          sfen: "lnsgk1snl/1r4gb1/p1pppp1pp/6p2/1p7/9/PPPPPPP1P/1BG4R1/LNS1KGSNL b P 1",
          prompt: "Take the right silver on its climb. First 3八.",
          turns: [
            { goal: { type: "moves", usis: ["3i3h"] }, hint: "Straight up from 3九.", reply: "7a6b" },
            { prompt: "Into the rook's file: 2七.", goal: { type: "moves", usis: ["3h2g"] }, hint: "Diagonally up to the right.", reply: "5a4a" },
            { prompt: "Up to 2六.", goal: { type: "moves", usis: ["2g2f"] }, hint: "Straight ahead.", wrong: { "2g3f": "Also a good square for a silver, but this plan goes straight up the file." }, reply: "6a5b" },
            { prompt: "And 2五.", goal: { type: "moves", usis: ["2f2e"] }, hint: "Straight ahead." },
          ],
          done: "The silver is in position with the rook behind it. ☖ has been slow here, so that you see the plan. A good opponent stops the silver earlier, for example with a pawn on 1四 or a silver on 3三.",
        },
        {
          kind: "play",
          sfen: "ln3ksnl/1r1sg1gb1/p1pppp1pp/6p2/1p5S1/9/PPPPPPP1P/1BG4R1/LNS1KG1NL b P 1",
          prompt: "Count on 2三: only the gold on 3二 guards it. Open the file with your pawn.",
          turns: [
            { goal: { type: "moves", usis: ["P*2d"] }, hint: "Offer it to the pawn on 2三.", reply: "2c2d", attacks: ["2c"] },
            { prompt: "Take back with the silver.", goal: { type: "moves", usis: ["2e2d"] }, hint: "The silver goes in first, the rook stays behind it.", reply: "P*2c" },
            {
              prompt: "☖ plugs the hole. Two attackers, one defender: go in.",
              goal: { type: "moves", usis: ["2d2c+", "2d2c"] },
              hint: "The cheaper piece first.",
              reply: "3b2c",
            },
            { prompt: "The gold took your silver. Finish with the rook.", goal: { type: "moves", usis: ["2h2c+", "2h2c"] }, hint: "The file is open all the way.", attacks: ["2b"], free: true },
          ],
          done: "You gave a silver for a gold and a pawn, and your rook has broken into the camp and attacks the bishop. This is the counting lesson at work.",
        },
      ],
      related: [{ label: "Opening lines to browse and drill (定跡)", href: "#/joseki" }, { label: "Try it from the start against the engine", href: "#/practice?sfen=lnsgkgsnl%2F1r5b1%2Fppppppppp%2F9%2F9%2F9%2FPPPPPPPPP%2F1B5R1%2FLNSGKGSNL%20b%20-%201&back=learn" }],
      reading: [{ label: "将棋大図書館: 相掛かり棒銀の定跡 (climbing silver from the double wing, in Japanese)", href: "https://www.shogilounge.com/entry/2018/01/19/164024" }],
    },
    {
      id: "fourth-file-rook",
      title: "Fourth-file rook",
      jp: "四間飛車",
      summary: "Let them come, behind a Mino castle",
      steps: [
        {
          kind: "text",
          sfen: START,
          text: "四間飛車 (shikenbisha) is the other kind of game: the rook swings to the left, the king castles on the right, and you wait for the opponent to attack and hit back.\n\nIt suits beginners because you can set it up in much the same way against almost anything.",
        },
        {
          kind: "play",
          sfen: START,
          prompt: "Start with the bishop's pawn, ☗7六歩.",
          turns: [
            { goal: { type: "moves", usis: ["7g7f"] }, hint: "The pawn on 7七.", notation: "☗７六歩", reply: "3c3d" },
            {
              prompt: "The bishops face each other. Close the diagonal, so they aren't traded: push the pawn on 6七.",
              goal: { type: "moves", usis: ["6g6f"] },
              hint: "To 6六.",
              reply: "8c8d",
            },
            { prompt: "Swing the rook to 6八, behind that pawn.", goal: { type: "moves", usis: ["2h6h"] }, hint: "Four squares to the left.", reply: "8d8e" },
            {
              prompt: "☖ wants to open the eighth file with a pawn to 8六. Bring the bishop to 7七, where it guards that square.",
              goal: { type: "moves", usis: ["8h7g"] },
              hint: "Diagonally up to the right.",
              reply: "7a6b",
            },
            { prompt: "The silver comes up to 7八, so that the bishop has a guard behind it.", goal: { type: "moves", usis: ["7i7h"] }, hint: "Straight up from 7九.", reply: "5a4b" },
            { prompt: "Now the king starts its walk to the right.", goal: { type: "moves", usis: ["5i4h"] }, hint: "To 4八, the first step to Mino." },
          ],
          done: "From here you build the Mino castle as in its lesson. Later the pawn on 6六 can advance: that opens the bishop's diagonal, with the rook pushing from behind.",
        },
      ],
      related: [{ label: "Opening lines to browse and drill (定跡)", href: "#/joseki" }, { label: "Try it from the start against the engine", href: "#/practice?sfen=lnsgkgsnl%2F1r5b1%2Fppppppppp%2F9%2F9%2F9%2FPPPPPPPPP%2F1B5R1%2FLNSGKGSNL%20b%20-%201&back=learn" }],
      reading: [
        { label: "将棋大図書館: ノーマル四間飛車の定跡まとめ (fourth-file rook overview, in Japanese)", href: "https://www.shogilounge.com/entry/2017/12/26/164639" },
        { label: "将棋大図書館: 四間飛車対棒銀の定跡 (against climbing silver, in Japanese)", href: "https://www.shogilounge.com/entry/2018/01/01/145444" },
      ],
    },
    {
      id: "central-rook",
      title: "Central rook",
      jp: "中飛車",
      summary: "Everything aimed at the middle",
      steps: [
        {
          kind: "text",
          sfen: "lnsgkgsnl/1r5b1/p1ppppppp/1p7/9/4P4/PPPP1PPPP/1B5R1/LNSGKGSNL b - 1",
          text: "中飛車 (nakabisha) puts the rook on the centre file, right in front of the enemy king. The plan is easy to remember: rook, silver and bishop all look at 5五, and then the centre pawn goes forward.",
        },
        {
          kind: "play",
          sfen: "lnsgkgsnl/1r5b1/p1ppppppp/1p7/9/4P4/PPPP1PPPP/1B5R1/LNSGKGSNL b - 1",
          prompt: "The centre pawn is already on 5六. Put the rook behind it.",
          turns: [
            { goal: { type: "moves", usis: ["2h5h"] }, hint: "To 5八.", reply: "8d8e" },
            { prompt: "Open the bishop's diagonal.", goal: { type: "moves", usis: ["7g7f"] }, hint: "The pawn on 7七.", reply: "7a6b" },
            { prompt: "☖'s pawn is on 8五. Guard 8六 with the bishop, as in the fourth-file rook.", goal: { type: "moves", usis: ["8h7g"] }, hint: "To 7七.", reply: "5a4b" },
            { prompt: "Take the king away from the centre, to 4八.", goal: { type: "moves", usis: ["5i4h"] }, hint: "Away from the fifth file, where the fight will be.", reply: "4b3b" },
            { prompt: "Bring the left silver: 6八.", goal: { type: "moves", usis: ["7i6h"] }, hint: "Diagonally up to the right.", reply: "5c5d" },
            { prompt: "On to 5七.", goal: { type: "moves", usis: ["6h5g"] }, hint: "Diagonally again.", reply: "6a5b" },
            { prompt: "And 4六, next to your centre pawn.", goal: { type: "moves", usis: ["5g4f"] }, hint: "One more diagonal step." },
          ],
          done: "All of your attackers now look at the centre.",
        },
        {
          kind: "choose",
          sfen: "ln3gsnl/1r1sg1kb1/2pp1pppp/p3p4/1p7/2P1PS3/PPBP1PPPP/4RK3/LN1G1GSNL b - 1",
          prompt: "Count who can go to 5五.",
          counts: { square: "5e", black: 3, white: 1 },
          choices: [
            { text: "Three of yours, one of theirs", right: true, why: "Pawn, silver and bishop against the pawn on 5四. And your rook stands behind the pawn." },
            { text: "Two of yours, one of theirs", why: "Look down the bishop's diagonal too: 7七, 6六, 5五." },
            { text: "Three of yours, two of theirs", why: "☖'s bishop is shut in behind its own pawn on 3三." },
          ],
        },
        {
          kind: "play",
          sfen: "ln3gsnl/1r1sg1kb1/2pp1pppp/p3p4/1p7/2P1PS3/PPBP1PPPP/4RK3/LN1G1GSNL b - 1",
          prompt: "Then go. Open the centre.",
          turns: [
            { goal: { type: "moves", usis: ["5f5e"] }, hint: "The cheapest piece first.", reply: "5d5e", attacks: ["5d"] },
            { prompt: "Take back with the silver.", goal: { type: "moves", usis: ["4f5e"] }, hint: "Diagonally forward.", free: true },
          ],
          done: "The file is open for the rook, the silver is in the centre and you have a pawn in hand. ☖ will defend 5三 now, and you bring more pieces: the counting goes on.",
        },
      ],
      reading: [{ label: "将棋大図書館: 原始中飛車の定跡 (a simple central rook attack, in Japanese)", href: "https://www.shogilounge.com/entry/2019/03/02/163506" }],
    },
    {
      id: "notation",
      title: "Reading game records",
      jp: "棋譜の読み方",
      summary: "同, 打, 右, 左, 成 and the rest",
      steps: [
        {
          kind: "text",
          sfen: START,
          arrows: ["7g7f"],
          text: "A game record is a 棋譜 (kifu). Each move is written as side, square, piece: ☗7六歩 is \"sente, to 7六, a pawn\". Only the square it goes to is given. Where it came from is clear from the board.\n\nSome books write ▲ and △ for ☗ and ☖.",
        },
        {
          kind: "play",
          sfen: "lnsgkgsnl/1r5b1/pppppp1pp/6p2/9/2P6/PP1PPPPPP/1B5R1/LNSGKGSNL b - 1",
          prompt: "成 (nari) at the end means the piece promotes. Play ☗2二角成.",
          turns: [{ goal: { type: "moves", usis: ["8h2b+"] }, hint: "The bishop, 角, goes to 2二 and turns over.", notation: "☗２二角成", wrong: { "8h2b": "That is ☗2二角不成: it could have promoted and didn't. 不成 (narazu) is written when a piece declines." } }],
          done: "If it could promote but doesn't, 不成 (narazu) is written instead.",
        },
        {
          kind: "play",
          sfen: START,
          prompt: "When two of the same piece could go to a square, a character says which: 右 the right one, 左 the left one. Play ☗5八金右.",
          turns: [{ goal: { type: "moves", usis: ["4i5h"] }, hint: "Both golds can reach 5八. Take the right one.", notation: "☗５八金右", wrong: { "6i5h": "That is ☗5八金左, the left gold." } }],
          done: "In the same way 上 means it moved up, 引 it moved back, 寄 it moved sideways, and 直 it moved straight up.",
        },
        {
          kind: "choose",
          sfen: "4k4/9/9/9/9/9/9/3G5/4K4 b G 1",
          prompt: "打 (utsu) marks a drop. It is only written when it is needed. Here ☗ has a gold on 6八 and one in hand. Which move is ☗5八金打?",
          choices: [
            { text: "Dropping the gold on 5八", usi: "G*5h", right: true, why: "The gold on 6八 could also go to 5八, so 打 says that this one came from the hand." },
            { text: "Moving the gold from 6八 to 5八", usi: "6h5h", why: "That is plain ☗5八金." },
          ],
        },
        {
          kind: "play",
          sfen: "lnsgk1snl/1r4gb1/p1ppppppp/9/1p5P1/9/PPPPPPP1P/1BG4R1/LNS1KGSNL b - 1",
          prompt: "同 (dō) means \"on the same square\": a capture where the last move landed. Follow ☗2四歩 △同歩 ☗同飛. You play ☗'s moves.",
          turns: [
            { goal: { type: "moves", usis: ["2e2d"] }, hint: "The pawn on 2五 goes to 2四.", notation: "☗２四歩", reply: "2c2d" },
            { prompt: "△同歩: the pawn took on 2四. Now ☗同飛.", goal: { type: "moves", usis: ["2h2d"] }, hint: "飛 is the rook." },
          ],
          done: "You can read a kifu now. Play through games by strong players, and guess each move before you look.",
        },
        {
          kind: "text",
          sfen: START,
          text: "That is the whole beginner course. The best way to go on is short and regular: a few mate problems a day, one game, and a look at where that game turned.\n\nThis app is made for the last part. Import your games and it finds your mistakes and asks you about them again later.",
        },
      ],
      related: [
        { label: "Import your games", href: "#/library" },
        { label: "Mate problems", href: "#/puzzles?tab=tsume" },
        { label: "Try out moves on the study board", href: "#/board" },
      ],
      reading: [{ label: "将棋大図書館: 書評「初段になるための将棋勉強法」 (review of a book on how to study, in Japanese)", href: "https://www.shogilounge.com/entry/2018/02/07/162528" }],
    },
  ],
};
