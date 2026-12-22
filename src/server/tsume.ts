// Tsume collections: mate problems imported from files, solved on the puzzle page.
// Accepted: a tsume KIF/KI2/CSA/JKF file (start position plus the answer as the
// main line), SFEN lines with optional answer moves in USI ("<sfen> moves 2c2b+ …"),
// or JSON / NDJSON objects with an sfen and an answer. The NDJSON and SFEN forms
// cover what shogimap-crawler produces; so does its whole output, an object with
// a list of "problems". Answers are then checked in the background (core/tsume).
import { ImmutableRecord, Move, Position, RecordMetadataKey } from "tsshogi";
import { importRecordFromText } from "../core/recordFile.js";
import { Library } from "./library.js";
import { moveText } from "../core/notation.js";
import { checkTsume } from "../core/tsume.js";

/** `note`: what the file itself leaves in doubt. */
export type TsumeProblem = { sfen: string; answer: string[]; title: string; note?: string };
export type TsumeRow = {
  id: number;
  collection: string;
  title: string;
  sfen: string;
  answer: string;
  mate_len: number;
  attempts: number;
  solved: number;
  last_at: number | null;
  last_result: string;
  checked: "" | "ok" | "unproved" | "doubt";
  note: string;
  source_note: string;
};

const SFEN_LINE = /^(?:position\s+)?(?:sfen\s+)?([1-9lnsgkrbpLNSGKRBP+/]+\s+[bw]\s+\S+)(?:\s+\d+)?(?:\s+moves)?((?:\s+\S+)*)\s*$/;

/** The answer moves that are legal from the position, stopping at the first that isn't. */
function legalLine(sfen: string, usis: string[]): string[] | null {
  const pos = Position.newBySFEN(sfen);
  if (!pos) return null;
  const out: string[] = [];
  for (const u of usis) {
    const m = pos.createMoveByUSI(u);
    if (!m || !pos.doMove(m)) break;
    out.push(u);
  }
  return out;
}

const some = (v: unknown) => (Array.isArray(v) ? v.length > 0 : !!v);
/** What a scanned book's reader was unsure of. An answer that plays through doesn't prove the board was read right. */
function readingNote(o: Record<string, unknown>): string {
  const why = [
    some(o.uncertainCells) && "some squares were hard to read",
    some(o.repairedCells) && "some squares were repaired",
    some(o.bookCorrections) && "moves of the answer were corrected",
    o.source === "figure" && "the answer was worked out from the final diagram",
    some(o.partial) && "part of the problem is missing",
    some(o.warnings) && "the reader gave a warning",
  ].filter(Boolean);
  return why.length ? `Compare with the book: ${why.join(", ")}` : "";
}

function fromObject(o: Record<string, unknown>, n: number): TsumeProblem | null {
  // Brinkmate and next-move problems aren't tsume.
  if (/hisshi|必至|必死|next|次の一手/i.test(String(o.kind ?? ""))) return null;
  const raw = String(o.sfen ?? o.position ?? "").replace(/^(position\s+)?sfen\s+/, "");
  const m = SFEN_LINE.exec(raw);
  if (!m) return null;
  const sfen = Position.newBySFEN(m[1].trim() + " 1")?.sfen;
  if (!sfen) return null;
  const ans = o.answer ?? o.moves ?? o.solution ?? o.usi ?? m[2] ?? "";
  const usis = (Array.isArray(ans) ? ans.map(String) : String(ans).split(/[\s,]+/)).filter(Boolean);
  const title = String(o.title ?? o.name ?? (o.number !== undefined ? `第${o.number}問` : (o.id ?? `#${n}`)));
  const answer = legalLine(sfen, usis) ?? [];
  const broken = answer.length < usis.length ? `Move ${answer.length + 1} of the answer, ${usis[answer.length].slice(0, 12)}, isn't legal here` : "";
  return { sfen, answer, title, note: [broken, readingNote(o)].filter(Boolean).join(". ") };
}

/**
 * The solution in a tsume kifu: its main line, or, when the mate length is known
 * and the main line isn't that long, the first variation that is. People often
 * record a quick mate as the main line and the longest defence as a variation.
 */
function solutionLine(r: ImmutableRecord, mateLen: number): string[] {
  const main: string[] = [];
  for (const node of r.moves) if (node.move instanceof Move) main.push(node.move.usi);
  if (!mateLen || main.length === mateLen) return main;
  let found: string[] | null = null;
  const line: string[] = [];
  r.forEach((node) => {
    if (found || !(node.move instanceof Move)) return;
    line.length = node.ply - 1;
    line.push(node.move.usi);
    if (line.length === mateLen && !(node.next?.move instanceof Move)) found = [...line];
  });
  return found ?? main;
}

