# 棋譜帖 Kifu Study

A local desktop app for studying your own shogi games: import kifu, let a USI engine find your mistakes, drill them as cards, and keep study notes with live boards.

Everything stays on your machine, in one SQLite file.

## What it does

- **Languages.** Japanese by default, with Traditional Chinese (中文) and English a click away, on every page.
- **Today.** Opens on a position to solve: your next due card on a live board, and playing a move answers it. Beside it are the day's to-do list (due cards, losses not looked back at, mates you missed, weak opening positions), your last twenty results as ○ and ●, and what stands out in your stats. Below are recent games with their eval curves.
- **Learn (入門).** A course for people new to shogi, in chapters: how the pieces move, the rules, basic mates, tactics, castles and first openings, how to read a game record, how to weigh up a position, and how to take castles apart. Each lesson alternates a few lines of text with something to do on the board. A wrong move gets the reason, there are hints, and every move that does the job counts. Your place in each lesson is kept, and it is part of the backup. A right answer moves on by itself, with no button to press.
- **Opening lines (定跡).** 204 openings with their variations, to browse on the study board or drill from memory: Yagura, bishop exchange, side pawn, double wing attack, every ranging rook, Anaguma and the Fujii system, double ranging rook, unusual first moves, handicap games and lines from Edo-period books. Some also have lines from positions later in the game. The moves were read from [将棋大図書館](https://www.shogilounge.com/) and [将棋・序盤のStrategy](https://ameblo.jp/shogi-strategy/), and each opening links to its pages. The reasons for the moves are shown on the study board and after each answer in a drill; they are in Traditional Chinese, written for this app with those pages as reference. No engine has checked the lines.
- **Library.** Import KIF, KIFU, KI2, CSA, JKF, SFEN or USI by drag-drop, file picker or paste; Ctrl/⌘+V on any page imports a copied kifu and opens it. Several games pasted at once, or in one file (KIF/KI2 one after another, CSA separated by `/`, one SFEN/USI per line), are imported one by one. Shift_JIS and UTF-8 are detected automatically, and duplicates are skipped.
  - **Lishogi:** set your username in Settings and press "Fetch from Lishogi". Later fetches only ask for new games.
  - **Watched folders:** kifu saved by ShogiGUI, Kifu for Windows or a Wars downloader into a watched folder are imported while the app runs.
  - Each game gets its 戦型, the castles on both sides over time, and its tactics (149 rules converted from HiraganaSuisho and sylwi-kifu-vue).
  - **Strategy tags** (optional): with [bioshogi](https://github.com/akicho8/bioshogi) installed, every game is also tagged with its 戦法, 囲い and 手筋 (over 500 kinds, such as 腰掛け銀, 金冠, たたきの歩 or 王手飛車), each with the move it first appeared on. Filter and search by them, jump to them from the game view, and see your score with and against each in Stats. See [bioshogi](#bioshogi).
  - Filter by side, result, opening, castle, opponent, tag, source or date, and save a filter as a collection. "Export shown" downloads the filtered games as KIF files in a zip.
- **Analysis.** A background queue runs your USI engine (YaneuraOu, 水匠 etc.) over every position. Evaluations are cached per position.
  - Moves are graded 緩手 / 疑問手 / 悪手 / 大悪手 with ShogiHome's win-rate thresholds, plus missed mates and missed wins.
  - Each flagged move is then checked again with a longer search (4× by default), so a short search's horizon doesn't produce false mistakes. Unreviewed cards for moves that no longer count are removed.
  - **Second opinion.** Set a second engine in Settings (or the same one with other options) and "Compare" in the game view lists the moves the two grade differently or where they disagree on the winning chances by 15 points or more, with the agreement rate. Its evals are cached too.
  - Each game gets accuracy, a turning point, and an eval graph with a think-time strip underneath. Missed mates and thrown-away wins are marked separately.
- **Game view.** ShogiHome's board, keyboard navigation (← → Home End, `[` `]` to jump between mistakes, `f` to flip), and engine candidate moves that deepen live until you stop them.
  - "Diagram" downloads the current position as an SVG image.
  - Variations stored in the file (変化) are marked in the move list; clicking one plays it out on the board with its comment and the engine's view.
  - Mark moves yourself with !!, !, !?, ?!, ? or ??. They show in the move list, survive backups and restores, and a move you mark ? or ?? goes into the review note even if the engine missed it.
  - Every 悪手 or worse is also checked for a **missed threat**: if the opponent was already threatening a move and the engine's best reply to yours is exactly that move, the move gets a 狙 tag, its card says which threat you ignored, and Stats counts how often it happens.
  - "狙い Threat?" shows what the opponent would play if it were their move (the null-move threat), and whether that is 詰めろ, with the move as an arrow. The study board has it too.
  - You can try your own move and get an engine verdict, edit comments, search for the same position across games, and export KIF/CSA with the evals written as ShogiHome-style comments.
- **Study board (検討盤).** A free board for any position: the initial position, a pasted SFEN, USI or kifu, or a game's line ("Study board" in the game view). Play both sides and the engine thinks about each position live, up to a time you pick, showing its top three lines and depth with arrows on the board; click a line to play it. Playing a different move starts a variation (変) instead of overwriting the line; any line can be made the main line or deleted. Variations stored in a kifu come along, and a board opened from a game can save its variations back into that game. Everything stays in the URL, so a bookmark or a link reopens it. Each move can carry a comment. "Save study" gives the board a title and its own address (`#/board/<id>`); after that it saves as you go, saved studies are listed under the board, and `:::shogi-study{id=…}` embeds one in a notebook page with its variations and comments. Comments go out with KIF and into a game (never over the game's own). "Edit position" sets up any position by hand (from even, tsume or handicap templates, dragging pieces between board and stands) and checks it for two kings, 二歩, stuck pieces and the like. From there you can save the lines as a game (KIF with 変化), add the position to a notebook, play it out, download a diagram or copy the position.
- **Study drill.** "Drill this study" asks every position in a saved study where your side is to move: play the study's move (variations you wrote count too). Each position is scheduled with SM-2, a miss comes back before the session ends, and Today lists the study with the most positions due.
- **Mistake cards.** Your 悪手 and worse become cards automatically. You can also make one from any position.
  - In review you play your answer on the board. The best move, or any move the engine says is within the tolerance, counts as correct. You can replay the engine line.
  - Scheduling is SM-2, or FSRS v4.5 if you pick it in Settings. A card missed four times becomes a leech, and the review screen then asks you to write down the idea or study the game.
  - Decks: besides the built-in ones (by phase, missed mates, leeches…), build your own from the opening, opponent, tag, kind of move and side, and save it. Today suggests the saved deck with the most due cards.
  - "Export to Anki" writes the chosen deck as a tab-separated file Anki imports directly, with each position drawn as a board diagram.
- **Play it out.** From any game position or card, play on against the engine at a strength you pick. For the won games you let slip, Stats has a "Win it again" button that starts from the position before the slip and warns as soon as your winning chances fall below 70%.
- **Why it was a mistake.** A 疑問手 or worse comes with up to three reasons, in the game view and on its card: a piece that can be taken for nothing, a guard that moved away, a 両取り, a mate allowed or missed, an overlooked 詰めろ (proven with the engine's mate search and replayed on the board), what the engine's line loses. They are facts checked on the board, and shown only when the engine's line bears them out; otherwise nothing is said. Games analysed before this was added need another "Analyse" for 詰めろ; their evals are reused.
- **Tsume collections.** Import mate problems from tsume KIF/KI2/CSA files, SFEN lines (`<sfen> moves G*1b`) or JSON/NDJSON (or a whole book as shogimap-crawler writes it) and solve them on the board; failed ones come back first. "From GitHub" downloads a public repository of tsume kifu sorted into folders by mate length, such as [Crossing-Void/tsume-shogi](https://github.com/Crossing-Void/tsume-shogi) (about 2,200 problems, 1手詰 to 17手詰), one collection per length. Where the longest defence is recorded as a variation, that is used as the answer. No engine is needed: the app has its own tsume solver. A wrong move is answered with the way the king gets away, and a right one with the longest defence. Each imported answer is checked in the background: legal, every move check, ending in mate, and as short as the mate can be. Problems that fail, or that the file itself marks as doubtful, are listed under "to look at".
- **Guess the moves.** Replay any game, your own or a pro's, and guess each move for one side. Every guess is graded by the engine against the move actually played, with a running score of matches and average loss. A bad guess can become a review card.
- **Judge positions (形勢判断).** Positions from your analysed games: say who stands better, in five steps from 敗勢 to 勝勢, before seeing the engine's evaluation, the material count and the best move. It keeps how often you're right in the opening, middlegame and endgame, and says when you tend to be too hopeful or too gloomy.
- **Replay from memory (並べ直し).** Play one of your games again without looking, both sides or one. Wrong moves are refused, a hint says which piece moved, and the moves you forgot are listed with a link and their mistake mark. Earlier attempts are kept.
- **Mates from my games.** Every analysed position where the side to move had a forced mate becomes a puzzle, with the ones you missed listed first. You solve it on the board while the engine defends, and it tells you the moment a move lets the king escape.
- **Stats.** Win rate by side, opening, opponent's opening, castle, matchup, time control and opponent, plus a monthly trend, where in the game you lose points, whether fast moves go wrong more often, which kinds of move go wrong (drops, captures, checks, promotions, king moves, quiet moves), and how often you convert clearly won positions (with the games you let slip).
- **Opening book.** Point Settings at a YaneuraOu-format book (.db) and games show which moves were book moves and where you left the book, with the book's choices there. The book's positions also count with colours swapped. Large sorted books are searched on disk, so YaneuraOu's free [新ペタショック定跡](https://github.com/yaneurao/YaneuraOu/releases/tag/new_petabook233) (over 2 million positions, 493 MB unpacked) opens at once: download the .7z, unpack it and enter the path of the .db file. In a book of evaluations like that one, only moves within 100 points of the best count as book moves.
- **Explorer.** Walk the opening tree of your own games: each next move with how often you played it, your score after it, your average loss, and the engine's best move. From a player's profile, "Openings against them" narrows the tree to your games with that opponent, to prepare for the next one.
- **Opening drill.** The opening positions you reach most often with you to move, as a quiz. A move counts as correct if it's a book move, the engine's choice, or one you play there without losing points. It can filter to the positions where your usual move is weak.
- **Notebooks.** Markdown pages with live boards, using the personal-shogi-note directives:

  ```
  :::shogi-view{game=12 ply=48}
  :::

  :::shogi-view{move=4}
  position startpos moves 7g7f 3c3d 2g2f 4c4d 2f2e
  :::

  :kifu[game:12]{start=1 stop=20}
  ```

  "This week's report" writes a 週報 page: the last seven days' games and results, accuracy against the week before, where the points went, the costliest moves as boards, and the practice done.

  "Write prep sheet" on a player's profile writes a 対策 page before the next game against them: your record, their openings and castles by side with your score against each, the positions you keep reaching against them with your usual move and the engine's, your costliest moves against them, and a link to drill those cards.

  "Write review note" on a game makes a page with the summary and each big mistake as a board with the engine's line, ready to annotate. The ".mdx" button downloads the same note with the moves written out, so it renders in personal-shogi-note as is.

## Run it

Requires Node 22.5 or newer (for `node:sqlite`).

```sh
npm install
npm start          # build and open the Electron app
npm run serve      # or: build and serve at http://127.0.0.1:3210 in a browser
npm run dev        # Vite with hot reload on :5173, API on :3210
```

Settings → Appearance switches between a light and a dark theme, or follows the system. The choice is kept per device. The app's typeface is bundled, so nothing is fetched from the network to show a page.

Settings can download a backup and restore one. Restoring merges the backup into the current library: games, analysis, cards with their review history, tags, notes and notebook pages are added and nothing is deleted, so it also works for combining two computers' libraries.

**Phone access** (Settings, off by default) lets a phone on the same Wi-Fi review cards, take lessons, solve mate puzzles and guess moves: scan the QR code once and the phone keeps a cookie. It needs the token in that link, and from the network only reading and the writes that reviewing needs are allowed, so a phone can't change settings (the engine path is run as a program), import, restore or delete. "New link" locks out every phone let in before. On the phone, "Add to Home Screen" makes it open like an app, straight to the review page. The OS may ask once whether the app may accept network connections.

The library is also backed up once a day to a `backups` folder next to it; the newest 7 are kept (change or turn off in Settings).

`serve` reads `PORT`, `KIFU_STUDY_DATA` (default `~/.kifu-study`) and `KIFU_STUDY_DB`. The Electron app keeps its database in the OS user-data folder.

The installed app opens .kif, .kifu, .ki2, .csa and .jkf files: double-click one (or use "Open with") and it is imported and shown.

On first launch, open Settings, enter your player names, and choose a USI engine. In the desktop app, "Choose…" opens the system's file dialog for each path; in a browser (`npm run serve`), type the full path, since browsers don't tell a page where a file is.

## bioshogi

bioshogi is a separate Ruby program under the AGPL-3.0. None of it is included here; the app starts it like an engine and reads its answers. To use it you need Ruby 3.2 or newer:

```sh
git clone https://github.com/akicho8/bioshogi.git
gem install activesupport actionview table_format memory_record tree_support color zeitwerk thor systemu rubyzip faraday nkf benchmark
```

Then in Settings → Strategy tags, turn it on, enter the folder you cloned, and press "Test bioshogi". Your games are tagged in the background (a fraction of a second each), and new ones as they are imported. bioshogi's own gemspec also lists `rmagick`, which it only needs for drawing images, so it can be left out.

## Installers

`npm run dist` builds an installer for the current OS into `release/` (dmg on macOS, NSIS exe on Windows, AppImage on Linux). The **Installers** GitHub workflow builds all three on every run. Each push to `main` replaces the files on the [nightly pre-release](https://github.com/Quisette/kifuokiba/releases/tag/nightly), and pushing a `v*` tag publishes a release with them attached.

The builds carry no developer certificate, so both systems ask before the first start. On macOS, try to open the app once, then go to System Settings → Privacy & Security and press **Open Anyway**. If it says the app "is damaged and can't be opened" (builds up to December 2026 did), the download is fine: move the app to Applications and run `xattr -dr com.apple.quarantine "/Applications/Kifu Study.app"` in Terminal. On Windows, choose "More info → Run anyway" in SmartScreen.

## Tests

```sh
npm test           # unit + API tests (vitest); uses tools/mock-usi-engine.mjs
npm run typecheck
npm run e2e        # builds, starts the server, drives every screen in Chromium, saves screenshots to test-results/e2e
```

`E2E_ENGINE=/path/to/engine E2E_KIFU=/dir/of/kifu npm run e2e` runs the browser test against a real engine and your own files. `CHROMIUM_PATH` picks the browser.

The mock engine only counts material and looks one capture ahead. It proves the plumbing works, not the quality of the analysis.

`tools/selfplay.ts` makes demo games by engine self-play. `npx tsx tools/demo.ts <dataDir>` builds a 40-game demo library with made-up evals, and `node test/e2e/shots.mjs <dataDir> <outDir> [light|dark] [width]` (`SHOTS_LANG=ja|en|zh`) takes screenshots of it, for judging designs. `npx tsx tools/perf.ts 5000` loads 5000 synthetic games and times the heavy endpoints.

## Layout

```
src/core/lessons/  the course: chapters of lessons as plain data, every position and answer proved by test/lessons.test.ts
src/core/joseki/   opening lines: moves with the page each came from, and the reasons for them; test/joseki.test.ts replays them all
src/locales/    the app's texts in Japanese, Traditional Chinese and English
src/core/       record import/export, notation, move trees, summaries, grading, SM-2/FSRS, classifier (shared, no I/O)
src/server/     SQLite store, library, analysis queue, USI engine client, cards, stats, HTTP API
src/electron/   Electron shell: starts the server and opens a window
src/renderer/   Vue 3 UI; vendor/shogihome holds the board component
tools/          build, mock engine, classifier rule converter, self-play generator
tools/diagrams/ reads positions from the board diagrams of the two sites the opening lines came from
```

For the architecture and the roadmap, see [docs/DESIGN.md](docs/DESIGN.md).

## Licenses

The app itself is MIT. Code and images from ShogiHome, HiraganaSuisho and sylwi-kifu-vue are MIT; the icons are Google's Material Symbols (Apache-2.0); see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
