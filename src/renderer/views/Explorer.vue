<template>
  <div class="page">
    <PageHead :title="$t('common.openings')" jp="定跡">
      <template #sub>{{ $t("explorer.everyMoveFromYourOwn") }}</template>
      <a class="btn" href="#/repertoire">{{ $t("explorer.drillMyOpenings") }}</a>
      <div class="chips" role="group" :aria-label="$t('common.mySide')">
        <button v-for="o in sides" :key="o.value" type="button" class="chip" :class="{ on: side === o.value }" @click="setSide(o.value)">{{ o.label }}</button>
      </div>
      <span v-if="opponent" class="chip on opp">
        {{ $t("common.vs3", { opponent }) }} <a :href="'#/' + link(moves, side, '')" :aria-label="$t('explorer.showGamesAgainstEveryone')">×</a>
      </span>
    </PageHead>

    <div class="layout">
      <div class="board-col">
        <ShogiBoard :sfen="sfen" :last-move="lastMove" :arrows="arrows" :flip="side === 'white'" allow-move :max-height="620" @move="play" />
        <div class="nav-row">
          <button type="button" class="btn" :disabled="!moves.length" @click="setMoves([])"><Icon name="first_page" />{{ $t("explorer.start") }}</button>
          <button type="button" class="btn" :disabled="!moves.length" @click="setMoves(moves.slice(0, -1))"><Icon name="chevron_left" />{{ $t("explorer.back") }}</button>
          <span class="muted small">{{ $t("explorer.clickAMoveInThe") }}</span>
        </div>
      </div>

      <div class="side-col">
        <div class="crumbs">
          <a href="#" :class="{ on: !moves.length }" @click.prevent="setMoves([])">開始局面</a>
          <a v-for="(c, i) in crumbs" :key="i" href="#" :class="{ on: i === crumbs.length - 1 }" @click.prevent="setMoves(moves.slice(0, i + 1))">
            <span class="muted">{{ i + 1 }}</span> {{ c }}
          </a>
        </div>

        <div v-if="!data" class="empty">{{ $t("common.loading") }}</div>
        <template v-else>
          <div class="summary">
            <div>
              <div class="cap">{{ $t("explorer.gamesHere") }}</div>
              <div class="stat">{{ data.games }}</div>
            </div>
            <div v-if="data.games">
              <div class="cap">{{ $t("common.myScore") }}</div>
              <div class="stat">{{ pct(data) }}<small>%</small></div>
              <div class="muted small">{{ data.wins }}勝 {{ data.losses }}敗 {{ data.draws }}分</div>
            </div>
            <div v-if="data.engine">
              <div class="cap">{{ $t("common.engine") }}</div>
              <div class="stat" style="font-size: 22px">{{ evalText(data.engine.score, data.engine.mate) }}</div>
              <div class="muted small">{{ $t("explorer.best", { bestText: data.engine.bestText || "—" }) }}</div>
            </div>
          </div>

          <div v-if="!data.moves.length" class="empty">
            {{ data.games ? $t("explorer.theGamesThatReachedThis") : $t("explorer.noneOfYourGamesReached") }}
          </div>
          <table v-else class="grid moves">
            <thead>
              <tr>
                <th>{{ $t("explorer.move") }}</th>
                <th style="text-align: right">{{ $t("common.gamesNav") }}</th>
                <th>{{ $t("explorer.myResult") }}</th>
                <th :title="$t('explorer.averageWinRateLossWhen')">{{ $t("explorer.myLoss") }}</th>
                <th>{{ $t("explorer.last") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="m in data.moves" :key="m.usi" class="row" @click="play(m.usi)">
                <td class="serif mv">
                  {{ m.text }}
                  <span v-if="data.engine?.bestUsi === m.usi" class="tag" :title="$t('explorer.enginesBestMove')">{{ $t("common.best") }}</span>
                  <span v-if="bookUsis.has(m.usi)" class="tag" :title="$t('explorer.inTheOpeningBook')">定跡</span>
                </td>
                <td style="text-align: right">{{ m.games }}<span v-if="m.mine && m.mine !== m.games" class="muted small"> {{ $t("explorer.mine", { mine: m.mine }) }}</span></td>
                <td>
                  <span class="score" :title="`${m.wins}勝 ${m.losses}敗 ${m.draws}分`">
                    <span class="w" :style="{ flex: m.wins }"></span><span class="d" :style="{ flex: m.draws }"></span><span class="l" :style="{ flex: m.losses }"></span>
                  </span>
                  <span class="small">{{ m.wins }}-{{ m.losses }}<template v-if="m.draws">-{{ m.draws }}</template></span>
                </td>
                <td :class="lossClass(m.myAvgLoss)">{{ m.myAvgLoss == null ? "—" : m.myAvgLoss.toFixed(1) }}</td>
                <td class="muted small">{{ (m.lastDate || "").slice(0, 10) }}</td>
              </tr>
            </tbody>
          </table>

          <div v-if="bookOnly.length" class="book-only">
            <span class="cap">{{ $t("explorer.bookMovesYouHaventPlayed") }}</span>
            <button v-for="b in bookOnly" :key="b.usi" type="button" class="chip" @click="play(b.usi)">{{ b.text }}<span v-if="b.count" class="muted"> ×{{ b.count }}</span></button>
          </div>

          <div v-if="gamesHere.length" class="here-games">
            <div class="cap" style="margin-bottom: 6px">{{ $t("explorer.gamesThroughThisPosition") }}</div>
            <a v-for="g in gamesHere.slice(0, 30)" :key="g.gameId" :href="`#/game/${g.gameId}?ply=${g.ply}`" class="game-link">
              <span class="res" :class="g.game.myResult || 'none'">{{ resultChar(g.game.myResult) }}</span>
              <span>{{ g.game.date || "—" }}</span>
              <span class="muted">{{ $t("common.vs3", { opponent: g.game.opponent || `${g.game.black} – ${g.game.white}` }) }}</span>
              <span class="muted">{{ g.game.strategy }}</span>
            </a>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// Opening explorer: walk a tree built from the user's own games. State lives in
// the URL (#/explorer?sfen=…&moves=7g7f,3c3d&side=black) so positions can be linked.
import { computed, ref, watch } from "vue";
import { InitialPositionSFEN, Position, formatMove } from "tsshogi";
import PageHead from "../components/PageHead.vue";
import { api, evalText, GameListItem, resultChar } from "../api";
import { go, route } from "../router";
import ShogiBoard from "../components/ShogiBoard.vue";
import { t } from "../lang";
import Icon from "../components/Icon.vue";

type Move = { usi: string; text: string; games: number; wins: number; losses: number; draws: number; mine: number; myAvgLoss: number | null; lastDate: string };
type Result = {
  sfen: string;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  engine: { score: number | null; mate: number | null; bestUsi: string; bestText: string } | null;
  moves: Move[];
};

const sides = [
  { value: "", label: t("explorer.anySide") },
  { value: "black", label: t("explorer.asSente") },
  { value: "white", label: t("explorer.asGote") },
];

const startSfen = computed(() => route.query.get("sfen") || InitialPositionSFEN.STANDARD);
const moves = computed(() => (route.query.get("moves") ?? "").split(",").filter(Boolean));
const side = computed(() => route.query.get("side") ?? "");
// Only games against this opponent (player profile → "Their openings against me").
const opponent = computed(() => route.query.get("opponent") ?? "");

// Replay the move list; stop at the first illegal move so a bad link still shows something.
const line = computed(() => {
  const pos = Position.newBySFEN(startSfen.value) ?? Position.newBySFEN(InitialPositionSFEN.STANDARD)!;
  const out: { sfen: string; text: string; usi: string; prevSfen: string }[] = [];
  for (const usi of moves.value) {
    const m = pos.createMoveByUSI(usi);
    if (!m || !pos.isValidMove(m)) break;
    const prevSfen = pos.sfen;
    const text = formatMove(pos, m);
    pos.doMove(m);
    out.push({ sfen: pos.sfen, text, usi, prevSfen });
  }
  return { start: Position.newBySFEN(startSfen.value)?.sfen ?? InitialPositionSFEN.STANDARD, steps: out };
});
const sfen = computed(() => line.value.steps.at(-1)?.sfen ?? line.value.start);
const lastMove = computed(() => {
  const s = line.value.steps.at(-1);
  return s ? { prevSfen: s.prevSfen, usi: s.usi } : null;
});

const data = ref<Result | null>(null);
const gamesHere = ref<{ gameId: number; ply: number; game: GameListItem }[]>([]);
const crumbs = computed(() => line.value.steps.map((s) => s.text));

let seq = 0;
watch(
  [sfen, side, opponent],
  async () => {
    const my = ++seq;
    const q = `sfen=${encodeURIComponent(sfen.value)}&side=${side.value}&opponent=${encodeURIComponent(opponent.value)}`;
    const [r, hits] = await Promise.all([
      api.get<Result>(`/api/explorer?${q}`),
      api.get<{ gameId: number; ply: number; game: GameListItem }[]>(`/api/position-search?sfen=${encodeURIComponent(sfen.value)}`),
    ]);
    if (my !== seq) return;
    data.value = r;
    gamesHere.value = hits.sort((a, b) => b.game.date.localeCompare(a.game.date)).filter((h) => (!side.value || h.game.mySide === side.value) && (!opponent.value || h.game.opponent === opponent.value));
  },
  { immediate: true },
);

type BookMove = { usi: string; text: string; count: number | null; score: number | null; choice: boolean };
const bookMoves = ref<BookMove[]>([]);
watch(
  sfen,
  async (v) => {
    try {
      bookMoves.value = (await api.get<{ moves: BookMove[] }>(`/api/book?sfen=${encodeURIComponent(v)}`)).moves;
    } catch {
      bookMoves.value = [];
    }
  },
  { immediate: true },
);
const bookUsis = computed(() => new Set(bookMoves.value.filter((b) => b.choice).map((b) => b.usi)));
const bookOnly = computed(() => bookMoves.value.filter((b) => b.choice && !data.value?.moves.some((m) => m.usi === b.usi)).slice(0, 6));

const arrows = computed(() => (data.value?.moves ?? []).slice(0, 3).map((m) => ({ usi: m.usi })));

function link(ms: string[], s = side.value, opp = opponent.value) {
  const p = new URLSearchParams();
  if (route.query.get("sfen")) p.set("sfen", startSfen.value);
  if (ms.length) p.set("moves", ms.join(","));
  if (s) p.set("side", s);
  if (opp) p.set("opponent", opp);
  const q = p.toString();
  return "explorer" + (q ? "?" + q : "");
}
function setMoves(ms: string[]) {
  go(link(ms));
}
function setSide(s: string) {
  go(link(moves.value, s));
}
function play(usi: string) {
  setMoves([...moves.value.slice(0, line.value.steps.length), usi]);
}

function pct(t: { wins: number; losses: number; draws: number }) {
  const n = t.wins + t.losses + t.draws;
  return n ? Math.round(((t.wins + t.draws / 2) / n) * 100) : "–";
}
function lossClass(l: number | null) {
  if (l == null) return "muted";
  return l >= 10 ? "bad" : l >= 5 ? "meh" : "";
}
</script>

<style scoped>
.chips {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(300px, 1fr);
  gap: 36px;
  align-items: start;
}
@media (max-width: 1000px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
.nav-row {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
  margin-top: 10px;
}
.crumbs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  padding: 10px 14px;
  background: var(--panel-2);
  border-radius: 6px;
  margin-bottom: 18px;
}
.crumbs a {
  color: var(--text);
  text-decoration: none;
}
.crumbs a.on {
  color: var(--accent);
  font-weight: 600;
}
.summary {
  display: flex;
  gap: 28px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}
.mv {
  font-size: 16px;
}
.score {
  display: inline-flex;
  width: 90px;
  height: 8px;
  border-radius: 4px;
  overflow: hidden;
  background: var(--line);
  vertical-align: middle;
  margin-right: 8px;
}
.score .w {
  background: var(--win);
}
.score .d {
  background: var(--draw);
}
.score .l {
  background: var(--lost);
}
td.bad {
  color: var(--bad);
  font-weight: 600;
}
td.meh {
  font-weight: 700;
}
.book-only {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin-top: 14px;
}
.book-only .cap {
  width: 100%;
}
.here-games {
  margin-top: 18px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.game-link {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 6px 8px;
  border-radius: 6px;
  color: var(--text);
  text-decoration: none;
  font-size: 13px;
  flex-wrap: wrap;
}
.game-link:hover {
  background: var(--panel);
}
.opp a {
  margin-left: 6px;
  color: inherit;
  text-decoration: none;
}
</style>
