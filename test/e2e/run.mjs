// End-to-end check: start the built server, import kifu, analyse with a USI
// engine, then drive every screen in Chromium and save screenshots.
//
//   E2E_ENGINE=/path/to/engine E2E_KIFU=/dir/with/kifu node test/e2e/run.mjs
//
// Defaults: the mock engine in tools/ and two generated games.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import { Record, RecordMetadataKey, SpecialMoveType, exportKIF } from "tsshogi";

const root = path.resolve(import.meta.dirname, "../..");
const engine = process.env.E2E_ENGINE ?? path.join(root, process.platform === "win32" ? "tools/mock-usi-engine.cmd" : "tools/mock-usi-engine.mjs");
const kifuDir = process.env.E2E_KIFU;
const shots = process.env.E2E_SHOTS ?? path.join(root, "test-results/e2e");
mkdirSync(shots, { recursive: true });
const port = 3300 + Math.floor(Math.random() * 500);
const base = `http://127.0.0.1:${port}`;
const data = mkdtempSync(path.join(tmpdir(), "kifu-e2e-"));

const server = spawn(process.execPath, ["--no-warnings", path.join(root, "dist/server/main.mjs")], {
  env: { ...process.env, PORT: String(port), KIFU_STUDY_DATA: data },
  stdio: ["ignore", "pipe", "inherit"],
});
await new Promise((resolve, reject) => {
  server.stdout.on("data", (d) => String(d).includes("running at") && resolve());
  server.on("exit", (c) => reject(new Error("server exited " + c)));
});

