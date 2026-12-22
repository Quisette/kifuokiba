# 棋譜帖 Kifu Study: design

This is how the app is put together and what to build next. The README says what the app does for a user. This file is for whoever changes the code.

## Goals

1. **Study your own games.** Each feature starts from games you played and the mistakes you made in them. Pro games and tsume are extras.
2. **Local and private.** Everything stays in one SQLite file. Nothing is sent anywhere unless you ask (Lishogi fetch). No accounts, no telemetry.
3. **The engine does the tedious part.** It grades every move, finds mates and checks its own flags. You spend your time thinking about positions.
4. **Short daily loop.** The Today page should always say what to do next: due cards, unreviewed losses, missed mates, weak openings.

Non-goals: playing online, being a full kifu editor like ShogiHome or KifuForWindows, cloud sync.

## Architecture

```
            ┌──────────── Electron main (src/electron) ────────────┐
            │ starts the server, opens a BrowserWindow, dock badge │
            └──────────────────────────┬───────────────────────────┘
 browser / phone ──HTTP+SSE──►  src/server/app.ts  (127.0.0.1:3210, LAN gate for phones)
                                       │
          ┌───────────────┬────────────┼──────────────┬────────────────┐
     library.ts      analysis.ts    cards.ts      stats.ts …      engine/usi.ts
     import, plies   queue, cache   SM-2/FSRS     aggregations    USI child process
          └───────────────┴──── db.ts (node:sqlite, one file) ───────┘
                                       ▲
                     src/core: parsing, grading, classifier, schedulers (no I/O)
```

- **`src/core`** is pure TypeScript with no I/O, so unit tests run without the server: record import/export (tsshogi), grading thresholds (from ShogiHome), the 戦型/castle/tactic classifier (generated from HiraganaSuisho and sylwi-kifu-vue rules by `tools/convert-classifier-rules.py`), SM-2, FSRS and the SVG diagram.
- **`src/server`** owns the database and the engine. `app.ts` is a small router (`route(method, path, handler)`) over `node:http`. Handlers return JSON, and `HttpError` sets the status. Live updates (analysis progress, library changes) go out over one SSE stream, `/api/events`.
- **`src/renderer`** is a Vue 3 single-page app with a hash router (`router.ts`: `#/name/param?query`). Each screen is one file in `views/`. `api.ts` holds the fetch wrapper, shared types and the reactive `live` store fed by SSE. The board is ShogiHome's `BoardView`, vendored under `vendor/shogihome` and wrapped by `components/ShogiBoard.vue`, which takes an SFEN, arrows and a last move and emits USI moves.
- **`src/electron`** only starts the server, opens a window, and gives the server the system's file dialog (`pickPaths`), which Settings reaches through `POST /api/pick`. Without it, and from a phone, paths are typed. The same build also runs in a browser with `npm run serve`.

### Data model

| table | what it holds |
| --- | --- |
| `games` | one row per imported record: original text (re-exported as is), players, result, classification, analysis summary (accuracy, turning ply, first clearly-won ply per side) |
| `plies` | one row per position in a game's main line: USI, Japanese move text, SFEN, comment, think time, eval (black's view), loss, level, missed mate/win, the user's mark |
| `evals` | eval cache keyed by `(sfen without move number, engine, limit)`, so transpositions and re-imports cost nothing |
| `cards` | review cards (mistakes, guesses, manual) with SM-2 and FSRS state; `reviews` is their history |
| `tags`, `collections` | game tags and saved library filters |
| `pages` | notebook pages (Markdown with `:::shogi-view` and `:kifu[]` directives) |
| `tsume` | imported mate problems and how each attempt went |
| `lesson_progress` | how far each lesson of the course has been taken |
| `settings` | JSON values by key (`settings.ts` has the defaults) |

New columns are added in `Db`'s constructor with `ensureColumn`, so old library files upgrade in place. Restore (`restore.ts`) merges by game hash and never deletes, so every new table needs a merge rule there and a round-trip test in `test/restore.test.ts`.

### Analysis pipeline

1. Import stores the plies and classifies the game. If auto-analyse is on and an engine is set, the game is queued.
2. `AnalysisQueue` walks each position with the configured limit and reuses `evals` hits.
3. `core/grading.ts` turns evals into win-rate loss per move and grades each move (緩手 → 大悪手), plus missed mates and missed wins.
4. Each flagged move is searched again with `verifyFactor`× the limit, and flags that don't hold up are dropped (with their unreviewed cards).
5. Cards are made for the user's moves at or above `cardMinLevel`, and the game summary columns are filled in.

Ad-hoc searches (candidate moves, Play it out, guesses, card answers) go through `analysis.searchPosition`. It uses the same engine process between queue items, so the UI never starts a second engine.

### Conventions

