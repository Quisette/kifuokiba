<template>
  <div class="page">
    <PageHead :title="dateText" jp="今日の稽古">
      <template #sub>{{ summary }}</template>
    </PageHead>

    <div v-if="settings && !settings.myNames.length" class="setup">
      <span>Tell the app which player is you, so wins, stats and cards follow your side.</span>
      <a href="#/settings" class="btn small">Set my names</a>
    </div>
    <div v-if="settings && !settings.engine.path" class="setup">
      <span>No engine yet. Point Settings at a USI engine (YaneuraOu + 水匠, etc.) to analyse games and make mistake cards.</span>
      <a href="#/settings" class="btn small">Set engine</a>
    </div>
    <div v-if="loaded && !games" class="setup">
      <span>New to shogi? There is a course that starts with how the pieces move.</span>
      <a href="#/learn" class="btn small">Learn</a>
    </div>

    <ImportPanel v-if="loaded && !games" @imported="load" />
    <template v-else-if="loaded">
      <div class="top">
        <div class="col main">
        <section v-if="shown" class="puzzle" aria-labelledby="puzzle-title">
          <h2 id="puzzle-title">{{ shown.title }}</h2>
          <p class="muted ctx">{{ shown.context }}</p>
          <ShogiBoard
            :sfen="shown.sfen"
            :flip="shown.side === 'white'"
            :allow-move="!!today?.next"
            :black-name="shown.black || '先手'"
            :white-name="shown.white || '後手'"
            :max-height="boardMax"
            @move="playNext"
          />
          <p class="after">
            <span class="muted">{{ today?.next ? "Play your answer on the board." : "" }}</span>
            <a :href="shown.href">{{ shown.linkText }}</a>
          </p>
        </section>

        <section class="recent">
          <div class="rhead">
            <h2>Recent games</h2>
            <a href="#/library">All {{ games }} games</a>
          </div>
          <a v-for="g in today?.recent ?? []" :key="g.id" :href="`#/game/${g.id}`" class="gc">
            <span class="res" :class="g.myResult || 'none'">{{ resultChar(g.myResult) }}</span>
            <span class="who">
              <b>{{ g.mySide ? g.opponent : `${g.black} – ${g.white}` }}</b>
              <small class="muted">{{ g.date.slice(5, 10).replace("-", "/") }}</small>
            </span>
            <span class="open muted">{{ sideMark(g.mySide) }} {{ g.strategy || "—" }}</span>
            <span class="curve"><Sparkline v-if="g.curve.length" :values="g.curve" /><span v-else class="muted small">not analysed</span></span>
            <span class="acc">{{ g.myAccuracy != null ? Math.round(g.myAccuracy) + "%" : "" }}</span>
            <span class="bad"><span v-if="g.mistakes" class="mark l3">悪手 {{ g.mistakes }}</span></span>
          </a>
        </section>
        </div>

        <div class="col">
          <section class="panel todo">
            <h2>To do</h2>
            <p v-if="!todayItems.length" class="muted">Nothing waiting. Play a game, or solve a few mates.</p>
            <a v-for="t in todayItems" :key="t.key" :href="t.href" class="item" :class="{ done: t.done }">
              <span class="n">{{ t.n }}</span>
              <span class="what">{{ t.text }}<small v-if="t.detail">{{ t.detail }}</small></span>
            </a>
            <button v-if="unanalysed && settings?.engine.path && !live.analysis?.running" type="button" class="item" @click="analyseAll">
              <span class="n">{{ unanalysed }}</span>
              <span class="what">Analyse the games the engine hasn't seen<small>Runs in the background</small></span>
            </button>
            <p v-if="live.analysis?.running" class="muted running">
              Analysing, {{ live.analysis.queued.length + 1 }} to go.
              <button type="button" class="btn small" @click="stop">Stop</button>
            </p>
          </section>

          <section v-if="form.length" class="panel">
            <h2>Last {{ form.length }} games</h2>
            <div class="stars">
              <a v-for="g in form" :key="g.id" :href="`#/game/${g.id}`" class="res" :class="g.myResult" :title="`${g.date.slice(0, 10)} vs ${g.opponent}`" :aria-label="`${g.myResult} vs ${g.opponent}, ${g.date.slice(0, 10)}`">{{ resultChar(g.myResult) }}</a>
            </div>
            <p class="record">
              <b>{{ formCount("win") }}</b> won, <b>{{ formCount("loss") }}</b> lost<template v-if="formCount('draw')">, <b>{{ formCount("draw") }}</b> drawn</template>
              <span class="muted"> · {{ stats?.totals.winRate != null ? `${Math.round(stats.totals.winRate)}% over all ${stats.totals.games}` : "" }}</span>
            </p>
          </section>

          <section v-if="insights.length" class="panel">
            <h2>What stands out</h2>
            <a v-for="i in insights.slice(0, 3)" :key="i.kind" :href="i.link ?? '#/stats'" class="insight">{{ i.text }}</a>
          </section>

          <section v-if="activity && activity.total" class="panel">
            <h2>Reviews</h2>
            <p class="streak">
              <span><b>{{ activity.streak }}</b> day{{ activity.streak === 1 ? "" : "s" }} in a row</span>
              <span class="muted">best {{ activity.best }}, {{ activity.total }} review{{ activity.total === 1 ? "" : "s" }}</span>
            </p>
            <div class="cal" role="img" :aria-label="`${activity.total} reviews over the last 26 weeks`">
              <span v-for="(d, i) in calendar" :key="i" class="day" :class="d ? 'l' + level(d.n) : 'pad'" :title="d ? `${d.date}: ${d.n} reviews` : ''"></span>
            </div>
          </section>
        </div>
      </div>

      <ImportPanel @imported="load" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { api, GameListItem, live, resultChar, Settings, sideMark, toast } from "../api";
