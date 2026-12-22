// 戦法・囲い・手筋 tags from bioshogi (https://github.com/akicho8/bioshogi),
// which knows over 500 of them. bioshogi is AGPL-3.0, so nothing of it is in
// this repository or the app: the user installs it, and it runs as a separate
// program that we talk to over stdin/stdout, the way we run USI engines.
import { t } from "./lang.js";
import { spawn, ChildProcessWithoutNullStreams } from "node:child_process";
import { createInterface } from "node:readline";
import { EventEmitter } from "node:events";
import { Library } from "./library.js";

export type TagKind = "attack" | "defense" | "technique" | "note";
/** `ply` is the first move the tag was seen on, or null when it is about the whole game. */
export type AutoTag = { name: string; kind: TagKind; side: "black" | "white"; ply: number | null; times: number };
export type TaggerSettings = {
  /** A bioshogi checkout, or empty for the installed gem. */
  path: string;
  ruby: string;
  enabled: boolean;
};
export type TaggerStatus = { enabled: boolean; running: boolean; done: number; total: number; tagged: number; untagged: number; version: string; error: string };

// One JSON request per line in ({id, usi}), one JSON reply per line out.
const DRIVER = String.raw`
$stdin.set_encoding("UTF-8"); $stdout.set_encoding("UTF-8"); $stdout.sync = true
require "json"
path = ARGV[0].to_s
begin
  if path.empty?
    require "bioshogi"
  else
    lib = [File.join(path, "lib"), path].find { |d| File.exist?(File.join(d, "bioshogi.rb")) }
    raise LoadError, "no lib/bioshogi.rb in #{path}" unless lib
    $LOAD_PATH.unshift(lib)
    require File.join(lib, "bioshogi")
  end
rescue LoadError => e
  puts JSON.generate(ready: false, error: e.message)
  exit 1
end
puts JSON.generate(ready: true, version: Bioshogi::VERSION)
$stdin.each_line do |line|
  req = JSON.parse(line)
  begin
    c = Bioshogi::Parser.parse(req["usi"]).container
    tags = {}
    add = lambda do |side, bundle, ply|
      bundle.to_h.each { |kind, names| names.each { |n|
        t = (tags[[side, n]] ||= { name: n, kind: kind, side: side, ply: ply, times: 0 })
        t[:times] += 1 if ply
      } }
    end
    c.hand_logs.each_with_index { |l, i| add.(l.soldier.location.key, l.tag_bundle, i + 1) }
    c.players.each { |p| add.(p.location.key, p.tag_bundle, nil) }
    puts JSON.generate(id: req["id"], tags: tags.values)
  rescue StandardError => e
    puts JSON.generate(id: req["id"], error: e.message.lines.first.to_s.strip)
  end
end
`;
const START_TIMEOUT_MS = 30_000;
const GAME_TIMEOUT_MS = 30_000;

type Reply = { ready?: boolean; version?: string; id?: number; tags?: AutoTag[]; error?: string };

/** A running bioshogi. Requests are answered in order, one at a time. */
export class Bioshogi {
  private waiting: { resolve: (r: Reply) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> } | null = null;
  private stderr = "";
  private failure: Error | null = null;
  version = "";

  private constructor(private readonly proc: ChildProcessWithoutNullStreams) {
    createInterface(proc.stdout).on("line", (line) => {
      if (!line.startsWith("{") || !this.waiting) return;
      const w = this.waiting;
      this.waiting = null;
      clearTimeout(w.timer);
      try {
        w.resolve(JSON.parse(line) as Reply);
      } catch {
        w.reject(new Error("bioshogi sent something that isn't JSON"));
      }
    });
    proc.stderr.on("data", (d) => (this.stderr = (this.stderr + String(d)).slice(-2000)));
    proc.stdin.on("error", () => undefined); // a dying process; "close" reports it
    proc.on("error", (e: NodeJS.ErrnoException) => this.fail(e.code === "ENOENT" ? new Error(t("server.rubyWasntFoundInstallRuby", { spawnfile: proc.spawnfile })) : e));
    proc.on("close", () => this.fail(new Error(`bioshogi stopped. ${this.stderr.trim().split("\n").at(-1) ?? ""}`.trim())));
  }

  static async start(s: TaggerSettings): Promise<Bioshogi> {
    const proc = spawn(s.ruby || "ruby", ["-W0", "-e", DRIVER, s.path], { env: { ...process.env, LANG: process.env.LANG ?? "C.UTF-8", RUBYOPT: "" } });
    const b = new Bioshogi(proc);
    try {
      const r = await b.next(START_TIMEOUT_MS);
      if (!r.ready) throw new Error(t("server.bioshogiDidntLoadInstallIts", { error: r.error }));
      b.version = r.version ?? "";
      return b;
    } catch (e) {
      b.stop();
      throw e;
    }
  }

