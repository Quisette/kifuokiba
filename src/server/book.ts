// Opening book in YaneuraOu's text format (#YANEURAOU-DB2016 1.00):
//   sfen <board> <turn> <hand> <ply>
//   <move> <ponder|none> <score|none> <depth|none> <count> [comment]
// Format notes follow ShogiHome's reader (MIT). Positions are looked up without
// their move number, and also turned by 180°, because large books keep only the
// positions with ☗ to move (YaneuraOu's FlippedBook option). Small books are read
// into memory; big sorted ones, such as the 493 MB 新ペタショック定跡, stay on disk
// and are searched there (its BookOnTheFly option).
import { closeSync, createReadStream, openSync, readSync, statSync } from "node:fs";
import { createInterface } from "node:readline";
import { sfenKey } from "./db.js";

/** Books from this size on are searched on disk if they are sorted. */
const ON_DISK_BYTES = 20_000_000;
/** In a book of evaluations, how far below the best move (centipawns) a move still counts as a choice. */
const CHOICE_MARGIN = 100;

export type BookMove = { usi: string; score: number | null; depth: number | null; count: number | null };

const MOVE_RE = /^(?:[1-9][a-i][1-9][a-i]\+?|[RBGSNLP]\*[1-9][a-i]) /;
const num = (s: string | undefined) => (s === undefined || s === "none" || s === "" ? null : Number.isFinite(Number(s)) ? Number(s) : null);

const swapCase = (t: string) => (t === t.toUpperCase() ? t.toLowerCase() : t.toUpperCase());

/** The same position seen from the other side: board turned by 180°, colours and turn swapped. */
export function flipKey(key: string): string {
  const [board, turn, hand] = key.split(" ");
  const ranks = board.split("/").reverse();
  const flipped = ranks.map((r) => (r.match(/\+?[A-Za-z]|\d/g) ?? []).reverse().map(swapCase).join("")).join("/");
  const hands = (hand.match(/\d*[A-Za-z]/g) ?? []).map(swapCase);
  const black = hands.filter((h) => /[A-Z]/.test(h));
  const white = hands.filter((h) => /[a-z]/.test(h));
  return `${flipped} ${turn === "b" ? "w" : "b"} ${[...black, ...white].join("") || "-"}`;
}

/** A USI move seen from the other side. */
export function flipMove(usi: string): string {
  return usi.replace(/([1-9])([a-i])/g, (_, f: string, r: string) => `${10 - Number(f)}${String.fromCharCode(202 - r.charCodeAt(0))}`);
}

function parseMove(line: string): BookMove | null {
  if (!MOVE_RE.test(line + " ")) return null;
  const [usi, , score, depth, count] = line.split(/\s+/);
  return { usi, score: num(score), depth: num(depth), count: num(count) };
}

/** Most played (or best scored) first. */
const byChoice = (a: BookMove, b: BookMove) => (b.count ?? 0) - (a.count ?? 0) || (b.score ?? -1e9) - (a.score ?? -1e9);

type Store = { size: number; exact: boolean; onDisk: boolean; find(key: string): BookMove[] | undefined };

async function readIntoMemory(path: string): Promise<Store> {
  const positions = new Map<string, BookMove[]>();
  let current: BookMove[] | null = null;
  const rl = createInterface({ input: createReadStream(path, { encoding: "utf8" }), crlfDelay: Infinity });
  for await (const raw of rl) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith("//")) continue;
    if (line.startsWith("sfen ")) {
      const key = sfenKey(line);
      current = positions.get(key) ?? [];
      positions.set(key, current);
      continue;
    }
    const m = current && parseMove(line);
    if (m && !current!.some((x) => x.usi === m.usi)) current!.push(m);
  }
  for (const moves of positions.values()) moves.sort(byChoice);
  return { size: positions.size, exact: true, onDisk: false, find: (key) => positions.get(key) };
}