import { go } from "../router";
import ImportPanel from "../components/ImportPanel.vue";
import PageHead from "../components/PageHead.vue";
import ShogiBoard from "../components/ShogiBoard.vue";
import Sparkline from "../components/Sparkline.vue";

type Stats = { gamesInLibrary: number; totals: { games: number; winRate: number | null } };
type Today = {
  next: { id: number; sfen: string; side: "black" | "white"; gameId: number; ply: number; black: string; white: string; opponent: string; date: string; kind: string } | null;
  recent: (GameListItem & { curve: number[] })[];
  due: number;
  reviewedToday: number;
  losses: { id: number; opponent: string; date: string; strategy: string; mistakes: number; analysed: boolean }[];
  missedMates: number;
  weakOpenings: number;
  tsumeRetry: { collection: string; count: number } | null;
  deck: { id: number; name: string; due: number } | null;
  study: { id: number; title: string; side: string; due: number } | null;
};
type Activity = { days: { date: string; n: number; again: number }[]; streak: number; best: number; total: number };

const stats = ref<Stats | null>(null);
const allGames = ref<GameListItem[]>([]);
const settings = ref<Settings | null>(null);
const insights = ref<{ kind: string; text: string; link?: string }[]>([]);
const today = ref<Today | null>(null);
const activity = ref<Activity | null>(null);
const loaded = ref(false);
const lossPosition = ref<{ sfen: string; ply: number; text: string } | null>(null);

async function load() {
  [stats.value, allGames.value, settings.value, today.value, insights.value, activity.value] = await Promise.all([
    api.get<Stats>("/api/stats"),
    api.get<GameListItem[]>("/api/games?sort=date&desc=true"),
    api.get<Settings>("/api/settings"),
    api.get<Today>("/api/today").catch(() => null),
    api.get<{ kind: string; text: string; link?: string }[]>("/api/insights").catch(() => []),
    api.get<Activity>("/api/cards/activity").catch(() => null),
  ]);
  await loadTurningPoint();
  loaded.value = true;
}
onMounted(load);
watch(() => live.libraryVersion, load);

const games = computed(() => allGames.value.length);
const unanalysed = computed(() => allGames.value.filter((g) => g.analysis_status === "none").length);
const form = computed(() => allGames.value.filter((g) => g.myResult).slice(0, 20).reverse());
const formCount = (r: string) => form.value.filter((g) => g.myResult === r).length;

