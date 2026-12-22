// A few plain-language observations for the dashboard, drawn from the stats.
// Each one only appears when the numbers are big enough to mean something.
import { t } from "./lang.js";
import type { computeStats } from "./stats.js";

type Stats = ReturnType<typeof computeStats>;
export type Insight = { kind: string; text: string; link?: string };

const pct = (x: number) => `${Math.round(x)}%`;
const PHASE = { opening: "序盤", middlegame: "中盤", endgame: "終盤" } as const;

export function insightsFromStats(s: Stats, cards: { leeches: number }): Insight[] {
  const out: Insight[] = [];
  const overall = s.totals.winRate;

  const weakest = s.byOpening.filter((o) => o.games >= 3 && o.winRate !== null).sort((a, b) => a.winRate! - b.winRate!)[0];
  if (weakest && overall !== null && weakest.winRate! <= overall - 10) {
    out.push({
      kind: "opening",
      text: t("insights.isYourWeakestOpeningAgainst", { weakest: weakest.name, wins: weakest.wins, losses: weakest.losses, pct: pct(weakest.winRate!), pct2: pct(overall) }),
      link: `#/library?opening=${encodeURIComponent(weakest.name)}`,
    });
  }

  const nemesis = s.byOpponentOpening.filter((o) => o.games >= 3 && o.winRate !== null).sort((a, b) => a.winRate! - b.winRate!)[0];
  if (nemesis && overall !== null && nemesis.winRate! <= overall - 10) {
    out.push({
      kind: "opponent-opening",
      text: t("insights.youScoreAgainst", { pct: pct(nemesis.winRate!), nemesis: nemesis.name, wins: nemesis.wins, losses: nemesis.losses }),
      link: `#/library?opening=${encodeURIComponent(nemesis.name)}`,
    });
  }

  const phases = s.phaseProfile.filter((p) => p.avgLoss !== null && p.moves >= 30);
  if (phases.length >= 2) {
    const worst = [...phases].sort((a, b) => b.avgLoss! - a.avgLoss!)[0];
    const best = [...phases].sort((a, b) => a.avgLoss! - b.avgLoss!)[0];
    if (worst.avgLoss! >= best.avgLoss! * 1.5 && worst.avgLoss! >= 0.5) {
      out.push({
        kind: "phase",
        text: t("insights.youLoseTheMostIn", { phase: PHASE[worst.phase as keyof typeof PHASE], avgLoss: worst.avgLoss!.toFixed(1), avgLoss2: best.avgLoss!.toFixed(1), phase2: PHASE[best.phase as keyof typeof PHASE] }),
        link: "#/stats",
      });
    }
  }

  const fast = s.thinkTime.find((b) => b.label === "< 5s");
  const rest = s.thinkTime.filter((b) => b.label !== "< 5s");
  const restMoves = rest.reduce((a, b) => a + b.moves, 0);
  const restMistakes = rest.reduce((a, b) => a + b.mistakes, 0);
  if (fast && fast.moves >= 20 && restMoves >= 20 && fast.mistakeRate !== null) {
    const restRate = (restMistakes / restMoves) * 100;
    if (fast.mistakeRate >= 1 && fast.mistakeRate >= restRate * 2) {
      const times = restRate > 0 ? `${(fast.mistakeRate / restRate).toFixed(1)}×` : t("insights.farMore");
      out.push({
        kind: "time",
        text: t("insights.movesPlayedInUnder5", { times, mistakeRate: fast.mistakeRate.toFixed(1), restRate: restRate.toFixed(1) }),
        link: "#/stats",
      });
    }
  }

  const recent = s.rolling.length >= 20 ? s.rolling.at(-1)!.winRate : null;
  if (recent !== null && overall !== null && Math.abs(recent - overall) >= 10) {
    out.push({
      kind: "trend",
      text: recent > overall ? t("insights.inFormOverYourLast", { pct: pct(recent), pct2: pct(overall) }) : t("insights.aDipOverYourLast", { pct: pct(recent), pct2: pct(overall) }),
      link: "#/stats",
    });
  }

  const c = s.conversion;
  if (c.winning >= 5 && c.conversionRate !== null && c.conversionRate < 75) {
    const last = c.blown[0];
    out.push({
      kind: "conversion",
      text: t("insights.youWonOfTheGames", { converted: c.converted, winning: c.winning, pct: pct(c.conversionRate) }),
      link: last ? `#/game/${last.id}?ply=${last.slipPly - 1}` : "#/stats",
    });
  }

  if (cards.leeches > 0) {
    out.push({
      kind: "leeches",
      text: t("insights.cardKeepsFailingWritingDown", { leeches: cards.leeches }, cards.leeches),
      link: "#/review",
    });
  }
  return out.slice(0, 4);
}