const api = async (method, p, body) => {
  const r = await fetch(base + p, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json();
  if (!r.ok) throw new Error(`${method} ${p}: ${JSON.stringify(j)}`);
  return j;
};
const check = (cond, msg) => {
  if (!cond) throw new Error("FAILED: " + msg);
  console.log("ok -", msg);
};

let browser;
try {
  // A two-move opening book so book marks show up.
  const bookFile = path.join(data, "book.db");
  writeFileSync(bookFile, ["#YANEURAOU-DB2016 1.00", "sfen lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1", "7g7f 3c3d 0 20 10", "2g2f none 0 20 5", "5g5f none 0 20 1", "1g1f none 0 20 1", ""].join("\n"));
  await api("PUT", "/api/settings", {
    bookPath: bookFile,
    myNames: ["Q"],
    engine: { path: engine, options: { USI_Hash: 64, Threads: 1, BookFile: "no_book" }, movetimeMs: 60, nodes: 0, multipv: 1 },
    autoAnalyze: true,
  });
  const files = kifuDir
    ? readdirSync(kifuDir).filter((f) => /\.(kif|kifu|ki2|csa|jkf)$/i.test(f)).map((f) => ({ name: f, data: readFileSync(path.join(kifuDir, f)).toString("base64") }))
    : [];
  if (!files.length) {
    // Two short games with Q on each side; in the first Q hangs the bishop on move 3 for the mock engine to find.
    const lines = [
      ["Q", "rival", "2026/09/01", "7g7f 3c3d 8h5e 2b5e 2g2f 8b2b 6i7h 5e4d"],
      ["rival", "Q", "2026/09/02", "7g7f 3c3d 8h3c+ 2a3c 2g2f 4c4d 2f2e 8b4b"],
    ];
    for (const [black, white, date, usi] of lines) {
      const rec = Record.newByUSI("position startpos moves " + usi);
      rec.metadata.setStandardMetadata(RecordMetadataKey.BLACK_NAME, black);
      rec.metadata.setStandardMetadata(RecordMetadataKey.WHITE_NAME, white);
      rec.metadata.setStandardMetadata(RecordMetadataKey.START_DATETIME, date);
      rec.goto(Number.MAX_SAFE_INTEGER);
      rec.append(SpecialMoveType.RESIGN);
      files.push({ name: `${date.replaceAll("/", "")}.kif`, data: Buffer.from(exportKIF(rec)).toString("base64") });
    }
  }
  const imp = await api("POST", "/api/import", { files });
  check(imp.results.every((r) => r.status === "added"), `imported ${imp.results.length} file(s)`);

  // Wait for the background queue.
  const t0 = Date.now();
  for (;;) {
    const s = await api("GET", "/api/analysis");
    if (s.error) throw new Error("analysis error: " + s.error);
    if (!s.running && !s.queued.length) break;
    if (Date.now() - t0 > 10 * 60_000) throw new Error("analysis timeout");
    await new Promise((r) => setTimeout(r, 500));
  }
  const games = await api("GET", "/api/games");
  check(games.every((g) => g.analysis_status === "done"), `all ${games.length} games analysed in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  const cards = await api("GET", "/api/cards");
  console.log(`  ${cards.length} cards, mistakes per game: ${games.map((g) => g.mistakes).join(",")}`);

  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined) });
  // Dark by default (the app follows the system); the light theme gets its own pass at the end.
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, colorScheme: "dark" });
  // The older checks read English; Japanese, the default, and Chinese have their own below.
  const speak = (lang) => page.evaluate((l) => localStorage.setItem("kifu.lang", l), lang).then(() => page.reload());
  await page.addInitScript(() => localStorage.getItem("kifu.lang") ?? localStorage.setItem("kifu.lang", "en"));
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // Web fonts come from Google Fonts; a sandbox without them is not an app error.
  page.on("console", (m) => m.type() === "error" && (m.location().url ?? "").startsWith(base) && errors.push(`${m.text()} ${m.location().url} on ${page.url()}`));
  // Every screenshot also runs an axe accessibility scan of the page.
  const axeSource = readFileSync(path.join(root, "node_modules/axe-core/axe.min.js"), "utf8");
  const a11y = new Map();
  const shot = async (name) => {
    await page.screenshot({ path: path.join(shots, name + ".png"), fullPage: true });
    await page.evaluate(axeSource);
    const r = await page.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa"] }));
    for (const v of r.violations) {
      const e = a11y.get(v.id) ?? { impact: v.impact, help: v.help, pages: new Set(), targets: new Set() };
      e.pages.add(name);
      for (const n of v.nodes.slice(0, 3)) e.targets.add(String(n.target));
      a11y.set(v.id, e);
    }
  };

  // Click a square of the board on the page; `flipped` when white sits at the bottom.
  const clickSquare = async (file, rank, flipped = false) => {
    const pt = await page.evaluate(([f, r]) => {
      const cells = [...document.querySelectorAll(".board.operation > div")].map((d) => d.getBoundingClientRect()).filter((b) => b.width > 0);
      const xs = [...new Set(cells.map((b) => Math.round(b.left)))].sort((a, b) => a - b);
      const ys = [...new Set(cells.map((b) => Math.round(b.top)))].sort((a, b) => a - b);
      const w = cells[0].width, h = cells[0].height;
      return { x: xs[9 - f] + w / 2, y: ys[r - 1] + h / 2 };
    }, flipped ? [10 - file, 10 - rank] : [file, rank]);
    await page.mouse.click(pt.x, pt.y);
    await page.waitForTimeout(150);
  };

  await page.goto(base + "/#/");
  await page.waitForSelector(".recent");
  await page.waitForTimeout(300);
  await shot("01-today");
  check((await page.textContent(".rhead")).includes(`All ${games.length} games`) && (await page.$$(".gc .spark")).length === games.length, "Today lists the games with their eval curves");
  if (cards.length) check((await page.$$(".puzzle .board img.piece-image")).length >= 2, "Today opens on a due card's position");

  // Today's board answers the card: play a pawn move there and land on the card, answered.
  if (cards.length) {
    const flipped = cards[0].side === "white";
    await clickSquare(...(flipped ? [9, 3] : [1, 7]), flipped);
    await clickSquare(...(flipped ? [9, 4] : [1, 6]), flipped);
    await page.waitForFunction(() => location.hash.startsWith("#/review?card="));
    await page.waitForSelector(".grades", { timeout: 20000 });
    check(true, "a move on Today's board answers the card");
  }

  await page.goto(base + "/#/library");
  await page.waitForSelector("table.grid tbody tr");
  check((await page.$$("table.grid tbody tr")).length === games.length, "library lists every game");
  await shot("02-library");
  await page.selectOption("select >> nth=1", "win");
  await page.waitForTimeout(400);
  const wins = (await page.$$("table.grid tbody tr")).length;
  check(wins === games.filter((g) => g.myResult === "win").length, `result filter shows ${wins} wins`);

  const worst = [...games].sort((a, b) => b.mistakes - a.mistakes)[0];
  await page.goto(base + `/#/game/${worst.id}`);
  await page.waitForSelector(".moves li");
  await page.waitForTimeout(500);
  check((await page.$$(".board img.piece-image")).length >= 38, "board renders pieces");
  await page.waitForSelector(".book-mark");
  check((await page.$$(".book-mark")).length >= 1, "game view marks book moves");
  await page.keyboard.press("]");
  await page.waitForTimeout(300);
  await page.click("text=詰みチェック");
  await page.waitForSelector(".mate-result", { timeout: 20000 });
  await page.click("button:has-text('狙い Threat?')");
  await page.waitForSelector(".threat-result", { timeout: 20000 });
  check(/passes:|no passing/.test(await page.textContent(".threat-result")), "the threat check says what the opponent would play");
  await page.click("button:has-text('Candidate moves')");
  await page.waitForFunction(() => /depth [2-9]/.test(document.querySelector(".mdepth")?.textContent ?? ""), null, { timeout: 20000 });
  check((await page.$$(".multipv .mrow")).length >= 1, "candidate moves stream with a rising depth");
  await page.click("button:has-text('Stop')");
  check(/手詰|No forced mate|no mate search|without an answer/.test(await page.textContent(".mate-result")), "mate check answers");
  await shot("03-game");
  check((await page.textContent(".here")).includes("手目"), "keyboard jumps to a mistake");

  for (const [name, text] of [["This game", "Opening and castles"], ["Notes", "Notes on this game"], ["Engine", "Candidate moves"]]) {
    await page.click(`[role=tab]:has-text('${name}')`);
    check(await page.isVisible(`.side-col >> text=${text}`), `the ${name} tab shows its panel`);
  }
  await page.click("summary:has-text('More')");
  check((await page.$$(".menu-list a[download]")).length === 4, "the More menu exports four formats");
  await page.click("button:has-text('Write review note')");
  await page.waitForURL(/#\/notes\/\d+/);
  await page.waitForSelector(".board img.piece-image", { timeout: 10000 });
  check((await page.textContent("body")).includes("悪手 Mistakes"), "review note opens in the notebook with boards");
  await shot("03b-review-note");

  // A KIF with a stored variation: the move list offers it and clicking shows it as a line.
  const branchKif = ["手合割：平手", "先手：Q", "後手：study", "手数----指手---------消費時間--", "   1 ７六歩(77)", "   2 ３四歩(33)+", "   3 ２六歩(27)", "   4 投了", "", "変化：2手", "   2 ８四歩(83)", "*居飛車にする手", "   3 ６八銀(79)", ""].join("\n");
  const branchId = (await api("POST", "/api/import", { text: branchKif })).results[0].id;
  await page.goto(base + `/#/game/${branchId}`);
  await page.waitForSelector(".branch-mark");
  await page.click(".branch-mark");
  await page.waitForSelector(".branch-note");
  check((await page.textContent(".branch-note")).includes("居飛車にする手"), "stored variations open from the move list");
  await shot("03c-branch");

  // Second opinion: the mock engine with naive piece values grades the bishop sacrifice differently.
  await api("PUT", "/api/settings", { engine2: { path: engine, options: { Style: "naive" }, movetimeMs: 60 } });
  await page.goto(base + `/#/game/${worst.id}`);
  await page.waitForSelector(".second button");
  await page.click(".second button:has-text('Compare')");
  await page.waitForSelector(".second .dis li, .second :text('agree on every move')", { timeout: 30000 });
  check(/Agreement \d+%/.test(await page.textContent(".second")), "the second engine's comparison shows an agreement rate");
  await shot("03d-second-opinion");
  await api("PUT", "/api/settings", { engine2: { path: "", options: {}, movetimeMs: 1000 } });

  // A mistake that ignored a threat gets 狙 in the move list.
  const { Record: Rec2, RecordMetadataKey: Key2 } = await import("tsshogi");
  const threatRec = Rec2.newByUSI("position sfen 4k4/9/9/3b5/9/9/P8/7R1/4K4 b - 1 moves 9g9f 6d2h+");
  threatRec.metadata.setStandardMetadata(Key2.BLACK_NAME, "Q");
  threatRec.metadata.setStandardMetadata(Key2.WHITE_NAME, "threat demo");
  const threatId = (await api("POST", "/api/import", { text: exportKIF(threatRec) })).results[0].id;
  await api("POST", "/api/analysis", { ids: [threatId] });
  for (let i = 0; i < 100 && (await api("GET", "/api/analysis")).running; i++) await new Promise((r) => setTimeout(r, 200));
  await page.goto(base + `/#/game/${threatId}`);
  await page.waitForSelector(".moves .mark.threat", { timeout: 20000 });
  check((await page.getAttribute(".moves .mark.threat", "title")).includes("２八角成"), "a mistake that ignored a threat is tagged 狙 in the move list");
  await page.click('.moves li[data-ply="0"]');
  await page.waitForSelector(".missed-threat");
  await shot("03e-missed-threat");
  // Leave the game page before deleting it, or its live refresh asks for the deleted game.
  await page.goto(base + "/#/");
  await page.waitForSelector(".recent");
  await api("DELETE", `/api/games/${threatId}`);

  await page.goto(base + "/#/review");
  await api("DELETE", `/api/games/${branchId}`);
  await page.waitForTimeout(800);
  await shot("04-review");
  if (cards.length) {
    await page.click("text=Show answer");
    await page.waitForSelector(".grades");
    await shot("05-review-answer");
    await page.click(".grade >> nth=2");
    await page.waitForTimeout(300);
    const counts = await api("GET", "/api/cards/counts");
    check(counts.reviewedToday === 1, "rating a card records a review");
    if (cards.length === 1) {
      await page.waitForSelector(".session");
      check((await page.textContent(".session")).includes("This session: 1 card"), "review ends with a session summary");
    }
    await page.goto(base + "/#/");
    await page.waitForSelector(".cal .day.l1");
    check((await page.textContent(".streak")).includes("1 day in a row"), "Today shows the review streak");
    await shot("04b-today-streak");
  }

  if (cards.length) {
    // Build a deck from the cards against one opponent and save it.
    await page.goto(base + "/#/review");
    await page.waitForSelector(".page-head select");
    await page.selectOption(".page-head select >> nth=0", "custom");
    await page.waitForSelector(".builder");
    const oppOption = await page.$eval(".builder select >> nth=1", (el) => [...el.options].find((o) => o.value)?.value ?? "");
    check(!!oppOption, "the deck builder offers the opponents that have cards");
    await page.selectOption(".builder select >> nth=1", oppOption);
    await page.fill(".builder input", "e2e deck");
    await page.click("button:has-text('Save as deck')");
    await page.waitForSelector("button:has-text('Delete deck')");
    check((await page.$$eval(".page-head select >> nth=0 >> option", (os) => os.map((o) => o.textContent))).some((t) => t?.startsWith("e2e deck")), "a saved deck appears in the deck menu");
    await shot("04c-review-deck");
  }

  await page.goto(base + "/#/stats");
  await page.waitForSelector(".tiles");
  await page.waitForTimeout(300);
  await shot("06-stats");
  check((await page.textContent("body")).includes("Mistakes by kind of move"), "stats shows mistakes by kind of move");
  const opp = games.find((g) => g.opponent)?.opponent;
  if (opp) {
    await page.goto(base + `/#/player/${encodeURIComponent(opp)}`);
    await page.waitForSelector(".game");
    check((await page.$$(".game")).length === games.filter((g) => g.opponent === opp).length, "player profile lists games vs that opponent");
    await shot("06c-player");
    await page.click("button:has-text('Write prep sheet')");
    await page.waitForURL(/#\/notes\/\d+/);
    await page.waitForFunction(() => document.body.textContent?.includes("対策 vs") && document.body.textContent?.includes("作戦 Plan"));
    check((await page.textContent("body")).includes("Their openings"), "a prep sheet for the opponent is written into the notebook");
    await shot("06f-prep");
    await page.goto(base + `/#/player/${encodeURIComponent(opp)}`);
    await page.waitForSelector(".game");
    await page.click("text=Openings against them");
    await page.waitForSelector(".chip.opp");
    await page.waitForTimeout(300);
    const vsGames = (await api("GET", `/api/explorer?opponent=${encodeURIComponent(opp)}`)).games;
    check((await page.textContent(".summary .stat")).trim() === String(vsGames) && vsGames <= games.filter((g) => g.opponent === opp).length, "explorer filters to one opponent");
  }

  await page.goto(base + "/#/explorer");
  await page.waitForSelector("table.moves tbody tr");
  check((await page.$$("table.moves tbody tr")).length >= 1, "explorer lists first moves");
  await page.waitForSelector("table.moves .tag:has-text('定跡')");
  check((await page.$$(".book-only .chip")).length >= 1, "explorer shows book moves");
  await page.click("table.moves tbody tr >> nth=0");
  await page.waitForFunction(() => location.hash.includes("moves="));
  await page.waitForSelector("table.moves tbody tr, .empty");
  await page.waitForTimeout(400);
  check((await page.$$(".crumbs a")).length === 2, "clicking a move walks the tree");
  await shot("06b-explorer");

  // Study board: open the worst game's line from the game view, let the engine look, play its move.
  await page.goto(base + `/#/game/${worst.id}`);
  await page.waitForSelector(".moves li");
  await page.click(".actions a:has-text('Study board')");
  await page.waitForURL(/#\/board\?/);
  await page.waitForSelector(".moves li");
  check((await page.$$(".moves li")).length === worst.move_count + 1, "study board opens with the game's line");
  await page.click(".moves li[data-index=\"2\"]");
  await page.waitForSelector(".lrow", { timeout: 20000 });
  check((await page.$$(".lrow")).length >= 1, "study board shows engine lines");
  await page.waitForFunction(() => /depth [2-9]/.test(document.querySelector(".depth")?.textContent ?? ""), null, { timeout: 20000 });
  check(true, "study board streams a deepening search");
  await page.click(".depth button:has-text('Stop')");
  await page.waitForSelector(".depth button:has-text('Think again')");
  check(true, "stopping the search keeps its lines");
  await page.click(".lrow >> nth=0");
  await page.waitForFunction(() => document.querySelector(".moves li.on")?.getAttribute("data-index") === "3");
  check(/[?&]moves=/.test(await page.evaluate(() => location.hash)), "playing on the study board keeps the line in the URL");
  const boardMoves = (await page.$$(".moves li")).length;
  await page.reload();
  await page.waitForSelector(".moves li.on[data-index=\"3\"]");
  check((await page.$$(".moves li")).length === boardMoves, "the study board line survives a reload");
  // The engine's move differs from the game's ☗5五角, so the game line is kept as a variation.
  check((await page.$$(".alt-mark")).length === 1, "a different move starts a variation and keeps the old line");
  await page.click("button:has-text('Save into the game')");
  await page.waitForFunction(() => document.querySelector(".toast")?.textContent?.includes("variation"));
  const savedBranches = await api("GET", `/api/games/${worst.id}/branches`);
  check(savedBranches.length >= 1, "study board variations save into the game");
  await page.click(".alt-mark");
  await page.waitForFunction(() => document.querySelectorAll(".alt-mark").length === 1 && document.querySelector(".moves li.on")?.getAttribute("data-index") === "3");
  check((await page.$$(".moves li")).length === worst.move_count + 1, "the 変 chip switches back to the game line");
  await shot("06d-board");
  await page.fill("#board-input", "lnsgkgsnl/1r5b1/ppppppppp/9/9/2P6/PP1PPPPPP/1B5R1/LNSGKGSNL w - 2");
  await page.click("button:has-text('Set up')");
  await page.waitForFunction(() => document.querySelectorAll(".moves li").length === 1);
  check((await page.textContent(".sfen")).includes("2P6"), "the study board sets up a pasted SFEN");
  await page.click(".lrow >> nth=0", { timeout: 20000 });
  await page.waitForFunction(() => document.querySelectorAll(".moves li").length === 2);
  await page.click("button:has-text('Save as game')");
  await page.waitForFunction(() => location.hash.startsWith("#/game/"));
  const savedId = Number((await page.evaluate(() => location.hash)).split("/")[2]);
  check((await api("GET", `/api/games/${savedId}`)).plies.length === 2, "a study board line saves as a game");
  // Leave the game page first, or its live refresh asks for the deleted game.
  await page.goto(base + "/#/");
  await page.waitForSelector(".recent");
  await api("DELETE", `/api/games/${savedId}`);

  const p = await api("POST", "/api/pages", {
    notebook: "四間飛車",
    title: "Demo page",
    body: `# Demo\n\nA position from a game:\n\n:::shogi-view{game=${worst.id} ply=${worst.turning_ply ?? 10}}\n:::\n\nAn excerpt:\n\n:kifu[game:${worst.id}]{start=1 stop=12}\n\nFrom moves:\n\n:::shogi-view{move=4}\nposition startpos moves 7g7f 3c3d 2g2f 4c4d 2f2e\n:::\n`,
  });
  await page.goto(base + `/#/notes/${p.id}`);
  await page.waitForSelector(".note-board");
  await page.waitForTimeout(800);
  check((await page.$$(".note-board")).length === 3, "notebook renders three board blocks");
  await shot("07-notebook");
  await page.click("text=This week's report");
  await page.waitForFunction(() => document.body.textContent?.includes("週報") && document.body.textContent?.includes("練習 Practice"));
  check(true, "weekly report page is written into the notebook");
  await shot("07b-weekly");

  // Record an over-the-board game by clicking squares: ☗7六歩 △3四歩, then save.
  await page.goto(base + "/#/record");
  await page.waitForSelector(".board.operation", { state: "attached" });
  await page.waitForTimeout(400);
  await clickSquare(7, 7);
  await clickSquare(7, 6);
  await clickSquare(3, 3);
  await clickSquare(3, 4);
  check((await page.$$(".moves li")).length === 2, "recording a game by clicking moves");
  await page.fill("input[placeholder=name] >> nth=0", "Q");
  await page.fill("input[placeholder=name] >> nth=1", "club rival");
  await shot("08a-record");
  await page.click("text=Save to library");
  await page.waitForFunction(() => location.hash.startsWith("#/game/"));
  check((await api("GET", "/api/games")).length === games.length + 1, "recorded game is saved to the library");

  // Mark the first move as dubious; the mark shows in the move list and is saved.
  const recordedId = (await page.evaluate(() => location.hash)).split("/")[2].split("?")[0];
  await page.click(".moves li[data-ply=\"1\"]");
  await page.click(".umarks .chip[title=Dubious]");
  await page.waitForSelector(".moves .umark");
  check((await api("GET", `/api/games/${recordedId}`)).plies[1].user_mark === "?!", "marking a move with ?! saves it");

  // Set up a position by hand on the study board: tsume template, a piece from ☖'s stand to ☗'s, then onto 1九.
  await page.goto(base + "/#/board");
  await page.waitForSelector(".moves li");
  await page.click("button:has-text('Edit position')");
  await page.waitForSelector(".edit");
  await page.selectOption(".edit select", { label: "詰将棋 Tsume (one king)" });
  await page.waitForTimeout(300);
  const handPointers = (i) => page.$$(`.hand.operation >> nth=${i} >> div`);
  // The stand's touch area sits over its pieces for hit tests, so click the piece element itself.
  await (await handPointers(1))[1].dispatchEvent("click");
  await (await handPointers(0))[0].dispatchEvent("click");
  await page.waitForTimeout(200);
  await (await handPointers(0))[1].dispatchEvent("click");
  await clickSquare(1, 9);
  check((await page.$$(".problems li")).length === 0, "a hand-made position with one king passes the checks");
  await shot("06e-board-edit");
  await page.click(".edit button:has-text('Done')");
  await page.waitForSelector(".lrow", { timeout: 20000 });
  const editedSfen = new URLSearchParams((await page.evaluate(() => location.hash)).split("?")[1]).get("sfen") ?? "";
  check(/^4k4\/9\/9\/9\/9\/9\/9\/9\/[A-Z]{1}8 b /.test(editedSfen) || /^4k4\/9\/9\/9\/9\/9\/9\/9\/8[A-Z] b /.test(editedSfen), `the edited position becomes the board's start (${editedSfen})`);

  // Saved study: comment a move, save, reopen by id, then embed it in a notebook page.
  await page.goto(base + "/#/board");
  await page.waitForSelector(".lrow", { timeout: 20000 });
  await page.click(".lrow >> nth=0");
  await page.waitForFunction(() => document.querySelectorAll(".moves li").length === 2);
  await page.fill("#board-comment", "e2e: the engine's first choice");
  await page.fill("#new-study-title", "e2e study");
  await page.click("button:has-text('Save study')");
  await page.waitForFunction(() => /^#\/board\/\d+/.test(location.hash));
  const studyHash = await page.evaluate(() => location.hash);
  const studyIdE2e = Number(studyHash.split("/")[2].split("?")[0]);
  // A later edit saves itself.
  await page.click(".moves li[data-index=\"0\"]");
  await page.fill("#board-comment", "e2e: start position note");
  await page.waitForFunction(() => document.querySelector(".study-title [role=status]")?.textContent === "Saved", null, { timeout: 10000 });
  await page.reload();
  await page.waitForSelector(".moves li[data-index=\"1\"]");
  await page.click(".moves li[data-index=\"1\"]");
  check((await page.inputValue("#board-comment")) === "e2e: the engine's first choice", "a saved study keeps its move comments after a reload");
  check((await page.inputValue("#study-title")) === "e2e study" && (await page.textContent(".studies")).includes("e2e study"), "the saved study is listed by title");
  await shot("06g-study");
  await page.click("button:has-text('Add to notebook')");
  await page.waitForSelector("dialog[open]");
  await page.fill("dialog[open] input[required]", "e2e study page");
  await page.click("dialog[open] button:has-text('Add')");
  await page.waitForFunction(() => !document.querySelector("dialog[open]"));
  const studyPage = (await api("GET", "/api/pages")).find((x) => x.title === "e2e study page");
  check((await api("GET", `/api/pages/${studyPage.id}`)).body.includes(`:::shogi-study{id=${studyIdE2e}}`), "Add to notebook embeds the saved study");
  await page.goto(base + `/#/notes/${studyPage.id}`);
  await page.waitForSelector(".study-block .comment");
  await page.click(".study-block button[aria-label='Next move']");
  await page.waitForFunction(() => document.querySelector(".study-block .comment")?.textContent?.includes("first choice"));
  check(true, "the embedded study steps through its moves with their comments");

  // Drill a study: ☗7六歩 right, then a wrong move where the study plays ☗2六歩, which comes back at the end.
  const drillStudy = await api("POST", "/api/studies", {
    title: "e2e drill",
    start_sfen: "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1",
    tree: { usi: "", children: [{ usi: "7g7f", children: [{ usi: "3c3d", children: [{ usi: "2g2f", comment: "居飛車で", children: [] }] }] }] },
  });
  await page.goto(base + `/#/drill/${drillStudy.id}?side=black`);
  await speak("ja");
  await page.waitForSelector(".prompt");
  await page.waitForTimeout(300);
  check((await page.textContent(".spread")).includes("1 / 2"), "the drill asks each ☗ position of the study");
  await clickSquare(7, 7);
  await clickSquare(7, 6);
  await page.waitForSelector(".verdict.good");
  check(!(await page.$("button:has-text('次へ')")), "a right answer in a drill has no Next button");
  await page.waitForSelector(".prompt", { timeout: 5000 });
  check((await page.textContent(".spread")).includes("2 / 2"), "a right answer in a drill moves on by itself");
  await page.waitForTimeout(300);
  await clickSquare(5, 7);
  await clickSquare(5, 6);
  await page.waitForSelector(".verdict.bad");
  check((await page.textContent(".box")).includes("居飛車で"), "a missed drill position shows the study's move and comment");
  await shot("06h-drill");
  await page.click("button:has-text('次へ')");
  await page.waitForFunction(() => document.querySelector(".spread")?.textContent?.includes("3 / 3"));
  check(true, "a missed position is asked again before the session ends");
  await api("DELETE", `/api/studies/${drillStudy.id}`);

  // Learn: a wrong answer with its reason, a hint, the right move, a scripted reply, and the place kept after a reload.
  await page.goto(base + "/#/learn");
  await speak("ja");
  await page.waitForSelector(".chapter li a");
  const lessonCount = (await page.$$(".chapter li a")).length;
  check(lessonCount >= 25 && (await page.textContent(".page-head")).includes("最初のレッスンから始める"), `the course lists its ${lessonCount} lessons`);
  await page.click(".page-head .btn.primary");
  await page.waitForFunction(() => location.hash === "#/lesson/board");
  await page.waitForSelector(".steps");
  await page.click("button:has-text('次へ')");
  await page.click("button:has-text('次へ')");
  await page.click(".choice:has-text('1五')");
  await page.waitForSelector(".verdict.bad");
  await page.click(".choice:has-text('5一')");
  await page.waitForSelector(".verdict.good");
  check(!(await page.$("button:has-text('次へ')")), "a right answer in a lesson has no Next button");
  await page.waitForFunction(() => document.querySelector(".steps button.on")?.textContent === "4", null, { timeout: 16000 });
  await page.waitForTimeout(300);
  await clickSquare(3, 7);
  await clickSquare(3, 6);
  await page.waitForSelector(".verdict.bad");
  check((await page.textContent(".feedback")).includes("筋は右から数える"), "a wrong move in a lesson says why");
  await shot("06i-lesson-wrong");
  await page.reload();
  await page.waitForSelector(".steps button.on");
  check((await page.textContent(".steps button.on")) === "4", "a lesson resumes at the step it was left on");
  await page.click("button:has-text('ヒント')");
  check(await page.isVisible(".hint"), "a lesson gives a hint");
  await clickSquare(7, 7);
  await clickSquare(7, 6);
  await page.waitForSelector(".verdict.good");
  await page.waitForSelector("a:has-text('次へ：歩・香・桂')", { timeout: 16000 });
  check((await page.textContent(".box")).includes("角の斜めの道"), "a finished lesson keeps the last explanation on the page");
  for (let i = 0; i < 20 && !(await api("GET", "/api/lessons"))[0]?.done_at; i++) await new Promise((r) => setTimeout(r, 100));
  check((await api("GET", "/api/lessons")).some((l) => l.lesson === "board" && l.done_at), "finishing a lesson is saved on the server");
  // A mate in three: my move, the scripted reply, and the mate; then a promotion.
  await api("PUT", "/api/lessons/mate-in-three", { step: 1 });
  await page.goto(base + "/#/lesson/mate-in-three");
  await page.waitForSelector(".steps button.on");
  check((await page.textContent(".steps button.on")) === "2", "a lesson opens at the furthest step reached");
  await page.click("button:has-text('ヒント')");
  await page.click("button:has-text('答えを見る')");
  await page.waitForFunction(() => document.querySelector(".feedback")?.textContent?.includes("相手の応手は ☖２一玉"));
  await page.click("button:has-text('ヒント')");
  await page.click("button:has-text('答えを見る')");
  await page.waitForSelector("button:has-text('次へ')");
  check((await page.textContent(".feedback")).includes("一段目に追い"), "a lesson plays through a mate in three with the opponent's reply");
  await shot("06j-lesson-mate");
  await page.goto(base + "/#/learn");
  await page.waitForSelector(".chapter .res.win");
  check((await page.textContent(".page-head")).includes("続きから：三手詰") && (await page.textContent(".sub")).includes("レッスン中 1 完了"), "the course shows what's done and where to go on");
  await shot("06k-learn");
  // The course in Chinese: the choice is kept, and an answer already given changes language with the page.
  await page.click(".sidebar .langs button:has-text('中文')");
  await page.waitForFunction(() => document.querySelector(".page-head")?.textContent.includes("繼續") && document.querySelector(".chapters"));
  check((await page.textContent(".page-head")).includes("繼續：三手詰") && (await page.textContent(".chapters")).includes("認識棋子"), "the course can be read in Chinese");
  await shot("06m-learn-zh");
  await page.goto(base + "/#/lesson/mate");
  await page.waitForSelector(".steps");
  await page.click(".btn:has-text('下一節')");
  await page.click(".choice:has-text('每一格都被控制了')");
  check((await page.textContent(".feedback")).includes("金本身可以被吃掉"), "a lesson answers in Chinese");
  await shot("06n-lesson-zh");
  await page.click(".sidebar .langs button:has-text('English')");
  check((await page.textContent(".feedback")).includes("the gold itself can be taken"), "switching the language keeps the answer on the page");
  await page.click(".sidebar .langs button:has-text('日本語')");
  await page.goto(base + "/#/learn");
  await page.waitForSelector(".chapter li a");
  // Opening lines: browse one, then drill it, which saves it as a study once.
  await page.click(".page-head a:has-text('定跡')");
  await page.waitForSelector(".group li");
  check((await page.$$(".group li")).length === Object.keys(JSON.parse(readFileSync(new URL("../../src/core/joseki/lines.json", import.meta.url), "utf8"))).length, "the opening lines are listed");
  await page.fill("input[aria-label='定跡を探す']", "相振り");
  await page.waitForFunction(() => document.querySelectorAll(".panel.group").length === 1);
  await page.click("a[aria-label='相振り飛車：向かい飛車の攻め方の局面 1']");
  await page.waitForSelector("a:has-text('定跡に戻る')");
  check((await page.textContent(".page")).includes("９五歩"), "a line from later in the game opens at its own position");
  await page.click("a:has-text('定跡に戻る')");
  await page.waitForSelector(".group li");
  await shot("06l-joseki");
  await page.click("a[aria-label='対四間飛車：棒銀を並べる']");
  await page.waitForSelector("a:has-text('定跡に戻る')");
  check((await page.textContent(".page")).includes("４二飛"), "an opening opens on the study board with its moves");
  await page.waitForFunction(() => document.querySelector("#board-comment")?.value.includes("四間飛車"));
  check(true, "an opening brings the reasons for its moves");
  await page.click("a:has-text('定跡に戻る')");
  for (let i = 0; i < 2; i++) {
    await page.waitForSelector(".group li button:not([disabled])");
    await page.click("button[aria-label='対四間飛車：棒銀を練習する']");
    await page.waitForSelector(".board.operation", { state: "attached" });
    if (!i) await page.goto(base + "/#/joseki");
  }
  const josekiStudies = (await api("GET", "/api/studies")).filter((s) => s.title === "対四間飛車：棒銀");
  check(josekiStudies.length === 1, "drilling an opening twice keeps one study");
  check(JSON.stringify((await api("GET", `/api/studies/${josekiStudies[0].id}`)).tree).includes("森安流"), "the study has the reasons for the moves");
  // Every page in Japanese and Chinese: no text missing, no English left over.
  // Names, and what the English part above wrote.
  const names = /rival|bioshogi|[Rr]uby|^Q\b|e2e |Demo page|^\/|^\w+=\d/;
  for (const lang of ["ja", "zh"]) {
    await page.goto(base + "/#/");
    await speak(lang);
    const left = [];
    for (const hash of ["", "library", `game/${worst.id}?ply=40`, "explorer", "stats", "review", "puzzles", "repertoire", "judge", "recall", `guess?game=${worst.id}&side=black`, "learn", "board", "settings", "record", `practice?game=${worst.id}&ply=20`]) {
      await page.goto(`${base}/#/${hash}`);
      await page.waitForTimeout(500);
      const texts = await page.evaluate(() => {
        const out = [];
        const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n; (n = walk.nextNode()); ) if (n.parentElement.checkVisibility() && !n.parentElement.closest("script, style, code, pre, textarea, .langs")) out.push(n.data.trim());
        for (const e of document.querySelectorAll("[aria-label], [title], [placeholder]")) for (const a of ["aria-label", "title", "placeholder"]) if (e.getAttribute(a)) out.push(e.getAttribute(a));
        return out;
      });
      left.push(...texts.filter((s) => /\$t\(|^[a-z]\w+\.[a-z]\w+$/.test(s) || (/[A-Za-z]{3,}/.test(s) && !/[\u3040-\u9fff]/.test(s) && !names.test(s))).map((s) => `${hash}: ${s}`));
    }
    check(!left.length, `the pages are all in ${lang === "ja" ? "Japanese" : "Chinese"}${left.length ? ": " + [...new Set(left)].join(" | ") : ""}`);
  }
  await speak("en");
  await api("DELETE", `/api/studies/${josekiStudies[0].id}`);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [hash, ready, name] of [["/#/learn", ".chapter li a", "09c-phone-learn"], ["/#/joseki", ".group li", "09e-phone-joseki"], ["/#/lesson/mate-in-three", ".steps", "09d-phone-lesson"]]) {
    await page.goto(base + hash);
    await page.waitForSelector(ready);
    await page.waitForTimeout(400);
    check(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), `${hash} has no horizontal scroll at phone width`);
    await shot(name);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });

  // Guess the moves of the game just recorded: ☗7六歩 is what was played.
  await page.goto(base + `/#/guess?game=${recordedId}&side=black`);
  await page.waitForSelector(".board.operation", { state: "attached" });
  await page.waitForTimeout(400);
  await clickSquare(7, 7);
  await clickSquare(7, 6);
  await page.waitForSelector(".result", { timeout: 20000 });
  check((await page.textContent(".status")).includes("Same as the game"), "guess mode recognises the game move");
  await shot("08b-guess");
  await page.locator("body").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(200);
  check((await page.textContent(".status")).includes("1 of 1 matched"), "→ moves on, to the end of a short game");

  // The same game from memory: a wrong move first, then the right one, then the rest shown.
  await page.goto(base + "/#/recall");
  await page.waitForSelector(".games li");
  await shot("08c-recall-list");
  await page.goto(base + `/#/recall?game=${recordedId}`);
  await page.waitForSelector(".board.operation", { state: "attached" });
  await page.waitForTimeout(400);
  await clickSquare(2, 7);
  await clickSquare(2, 6);
  await page.waitForFunction(() => document.querySelector(".status")?.textContent?.includes("Try again"));
  check(true, "a move that wasn't played is refused");
  await clickSquare(7, 7);
  await clickSquare(7, 6);
  await page.waitForFunction(() => !document.querySelector(".status")?.textContent?.includes("Try again"));
  while (await page.locator("text=Show the move").count()) await page.click("text=Show the move");
  await page.waitForSelector("text=The first one forgotten was move 1.");
  check((await api("GET", `/api/games/${recordedId}/recall`))[0]?.missed[0] === 1, "what was forgotten is saved");
  await shot("08d-recall");

  // Judge a position: the answer shows only after judging.
  // The other games here are too short to ask about, so one of 24 moves is added for this.
  const longMoves = Array.from({ length: 24 }, (_, i) => ["2h3h", "8b7b", "3h2h", "7b8b"][i % 4]).join(" ");
  const longRec = Rec2.newByUSI(`position startpos moves ${longMoves}`);
  longRec.metadata.setStandardMetadata(Key2.BLACK_NAME, "Q");
  longRec.metadata.setStandardMetadata(Key2.WHITE_NAME, "judge demo");
  const longId = (await api("POST", "/api/import", { text: exportKIF(longRec) })).results[0].id;
  await api("POST", "/api/analysis", { ids: [longId] });
  for (let i = 0; i < 100 && (await api("GET", `/api/games/${longId}`)).analysis_status !== "done"; i++) await page.waitForTimeout(100);
  await page.goto(base + "/#/judge");
  await page.waitForSelector(".band");
  check((await page.locator(".answer").count()) === 0, "the evaluation is hidden until I judge");
  await page.keyboard.press("3");
  await page.waitForSelector(".answer .verdict");
  check((await page.locator(".band.actual").count()) === 1 && (await page.locator(".band.guess").count()) === 1, "judging shows my answer and the engine's");
  await shot("08e-judge");
  await page.setViewportSize({ width: 390, height: 800 });
  await page.waitForTimeout(300);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "judging fits a phone");
  await shot("08f-judge-phone");
  await api("DELETE", `/api/games/${longId}`);
  await page.setViewportSize({ width: 1440, height: 1000 });

  // Play the opening position out against the engine: ☗7六歩, and the engine answers.
  await page.goto(base + "/#/practice?sfen=" + encodeURIComponent("lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1"));
  await page.waitForSelector(".board.operation", { state: "attached" });
  await page.waitForTimeout(400);
  await clickSquare(7, 7);
  await clickSquare(7, 6);
  await page.waitForFunction(() => document.querySelectorAll(".moves li").length === 2, null, { timeout: 20000 });
  check((await page.textContent(".status")).includes("Your move"), "engine answers in practice mode");
  await shot("08b-practice");

  // Win it again: a rook up, the drill keeps the winning chances in view.
  await page.goto(base + "/?convert#/practice?goal=convert&back=stats&sfen=" + encodeURIComponent("lnsgkgsnl/7b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1"));
  await page.waitForSelector(".board.operation", { state: "attached" });
  await page.waitForTimeout(400);
  check((await page.textContent("h1")).includes("Win it again"), "convert drill opens from a won position");
  await clickSquare(7, 7);
  await clickSquare(7, 6);
  await page.waitForFunction(() => document.querySelectorAll(".moves li").length === 2, null, { timeout: 20000 });
  check(!(await page.$(".warning")) && /chances (8|9)\d%/.test(await page.textContent(".side")), "convert drill shows the winning chances kept");

  await page.goto(base + "/#/puzzles");
  await page.waitForSelector(".grid, .empty");
  check(!(await page.textContent(".page")).includes("Loading"), "mate puzzles page loads");
  await shot("08c-puzzles");
  await page.goto(base + "/#/practice?goal=mate&mate=1&sfen=" + encodeURIComponent("4k4/9/4P4/9/9/9/9/9/9 b G2r2b3g4s4n4l17p 1"));
  await page.waitForSelector("h1");
  check((await page.textContent("h1")).includes("Mate in 1"), "a puzzle opens in mate mode");
  await shot("08d-puzzle");

  // A tsume collection from a file of SFEN lines, as shogimap-crawler writes them.
  const tsumeFile = path.join(data, "1te.txt");
  writeFileSync(tsumeFile, ["8k/9/8P/9/9/9/9/9/9 b G 1 moves G*1b", "4k4/9/4P4/9/9/9/9/9/9 b G 1 moves G*5b", ""].join("\n"));
  await page.goto(base + "/#/puzzles?tab=tsume");
  await page.waitForSelector(".importer");
  await page.setInputFiles('.importer input[type="file"]', tsumeFile);
  await page.waitForFunction(() => document.querySelectorAll(".card").length === 2);
  check((await page.textContent(".cols")).includes("1te"), "tsume file becomes a collection");
  await shot("08g-tsume");
  await page.click(".card >> text=Solve");
  // The puzzle page has an h1 too: wait for the practice page itself.
  await page.waitForFunction(() => location.hash.startsWith("#/practice") && document.querySelector("h1")?.textContent?.includes("Mate in"), null, { timeout: 10000 }).catch(() => {});
  check((await page.textContent("h1")).includes("Mate in 1"), "a collection problem opens in mate mode");
  // Solve it: drop the gold from the hand onto 1二.
  await page.waitForSelector(".board.operation", { state: "attached" });
  await page.waitForTimeout(400);
  // The hand's click targets are laid out by size, so click where the gold is drawn.
  const gold = await page.locator(".hand.front img.piece-image").first().boundingBox();
  await page.mouse.click(gold.x + gold.width / 2, gold.y + gold.height / 2);
  await page.waitForTimeout(150);
  await clickSquare(1, 2);
  await page.waitForFunction(() => /詰み/.test(document.querySelector(".status")?.textContent ?? ""), null, { timeout: 20000 }).catch(async () => {
    await shot("08h-debug");
    console.log("status:", await page.textContent(".status"), "| moves:", await page.textContent(".moves"));
  });
  const solvedCol = (await api("GET", "/api/tsume")).find((c) => c.collection === "1te");
  check(solvedCol?.solved === 1, "solving a tsume problem on the board records it");
  await shot("08h-tsume-solved");

  // A whole book as shogimap-crawler writes it: one good problem, one whose answer doesn't mate.
  const scanFile = path.join(data, "book.json");
  writeFileSync(
    scanFile,
    JSON.stringify({
      isPdf: true,
      problems: [
        { number: 1, kind: "tsume", sfen: "8k/9/8P/9/9/9/9/9/9 b 2G 1", moves: ["G*1b"], source: "book" },
        { number: 2, kind: "tsume", sfen: "4k4/9/4P4/9/9/9/9/9/9 b G 1", moves: ["G*4b"], source: "book", bookCorrections: [{ ply: 1 }] },
      ],
    }),
  );
  await page.goto(base + "/#/puzzles?tab=tsume");
  await page.waitForSelector(".importer");
  await page.setInputFiles('.importer input[type="file"]', scanFile);
  await page.click(".chip:has-text('1 to look at')");
  await page.waitForSelector(".note:has-text('end in mate')");
  const doubtful = await page.textContent(".grid");
  check((await page.$$(".card")).length === 1 && doubtful.includes("第2問") && doubtful.includes("Compare with the book"), "an answer that doesn't mate is pointed out");
  await shot("08i-tsume-doubt");
  // Wrong tries: the king's way out is played, and a move that isn't check is refused.
  await page.click(".chip:has-text('1 to look at')");
  await page.click(".card:has-text('第1問') >> text=Solve");
  await page.waitForSelector(".board.operation", { state: "attached" });
  await page.waitForTimeout(400);
  const dropGold = async (file, rank) => {
    const g = await page.locator(".hand.front img.piece-image").first().boundingBox();
    await page.mouse.click(g.x + g.width / 2, g.y + g.height / 2);
    await page.waitForTimeout(150);
    await clickSquare(file, rank);
  };
  await dropGold(2, 1);
  await page.waitForSelector(".warning");
  check(/☖２一玉.*(gets away|no mate)/.test(await page.textContent(".warning")), "a wrong move in a tsume shows how the king gets away");
  await shot("08j-tsume-escape");
  await page.click("text=Take back");
  await page.waitForTimeout(300);
  await dropGold(5, 5);
  await page.waitForSelector(".status.stuck");
  check((await page.textContent(".warning")).includes("isn't check"), "a move that isn't check is refused in a tsume");
  await page.click("text=Take back");
  await page.waitForTimeout(300);
  await dropGold(1, 2);
  await page.waitForSelector(".status.won");
  check(true, "the right move solves it after wrong tries");

  await page.goto(base + "/#/repertoire");
  await page.waitForSelector(".layout, .empty");
  check(!(await page.textContent(".page")).includes("Loading"), "opening drill loads");
  if (await page.$(".layout")) {
    await page.waitForTimeout(400);
    await clickSquare(7, 7);
    await clickSquare(7, 6);
    await page.waitForSelector(".verdict");
    check(/Good|Not one/.test(await page.textContent(".verdict")), "opening drill judges a move");
  }
  await shot("08e-drill");

  // A mistake comes with checked reasons, on the game and on its card.
  const reasoned = [];
  for (const g of await api("GET", "/api/games")) for (const p of (await api("GET", `/api/games/${g.id}`)).plies) if (p.why.length) reasoned.push([g.id, p.ply, p.why]);
  console.log("reasons:", reasoned.length, reasoned.slice(0, 5).map((r) => r[2].map((f) => f.text).join(" / ")));
  if (reasoned.length) {
    await page.goto(base + `/#/game/${reasoned[0][0]}?ply=${reasoned[0][1]}`);
    await page.waitForSelector(".why li");
    check((await page.textContent(".why")).includes(reasoned[0][2][0].text), "a mistake shows why it was one");
    await shot("03g-why");
  }

  // Strategy tags from (a mock of) bioshogi: turned on in Settings, shown on the game, used as a filter.
  if (process.platform !== "win32") {
    await api("PUT", "/api/settings", { bioshogi: { enabled: true, path: "", ruby: path.join(root, "tools/mock-bioshogi.mjs") } });
    for (let i = 0; i < 100 && ((s) => s.running || s.untagged)(await api("GET", "/api/tagger")); i++) await new Promise((r) => setTimeout(r, 100));
    const tag = (await api("GET", "/api/facets")).autoTags.find((t) => t.kind === "technique");
    await page.goto(base + `/#/library?tag=${encodeURIComponent(tag.value)}`);
    await page.waitForFunction((n) => document.querySelectorAll("table.grid tbody tr").length === n, tag.n);
    check(true, "the library filters by a bioshogi tag");
    await page.click("table.grid tbody tr");
    await page.click("[role=tab]:has-text('This game')");
    await page.click(`.auto-tags a:has-text('${tag.value}')`);
    check(!(await page.textContent(".here")).startsWith("0手目"), "clicking a bioshogi tag jumps to its move");
    await shot("03f-strategy-tags");
  }

  await page.goto(base + "/#/settings");
  await page.waitForSelector("form");
  // Served to a browser there is no file dialog, so no button; with one, the chosen path fills the field.
  await page.waitForTimeout(300);
  check((await page.locator("button:has-text('Choose…')").count()) === 0, "without a file dialog, paths are typed");
  await page.route("**/api/pick", (r) => r.fulfill({ json: r.request().method() === "GET" ? { available: true } : { paths: { engine: ["/opt/engines/new"], watch: ["/kifu/a", "/kifu/b"] }[r.request().postDataJSON().kind] ?? [] } }));
  await page.reload();
  await page.click("button[aria-label='Choose: USI engine executable (full path)'] >> nth=1");
  await page.waitForFunction(() => [...document.querySelectorAll(".path-field input")].some((i) => i.value === "/opt/engines/new"));
  await page.click("button:has-text('Add folders…')");
  await page.waitForFunction(() => [...document.querySelectorAll("textarea")].some((i) => i.value.endsWith("/kifu/a\n/kifu/b")));
  await page.locator("button[aria-label^='Choose: Opening book']").click();
  check((await page.inputValue("input[placeholder='/path/to/user_book1.db']")) !== "", "closing the file dialog keeps the path");
  await shot("08-settings-choose");
  await page.unroute("**/api/pick");
  await page.reload();
  await page.click("text=Test book");
  await page.waitForSelector("text=/OK: \\d+ positions/");
  check(true, "Settings says what the opening book holds");
  await page.click("text=Test engine");
  await page.waitForSelector("details.opts", { timeout: 20000 });
  await page.click("details.opts summary");
  check((await page.textContent("details.opts")).includes("USI_Hash"), "engine test lists the engine's options");
  // Restoring our own backup merges cleanly: nothing new.
  const backupFile = path.join(data, "e2e-backup.db");
  writeFileSync(backupFile, Buffer.from(await (await fetch(base + "/api/backup")).arrayBuffer()));
  await page.setInputFiles('input[type="file"][accept^=".db"]', backupFile);
  await page.waitForSelector(".toast:has-text('Restored')", { timeout: 30000 });
  check(/\(0 new\)/.test(await page.textContent(".toast")), "restoring a backup of the same library adds nothing");
  await page.click("text=Allow phones on this network");
  await page.waitForSelector(".qr svg");
  check(true, "phone access shows a QR code");
  await shot("08-settings");

  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("?");
  await page.waitForSelector("dialog.help[open]");
  check((await page.textContent("dialog.help")).includes("Next / previous mistake") || (await page.textContent("dialog.help")).includes("next mistake"), "? shows the keyboard shortcuts");
  await shot("08f-help");
  await page.keyboard.press("Escape");
  await page.keyboard.press("/");
  await page.waitForFunction(() => location.hash.startsWith("#/library") && document.activeElement?.getAttribute("type") === "search");
  check(true, "/ jumps to library search");

  // Ctrl/⌘+V on any page imports a copied kifu and opens it.
  await page.goto(base + "/#/stats");
  await page.waitForSelector(".tiles");
  const before = (await api("GET", "/api/games")).length;
  await page.evaluate(() => {
    const dt = new DataTransfer();
    dt.setData("text/plain", "position startpos moves 2g2f 8c8d 2f2e 8d8e 6i7h");
    document.body.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true }));
  });
  await page.waitForFunction(() => location.hash.startsWith("#/game/"));
  check((await api("GET", "/api/games")).length === before + 1, "pasting a kifu imports and opens it");
  // Several games in one paste land in the library with a count.
  await page.evaluate(() => {
    const dt = new DataTransfer();
    dt.setData("text/plain", "position startpos moves 7g7f 3c3d 2g2f 4c4d\nposition startpos moves 5g5f 5c5d 2h5h 8b5b\nposition startpos moves 2g2f 8c8d 2f2e 8d8e 6i7h");
    document.body.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true }));
  });
  await page.waitForFunction(() => location.hash.startsWith("#/library") && document.querySelector(".toast")?.textContent?.includes("Imported 2 games, 1 already there"));
  check((await api("GET", "/api/games")).length === before + 3, "pasting several games imports each of them");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + `/#/game/${worst.id}`);
  await page.waitForSelector(".moves li");
  await page.waitForTimeout(500);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  await shot("09-game-phone");
  check(!overflow, "game page has no horizontal scroll at phone width");

  // The phone link: lands on the review page, without the settings tab.
  const lanInfo = await api("GET", "/api/lan");
  if (lanInfo.urls[0]) {
    await page.goto(lanInfo.urls[0]);
    await page.waitForFunction(() => location.hash === "#/review");
    await page.waitForTimeout(400);
    const navText = await page.textContent("nav");
    check(!navText.includes("Settings") && navText.includes("Mistake cards"), "phone link opens the review page");
    await shot("09b-phone-review");
  }
  await api("PUT", "/api/lan", { enabled: false });

  // Light theme: chosen in Settings, kept per device, and scanned for contrast like every other screenshot.
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(base + "/#/settings");
  await page.waitForSelector("select");
  await page.selectOption("section:has-text('Appearance') select", "light");
  await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
  check((await page.evaluate(() => localStorage.getItem("kifu.theme"))) === "light", "the light theme is chosen and saved on this device");
  for (const [hash, ready, name] of [
    ["/#/", ".recent", "10-light-today"],
    [`/#/game/${worst.id}`, ".moves li", "10-light-game"],
    ["/#/stats", ".tiles", "10-light-stats"],
    ["/#/review", ".page-head select", "10-light-review"],
    ["/#/board", ".moves li", "10-light-board"],
    ["/#/library", "table.grid tbody tr", "10-light-library"],
    ["/#/settings", "form", "10-light-settings"],
    ["/#/learn", ".chapter li a", "10-light-learn"],
    ["/#/joseki", ".group li", "10-light-joseki"],
    ["/#/lesson/mate-in-three", ".steps", "10-light-lesson"],
  ]) {
    await page.goto(base + hash);
    await page.waitForSelector(ready);
    await page.waitForTimeout(400);
    await shot(name);
  }
  check((await page.evaluate(() => getComputedStyle(document.body).backgroundColor)) === "rgb(255, 255, 255)", "the light theme survives a reload");
  await page.evaluate(() => localStorage.removeItem("kifu.theme"));

  for (const [id, e] of a11y) console.log(`a11y ${e.impact} ${id}: ${e.help} [${[...e.pages].join(", ")}] e.g. ${[...e.targets].slice(0, 3).join(" | ")}`);
  const blocking = [...a11y].filter(([, e]) => e.impact === "critical" || e.impact === "serious");
  check(blocking.length === 0, "no serious accessibility problems" + (blocking.length ? ": " + blocking.map(([id]) => id).join(", ") : ""));
  check(errors.length === 0, "no page errors" + (errors.length ? ": " + errors.join(" | ") : ""));
  console.log("screenshots in", shots);
} finally {
  await browser?.close();
  server.kill();
}