/** A sorted book left on disk, or null when the file isn't sorted. */
function openSorted(path: string, bytes: number): Store | null {
  const CHUNK = 8192;
  /** Runs with the file open; it is closed again so that it can be replaced meanwhile. */
  const withFile = <T>(f: (read: (at: number, n: number) => string) => T): T => {
    const fd = openSync(path, "r");
    try {
      return f((at, n) => {
        const buf = Buffer.alloc(Math.max(0, Math.min(n, bytes - at)));
        return buf.toString("latin1", 0, readSync(fd, buf, 0, buf.length, at));
      });
    } finally {
      closeSync(fd);
    }
  };
  /** The first position whose line starts after `at` and before `end`. */
  const nextPosition = (read: (at: number, n: number) => string, at: number, end: number) => {
    let text = "";
    for (let from = at; from < end; from += CHUNK) {
      text += read(from, CHUNK);
      const i = text.indexOf("\nsfen ");
      const eol = i < 0 ? -1 : text.indexOf("\n", i + 1);
      if (eol >= 0) return at + i + 1 < end ? { start: at + i + 1, key: sfenKey(text.slice(i + 1, eol).trim()) } : null;
    }
    return null;
  };

  const SAMPLES = 200;
  const sample = withFile((read) => {
    const keys: string[] = [];
    for (let i = 0; i < SAMPLES; i++) {
      const p = nextPosition(read, Math.floor((bytes / SAMPLES) * i), bytes);
      if (p) keys.push(p.key);
    }
    // Entries differ in length, so the count is taken from places all over the file.
    const SPOTS = 50;
    const step = Math.ceil(bytes / SPOTS);
    let seen = 0;
    let found = 0;
    for (let at = 0; at < bytes; at += step) {
      const text = read(at, Math.min(step, 32_768));
      seen += text.length;
      found += text.match(/sfen /g)?.length ?? 0;
    }
    return { keys, perByte: found / Math.max(1, seen) };
  });
  if (!sample.keys.length || sample.keys.some((k, i) => i > 0 && k < sample.keys[i - 1])) return null;

  const find = (key: string) =>
    withFile((read) => {
      // Narrow down to the byte where the position's line would start.
      let lo = 0;
      let hi = bytes;
      while (hi - lo > CHUNK) {
        const mid = Math.floor((lo + hi) / 2);
        const p = nextPosition(read, mid, hi);
        if (!p) hi = mid;
        else if (p.key < key) lo = p.start;
        else hi = p.key === key ? p.start : mid;
      }
      // The entry starts at `lo` or later, and no later than just after `hi`.
      let text = read(lo, hi - lo + 2 * CHUNK);
      let moves: BookMove[] | undefined;
      for (let at = lo + text.length; ; ) {
        moves = undefined;
        let open = false;
        let past = false;
        const lines = text.split("\n");
        for (const raw of lines) {
          const line = raw.trim();
          if (line.startsWith("sfen ")) {
            const k = sfenKey(line);
            past = k > key;
            if (past) break;
            open = k === key;
            if (open) moves ??= [];
          } else if (open) {
            const m = parseMove(line);
            if (m && !moves!.some((x) => x.usi === m.usi)) moves!.push(m);
          }
        }
        // Read on if the entry may continue beyond what was read.
        if (past || at >= bytes || (!moves && at > hi + CHUNK)) break;
        const more = read(at, CHUNK);
        if (!more) break;
        text += more;
        at += more.length;
      }
      return moves?.sort(byChoice);
    });
  return { size: Math.round(sample.perByte * bytes), exact: false, onDisk: true, find };
}

export class OpeningBook {
  private constructor(
    readonly path: string,
    readonly mtimeMs: number,
    private readonly store: Store,
  ) {}

  /** Number of positions; an estimate for books on disk. */
  get size() {
    return this.store.size;
  }
  get exactSize() {
    return this.store.exact;
  }
  get onDisk() {
    return this.store.onDisk;
  }

  static async load(path: string, onDiskBytes = ON_DISK_BYTES): Promise<OpeningBook> {
    const st = statSync(path);
    if (!st.isFile()) throw new Error("that is not a file");
    const store = (st.size >= onDiskBytes ? openSorted(path, st.size) : null) ?? (await readIntoMemory(path));
    return new OpeningBook(path, st.mtimeMs, store);
  }

  /** Everything the book has for a position; scores are for the side to move. */
  moves(sfen: string): BookMove[] {
    const key = sfenKey(sfen);
    return this.store.find(key) ?? this.store.find(flipKey(key))?.map((m) => ({ ...m, usi: flipMove(m.usi) })) ?? [];
  }

  /**
   * The moves the book recommends. A book of played moves recommends them all; a
   * book of evaluations also lists poor moves, so there it is those near the best.
   */
  choices(sfen: string): BookMove[] {
    const moves = this.moves(sfen);
    if (moves.some((m) => m.count)) return moves;
    const best = Math.max(...moves.map((m) => m.score ?? -Infinity));
    return best === -Infinity ? moves : moves.filter((m) => m.score !== null && m.score >= best - CHOICE_MARGIN);
  }
}

/** Keeps one book loaded and reloads it when the path or file changes. */
export class BookCache {
  private book: OpeningBook | null = null;
  private loading: Promise<OpeningBook> | null = null;

  async get(path: string): Promise<OpeningBook | null> {
    if (!path) return null;
    const mtime = statSync(path).mtimeMs;
    if (this.book && this.book.path === path && this.book.mtimeMs === mtime) return this.book;
    this.loading ??= OpeningBook.load(path).finally(() => (this.loading = null));
    this.book = await this.loading;
    return this.book;
  }
}
