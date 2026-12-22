// A weekly report page: the week's games and results, accuracy against the week
// before, where the points went, the costliest moves as boards, and practice done.
// It goes into the "Weekly" notebook; boards point at the library like review notes.
import { t } from "./lang.js";
import { Library, GameListItem } from "./library.js";

const DAY = 24 * 60 * 60 * 1000;
const ymd = (t: number) => new Date(t).toISOString().slice(0, 10);
const PHASE = (ply: number) => (ply <= 30 ? "序盤" : ply <= 80 ? "中盤" : "終盤");
const signed = (x: number) => `${x >= 0 ? "+" : "−"}${Math.abs(x).toFixed(1)}`;
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function weeklyNote(lib: Library, end = Date.now()): { title: string; body: string } {
  const to = ymd(end);
  const from = ymd(end - 6 * DAY);
  const prevFrom = ymd(end - 13 * DAY);
  const prevTo = ymd(end - 7 * DAY);
  const inRange = (g: GameListItem, a: string, b: string) => g.date.slice(0, 10) >= a && g.date.slice(0, 10) <= b;
  const all = lib.listGames().filter((g) => g.mySide);
  const week = all.filter((g) => inRange(g, from, to)).sort((a, b) => (a.date < b.date ? -1 : 1));
  const before = all.filter((g) => inRange(g, prevFrom, prevTo));

  const title = `週報 ${from} – ${to}`;
  const lines: string[] = [`# ${title}`, ""];
  const tally = (gs: GameListItem[]) => ({
    w: gs.filter((g) => g.myResult === "win").length,
    l: gs.filter((g) => g.myResult === "loss").length,
    d: gs.filter((g) => g.myResult === "draw").length,
  });
  const score = tally(week);
  const acc = mean(week.flatMap((g) => (g.myAccuracy !== null ? [g.myAccuracy] : [])));
  const accBefore = mean(before.flatMap((g) => (g.myAccuracy !== null ? [g.myAccuracy] : [])));
  if (!week.length) {
    lines.push(t("weekly.noGamesThisWeek"), "");
  } else {
    const rate = score.w + score.l ? Math.round((score.w / (score.w + score.l)) * 100) : null;
    const facts = [t("weekly.game", { week: week.length }, week.length), `${score.w}勝 ${score.l}敗${score.d ? ` ${score.d}分` : ""}`];
    if (rate !== null) facts.push(t("weekly.winRate", { rate }));
    if (acc !== null) {
      const delta = accBefore !== null ? t("weekly.onTheWeekBefore", { signed: signed(acc - accBefore) }) : "";
      facts.push(t("weekly.accuracy", { acc: acc.toFixed(1), delta }));
    }
    lines.push(facts.join(" · "), "");

    lines.push(t("weekly.games"), "", `| ${[t("common.date"), t("common.opponent"), t("common.side"), t("common.opening"), t("common.result"), t("common.accuracy"), t("weekly.badMove")].join(" | ")} |`, "| --- | --- | --- | --- | --- | --- | --- |");
    for (const g of week) {
      const res = { win: "勝", loss: "負", draw: "分" }[g.myResult as "win"] ?? "–";
      lines.push(
        `| [${g.date.slice(0, 10)}](#/game/${g.id}) | ${g.opponent || "?"} | ${g.mySide === "black" ? "☗" : "☖"} | ${g.myOpening || g.strategy || ""} | ${res} | ${g.myAccuracy !== null ? Math.round(g.myAccuracy) + "%" : "–"} | ${g.mistakes} |`,
      );
    }
    lines.push("");

    // My costliest moves of the week, and how the points split by phase.
    const ids = week.map((g) => g.id);
    const side = new Map(week.map((g) => [g.id, g.mySide]));
    const firstBlack = new Map(lib.db.all<{ id: number; s: string }>(`SELECT id, initial_sfen s FROM games WHERE id IN (SELECT value FROM json_each(?))`, JSON.stringify(ids)).map((r) => [r.id, r.s.split(" ")[1] !== "w"]));
    const rows = lib.db
      .all<{ game_id: number; ply: number; text: string; loss: number | null; level: number; missed: string }>(
        `SELECT game_id, ply, text, loss, level, missed FROM plies WHERE ply > 0 AND loss IS NOT NULL AND game_id IN (SELECT value FROM json_each(?))`,
        JSON.stringify(ids),
      )
      .filter((r) => ((r.ply % 2 === 1) === (firstBlack.get(r.game_id) ?? true)) === (side.get(r.game_id) === "black"));
    if (rows.length) {
      const byPhase = new Map<string, number[]>();
      for (const r of rows) byPhase.set(PHASE(r.ply), [...(byPhase.get(PHASE(r.ply)) ?? []), r.loss!]);
      const parts = ["序盤", "中盤", "終盤"].filter((p) => byPhase.has(p)).map((p) => {
        const xs = byPhase.get(p)!;
        return t("weekly.aMoveMoves", { p, mean: mean(xs)!.toFixed(2), xs: xs.length });
      });
      lines.push(t("weekly.whereThePointsWent"), "", parts.join(" · "), "");

      const worst = rows.filter((r) => r.level >= 3 || r.missed).sort((a, b) => b.loss! - a.loss!).slice(0, 3);
      if (worst.length) {
        lines.push(t("weekly.costliestMoves"), "");
        for (const r of worst) {
          const g = week.find((x) => x.id === r.game_id)!;
          const what = r.missed === "mate" ? t("common.missedMate") : r.missed === "win" ? t("common.missedWin") : "";
          lines.push(`### vs ${g.opponent || "?"}, ${r.ply}手目 ${r.text}（−${Math.round(r.loss!)}%${what ? `, ${what}` : ""}）`, "", `:::shogi-view{game=${r.game_id} ply=${r.ply - 1}}`, ":::", "");
        }
      }
    }
  }

  // Practice done in the same seven days.
  const start = new Date(from + "T00:00:00").getTime();
  const stop = new Date(to + "T00:00:00").getTime() + DAY;
  const rev = lib.db.get<{ n: number; again: number }>(
    "SELECT COUNT(*) n, SUM(CASE WHEN rating = 'again' THEN 1 ELSE 0 END) again FROM reviews WHERE at >= ? AND at < ?",
    start,
    stop,
  );
  const made = lib.db.get<{ n: number }>("SELECT COUNT(*) n FROM cards WHERE created_at >= ? AND created_at < ?", start, stop);
  const tsume = lib.db.get<{ n: number; ok: number }>(
    "SELECT COUNT(*) n, SUM(CASE WHEN last_result = 'solved' THEN 1 ELSE 0 END) ok FROM tsume WHERE last_at >= ? AND last_at < ?",
    start,
    stop,
  );
  const practice: string[] = [];
  const remembered = rev?.n ? Math.round(((rev.n - (rev.again ?? 0)) / rev.n) * 100) : 0;
  if (rev?.n) practice.push(t("weekly.cardReviewRemembered", { rev: rev.n, remembered }, rev.n));
  if (made?.n) practice.push(t("weekly.newCard", { made: made.n }, made.n));
  if (tsume?.n) practice.push(t("weekly.ofTsumeProblemsSolved", { ok: tsume.ok ?? 0, tsume: tsume.n }));
  lines.push(t("weekly.practice"), "", practice.length ? practice.join(" · ") : t("weekly.noPracticeRecordedThisWeek"), "");

  lines.push(t("weekly.nextWeek"), "", "- ", "");
  return { title, body: lines.join("\n") };
}