const dateText = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
const shortDate = (d: string) => (d ? new Date(d.slice(0, 10) + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "an undated game");

// ---- the board: the next due card, or where the latest game turned
const lastGame = computed(() => today.value?.recent.find((g) => g.turning_ply) ?? null);
async function loadTurningPoint() {
  lossPosition.value = null;
  const g = lastGame.value;
  if (today.value?.next || !g?.turning_ply) return;
  const d = await api.get<{ plies: { sfen: string; text: string }[] }>(`/api/games/${g.id}`).catch(() => null);
  const ply = g.turning_ply;
  if (d?.plies[ply]) lossPosition.value = { sfen: d.plies[ply].sfen, ply, text: d.plies[ply].text };
}
const shown = computed(() => {
  const n = today.value?.next;
  if (n) {
    return {
      ...n,
      title: `${sideMark(n.side)} to move. Find the better move.`,
      context: `Move ${n.ply} against ${n.opponent || "?"}, ${shortDate(n.date)}`,
      href: "#/review",
      linkText: today.value!.due > 1 ? `Review all ${today.value!.due} due cards` : "Open the card",
    };
  }
  const g = lastGame.value;
  const p = lossPosition.value;
  if (!g || !p) return null;
  return {
    sfen: p.sfen,
    side: g.mySide || "black",
    black: g.black,
    white: g.white,
    title: "Where your last game turned",
    context: `${p.text}, move ${p.ply} against ${g.opponent || "?"}, ${shortDate(g.date)}`,
    href: `#/game/${g.id}?ply=${p.ply}`,
    linkText: "Open the game here",
  };
});
const boardMax = Math.max(360, Math.min(560, window.innerHeight - 300));
function playNext(usi: string) {
  if (today.value?.next) go(`review?card=${today.value.next.id}&play=${encodeURIComponent(usi)}`);
}

// ---- to do
const todayItems = computed(() => {
  const t = today.value;
  if (!t) return [];
  const items: { key: string; n: number | string; text: string; detail?: string; href: string; done?: boolean }[] = [];
  if (t.due) items.push({ key: "due", n: t.due, text: `mistake card${t.due === 1 ? "" : "s"} due`, href: "#/review" });
  else if (t.reviewedToday) items.push({ key: "due", n: "✓", text: "Cards done for today", detail: `${t.reviewedToday} reviewed`, href: "#/review", done: true });
  if (t.losses.length) {
    const g = t.losses[0];
    items.push({
      key: "loss",
      n: t.losses.length,
      text: `recent loss${t.losses.length === 1 ? "" : "es"} to look back at`,
      detail: `Start with ${g.opponent || "?"}, ${shortDate(g.date)}${g.mistakes ? `, ${g.mistakes} 悪手` : ""}`,
      href: `#/game/${g.id}`,
    });
  }
  if (t.study) items.push({ key: "study", n: t.study.due, text: `position${t.study.due === 1 ? "" : "s"} from your study`, detail: t.study.title, href: `#/drill/${t.study.id}?side=${t.study.side}` });
  if (t.deck) items.push({ key: "deck", n: t.deck.due, text: `due in your deck ${t.deck.name}`, href: `#/review?deck=${t.deck.id}` });
  if (t.missedMates) items.push({ key: "mates", n: t.missedMates, text: `mate${t.missedMates === 1 ? "" : "s"} you missed in games`, href: "#/puzzles" });
  if (t.tsumeRetry)
    items.push({
      key: "tsume",
      n: t.tsumeRetry.count,
      text: `tsume to retry`,
      detail: t.tsumeRetry.collection,
      href: `#/puzzles?tab=tsume&collection=${encodeURIComponent(t.tsumeRetry.collection)}`,
    });
  if (t.weakOpenings) items.push({ key: "open", n: t.weakOpenings, text: `opening position${t.weakOpenings === 1 ? "" : "s"} where your usual move is weak`, href: "#/repertoire" });
  return items;
});
const summary = computed(() => {
  const open = todayItems.value.filter((t) => !t.done).length;
  if (!loaded.value) return "Loading…";
  if (!games.value) return "Your library is empty. Add a few games to start.";
  return open ? `${open} thing${open === 1 ? "" : "s"} to do` : "All done for today";
});

// ---- review calendar: weeks as columns, Sunday on top; blank cells pad the first week
const calendar = computed(() => {
  const days = activity.value?.days ?? [];
  if (!days.length) return [];
  const [y, m, d] = days[0].date.split("-").map(Number);
  return [...Array<null>(new Date(y, m - 1, d).getDay()).fill(null), ...days];
});
const level = (n: number) => (n === 0 ? 0 : n < 5 ? 1 : n < 15 ? 2 : n < 30 ? 3 : 4);

async function analyseAll() {
  try {
    await api.post("/api/analysis", { all: true });
  } catch (e) {
    toast(String(e));
  }
}
async function stop() {
  await api.post("/api/analysis/stop");
}
</script>

<style scoped>
p {
  margin: 0;
}
.setup {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 16px;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  margin-bottom: 14px;
  background: var(--bad-bg);
  border-radius: 6px;
}
.top {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(300px, 1fr);
  gap: 36px;
  align-items: start;
}
.puzzle {
  border-top: 2px solid var(--accent);
  padding-top: 12px;
}
.ctx {
  margin: 2px 0 14px;
}
.after {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
}
.col {
  display: flex;
  flex-direction: column;
  gap: 26px;
}
.col .panel {
  padding-top: 12px;
}
h2 {
  margin-bottom: 6px;
}
.item {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  gap: 12px;
  align-items: center;
  width: 100%;
  padding: 8px 0;
  border: 0;
  border-top: 1px solid var(--line);
  background: transparent;
  color: var(--text);
  font: inherit;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
}
h2 + .item {
  border-top: 0;
}
.item .n {
  font-size: 26px;
  font-weight: 900;
  line-height: 1.1;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.item:first-of-type:not(.done) .n {
  color: var(--bad);
}
.item.done {
  color: var(--muted);
}
.what {
  font-weight: 500;
}
.what small {
  display: block;
  font-size: 13px;
  font-weight: 400;
  color: var(--muted);
}
.item:hover .what {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.running {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 8px;
}
.stars {
  display: grid;
  grid-template-columns: repeat(10, 1fr);
  gap: 4px 0;
  max-width: 340px;
}
.stars .res {
  width: auto;
  font-size: 24px;
  text-decoration: none;
}
.record {
  margin-top: 8px;
}
.insight {
  display: block;
  padding: 7px 0;
  color: var(--text);
  text-decoration: none;
  border-top: 1px solid var(--line);
}
h2 + .insight {
  border-top: 0;
}
.insight:hover {
  color: var(--link);
}
.streak {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}
.cal {
  display: grid;
  grid-template-rows: repeat(7, 1fr);
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 2px;
}
.day {
  aspect-ratio: 1;
  border-radius: 2px;
  background: var(--line-soft);
}
.day.pad {
  background: transparent;
}
.day.l1 {
  background: var(--heat-1);
}
.day.l2 {
  background: var(--heat-2);
}
.day.l3 {
  background: var(--heat-3);
}
.day.l4 {
  background: var(--heat-4);
}
.recent {
  border-top: 2px solid var(--accent);
  padding-top: 12px;
}
.rhead {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}
.gc {
  display: grid;
  grid-template-columns: 24px minmax(110px, 1.2fr) minmax(0, 1.5fr) minmax(90px, 1.1fr) 40px 62px;
  gap: 12px;
  align-items: center;
  padding: 7px 4px;
  border-top: 1px solid var(--line);
  color: var(--text);
  text-decoration: none;
}
.rhead + .gc {
  border-top: 0;
}
.gc:hover {
  background: var(--row-alt);
}
.who {
  display: flex;
  gap: 10px;
  align-items: baseline;
  min-width: 0;
}
.who b,
.open {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.acc {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.bad {
  text-align: right;
}
.top + .import {
  margin-top: 36px;
}
@media (max-width: 960px) {
  .top {
    grid-template-columns: minmax(0, 1fr);
    gap: 28px;
  }
}
@media (max-width: 700px) {
  .gc {
    grid-template-columns: 24px minmax(0, 1fr) 90px 62px;
    gap: 10px;
  }
  .open,
  .acc {
    display: none;
  }
}
</style>
