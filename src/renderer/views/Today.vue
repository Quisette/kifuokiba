<template>
  <div class="page">
    <PageHead :title="dateText" jp="今日の稽古">
      <template #sub>{{ summary }}</template>
    </PageHead>

    <div v-if="settings && !settings.myNames.length" class="setup">
      <span>{{ $t("today.tellTheAppWhichPlayer") }}</span>
      <a href="#/settings" class="btn small">{{ $t("today.setMyNames") }}</a>
    </div>
    <div v-if="settings && !settings.engine.path" class="setup">
      <span>{{ $t("today.noEngineYetPointSettings") }}</span>
      <a href="#/settings" class="btn small">{{ $t("today.setEngine") }}</a>
    </div>
    <div v-if="loaded && !games" class="setup">
      <span>{{ $t("today.newToShogiThereIs") }}</span>
      <a href="#/learn" class="btn small">{{ $t("today.learn") }}</a>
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
            <span class="muted">{{ today?.next ? $t("common.playYourAnswerOnThe") : "" }}</span>
            <a :href="shown.href">{{ shown.linkText }}</a>
          </p>
        </section>

        <section class="recent">
          <div class="rhead">
            <h2>{{ $t("today.recentGames") }}</h2>
            <a href="#/library">{{ $t("today.allGames", { games }) }}</a>
          </div>
          <a v-for="g in today?.recent ?? []" :key="g.id" :href="`#/game/${g.id}`" class="gc">
            <span class="res" :class="g.myResult || 'none'">{{ resultChar(g.myResult) }}</span>
            <span class="who">
              <b>{{ g.mySide ? g.opponent : `${g.black} – ${g.white}` }}</b>
              <small class="muted">{{ g.date.slice(5, 10).replace("-", "/") }}</small>
            </span>
            <span class="open muted">{{ sideMark(g.mySide) }} {{ g.strategy || "—" }}</span>
            <span class="curve"><Sparkline v-if="g.curve.length" :values="g.curve" /><span v-else class="muted small">{{ $t("common.notAnalysed") }}</span></span>
            <span class="acc">{{ g.myAccuracy != null ? Math.round(g.myAccuracy) + "%" : "" }}</span>
            <span class="bad"><span v-if="g.mistakes" class="mark l3">{{ term("悪手") }} {{ g.mistakes }}</span></span>
          </a>
        </section>
        </div>

        <div class="col">
          <section class="panel todo">
            <h2>{{ $t("today.toDo") }}</h2>
            <p v-if="!todayItems.length" class="muted">{{ $t("today.nothingWaitingPlayAGame") }}</p>
            <a v-for="t in todayItems" :key="t.key" :href="t.href" class="item" :class="{ done: t.done }">
              <span class="n">{{ t.n }}</span>
              <span class="what">{{ t.text }}<small v-if="t.detail">{{ t.detail }}</small></span>
            </a>
            <button v-if="unanalysed && settings?.engine.path && !live.analysis?.running" type="button" class="item" @click="analyseAll">
              <span class="n">{{ unanalysed }}</span>
              <span class="what">{{ $t("today.analyseTheGamesTheEngine") }}<small>{{ $t("today.runsInTheBackground") }}</small></span>
            </button>
            <p v-if="live.analysis?.running" class="muted running">
              {{ $t("today.analysingToGo", { queued: live.analysis.queued.length + 1 }) }}
              <button type="button" class="btn small" @click="stop">{{ $t("common.stop") }}</button>
            </p>
          </section>

          <section v-if="form.length" class="panel">
            <h2>{{ $t("today.lastGames", { form: form.length }) }}</h2>
            <div class="stars">
              <a v-for="g in form" :key="g.id" :href="`#/game/${g.id}`" class="res" :class="g.myResult" :title="$t('common.vs', { date: g.date.slice(0, 10), opponent: g.opponent })" :aria-label="$t('today.vs', { opponent: g.opponent, result: resultWord(g.myResult), date: g.date.slice(0, 10) })">{{ resultChar(g.myResult) }}</a>
            </div>
            <p class="record">
              <b>{{ formCount("win") }}</b> {{ $t("today.won") }} <b>{{ formCount("loss") }}</b> {{ $t("today.lost") }}<template v-if="formCount('draw')">, <b>{{ formCount("draw") }}</b> {{ $t("today.drawn") }}</template>
              <span class="muted"> · {{ stats?.totals.winRate != null ? $t("today.overAll", { n: Math.round(stats.totals.winRate), games: stats.totals.games }) : "" }}</span>
            </p>
          </section>

          <section v-if="insights.length" class="panel">
            <h2>{{ $t("today.whatStandsOut") }}</h2>
            <a v-for="i in insights.slice(0, 3)" :key="i.kind" :href="i.link ?? '#/stats'" class="insight">{{ i.text }}</a>
          </section>

          <section v-if="activity && activity.total" class="panel">
            <h2>{{ $t("today.reviews") }}</h2>
            <p class="streak">
              <span><b>{{ activity.streak }}</b> {{ $t("today.dayInARow", {}, activity.streak) }}</span>
              <span class="muted">{{ $t("today.bestReview", { best: activity.best, total: activity.total }, activity.total) }}</span>
            </p>
            <div class="cal" role="img" :aria-label="$t('today.reviewsOverTheLast26', { total: activity.total })">
              <span v-for="(d, i) in calendar" :key="i" class="day" :class="d ? 'l' + level(d.n) : 'pad'" :title="d ? $t('today.reviews2', { date: d.date, d: d.n }) : ''"></span>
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
import { htmlLang, lang, t, term } from "../lang";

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