  private fail(e: Error) {
    this.failure ??= e;
    if (!this.waiting) return;
    clearTimeout(this.waiting.timer);
    this.waiting.reject(this.failure);
    this.waiting = null;
  }

  private next(timeoutMs: number): Promise<Reply> {
    if (this.failure) return Promise.reject(this.failure);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.fail(new Error("bioshogi took too long to answer"));
        this.stop();
      }, timeoutMs);
      this.waiting = { resolve, reject, timer };
    });
  }

  /** Tags for one game, or an error message when bioshogi can't replay it. */
  async tag(usi: string): Promise<{ tags: AutoTag[] } | { error: string }> {
    const reply = this.next(GAME_TIMEOUT_MS);
    this.proc.stdin.write(JSON.stringify({ id: 1, usi }) + "\n");
    const r = await reply;
    return r.tags ? { tags: r.tags } : { error: r.error ?? "no answer" };
  }

  stop() {
    this.proc.kill();
  }
}

/** Tags the games that have no bioshogi tags yet, in the background. */
export class Tagger extends EventEmitter {
  private running = false;
  private again = false;
  private stopped = false;
  private done = 0;
  private total = 0;
  private error = "";
  private version = "";
  private proc: Bioshogi | null = null;

  constructor(private readonly lib: Library) {
    super();
  }

  status(): TaggerStatus {
    const n = this.lib.db.get<{ tagged: number; untagged: number }>("SELECT COUNT(auto_tagged) tagged, COUNT(*) - COUNT(auto_tagged) untagged FROM games")!;
    return { enabled: this.lib.settings.bioshogi.enabled, running: this.running, done: this.done, total: this.total, ...n, version: this.version, error: this.error };
  }

  /** Try the settings on one game without storing anything. */
  static async test(s: TaggerSettings): Promise<{ ok: true; version: string; example: string[] } | { ok: false; error: string }> {
    try {
      const b = await Bioshogi.start(s);
      try {
        const r = await b.tag("position startpos moves 7g7f 3c3d 2g2f 4c4d 2f2e 2b3c 3i4h 8b4b 5i6h 5a6b 6h7h 6b7b 5g5f 7b8b 4i5h 7a7b");
        return "tags" in r ? { ok: true, version: b.version, example: r.tags.map((t) => t.name) } : { ok: false, error: r.error };
      } finally {
        b.stop();
      }
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  }

  /** Starts tagging whatever is untagged (all games again with `redo`). Safe to call at any time. */
  run(opts: { redo?: boolean } = {}) {
    if (!this.lib.settings.bioshogi.enabled || this.stopped) return;
    if (opts.redo) this.lib.db.run("UPDATE games SET auto_tagged = NULL");
    if (this.running) {
      this.again = true;
      return;
    }
    void this.loop();
  }

  private async loop() {
    this.running = true;
    this.error = "";
    this.done = 0;
    try {
      do {
        this.again = false;
        const todo = this.lib.db.all<{ id: number; initial_sfen: string }>("SELECT id, initial_sfen FROM games WHERE auto_tagged IS NULL ORDER BY date DESC, id DESC");
        this.total = this.done + todo.length;
        this.emit("status");
        if (!todo.length) break;
        this.proc ??= await Bioshogi.start(this.lib.settings.bioshogi);
        this.version = this.proc.version;
        for (const g of todo) {
          if (this.stopped) return;
          const moves = this.lib.db.all<{ usi: string }>("SELECT usi FROM plies WHERE game_id = ? AND ply > 0 ORDER BY ply", g.id).map((p) => p.usi);
          const r = await this.proc.tag(`position sfen ${g.initial_sfen} moves ${moves.join(" ")}`);
          this.store(g.id, "tags" in r ? r.tags : []);
          this.done++;
          if (this.done % 20 === 0) this.emit("status");
        }
      } while (this.again);
    } catch (e) {
      if (!this.stopped) this.error = e instanceof Error ? e.message : String(e);
    } finally {
      this.proc?.stop();
      this.proc = null;
      this.running = false;
      if (!this.stopped) {
        this.emit("status");
        if (this.done) this.emit("done");
      }
    }
  }

  private store(id: number, tags: AutoTag[]) {
    this.lib.db.tx(() => {
      this.lib.db.run("DELETE FROM auto_tags WHERE game_id = ?", id);
      for (const t of tags) {
        this.lib.db.run("INSERT OR IGNORE INTO auto_tags (game_id, name, kind, side, ply, times) VALUES (?,?,?,?,?,?)", id, t.name, t.kind, t.side, t.ply, t.times);
      }
      this.lib.db.run("UPDATE games SET auto_tagged = ? WHERE id = ?", this.version || "?", id);
    });
  }

  shutdown() {
    this.stopped = true;
    this.proc?.stop();
  }
}
