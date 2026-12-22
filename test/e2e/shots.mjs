// Screenshots of the pages against an existing library, for looking at designs.
// Usage: [SHOTS_LANG=ja|en|zh] node test/e2e/shots.mjs <dataDir> <outDir> [light|dark] [width] [route …]
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
const [data, out, scheme = "light", width = "1440", ...only] = process.argv.slice(2);
const root = path.resolve(import.meta.dirname, "../..");
mkdirSync(out, { recursive: true });
const port = 3900 + Math.floor(Math.random() * 90);
const srv = spawn(process.execPath, ["--no-warnings", path.join(root, "dist/server/main.mjs")], { env: { ...process.env, PORT: String(port), KIFU_STUDY_DATA: data }, stdio: ["ignore", "pipe", "inherit"] });
await new Promise((r) => srv.stdout.on("data", (d) => String(d).includes("running at") && r()));
const browser = await chromium.launch({ executablePath: existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined });
const page = await browser.newPage({ viewport: { width: Number(width), height: Number(width) < 700 ? 844 : 900 }, colorScheme: scheme });
if (process.env.SHOTS_LANG) await page.addInitScript((l) => localStorage.setItem("kifu.lang", l), process.env.SHOTS_LANG);
page.on("pageerror", (e) => console.error("page error:", String(e)));
const routes = only.length ? only : ["", "library", "game/20?ply=40", "review", "stats", "explorer", "board/1", "notes", "settings", "puzzles", "repertoire", "player/hayate88", "record", "guess?game=20", "drill/1?side=black"];
for (const r of routes) {
  await page.goto(`http://127.0.0.1:${port}/#/${r}`);
  await page.waitForTimeout(1100);
  await page.screenshot({ path: path.join(out, `${r.split(/[/?]/)[0] || "today"}-${scheme}-${width}.png`) });
}
await browser.close();
srv.kill();