- UI text is short and lives in `src/locales` (see Languages). Shogi terms stay in Japanese, with Traditional Chinese characters in the Chinese texts where they differ (惡手).
- Evals are always stored from black's point of view and turned into the mover's view only for display.
- Any write a phone may need must be allowed explicitly in `lan.ts`. By default the LAN gate is read-only.
- Each feature gets at least one API test in `test/` and one step in `test/e2e/run.mjs`, which also takes the screenshot the README describes. Run `npm run typecheck && npm test && npm run e2e` before pushing.
- Cloud sessions install dependencies through `.claude/hooks/session-start.sh`.

## Roadmap

Ordered by value for the daily study loop. ✅ marks items that are built.

### Next

1. ✅ **Study board (検討盤)** at `#/board`. A free board that isn't tied to a saved game. Start from the initial position, a pasted SFEN/USI string, or any game position ("Study board" in the game view). Play both sides; going back and playing a new move cuts the line off there. The engine looks at each new position automatically (multi-PV 3, arrows on the board), and its results are kept per position so stepping back and forth costs nothing. The line lives in the URL, so it can be bookmarked or linked from a note. From the board you can save the line as a game, add the position to a notebook, play it out, download a diagram and copy the SFEN.
2. ✅ **Mistakes by kind of move.** Stats shows how often each kind of my moves goes wrong: drops, captures, checks, king moves, promotions and quiet moves, with the average loss and how often each is a 悪手 or worse. "I blunder with drops" is something you can practise. "I lose points in the middlegame" is too vague to act on.
3. ✅ **Streaming analysis.** Run `go infinite` and stream `info` lines over SSE, so the study board and the game view show the eval deepening live instead of after a fixed movetime. This needs one engine owner that can take a search away from the queue and give it back.
4. ✅ **Variations in the study board.** Keep a move tree instead of a single line, and save it as KIF 変化 (`Record` in tsshogi already supports branches). Saving back into an existing game would add the line as a branch of that game.
5. ✅ **Position setup.** A piece palette for the study board, so positions from books and magazines can be entered without typing SFEN.

### Strategy tags from bioshogi

- **What.** bioshogi recognises over 500 戦法, 囲い, 手筋 and kinds of game, per move and side. Our own classifier (149 rules) stays: it names each game's opening and castles, works without any setup, and drives grouping in Stats.
- **Licence.** bioshogi is AGPL-3.0 and this app is MIT. So none of its code or shape data may be copied in, including through the rule converter. The user installs it, and `server/tagger.ts` runs it as a separate process over stdin/stdout with a small driver of our own, one JSON line per game, as with USI engines.
- **Storage.** `auto_tags (game_id, name, kind, side, ply, times)`, apart from the user's own `tags`. `games.auto_tagged` holds the bioshogi version, NULL until tagged. A game bioshogi can't replay is marked done with no tags. Tagging runs at start-up, after imports and when the setting changes.
- **Use.** The library's Tag filter and search cover both kinds of tag; the game view lists them by side and jumps to the move; Stats scores the ones I used and faced.
- **Tests** use `tools/mock-bioshogi.mjs`. `BIOSHOGI_PATH=… npm test` also runs the real one.

### Why a move was a mistake

`core/why.ts` turns the engine lines already stored around a mistake into short facts. The rule is: fixed sentences, no generated prose, and a fact only when the board and the engine's line agree.

- *Taken for nothing*: the engine's reply captures a piece worth more than a pawn and no legal recapture exists. *Guard moved*: the same, and the moved piece was its only guard.
- *両取り*: two targets (no pawns), each a king, undefended or worth more than the forking piece, which itself can't be taken; and the line goes on to take one.
- *Material*: what the line wins and loses, up to 9 moves, never stopping in mid-exchange, and only if the best line comes out at least 2 pawns better.
- *Mates* allowed and missed come from the engine's mate scores and are listed first.
- Computed when shown, not stored, so better evals give better reasons. Not yet run against a real engine.
- *詰めろ overlooked* (`findTsumero` in `server/analysis.ts`): for each 疑問手 or worse, a 1 s mate search after the move and one in the position with the mover passing. Both must give a mate that `endsInMate` can replay, and the mover must not have been in a forced mate already. Engines without `go mate` fall back on mate scores; a timeout means nothing is said. Stored in `plies.tsumero`.
- Not to be added as they stand: 素抜き (a plain skewer test fires far too often), castle strength, plans.

### Data from elsewhere

- Tsume: Crossing-Void/tsume-shogi, downloaded on request because it states no licence (`fetchers/github-tsume.ts`).
- ✅ **Large opening books** (`server/book.ts`). YaneuraOu's 新ペタショック定跡 (MIT according to its release page; the user downloads it, it isn't bundled) is one 493 MB text file sorted by position. Read into memory it took 21 s and 2.3 GB, so sorted books of 20 MB or more are found by binary search on disk: about 0.1 ms per position and nothing to load. Unsorted books still go into memory.
  - It holds only positions with ☗ to move, so a position that isn't found is looked up again turned by 180°.
  - It lists every move it searched, poor ones included (5八玉 at -200 is "in the book"). `choices()` keeps those within 100 centipawns of the best; books that count played moves are taken whole.