export function parseTsume(text: string, fileName = "", mateLen = 0): { problems: TsumeProblem[]; skipped: number } {
  const body = text.replace(/^﻿/, "").trim();
  const base = fileName.replace(/\.[^.]+$/, "");
  const problems: TsumeProblem[] = [];
  let skipped = 0;

  // JSON array, or one JSON object per line.
  if (body.startsWith("[") || body.startsWith("{")) {
    let items: unknown[] = [];
    try {
      const v = JSON.parse(body);
      items = Array.isArray(v) ? v : Array.isArray(v?.problems) ? v.problems : [v];
    } catch {
      items = body.split(/\r?\n/).filter((l) => l.trim()).map((l) => {
        try {
          return JSON.parse(l);
        } catch {
          return null;
        }
      });
    }
    items.forEach((o, i) => {
      const p = o && typeof o === "object" ? fromObject(o as Record<string, unknown>, i + 1) : null;
      if (p) problems.push(p);
      else skipped++;
    });
    return { problems, skipped };
  }

  // SFEN lines (blank lines and # comments ignored).
  const lines = body.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  if (lines.length && lines.every((l) => SFEN_LINE.test(l))) {
    lines.forEach((l, i) => {
      const p = fromObject({ sfen: l, title: `${base || "Problem"} ${i + 1}` }, i + 1);
      if (p) problems.push(p);
      else skipped++;
    });
    return { problems, skipped };
  }

  // A kifu file: the start position and its main line as the answer.
  const r = importRecordFromText(body);
  if (r instanceof Error) return { problems, skipped: 1 };
  const answer = solutionLine(r, mateLen);
  const title = r.metadata.getStandardMetadata(RecordMetadataKey.TITLE) || base || "Problem";
  problems.push({ sfen: r.initialPosition.sfen, answer, title });
  return { problems, skipped };
}

/** Enough to prove nearly every mate of up to 7 moves; about 0.2 s at most. */
const CHECK_NODES = 100_000;

export class Tsume {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private stopped = false;

  constructor(private readonly lib: Library) {}

  /**
   * Checks the answers not checked yet, one at a time with pauses as long as
   * the work, so other requests get through.
   */
  private check() {
    if (this.timer || this.stopped) return;
    const step = () => {
      this.timer = undefined;
      if (this.stopped) return;
      const t = this.lib.db.get<TsumeRow>("SELECT * FROM tsume WHERE checked = '' ORDER BY id LIMIT 1");
      if (!t) return;
      const from = Date.now();
      let r: ReturnType<typeof checkTsume>;
      try {
        r = checkTsume(t.sfen, t.answer.split(" ").filter(Boolean), { nodes: CHECK_NODES });
      } catch {
        r = { status: "unproved", note: "", solved: [] };
      }
      this.lib.db.run("UPDATE tsume SET checked = ?, note = ? WHERE id = ?", r.status, r.note, t.id);
      if (r.solved.length) this.lib.db.run("UPDATE tsume SET answer = ?, mate_len = ? WHERE id = ?", r.solved.join(" "), r.solved.length, t.id);
      this.timer = setTimeout(step, Math.max(2, Date.now() - from)).unref();
    };
    this.timer = setTimeout(step, 0).unref();
  }
  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
  }

  import(text: string, collection: string, fileName = "") {
    const { problems, skipped } = parseTsume(text, fileName);
    return { ...this.add(collection.trim() || fileName.replace(/\.[^.]+$/, "") || "My problems", problems), skipped };
  }

  /** Files already imported from a repository. */
  sources(repo: string) {
    return new Set(this.lib.db.all<{ source: string }>("SELECT source FROM tsume WHERE source LIKE ? || ':%'", repo).map((r) => r.source.slice(repo.length + 1)));
  }

  add(name: string, problems: TsumeProblem[], source = "") {
    let added = 0;
    this.lib.db.tx(() => {
      for (const p of problems) {
        const r = this.lib.db.run(
          `INSERT OR IGNORE INTO tsume (collection, title, sfen, answer, mate_len, created_at, source, source_note) VALUES (?,?,?,?,?,?,?,?)`,
          name,
          p.title,
          p.sfen,
          p.answer.join(" "),
          p.answer.length,
          Date.now(),
          source,
          p.note ?? "",
        );
        if (Number(r.changes)) added++;
      }
    });
    this.check();
    return { collection: name, found: problems.length, added, duplicates: problems.length - added };
  }

  collections() {
    this.check(); // what an earlier version imported, or a closed app left
    return this.lib.db.all<{ collection: string; problems: number; solved: number; tried: number; unchecked: number }>(
      `SELECT collection, COUNT(*) problems, SUM(CASE WHEN last_result = 'solved' THEN 1 ELSE 0 END) solved,
              SUM(CASE WHEN attempts > 0 THEN 1 ELSE 0 END) tried, SUM(checked = '') unchecked
       FROM tsume GROUP BY collection ORDER BY MAX(source <> ''), CASE WHEN source <> '' THEN mate_len END, MAX(created_at) DESC`,
    );
  }

  /** Problems of a collection: unsolved and failed first, in import order. */
  list(collection: string) {
    return this.lib.db
      .all<TsumeRow>(
        `SELECT * FROM tsume WHERE collection = ?
         ORDER BY CASE last_result WHEN 'failed' THEN 0 WHEN '' THEN 1 ELSE 2 END, id`,
        collection,
      )
      .map((t) => ({ ...t, firstText: t.answer ? moveText(t.sfen, t.answer.split(" ")[0]) : "" }));
  }

  get(id: number) {
    return this.lib.db.get<TsumeRow>("SELECT * FROM tsume WHERE id = ?", id);
  }

  record(id: number, solved: boolean) {
    this.lib.db.run(
      `UPDATE tsume SET attempts = attempts + 1, solved = solved + ?, last_at = ?, last_result = ? WHERE id = ?`,
      solved ? 1 : 0,
      Date.now(),
      solved ? "solved" : "failed",
      id,
    );
    return this.get(id);
  }

  deleteCollection(collection: string) {
    return { deleted: Number(this.lib.db.run("DELETE FROM tsume WHERE collection = ?", collection).changes) };
  }
}