const dateText = new Date().toLocaleDateString(lang.value === "en" ? "en-GB" : htmlLang.value, { weekday: "long", day: "numeric", month: "long" });
const resultWord = (r: string) => ({ win: t("common.win"), loss: t("common.loss"), draw: t("common.draw") })[r] ?? "";
const shortDate = (d: string) => (d ? new Date(d.slice(0, 10) + "T00:00").toLocaleDateString(lang.value === "en" ? "en-GB" : htmlLang.value, { day: "numeric", month: "short" }) : t("today.anUndatedGame"));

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
      title: t("today.toMoveFindTheBetter", { sideMark: sideMark(n.side) }),
      context: t("today.moveAgainst", { ply: n.ply, opponent: n.opponent || "?", shortDate: shortDate(n.date) }),
      href: "#/review",
      linkText: today.value!.due > 1 ? t("today.reviewAllDueCards", { due: today.value!.due }) : t("today.openTheCard"),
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
    title: t("today.whereYourLastGameTurned"),
    context: t("today.moveAgainst2", { p: p.text, ply: p.ply, opponent: g.opponent || "?", shortDate: shortDate(g.date) }),
    href: `#/game/${g.id}?ply=${p.ply}`,
    linkText: t("today.openTheGameHere"),
  };
});
const boardMax = Math.max(360, Math.min(560, window.innerHeight - 300));
function playNext(usi: string) {
  if (today.value?.next) go(`review?card=${today.value.next.id}&play=${encodeURIComponent(usi)}`);
}

// ---- to do
const todayItems = computed(() => {
  const d = today.value;
  if (!d) return [];
  const items: { key: string; n: number | string; text: string; detail?: string; href: string; done?: boolean }[] = [];
  if (d.due) items.push({ key: "due", n: d.due, text: t("today.mistakeCardDue", {}, d.due), href: "#/review" });
  else if (d.reviewedToday) items.push({ key: "due", n: "✓", text: t("today.cardsDoneForToday"), detail: t("today.reviewed", { reviewedToday: d.reviewedToday }), href: "#/review", done: true });
  if (d.losses.length) {
    const g = d.losses[0];
    items.push({
      key: "loss",
      n: d.losses.length,
      text: t("today.recentLossToLookBack", {}, d.losses.length),
      detail: t("today.startWith", { mistakes: g.mistakes ? t("today.andMistakes", { mistakes: g.mistakes }) : "", opponent: g.opponent || "?", shortDate: shortDate(g.date) }),
      href: `#/game/${g.id}`,
    });
  }
  if (d.study) items.push({ key: "study", n: d.study.due, text: t("today.positionFromYourStudy", {}, d.study.due), detail: d.study.title, href: `#/drill/${d.study.id}?side=${d.study.side}` });
  if (d.deck) items.push({ key: "deck", n: d.deck.due, text: t("today.dueInYourDeck", { deck: d.deck.name }), href: `#/review?deck=${d.deck.id}` });
  if (d.missedMates) items.push({ key: "mates", n: d.missedMates, text: t("today.mateYouMissedInGames", {}, d.missedMates), href: "#/puzzles" });
  if (d.tsumeRetry)
    items.push({
      key: "tsume",
      n: d.tsumeRetry.count,
      text: t("today.tsumeToRetry"),
      detail: d.tsumeRetry.collection,
      href: `#/puzzles?tab=tsume&collection=${encodeURIComponent(d.tsumeRetry.collection)}`,
    });
  if (d.weakOpenings) items.push({ key: "open", n: d.weakOpenings, text: t("today.openingPositionWhereYourUsual", {}, d.weakOpenings), href: "#/repertoire" });
  return items;
});
const summary = computed(() => {
  const open = todayItems.value.filter((t) => !t.done).length;
  if (!loaded.value) return t("common.loading");
  if (!games.value) return t("today.yourLibraryIsEmptyAdd");
  return open ? t("today.thingToDo", { open }, open) : t("today.allDoneForToday");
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