- Worth adding, MIT according to its release page: 互角局面集2025 (even positions to play from).
- Never in this public repository: kifu or commentary collected from other sites.

### Ideas from the December review

Ranked for what makes a player stronger, after comparing with other tools (including ShogiHome):

1. ✅ **Engine robustness** (first, because some of these could store wrong evals): a late `bestmove` after a timeout, node limits timing out falsely, evals cached after Stop, two engines launched at once, the cache ignoring engine options, and one crash emptying the whole queue.
2. **咎め損ね Missed punishments.** A label and deck for positions where the opponent had just blundered and I let them off.
3. **Spaced repetition for the opening drill**, on the pattern of `study_drill`.
4. **実戦で答え合わせ Did it stick?** After an import, say which studied positions came up and whether I played them right. A repeat failure brings the card back.
5. **自力検討 Blind self-review.** After a loss, mark where I think it turned before seeing the engine. With a one-tap cause for each mistake (見落とし, 読み違い, 形勢誤認, 時間切迫, 知識不足).
6. **Cards only where there is a clear answer** (idea from ShogiHome's next-move problems): re-search with MultiPV 3 and accept close alternatives without the engine.
7. **Step through an engine line on a small board**, from anywhere a line is shown.
8. **One mixed daily session** across cards, drills, mates and openings.
9. **Monthly progress**, once causes and missed punishments exist.
10. **Missed 詰めろ**, then a **形勢判断 drill** (who is better, and by how much), then a **clock review**.

Rejected: AI-written commentary (confidently wrong, and needs the network or a large model), fetching from 将棋ウォーズ (no public API), a bot that imitates one opponent (too few games).

### Later

- ✅ **Custom review decks.** Review only cards from one opening, tag, opponent or kind of move (this would reuse the move kinds from item 2).
- ✅ **Opponent prep sheet.** A notebook page made from a player profile: their openings against you, the positions where you score badly, and your usual mistakes against them.
- ✅ **Paste several games at once.** `/api/import` with `text` imports only one record today. Split pasted text on record boundaries (KIF headers, CSA `V2` lines, one SFEN per line).
- ✅ **Light theme.** The palette is in CSS variables in `styles.css`. Add a light set and follow `prefers-color-scheme`, with a setting to override it.
- ✅ **Compare engines.** Analyse one game with a second engine and show where the two disagree.

## Feature plans

Each feature gets a short plan here before it is built. The plan stays afterwards as a record of what was decided.

### Streaming analysis (roadmap 3)

- **Engine.** `UsiEngine.search` takes `{ infinite: true }`, which sends `go infinite`, and an `AbortSignal`. Aborting a search that hasn't started yet drops it from the engine queue. Aborting a running search sends `stop`, and the engine still answers with `bestmove`, so the queue stays in order. The background game queue keeps its place: it waits for the live search to finish, as it already does for one-off searches.
- **Server.** `GET /api/live?sfen=…&moves=…&multipv=3&maxMs=…` is an SSE stream for one search. It sends a `lines` event at most 5 times a second, with the lines in black's view plus Japanese text, depth, nodes and elapsed time, then `done` with the best move. The server sends `stop` at `maxMs`, capped at 5 minutes. If the client closes the stream, the search is aborted. It's a GET, so phones may use it like `analyze-position`.
- **Client.** `renderer/live.ts` has a small `liveSearch()` helper around `EventSource`. The study board uses it in place of the fixed-time search. Its time setting becomes a maximum (3 s, 10 s, 30 s, 5 min), a "Stop" button ends the search early, and the eval shows its depth as it climbs. Completed searches are still cached per position. The game view's "Candidate moves" streams the same way.
- **Tests.** The mock engine answers `go infinite` with an `info` line every 50 ms at rising depth until `stop`. An API test reads the stream, checks that depth rises and that closing the stream frees the engine for the next search. The e2e test checks that the study board shows a depth.

### Variations on the study board (roadmap 4)

- **Model.** `core/movetree.ts` keeps a move tree (`{ usi, children }`, where the first child is the main line). Its text form is PGN-style: `7g7f 3c3d (8c8d 2g2f) 2g2f`, where a group in brackets is an alternative to the move just before it. A plain line is a valid tree, so old `moves=` links still work. Pure helpers convert the tree to and from a tsshogi `Record` (KIF 変化 come in and go out through that) and walk a path.
- **Board.** The selection is a path of child indexes plus a cursor depth. Playing a move that differs from the next one adds a variation instead of cutting the line off. Rows where alternatives exist show 変 chips that switch to them. For the current move there are "Make main line" (moves it to the front at every level along the path), "Delete variation" and "Delete after here". The URL carries the tree text.
- **In and out.** Pasting a KIF with 変化 brings the branches in. "Study board" from a game brings the game's stored variations along. "Save as game" writes KIF with 変化. A board opened from a game also offers "Save into the game": `POST /api/games/:id/variations` merges the tree's lines into the game's record as branches and rewrites the stored KIF. The main line, plies, analysis and dedup hash stay as they are, and the new branches show in the game view's move list.
- **Tests.** Unit tests cover parsing, formatting and the Record round trip. An API test merges variations into a game and reads them back through `/branches`. The e2e test plays an alternative move, checks that the 変 chip appears and that the variation survives a reload, then saves it into the game.

### Position setup (roadmap 5)

- **Editing.** ShogiHome's `BoardView` already has an edit mode (`allow-edit`). Pieces are dragged between the board and the stands, and a double-click or right-click rotates a piece (promote, then turn it to the other side). `ShogiBoard` passes the prop through and re-emits the `edit` changes, and the study board applies them with tsshogi's `Position.edit`. As in ShogiHome, pieces that aren't on the board wait on gote's stand, which works as the piece box.
- **Board.** "Edit position" switches the study board to an edit panel in place of the engine: a starting template (平手, 詰将棋 with one or two kings, 香/角/飛/二枚/四枚/六枚落ち, empty), the side to move, "Done" and "Cancel". "Done" checks the position, then makes it the new start with an empty move tree, ending any link to a game.
- **Checks.** `core/setup.ts` lists what's wrong with a position: more than one king for a side or no king at all, more pieces than a set has, pawns, lances or knights with nowhere to move, 二歩, and the side not to move being in check. "Done" stays disabled while there are problems, and they're listed under the board.
- **Tests.** Unit tests for each check. The e2e test edits a position (starts from the 詰将棋 template, drags a gold from the stand onto the board, sets the side to move), finishes, and sees the engine start on it.

### Custom review decks

- **Filters.** Cards can also be filtered by the opening of the side the card is for, the opponent (the other side, with names normalised as in the library), a game tag, the kind of the move played (from `plies.move_kind`) and the side. `Cards.list` joins the card's game, tags and ply, and each card says its `opening`, `opponent`, `tags` and `moveKinds`, so the review screen can show where it came from.
- **Facets.** `GET /api/cards/facets` gives the values present among the cards, each with its total and due count, so the deck builder only offers choices that have cards.
- **Saved decks.** A deck is a name and a filter, kept in the `cardDecks` setting. `GET/POST/DELETE /api/decks` manage them. Phones only read them, through the existing LAN gate.
- **Review screen.** The deck menu lists the built-in decks, then saved decks with their due counts, then "Custom…". "Custom…" opens a row of filter menus with counts and a "Save as deck" button. Anki export follows the chosen deck.
- **Today.** The plan names the saved deck with the most due cards when there is one ("四間飛車 deck: 5 due"), linking to review with that deck chosen (`#/review?deck=<id>`).
- **Tests.** API tests for each filter, for facets and for creating, listing and deleting decks. The e2e test builds a custom deck, saves it and checks that the deck menu offers it.

### Opponent prep sheet

- **Page.** `server/prep.ts` writes a notebook page into the "Opponents" notebook, like the weekly report: `対策 vs <name>`. It has:
  - my record, win rate and recent form against them, plus their rating
  - their openings and castles, split by which side I had, with my score against each
  - the positions I reach most often against them with me to move (between moves 6 and 40, reached in two or more games), each as a board with my usual move, its average loss and the engine's choice
  - my costliest moves against them as boards
  - the recent games as links
  - an empty "作戦 Plan" list to fill in
- **API and UI.** `POST /api/notes/prep { opponent }` creates the page and returns it. The player profile gets "Write prep sheet", which opens the new page. The page also links to the review screen with that opponent's cards picked (`#/review?opponent=<name>` opens the custom deck builder filled in).
- **Tests.** An API test writes a sheet for a known opponent and checks the record line, the openings table, a board directive and the review link. The e2e test makes one from the player page.

### Paste several games at once

- **Splitting.** `core/split.ts` has `splitRecords(text)`, which cuts text into one string per record:
  - KIF/KI2: a header line (開始日時, 手合割, 先手 and the like, or `#KIF`) after moves have begun starts a new record. 変化 sections don't count as moves for this, so a game's own variations stay with it.
  - CSA: a line holding only `/` (the CSA multi-record separator), or a new `V2…` version line after moves.
  - USI/SFEN: one record per line, when every non-empty line is a `position`, `sfen` or bare SFEN line.
  - Anything else is one record, as now.
- **Import.** `/api/import` splits pasted text, and files whose decoded text holds more than one record, naming the parts `name #2` and so on. A single-record file still goes through `importBuffer` as before, so the format is still chosen by its extension.
- **UI.** A Ctrl/⌘+V paste of several games opens the library with a toast that counts them ("Imported 5 games, 1 already there"). A single game still opens directly. The paste box hints that several games can go in at once.
- **Tests.** Unit tests split two KIFs (one with a 変化), CSA with `/`, and USI lines. An API test pastes three games and gets three results.

### Light theme

- **Tokens.** Every colour in the renderer comes from a CSS variable in `styles.css`. The hard-coded hex and rgba values in components (graph strokes, calendar heat steps, table stripes, hover borders, the `--accent` fallbacks) become tokens: `--link`, `--edge`, `--line-soft`, `--row-alt`, `--grid`, `--axis`, `--heat-1…4`, plus `--win-rgb` and `--loss-rgb` for translucent fills. The dark values stay exactly as they are.
- **Light palette.** A warm paper version of the lacquer theme under `:root[data-theme="light"]`, with `color-scheme: light`. Text and muted text stay at WCAG AA contrast against the panels. The board, pieces and stands keep their wood images.
- **Choosing.** `renderer/theme.ts` reads a per-device preference ("system", "light", "dark") from `localStorage` and sets `data-theme` on `<html>`. For "system" it follows `prefers-color-scheme`, including live changes. A tiny inline script in `index.html` applies it before the app loads, so there's no dark flash. Settings gets an "Appearance" menu. It's per device on purpose, because a phone and a desktop may want different themes.
- **Tests.** The e2e test switches to light, takes dashboard, game and stats screenshots, and the axe scan that runs on every screenshot checks contrast in the light palette too.

### Compare engines (second opinion)

- **Settings.** `engine2: { path, options, movetimeMs }`, empty by default. Settings gets a "Second engine" section with its own Test button, which reuses `/api/engine/test`.
- **Server.** `server/compare.ts` owns a second `UsiEngine` process, separate from the main one, so a comparison never waits behind the analysis queue. `POST /api/games/:id/compare` starts a job that evaluates every position of the game with the second engine and stores the results in `evals` under that engine's name. A repeat comparison, or another game through the same positions, is mostly cache hits. `GET /api/games/:id/compare` returns `{ running, done, total, engine, result }`. Only one comparison runs at a time, and starting another one queues behind it.
- **Result.** For each move, both engines' grades come from `gradeMoves` with the same grading settings. A move is listed when the two disagree:
  - one engine calls it a 悪手 or worse and the other doesn't
  - for the position before it, the two disagree on the winning chances by 15 points or more
  The result also gives a count of positions where their best moves differ, and the agreement rate (the share of moves graded the same).
- **UI.** The game view gets a "Second opinion" panel when a second engine is set. It has a "Compare with <name>" button, progress while the job runs, the agreement rate, and the disagreements as rows ("12手 ▲7六歩: 悪手 −14 vs fine −2"). Clicking a row jumps to that move.
- **Tests.** The API test uses the mock engine as the second engine, plus a mock variant that values pieces differently (`MOCK_STYLE=greedy`) so the two disagree. It checks the job's progress, the result shape, the listed disagreements and that a second run is served from the cache.

### Saved studies with move comments

- **Model.** Tree nodes gain an optional `comment`. The URL text form stays comment-free. `movetree.ts` carries comments to and from tsshogi's `Record` (KIF comments, including on 変化). When merging into a game, `mergeTreeIntoRecord` sets a comment only where the game's move has none.
- **Storage.** A `studies` table holds `id, title, start_sfen, tree (JSON), game_id, created_at, updated_at`. `server/studies.ts` serves `GET/POST/PUT/DELETE /api/studies`. Restore adds a backup's studies unless one with the same title and tree is already there. Phones may read studies but not write them.
- **Board.** Each move can have a comment, edited under the move list, and moves with one show ✎. "Save study" names the board and moves it to `#/board/<id>`, after which changes save themselves (debounced `PUT`). Unsaved boards stay URL-only as before. A "Studies" list on the board page shows saved ones, with rename and delete. KIF in and out, "Save as game", "Save into the game" and "Study board" from a game all carry comments.
- **Notebooks.** `:::shogi-study{id=12}` embeds a saved study: a stepper over the main line with 変 chips and comments. "Add to notebook" on a saved study inserts that directive.
- **Tests.** Unit tests for the comment round trip through `Record`/KIF. API tests for study CRUD, for comment merging that never overwrites, and for restore. The e2e test comments a move, saves the study, reloads it by id and embeds it in a notebook.

### Drilling saved studies

- **What's asked.** For a study and a side, every position in the tree where that side is to move and the study has a next move. The study's moves there are the answers. The first one is the main move, and alternatives you wrote in as variations also count as right. Positions where the opponent is to move aren't asked about.
- **Scheduling.** The `study_drill` table holds SM-2 state keyed by `(study_id, side, sfen_key)`, so editing a study's tree keeps the history of positions that are still in it. A position without a row is new, and new counts as due. A right answer is rated "good" and a wrong one "again", as on cards.
- **Server.** `server/drill.ts` provides:
  - `GET /api/studies/:id/drill?side=black[&all=1]`: the due (or all) positions, each with its last move, accepted answers, the main move's comment and its path in the study, ordered by due date and then depth
  - `POST /api/studies/:id/drill { side, sfen, usi }`: checks the answer and reschedules
  - `GET /api/drill/due`: due counts per study, for studies that have been drilled at least once
  Phones may answer drills, as they may answer cards. Restore copies drill rows along with their studies.
- **UI.** `#/drill/<id>?side=…` shows the position from the drilled side. You play your move, then see right or wrong, the accepted moves with the main one starred, and the study's comment, then go on. The header has the side switch, due and total counts, and "Practise all". The board offers "Drill this study" for a saved study, the studies list gets a "Drill" link, and Today lists the study with the most due positions.
- **Tests.** API tests for the positions offered (side to move, accepted alternatives, the opponent's turns skipped), scheduling (right pushes the position back, wrong brings it back in ten minutes, and the drill screen re-asks it before the session ends), due counts, and a study edit that keeps history. The e2e test drills the study saved earlier in the run.

### Threats (狙い)

- **Idea.** Pass the move: give the opponent the move in the same position and ask the engine what they would play. That move is the threat. A mate search in that passed position tells whether the side to move is in 詰めろ (mate threat) and in how many moves. There's no threat to show while the side to move is in check.
- **Server.** `POST /api/threat { sfen, timeMs? }`. It flips the side to move with `Position.setColor`. While the side to move is in check, passing is impossible, and it answers `{ status: "check" }`. Otherwise it runs a normal search (the move time from settings, capped) and a mate search (2 s), and answers `{ status: "ok", move, text, score (black's view), mate: { moves, text } | null }`. Phones may ask, like `analyze-position`.
- **Core.** `core/threat.ts` holds `passedPosition(sfen)`, which returns the flipped SFEN or null when passing isn't possible. Both the server and the tests use it.
- **UI.** The game view's engine panel and the study board get "狙い Threat?". The answer reads "If ☗ passes: △5五角 (−820)" plus "詰めろ: 3手詰 △…" when there's a mate. The threat move shows as an arrow from the opponent's side, using the board's arrows in a passed position. The panel clears it when the position changes.
- **Tests.** Unit tests for `passedPosition` (normal, and in check where passing is impossible). An API test with a position where ☖ threatens mate in one if ☗ passes, using the mock engine's mate-in-one search. The e2e test asks for a threat in the game view.

### Missed threats on mistakes

- **What.** For every move graded 悪手 or worse, the analysis also asks for the threat in the position before it: what the opponent would play if the mover passed (`core/threat.ts`). The mistake is a **missed threat** when that threat is exactly the engine's best reply to the move played: the move ignored something the opponent was already threatening, and the opponent can now carry it out.
- **Storage.** `plies.threat_usi` holds the threat in the position before that ply's move, set only for flagged moves (`''` when there's none or it wasn't asked). The search goes through the eval cache under the passed position, so re-analysis is cheap. Restore copies it with the rest of the analysis.
- **Where it shows.**
  - The game's move list tags such moves 狙 ("missed the threat △8八角成").
  - The engine panel's "Next" row names the threat.
  - Cards carry `threatText`, and the review screen shows it after you answer.
  - Stats counts how many of my mistakes were missed threats, next to the kinds of move.
- **Tests.** An API test analyses a game where ☗ ignores the ☖ bishop's threat on 8八 (1六歩?? △8八角成). It checks the stored threat, the missed-threat tag in the game detail, the card's threat text and the stats count.

### Judging positions and replaying from memory

- **Judge** (`server/judge.ts`, `views/Judge.vue`). `GET /api/judge` gives a position without its evaluation; the answer comes only with `POST /api/judge`. Five bands of winning chance (split at 20, 40, 60 and 80%) from the user's side. The band is drawn first and then a position in it, from 40 random games, since otherwise "about even" would be right most of the time. Positions before move 16 aren't asked. Only the first judgement of a position counts. Bias is the mean of guess minus actual, mentioned only after 10 judgements.
- **Shown with the answer:** the material count, because it is a fact. Piece activity and king safety are named but not scored: nothing here measures them.
- **Recall** (`server/recall.ts`, `views/Recall.vue`). The comparison runs in the page; the server stores how many moves were asked and which were forgotten (a wrong try, a hint and "show" all count).
- Both are in backups (`judgements`, `recalls`) and allowed from a phone.

### Redesign: ink, paper and one red

The first design was a dark brown and gold theme with a row of eight tabs. It hid most practice modes behind buttons on other pages, opened on a wall of numbers, and let the wooden board disappear into brown chrome.

- **Look.** Shogi's own materials: white paper, black ink, and the vermilion (朱) that promoted pieces are written in. The board is the only warm, wooden thing on screen, so the eye goes to it.
  - **Red means "needs your attention"** and nothing else: mistakes, missed threats, errors, due counts.
  - **Indigo (藍)** is for good things and for links: the engine's best move, wins, correct answers.
  - Selected things are inverted: ink ground, paper text.
  - ☗ is ink and ☖ is paper wherever the two sides are drawn (eval bar, eval graph, think-time bars). In the dark theme ink and paper swap, and the glyphs swap with them.
- **Results** are ○ and ●, as in a 星取表 (hoshitori table), so they never depend on colour.
- **Type.** One family, Zen Kaku Gothic New, bundled with the app (`@fontsource`). The old design loaded its fonts from Google, which broke offline and told Google when the app was opened.
- **Navigation.** A sidebar in four groups: Today, Games, Practice, Study. Icons are Material Symbols, bundled as SVG paths (`renderer/icons.ts`, `components/Icon.vue`). Every practice mode has its own entry. Narrow windows keep only the icons; phones get a bottom bar with a "More" sheet.
- **Today** opens on a position to solve: the next due card on a live board. Playing a move answers the card. Beside it are the day's to-do list and the last twenty results; below are recent games with their eval curves.
- **Game view.** The eval graph sits directly under the board and the whole view fits one screen. The side column has three tabs (Engine, This game, Notes). One main action stays visible and the rest are in a menu.
- **Page heads** come from `components/PageHead.vue`, so every page has the same title, subtitle and action placement.
- `tools/demo.ts` builds a 40-game demo library for judging designs with realistic amounts of data. Its evals are made up.

### Learn: a course from the rules up (入門)

The rest of the app starts from games you have played. This is for the time before that: a course that takes someone who has never seen the board to their first games.

- **Content is data.** `core/lessons/` has one file per chapter: plain objects typed by `core/lesson.ts`, with no code in them. A lesson is a list of steps of three kinds:
  - *text*: a paragraph or two, a position, and moves drawn on it
  - *play*: play a move that meets a goal. The goals are mate, check, leave no mate in one, capture a square, promote, drop, or one of a list of moves. All but the list are worked out on the board, so every move that does the job is right, not just the one the author had in mind. A step can have several turns, with scripted replies from the opponent
  - *choose*: pick an answer. A choice can be a move, including an illegal one, which the board itself wouldn't let you play
- **Feedback.** A wrong move stays on the board with the reason: the author's words for a likely mistake, otherwise what the board shows ("Check, but not mate: the answer is △同玉"). Then try again, take a hint, or be shown the move. A right answer moves on by itself after time to read the explanation (`renderer/autoNext.ts`), with no Next button; one that was shown waits. Nothing is scored; a lesson is done when its last step is.
- **Progress.** Table `lesson_progress (lesson, step, done_at, updated_at)`. `step` is the furthest step reached and only goes up, so a lesson resumes there and restore merges by taking the higher one. `GET /api/lessons` and `PUT /api/lessons/:id`. Phones may write it, as they may answer drills. Lesson ids are stored, so they never change.
- **UI.** `#/learn` lists the chapters with what's done and one button to go on. `#/lesson/<id>` has the board on the left and the step on the right, like the study drill; on a phone the step comes first. The end of a lesson links to where in the app to go on (tsume, the study board, importing games) and to further reading.
- **Order.** Pieces, then rules, then mates, then tesuji, then castles, then openings and notation. Mates come before openings because a beginner who can finish wins games however they start. Judging a position (形勢判断) follows: material, activity, king safety and the move, given as a rule of thumb. Its questions ask only what can be counted or proved, never "who is winning". Breaking castles (囲い崩し) is last and hardest: one weak point per castle, each shown as a mate, a capture or a count.
- **Own words, own positions.** Lessons link to other sites for more, but no text, diagram or problem is taken from them unless its licence allows it.
- **Tests prove the content.** For every lesson: positions pass `core/setup.ts`, accepted moves are legal, replies are legal, "mated" positions are mated, mate goals have an answer, three-move mates have exactly one first move that forces mate against every defence, moves called illegal are illegal for the reason given and the others are legal, forks attack what they claim to, and quoted notation matches the move. A claim the board can't prove is left out or worded as advice.

### Opening lines (定跡)

- **What.** `core/joseki/lines.json` maps an opening to its source pages, a move tree in the text form of `core/movetree.ts`, and trees from positions later in the game (`positions`) that the page starts from a diagram. A handicap game has its own `start`. Names and grouping are in `core/joseki/index.ts`. No text or diagram from the source is stored: the sites keep their copyright, and every opening links to its pages.
- **The reasons.** `core/joseki/notes.json` has a note for each move the pages explain, in Traditional Chinese: the idea in our own words, not a translation. A script rejected any note sharing 13 characters in a row with its page. Notes are keyed by the move's place in the text form plus the move itself ("12 4c4d"), so a test fails if the tree changes under them. They become ordinary comments on the study board and in a saved study, and a study saved before there were notes gets them on the next drill, never over its own comments. The file is loaded only when needed.
- **How the moves were read.** The pages write moves in running text and jump between branches by diagram. Each run of moves was replayed from the position before it, and the result compared square by square with the page's next diagram. Where a diagram was up to three moves further on, those moves were worked out from the squares that differ, and used only if they lead to a single position. Runs that start from a diagram that couldn't be reached from the starting position were left out: 373 of 437 runs made it in the first source, 将棋大図書館.
- **The second source.** 将棋・序盤のStrategy was read the same way (3,553 of 3,947 runs of two or more moves placed), with two additions. A diagram that nothing leads to starts a tree of its own, its pieces in hand read from the picture and the side to move taken from the marked square. A line of moves that stands alone on the page is kept without a diagram after it when every move is legal and unambiguous: that is 1,247 of 21,203 moves. Articles in a series are merged into one opening. Game collections, reviews and members-only pages were left out. While the reasons were written, each tree was read against its pages; 22 branches that hung from the wrong move were cut, two detours taken out, and five captures misread as unpromoted were put right. The scripts were one-offs and aren't in the repo.
- **UI.** `#/joseki`, reached from Learn. "Browse" opens the tree on the study board. "Drill" saves it as a study (once, found again by title) and opens the study drill, so there is no second drill to maintain and the user can edit the lines. In a drill a right answer moves on by itself, and its reason stays on the page under the next question; the comment on the opponent's last move is shown with the question.
- **Tests.** Every line replays legally, holds nothing but moves, and has positions to drill.

### Tech debt

- ✅ `views/Game.vue`: the engine panel (`components/EnginePanel.vue`) and the second opinion (`components/SecondOpinion.vue`) are components now, and the file is down to ~850 lines. The move list and the variation handling could follow.
- ✅ `server/library.ts` is now storage only (import, listing, evals, regrading). `moveText`/`pvText` moved to `core/notation.ts` (pure), and rebuilding a game's record (branches, merging variations, KIF/CSA export with evals) moved to `server/records.ts`. Callers import those directly, with no aliases left on `Library`.
- `app.ts` registers all routes in one function. Group them by area (`routes/cards.ts` and so on) once it gets past ~800 lines.
- The mock engine only counts material, so grading quality is tested only by hand against a real engine.

## Tsume solver

`src/core/tsume.ts` finds the shortest mate in which every attacking move is check. It runs without an engine, in the page (Practice) and on the server (import checks). Written for this app.

- **Search.** Two plies deeper at a time, attacker moves that leave the fewest answers first, with tables of positions already proved and of the answer that last refuted a check. A dropped-pawn mate (打ち歩詰め) isn't a mate. A drop between counts for nothing (無駄合) if it can be taken with check and the mate still comes as fast without the piece taken. That is first tried with the defender keeping the piece, which only helps the defence and keeps drops along a long line from multiplying.
- **What it claims.** "None" only when the checks run out at every depth. When it stops at a depth or a node limit, it says "no mate within n" or nothing at all, and Practice asks the engine if there is one.
- **Defender's hand.** Many files leave it empty. It is then filled with every piece not on the board or in the attacker's hand, which is the convention.
- **Import.** Problems are stored first and checked one by one afterwards (`Tsume.check`), pausing as long as each took. `checked` is `ok`, `unproved` (the answer mates, but the limit came first) or `doubt` with the reason in `note`. A missing answer is filled in when the solver finds one.
- **Books read by shogimap-crawler.** An answer that plays through doesn't prove that the board was read right, since corrections can hide a wrong square. So its own doubts (corrected moves, unclear or repaired squares, warnings) stay on the problem as `source_note`, even when the answer checks out.
- **Measured** on the Crossing-Void collection, 100,000 nodes a problem: of 2,205 problems 2,134 are proved, 60 unproved (all 9 moves or longer) and 11 doubtful, with at most 0.6 s for one. Move generation is tested against tsshogi in random games, and results against brute force on random positions.

## Languages

- The whole app comes in Japanese (the default), Traditional Chinese and English. The choice is kept per device (`renderer/lang.ts`) and changes the page at once. The reasons for opening moves are in Chinese whatever the choice.
- **Texts** are in `src/locales/{ja,zh,en}.json`, by page, with what several pages share under `common`. Code holds only keys: `$t("today.solve")` in templates, `t(…)` in scripts, both from `vue-i18n`. To add a text, add its key to all three files.
- **Server texts** (insights, reports, errors, reasons for mistakes) use the same files through `core/i18n.ts`. The page sends its language with each request (`X-Kifu-Lang`), and `server/lang.ts` answers in it; without the header the answer is in English. A saved note or report stays in the language it was made in.
- Stored names, such as the "Weekly" notebook, stay in English in the database and are translated when shown.
- `test/locales.test.ts` checks that the three files have the same keys and placeholders, and that every key is there and in use. The browser test reads the pages in Japanese and Chinese and fails on English left over. Neither can check the wording, which no native reader has reviewed.
- **Lessons** keep their own files. The English in `core/lessons/*.ts` is the source. `core/lessons/ja.json` and `zh.json` list each lesson's texts in the order `eachText` visits them, so positions, answers and links are never copied.
- Each lesson in them carries a mark of the English it was made from. After an English text changes, `test/lessons.test.ts` fails until the translation is gone over. The tests also check that both name the same squares, moves and paragraphs. They can't check the wording, which no native reader has reviewed.
