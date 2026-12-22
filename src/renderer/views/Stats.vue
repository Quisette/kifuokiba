<template>
  <div class="page">
    <PageHead :title="$t('common.stats')" jp="統計">
      <label class="field">
        {{ $t("common.source") }}
        <select v-model="filter.source">
          <option value="">{{ $t("common.all") }}</option>
          <option v-for="s in sources" :key="s" :value="s">{{ sourceName(s) }}</option>
        </select>
      </label>
      <label class="field">{{ $t("common.from") }} <input v-model="filter.dateFrom" type="date" /></label>
      <label class="field">{{ $t("common.to") }} <input v-model="filter.dateTo" type="date" /></label>
    </PageHead>
    <div v-if="!s" class="empty">{{ $t("common.loading") }}</div>
    <div v-else-if="!s.gamesWithMySide" class="empty">
      {{ $t("stats.noGamesWhereYourSide") }} <a href="#/settings">{{ $t("common.settings") }}</a> {{ $t("stats.gamesInTheLibrary", { gamesInLibrary: s.gamesInLibrary }) }}
    </div>
    <template v-else>
      <div class="tiles">
        <div class="tile"><div class="cap">{{ $t("common.games") }}</div><div class="stat">{{ s.totals.games }}</div></div>
        <div class="tile"><div class="cap">{{ $t("common.winRate") }}</div><div class="stat">{{ pct(s.totals.winRate) }}<small>%</small></div><div class="muted small">{{ s.totals.wins }}勝 {{ s.totals.losses }}敗 {{ s.totals.draws }}分</div></div>
        <div class="tile"><div class="cap">{{ $t("stats.meanAccuracy") }}</div><div class="stat">{{ pct(s.meanAccuracy) }}<small v-if="s.meanAccuracy != null">%</small></div></div>
        <div class="tile"><div class="cap">{{ $t("stats.perGame") }}</div><div class="stat">{{ s.meanMistakes != null ? s.meanMistakes.toFixed(1) : "–" }}</div></div>
      </div>

      <div class="grid2">
        <h2 class="wide chapter">{{ $t("stats.whereThePointsGo") }}</h2>
        <section class="panel box">
          <div class="cap">{{ $t("stats.lossByPhaseMyMoves") }}</div>
          <table class="grid">
            <thead><tr><th>{{ $t("common.phase") }}</th><th>{{ $t("stats.avgLossMove") }}</th><th>{{ term("悪手+") }}</th><th>{{ $t("common.moves3") }}</th><th v-if="s.thinkTime.length">{{ $t("stats.avgThink") }}</th></tr></thead>
            <tbody>
              <tr v-for="p in s.phaseProfile" :key="p.phase">
                <td>{{ phaseName(p.phase) }}</td>
                <td>{{ p.avgLoss != null ? p.avgLoss.toFixed(2) : "–" }}</td>
                <td>{{ p.mistakes }}</td>
                <td>{{ p.moves }}</td>
                <td v-if="s.thinkTime.length">{{ p.avgSeconds != null ? p.avgSeconds.toFixed(1) + $t("stats.s") : "–" }}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section v-if="s.moveKinds.total" class="panel box">
          <div class="cap">{{ $t("stats.mistakesByKindOfMove") }}</div>
          <table class="grid">
            <thead><tr><th>{{ $t("stats.kind") }}</th><th>{{ $t("common.moves3") }}</th><th>{{ $t("stats.avgLoss") }}</th><th>{{ $t("stats.rate") }}</th></tr></thead>
            <tbody>
              <tr v-for="k in s.moveKinds.rows.filter((r) => r.moves)" :key="k.kind" :class="{ worst: k.kind === worstKind }">
                <td>{{ KIND_NAMES[k.kind] ?? k.kind }}</td>
                <td :title="$t('stats.ofMyGradedMoves', { share: k.share.toFixed(0) })">{{ k.moves }}</td>
                <td>{{ k.avgLoss != null ? k.avgLoss.toFixed(2) : "–" }}</td>
                <td>
                  <span v-if="k.mistakeRate != null" class="rate"><span :style="{ width: Math.min(100, k.mistakeRate * 4) + '%' }"></span></span>
                  {{ k.mistakeRate != null ? k.mistakeRate.toFixed(1) + "%" : "–" }}
                </td>
              </tr>
            </tbody>
          </table>
          <div class="muted small">{{ $t("stats.aMoveCountsUnderEvery") }}<template v-if="worstKind"> {{ $t("stats.yourCostliestKind", { kind: KIND_NAMES[worstKind] }) }}</template></div>
          <div v-if="s.threats.mistakes" class="small">
            {{ $t("stats.threatsMissed") }} · <b>{{ s.threats.missed }}</b> {{ $t("stats.ofYourIgnoredAThreat", { mistakes: s.threats.mistakes }) }}<template v-if="s.threats.tsumero"> {{ $t("stats.tsumeroMissed") }} · <b>{{ s.threats.tsumero }}</b> {{ $t("stats.leftAThreatenedMateStanding") }}</template>
          </div>
        </section>

        <section v-if="s.thinkTime.length" class="panel box">
          <div class="cap">{{ $t("stats.thinkTimeVsMistakesMy") }}</div>
          <table class="grid">
            <thead><tr><th>{{ $t("stats.thinkTime") }}</th><th>{{ $t("common.moves3") }}</th><th>{{ $t("stats.avgLoss") }}</th><th>{{ $t("stats.rate") }}</th></tr></thead>
            <tbody>
              <tr v-for="b in s.thinkTime" :key="b.label">
                <td>{{ timeLabel(b.label) }}</td>
                <td>{{ b.moves }}</td>
                <td>{{ b.avgLoss != null ? b.avgLoss.toFixed(2) : "–" }}</td>
                <td>
                  <span v-if="b.mistakeRate != null" class="rate"><span :style="{ width: Math.min(100, b.mistakeRate * 4) + '%' }"></span></span>
                  {{ b.mistakeRate != null ? b.mistakeRate.toFixed(1) + "%" : "–" }}
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <section v-if="s.mistakeMap.total" class="panel box">
          <div class="cap">{{ $t("stats.whereMyLandMySide") }}</div>
          <div class="heat" role="img" :aria-label="$t('stats.mistakesByDestinationSquare', { total: s.mistakeMap.total })">
            <span
              v-for="(n, i) in s.mistakeMap.cells"
              :key="i"
              :style="{ background: n ? `rgb(var(--bad-rgb) / ${0.15 + 0.85 * (n / heatMax)})` : 'transparent' }"
              :title="`${squareName(i)}: ${n}`"
            >{{ n || "" }}</span>
          </div>
          <div class="pieces">
            <span v-for="p in s.mistakeMap.byPiece" :key="p.piece" class="tag">{{ p.piece }} {{ p.n }}</span>
          </div>
        </section>

        <section v-if="s.conversion.winning || s.conversion.losing" class="panel box">
          <div class="cap">{{ $t("stats.convertingWonPositions") }}</div>
          <div class="conv">
            <div>
              <div class="stat">{{ pct(s.conversion.conversionRate) }}<small v-if="s.conversion.conversionRate != null">%</small></div>
              <div class="muted small">{{ $t("stats.wonOfGamesWhereI", { converted: s.conversion.converted, winning: s.conversion.winning }) }}</div>
            </div>
            <div>
              <div class="stat">{{ pct(s.conversion.comebackRate) }}<small v-if="s.conversion.comebackRate != null">%</small></div>
              <div class="muted small">{{ $t("stats.turnedRoundOfGamesWhere", { comebacks: s.conversion.comebacks, losing: s.conversion.losing }) }}</div>
            </div>
          </div>
          <template v-if="s.conversion.blown.length">
            <div class="cap" style="margin-top: 12px">{{ $t("stats.gamesILetSlip") }}</div>
            <ul class="blown">
              <li v-for="b in s.conversion.blown" :key="b.id">
                <a :href="`#/game/${b.id}?ply=${b.slipPly}`">{{ $t("common.vs", { date: b.date ? b.date.slice(0, 10) : "#" + b.id, opponent: b.opponent || "?" }) }}</a>
                <span class="muted small">{{ $t("stats.peak", { peak: b.peak, slipPly: b.slipPly, slipText: b.slipText, slipLoss: b.slipLoss }) }}</span>
                <a class="btn small" :href="`#/game/${b.id}?ply=${b.slipPly - 1}`" :title="$t('stats.openThePositionBeforeThis')">{{ $t("stats.beforeIt") }}</a>
                <a v-if="b.sfen" class="btn small" :href="`#/practice?goal=convert&sfen=${encodeURIComponent(b.sfen)}&back=stats`" :title="$t('stats.playTheWonPositionOut')">{{ $t("common.winItAgain") }}</a>
              </li>
            </ul>
          </template>
        </section>

        <h2 class="wide chapter">{{ $t("stats.overTime") }}</h2>
        <section class="panel box wide">
          <div class="cap">{{ $t("stats.winRateLast20Games") }}</div>
          <svg v-if="s.rolling.length > 1" viewBox="0 0 1000 160" preserveAspectRatio="none" class="chart" role="img" :aria-label="$t('stats.rollingWinRate')">
            <line x1="0" y1="80" x2="1000" y2="80" style="stroke: var(--axis)" vector-effect="non-scaling-stroke" stroke-dasharray="4 4" />
            <polyline :points="rollingPts" fill="none" stroke="var(--win)" stroke-width="2" vector-effect="non-scaling-stroke" />
          </svg>
          <div v-else class="muted small">{{ $t("stats.needsMoreDecidedGames") }}</div>
          <div class="axis muted small"><span>{{ s.rolling[0]?.date.slice(0, 10) }}</span><span>50%</span><span>{{ s.rolling.at(-1)?.date.slice(0, 10) }}</span></div>
        </section>

        <section v-if="s.ratingHistory.length || s.rankChanges.length" class="panel box wide">
          <div class="cap">{{ $t("stats.ratingAndRank") }}</div>
          <div v-for="(series, si) in s.ratingHistory" :key="series.source" class="rating">
            <div class="small"><b>{{ sourceName(series.source) }}</b> <span class="muted">{{ $t("stats.overGames", { rating: series.points[0].rating, rating2: series.points.at(-1)!.rating, points: series.points.length }) }}</span></div>
            <svg v-if="series.points.length > 1" viewBox="0 0 1000 100" preserveAspectRatio="none" class="chart short" role="img" :aria-label="$t('stats.rating', { source: sourceName(series.source) })">
              <polyline :points="ratingPts(series.points)" fill="none" :stroke="si % 2 ? 'var(--accent)' : 'var(--win)'" stroke-width="2" vector-effect="non-scaling-stroke" />
            </svg>
            <div class="axis muted small"><span>{{ series.points[0].date.slice(0, 10) }}</span><span>{{ ratingRange(series.points) }}</span><span>{{ series.points.at(-1)!.date.slice(0, 10) }}</span></div>
          </div>
          <div v-if="s.rankChanges.length" class="ranks">
            <a v-for="r in s.rankChanges" :key="r.id" :href="`#/game/${r.id}`" class="tag">{{ r.date.slice(0, 10) }} {{ sourceName(r.source) }} {{ r.rank }}</a>
          </div>
        </section>

        <section class="panel box wide">
          <div class="cap">{{ $t("stats.accuracyByGameDotColour") }}</div>
          <svg v-if="s.accuracyTrend.length" viewBox="0 0 1000 160" preserveAspectRatio="none" class="chart" role="img" :aria-label="$t('stats.accuracyPerGame')">
            <line v-for="g in [40, 80, 120]" :key="g" x1="0" :y1="g" x2="1000" :y2="g" style="stroke: var(--grid)" vector-effect="non-scaling-stroke" />
          </svg>
          <div v-if="s.accuracyTrend.length" class="dots">
            <a
              v-for="(a, i) in s.accuracyTrend"
              :key="a.id"
              :href="`#/game/${a.id}`"
              class="dot"
              :class="a.result || 'none'"
              :style="{ left: (s.accuracyTrend.length === 1 ? 50 : (i / (s.accuracyTrend.length - 1)) * 100) + '%', bottom: accY(a.accuracy) + '%' }"
              :title="`${a.date} · ${a.accuracy.toFixed(0)}%`"
            ></a>
          </div>
          <div v-if="s.accuracyTrend.length" class="axis muted small"><span>{{ accFloor }}%</span><span>100%</span></div>
          <div v-else class="muted small">{{ $t("stats.analyseGamesToSeeAccuracy") }}</div>
        </section>

        <h2 class="wide chapter">{{ $t("stats.openingsCastlesAndOpponents") }}</h2>
        <BarTable :title="$t('common.myOpening')" :rows="s.byOpening" link="opening" />
        <BarTable :title="$t('stats.opponentsOpening')" :rows="s.byOpponentOpening" />
        <BarTable :title="$t('stats.myCastle')" :rows="s.byCastle" link="castle" />
        <template v-if="s.myTags.length">
          <BarTable :title="$t('stats.strategiesAndCastlesIUsed')" :rows="s.myTags.filter((t) => t.kind !== 'technique')" link="tag" />
          <BarTable :title="$t('stats.strategiesAndCastlesIFaced')" :rows="s.theirTags.filter((t) => t.kind !== 'technique')" link="tag" />
          <BarTable :title="$t('stats.techniquesIPlayed')" :rows="s.myTags.filter((t) => t.kind === 'technique')" link="tag" />
          <BarTable :title="$t('stats.techniquesPlayedAgainstMe')" :rows="s.theirTags.filter((t) => t.kind === 'technique')" link="tag" />
        </template>
        <BarTable :title="$t('common.side')" :rows="s.bySide" />
        <BarTable :title="$t('common.shape')" :rows="s.byMatchup" link="matchup" />
        <BarTable :title="$t('stats.timeControl')" :rows="s.byTimeControl" />
        <BarTable :title="$t('common.source')" :rows="s.bySource" link="source" />
        <BarTable :title="$t('stats.opponents2Games')" :rows="s.byOpponent" link="player" />
        <section class="panel box wide">
          <div class="cap">{{ $t("stats.matchupsMyOpeningRowsVs") }}</div>
          <div class="scroll-x">
            <table class="grid matrix">
              <thead>
                <tr>
                  <th></th>
                  <th v-for="c in gridCols" :key="c">{{ c }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in s.matchupGrid" :key="r.mine">
                  <th>{{ r.mine }}</th>
                  <td v-for="c in gridCols" :key="c" :style="cellStyle(r.cells.find((x) => x.theirs === c))" :title="cellTitle(r.cells.find((x) => x.theirs === c))">
                    {{ cellText(r.cells.find((x) => x.theirs === c)) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, defineComponent, h, onMounted, reactive, ref, watch } from "vue";
import PageHead from "../components/PageHead.vue";
import { api, qs } from "../api";
import { sourceName, t, term } from "../lang";

type Row = { name: string; games: number; wins: number; losses: number; draws: number; winRate: number | null };
type Cell = Row & { theirs: string };
type StatsT = {
  gamesInLibrary: number;
  gamesWithMySide: number;
  totals: Row;
  bySide: Row[];
  byOpening: Row[];
  byOpponentOpening: Row[];
  byCastle: Row[];
  byMatchup: Row[];
  byTimeControl: Row[];
  bySource: Row[];
  byOpponent: Row[];
  rolling: { date: string; winRate: number }[];
  ratingHistory: { source: string; points: RatingPoint[] }[];
  mistakeMap: { cells: number[]; total: number; byPiece: { piece: string; n: number }[] };
  rankChanges: { source: string; date: string; rank: string; id: number }[];
  accuracyTrend: { id: number; date: string; accuracy: number; result: string }[];
  meanAccuracy: number | null;
  conversion: {
    winning: number;
    converted: number;
    losing: number;
    comebacks: number;
    conversionRate: number | null;
    comebackRate: number | null;
    blown: { id: number; date: string; opponent: string; result: string; peak: number; slipPly: number; slipText: string; slipLoss: number; sfen: string }[];
  };
  meanMistakes: number | null;
  phaseProfile: { phase: string; avgLoss: number | null; moves: number; mistakes: number; avgSeconds: number | null }[];
  thinkTime: { label: string; moves: number; avgLoss: number | null; mistakes: number; mistakeRate: number | null }[];
  threats: { mistakes: number; missed: number; tsumero: number };
  myTags: (Row & { kind: string })[];
  theirTags: (Row & { kind: string })[];
  moveKinds: { total: number; rows: { kind: string; moves: number; share: number; avgLoss: number | null; mistakes: number; mistakeRate: number | null }[] };
  matchupGrid: { mine: string; cells: Cell[] }[];
};

const s = ref<StatsT | null>(null);
const filter = reactive({ source: "", dateFrom: "", dateTo: "" });
const sources = ref<string[]>([]);
async function load() {
  s.value = await api.get<StatsT>("/api/stats" + qs(filter));
  if (!sources.value.length) sources.value = s.value.bySource.map((x) => x.name);
}
onMounted(load);
watch(filter, load);

const pct = (v: number | null | undefined) => (v == null ? "–" : v.toFixed(0));
const phaseName = (p: string) => ({ opening: "序盤 1–30", middlegame: "中盤 31–80", endgame: "終盤 81+" })[p] ?? p;
const KIND_NAMES: Record<string, string> = { drop: t("common.drops"), capture: t("common.captures"), check: t("common.checks"), promotion: t("common.promotions"), king: t("common.king"), quiet: t("common.quiet") };
// The kind with the highest 悪手+ rate, once it has enough moves to mean something.
const worstKind = computed(() => {
  const rows = (s.value?.moveKinds.rows ?? []).filter((r) => r.moves >= 10 && r.mistakeRate);
  return rows.sort((a, b) => b.mistakeRate! - a.mistakeRate!)[0]?.kind ?? "";
});
// The server names the buckets "< 5s", "5–15s"…
const TIMES: Record<string, string> = { "< 5s": t("stats.under5s"), "5–15s": t("stats.to15s"), "15–60s": t("stats.to60s"), "60s+": t("stats.over60s") };
const timeLabel = (l: string) => TIMES[l] ?? l;
const heatMax = computed(() => Math.max(1, ...(s.value?.mistakeMap.cells ?? [])));
const KANJI = ["一", "二", "三", "四", "五", "六", "七", "八", "九"];
const squareName = (i: number) => `${9 - (i % 9)}${KANJI[Math.floor(i / 9)]}`;
type RatingPoint = { id: number; date: string; rating: number; result: string };
function ratingPts(pts: RatingPoint[]) {
  const lo = Math.min(...pts.map((p) => p.rating)) - 10;
  const hi = Math.max(...pts.map((p) => p.rating)) + 10;
  return pts.map((p, i) => `${((i / (pts.length - 1)) * 1000).toFixed(1)},${(100 - ((p.rating - lo) / (hi - lo)) * 100).toFixed(1)}`).join(" ");
}
function ratingRange(pts: RatingPoint[]) {
  const r = pts.map((p) => p.rating);
  return `${Math.min(...r)}–${Math.max(...r)}`;
}
// Accuracy clusters high; start the scale just under the worst game so the spread is visible.
const accFloor = computed(() => {
  const a = (s.value?.accuracyTrend ?? []).map((x) => x.accuracy);
  return a.length ? Math.max(0, Math.floor((Math.min(...a) - 5) / 10) * 10) : 0;
});
const accY = (acc: number) => ((acc - accFloor.value) / (100 - accFloor.value)) * 100;
const rollingPts = computed(() => {
  const r = s.value?.rolling ?? [];
  return r.map((p, i) => `${((i / Math.max(1, r.length - 1)) * 1000).toFixed(1)},${(160 - (p.winRate / 100) * 160).toFixed(1)}`).join(" ");
});
const gridCols = computed(() => [...new Set((s.value?.matchupGrid ?? []).flatMap((r) => r.cells.map((c) => c.theirs)))]);
const cellText = (c?: Cell) => (c ? `${c.winRate != null ? Math.round(c.winRate) + "%" : "–"} (${c.games})` : "");
const cellTitle = (c?: Cell) => (c ? `${c.wins}勝 ${c.losses}敗` : "");
const cellStyle = (c?: Cell) => {
  if (!c || c.winRate == null) return {};
  const a = Math.min(0.55, 0.12 + c.games * 0.05);
  return { background: c.winRate >= 50 ? `rgb(var(--good-rgb) / ${a})` : `rgb(var(--bad-rgb) / ${a})` };
};

const BarTable = defineComponent({
  props: { title: String, rows: { type: Array as () => Row[], required: true }, link: String },
  setup(p) {
    return () => {
      const max = Math.max(1, ...p.rows.map((r) => r.games));
      return h("section", { class: "panel box" }, [
        h("div", { class: "cap", style: "margin-bottom:10px" }, p.title),
        p.rows.length
          ? p.rows.slice(0, 12).map((r) =>
              h("div", { class: "bar-row", title: `${r.name}: ${r.wins}勝 ${r.losses}敗 ${r.draws}分` }, [
                p.link
                  ? h("a", { class: "bar-label", href: p.link === "player" ? `#/player/${encodeURIComponent(r.name)}` : `#/library?${p.link}=${encodeURIComponent(r.name)}` }, sourceName(r.name))
                  : h("span", { class: "bar-label" }, r.name),
                h("span", { class: "bar" }, [
                  h("span", { style: { width: (r.wins / max) * 100 + "%", background: "var(--win)" } }),
                  h("span", { style: { width: (r.losses / max) * 100 + "%", background: "var(--lost)" } }),
                ]),
                h("span", { class: "num" }, `${r.winRate != null ? Math.round(r.winRate) + "%" : "–"} · ${r.games}`),
              ]),
            )
          : h("div", { class: "muted small" }, t("stats.noData")),
      ]);
    };
  },
});
</script>

<style scoped>
.heat {
  display: grid;
  grid-template-columns: repeat(9, 1fr);
  width: min(100%, 280px);
  aspect-ratio: 1;
  border: 1px solid var(--line-2);
  background: var(--panel-2);
}
.heat span {
  border: 1px solid var(--line);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: var(--text);
}
.pieces {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}
.chart.short {
  height: 80px;
}
.rating + .rating {
  margin-top: 10px;
}
.ranks {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}
.ranks a {
  text-decoration: none;
}
tr.worst td:first-child {
  color: var(--bad);
  font-weight: 600;
}
.rate {
  display: inline-block;
  width: 70px;
  height: 7px;
  border-radius: 4px;
  background: var(--line);
  overflow: hidden;
  vertical-align: middle;
  margin-right: 6px;
}
.rate span {
  display: block;
  height: 100%;
  background: var(--bad);
}
.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 24px;
  border-top: 2px solid var(--accent);
}
.tile {
  padding: 12px 0 0;
}
.chapter {
  margin-top: 26px;
  font-size: 24px;
}
.grid2 {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(380px, 100%), 1fr));
  gap: 28px 36px;
}
.wide {
  grid-column: 1 / -1;
}
section.box {
  overflow-x: auto;
}
:deep(.box) {
  min-width: 0;
  padding: 12px 0 0;
}
.chart {
  width: 100%;
  height: 160px;
  display: block;
  margin-top: 8px;
}
.axis {
  display: flex;
  justify-content: space-between;
}
.dots {
  position: relative;
  height: 160px;
  margin-top: -160px;
}
.dot {
  position: absolute;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  transform: translate(-50%, 50%);
}
.dot.win {
  background: var(--win);
}
.dot.loss {
  background: var(--lost);
}
.dot.draw,
.dot.none {
  background: var(--draw);
}
:deep(.bar-row) {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr) 70px;
  gap: 8px;
  align-items: center;
  margin-bottom: 6px;
}
:deep(.bar-label) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text);
  text-decoration: none;
}
:deep(.bar) {
  display: flex;
  gap: 2px;
  height: 10px;
}
:deep(.bar > span) {
  border-radius: 3px;
}
:deep(.num) {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.matrix td {
  text-align: center;
  font-size: 12px;
}
.matrix th {
  font-size: 12px;
}
.conv {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.blown {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.blown li {
  display: flex;
  gap: 10px;
  align-items: baseline;
  flex-wrap: wrap;
}
.blown .btn {
  margin-left: auto;
}
</style>
