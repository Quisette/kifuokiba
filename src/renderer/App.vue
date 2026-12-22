<template>
  <div class="app">
  <aside class="sidebar" :class="{ open: moreOpen }">
    <a href="#/" class="brand" :aria-label="$t('app.kifuStudyHome')">
      <span class="koma-logo" aria-hidden="true">譜</span>
      <span class="word">棋譜帖</span>
    </a>
    <nav :aria-label="$t('app.main')">
      <div v-for="g in nav" :key="g.title" class="group">
        <div v-if="g.title" class="gtitle">{{ g.title }}</div>
        <a v-for="n in g.items" :key="n.name" :href="`#/${n.name}`" :class="{ on: active === n.name, tab: n.tab }" :aria-current="active === n.name ? 'page' : undefined" :title="n.label" @click="moreOpen = false">
          <Icon :name="n.icon" />
          <span class="label">{{ n.label }}</span>
          <span v-if="n.name === 'review' && due > 0" class="count" :title="$t('app.due', { due })">{{ due }}</span>
        </a>
      </div>
      <LangPicker v-if="moreOpen" class="phone-lang" />
      <button type="button" class="more tab" :aria-expanded="moreOpen" @click="moreOpen = !moreOpen">
        <Icon name="menu" />
        <span class="label">{{ $t("common.more") }}</span>
      </button>
    </nav>
    <div class="foot">
      <a v-if="live.analysis?.running" href="#/library?analysed=no" class="engine" :title="live.analysis.engineName">
        <span class="pulse"></span>
        <span class="label">
          <template v-if="live.analysis.current?.verifying">{{ $t("app.checking", { done: live.analysis.current.verifying.done + 1, total: live.analysis.current.verifying.total }) }}</template>
          <template v-else>{{ $t("app.analysing", { current: live.analysis.current ? `${live.analysis.current.ply}/${live.analysis.current.total}` : "" }) }}</template>
          <span class="muted"> {{ $t("app.queued", { queued: live.analysis.queued.length }) }}</span>
        </span>
      </a>
      <span v-else-if="live.analysis?.error" class="engine err" :title="live.analysis.error"><span class="label">{{ $t("app.engineError") }}</span></span>
      <button type="button" class="help-btn" :title="$t('app.keyboardShortcuts')" @click="helpDialog?.showModal()"><Icon name="keyboard" /><span class="label">{{ $t("app.shortcuts") }}</span></button>
      <LangPicker class="label" />
    </div>
  </aside>
  <!-- Keyed, so a new language redraws the page and asks the server for its texts again.
       A lesson keeps its place instead: all its texts are here already. -->
  <main :key="route.name === 'lesson' ? '' : lang">
    <Today v-if="route.name === 'home'" />
    <Library v-else-if="route.name === 'library'" />
    <Game v-else-if="route.name === 'game'" :key="route.params[0]" :id="Number(route.params[0])" />
    <Review v-else-if="route.name === 'review'" />
    <Stats v-else-if="route.name === 'stats'" />
    <Explorer v-else-if="route.name === 'explorer'" />
    <Board v-else-if="route.name === 'board'" :key="route.params[0] ?? ''" />
    <StudyDrill v-else-if="route.name === 'drill'" :key="route.params[0]" />
    <Learn v-else-if="route.name === 'learn'" />
    <Joseki v-else-if="route.name === 'joseki'" />
    <Lesson v-else-if="route.name === 'lesson'" :key="route.params[0]" />
    <RecordGame v-else-if="route.name === 'record'" />
    <Player v-else-if="route.name === 'player'" />
    <Repertoire v-else-if="route.name === 'repertoire'" />
    <Puzzles v-else-if="route.name === 'puzzles'" />
    <Practice v-else-if="route.name === 'practice'" :key="route.query.toString()" />
    <Guess v-else-if="route.name === 'guess'" :key="route.query.toString()" />
    <Judge v-else-if="route.name === 'judge'" />
    <Recall v-else-if="route.name === 'recall'" :key="route.query.toString()" />
    <Notebooks v-else-if="route.name === 'notes'" />
    <Settings v-else-if="route.name === 'settings'" />
    <div v-else class="page"><div class="empty">{{ $t("app.pageNotFound") }} <a href="#/">{{ $t("app.home") }}</a></div></div>
  </main>
  </div>
  <div v-if="live.toast" class="toast" role="status">{{ live.toast }}</div>
  <dialog ref="helpDialog" class="help float" aria-labelledby="help-title" @click.self="helpDialog?.close()">
    <h2 id="help-title" >{{ $t("app.keyboardShortcuts2") }}</h2>
    <div v-for="g in shortcuts" :key="g.title" class="help-group">
      <div class="cap">{{ g.title }}</div>
      <div v-for="[k, what] in g.keys" :key="k" class="help-row"><kbd>{{ k }}</kbd><span>{{ what }}</span></div>
    </div>
    <button type="button" class="btn small" @click="helpDialog?.close()">{{ $t("app.close") }}</button>
  </dialog>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { route } from "./router";
import LangPicker from "./components/LangPicker.vue";
import Icon from "./components/Icon.vue";
import type { IconName } from "./icons";
import { api, live, toast } from "./api";
import Today from "./views/Today.vue";
import Library from "./views/Library.vue";
import Game from "./views/Game.vue";
import Review from "./views/Review.vue";
import Stats from "./views/Stats.vue";
import Explorer from "./views/Explorer.vue";
import Board from "./views/Board.vue";
import StudyDrill from "./views/StudyDrill.vue";
import Learn from "./views/Learn.vue";
import Joseki from "./views/Joseki.vue";
import Lesson from "./views/Lesson.vue";
import RecordGame from "./views/RecordGame.vue";
import Player from "./views/Player.vue";
import Notebooks from "./views/Notebooks.vue";
import Practice from "./views/Practice.vue";
import Guess from "./views/Guess.vue";
import Judge from "./views/Judge.vue";
import Recall from "./views/Recall.vue";
import Puzzles from "./views/Puzzles.vue";
import Repertoire from "./views/Repertoire.vue";
import Settings from "./views/Settings.vue";
import { lang, t } from "./lang";

// On a phone (phone access), notes and settings can't be changed, so they're left out.
const remote = !["127.0.0.1", "localhost", "[::1]"].includes(location.hostname);
// `tab` items make the bottom bar on phones.
type NavItem = { name: string; icon: IconName; label: string; tab?: boolean };
const groups = computed<{ title: string; items: NavItem[] }[]>(() => [
  { title: "", items: [{ name: "home", icon: "today", label: t("app.today"), tab: true }] },
  {
    title: t("common.gamesNav"),
    items: [
      { name: "library", icon: "library_books", label: t("common.library"), tab: true },
      { name: "explorer", icon: "account_tree", label: t("common.openings") },
      { name: "stats", icon: "bar_chart", label: t("common.stats") },
    ],
  },
  {
    title: t("app.practice"),
    items: [
      { name: "review", icon: "style", label: t("common.mistakeCards"), tab: true },
      { name: "puzzles", icon: "extension", label: t("common.mates") },
      { name: "repertoire", icon: "route", label: t("common.openingDrill") },
      { name: "judge", icon: "balance", label: t("common.judgePositions") },
      { name: "recall", icon: "psychology", label: t("app.fromMemory") },
    ],
  },
  {
    title: t("app.study"),
    items: [
      { name: "learn", icon: "school", label: t("common.learn") },
      { name: "board", icon: "grid_on", label: t("common.studyBoard"), tab: true },
      { name: "notes", icon: "auto_stories", label: t("common.notebooks") },
    ],
  },
  { title: "", items: [{ name: "settings", icon: "settings", label: t("common.settings") }] },
]);
const nav = computed(() =>
  groups.value
  .map((g) => ({ ...g, items: g.items.filter((n) => !remote || (n.name !== "notes" && n.name !== "settings")) }))
  .filter((g) => g.items.length),
);
// Pages without their own entry light up the one they belong to.
const PARENT: Record<string, string> = { game: "library", record: "library", guess: "library", player: "stats", practice: "puzzles", drill: "board", lesson: "learn", joseki: "learn" };
const active = computed(() => PARENT[route.name] ?? route.name);
const moreOpen = ref(false);

const due = ref(0);
async function refreshDue() {
  try {
    due.value = (await api.get<{ due: number }>("/api/cards/counts")).due;
  } catch {
    /* server not up yet */
  }
}
onMounted(refreshDue);

const helpDialog = ref<HTMLDialogElement | null>(null);
const shortcuts = computed(() => [
  { title: t("app.anywhere"), keys: [["?", t("app.thisList")], ["/", t("app.searchTheLibrary")], ["Ctrl/⌘ V", t("app.importACopiedKifuAnd")]] },
  {
    title: t("common.game"),
    keys: [
      ["← →", t("app.previousNextMove")],
      ["Home End", t("app.startEndOfTheGame")],
      ["[ ]", t("app.previousNextMistake")],
      ["f", t("app.flipTheBoard")],
    ],
  },
  { title: t("common.studyBoard"), keys: [["← →", t("app.previousNextMove")], ["Home End", t("app.startEndOfTheLine")], ["f", t("app.flipTheBoard")]] },
  { title: t("app.review"), keys: [["1 2 3 4", t("app.againHardGoodEasy")], ["Space Enter", t("app.theSuggestedGrade")]] },
  { title: t("common.guessTheMove"), keys: [["→ Enter", t("app.nextMove")], ["s", t("app.skipThisMove")], ["Backspace", t("app.takeTheLastGuessBack")]] },
  { title: t("common.judgePositions"), keys: [["1 … 5", t("app.clearlyWorseClearlyBetter")], ["→ Enter", t("app.nextPosition")]] },
]);
// Global keys, ignored while typing in a field.
function onGlobalKey(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "?") {
    e.preventDefault();
    if (helpDialog.value?.open) helpDialog.value.close();
    else helpDialog.value?.showModal();
  } else if (e.key === "/") {
    e.preventDefault();
    if (route.name !== "library") location.hash = "#/library";
    setTimeout(() => (document.querySelector('input[type="search"]') as HTMLInputElement | null)?.focus(), 50);
  }
}
// Ctrl/⌘+V outside a text field: a copied kifu (KIF, KI2, CSA, SFEN/USI) is imported and opened.
const KIFU_HINT = /手合割|先手：|^\s*1\s+\S+[（(]|^\s*[▲☗]|^V2|^PI|^[+-]\d{4}[A-Z]{2}|^position\s|^sfen\s|^[1-9lnsgkrbp+/]{17,}\s[bw]\s/im;
async function onGlobalPaste(e: ClipboardEvent) {
  const target = e.target as HTMLElement | null;
  if (remote || (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable))) return;
  const text = e.clipboardData?.getData("text") ?? "";
  if (text.trim().length < 8 || !KIFU_HINT.test(text)) return;
  e.preventDefault();
  try {
    const r = await api.post<{ results: { status: string; id: number }[] }>("/api/import", { text });
    const ok = r.results.filter((x) => x.status !== "error");
    const first = ok[0];
    if (!first) return toast(t("app.thatDoesntLookLikeA"));
    live.libraryVersion++;
    if (r.results.length > 1) {
      // Several games: show them in the library rather than opening one.
      const added = ok.filter((x) => x.status === "added").length;
      const dups = ok.length - added;
      const failed = r.results.length - ok.length;
      toast(t("app.importedGame", { dups: dups ? t("app.alreadyThere", { dups }) : "", failed: failed ? t("app.unreadable", { failed }) : "", added }, added));
      location.hash = "#/library";
      return;
    }
    toast(first.status === "added" ? t("app.importedTheKifuFromThe") : t("app.alreadyInTheLibraryOpening"));
    location.hash = `#/game/${first.id}`;
  } catch (err) {
    toast(String(err));
  }
}
onMounted(() => {
  window.addEventListener("keydown", onGlobalKey);
  window.addEventListener("paste", onGlobalPaste);
});
onUnmounted(() => {
  window.removeEventListener("keydown", onGlobalKey);
  window.removeEventListener("paste", onGlobalPaste);
});
watch(() => [live.libraryVersion, route.name], refreshDue);
</script>

<style scoped>
.app {
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr);
  min-height: 100vh;
}
main {
  min-width: 0;
}
.sidebar {
  position: sticky;
  top: 0;
  height: 100vh;
  display: flex;
  flex-direction: column;
  padding: 22px 10px 12px;
  background: var(--bg-deep);
  overflow-y: auto;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 8px 18px;
  color: var(--text);
  text-decoration: none;
  font-size: 22px;
  font-weight: 900;
}
.brand:hover {
  color: var(--text);
}
/* The outline of a shogi piece. */
.koma-logo {
  width: 32px;
  height: 36px;
  flex: none;
  clip-path: polygon(50% 0, 86% 16%, 100% 100%, 0 100%, 14% 16%);
  background: var(--bad);
  color: var(--on-accent);
  display: flex;
  align-items: center;
  justify-content: center;
  padding-top: 5px;
  font-size: 17px;
}
nav {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.gtitle {
  padding: 0 8px 4px;
  font-size: 13px;
  color: var(--muted);
}
nav a,
.more,
.help-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 38px;
  padding: 0 8px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--text);
  font: inherit;
  font-weight: 500;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
}
nav a:hover,
.more:hover,
.help-btn:hover {
  background: var(--line-soft);
}
nav .icon,
.help-btn .icon {
  width: 24px;
  height: 24px;
}
.foot .langs {
  margin: 10px 4px 0;
}
.phone-lang {
  display: none;
}
nav a.on {
  background: var(--select);
  color: var(--on-select);
  font-weight: 700;
}
.count {
  margin-left: auto;
  min-width: 24px;
  padding: 0 7px;
  border-radius: 12px;
  background: var(--bad);
  color: var(--on-accent);
  font-size: 13px;
  font-weight: 700;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.more {
  display: none;
}
.foot {
  margin-top: auto;
  padding-top: 16px;
  font-size: 14px;
}
.engine {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 8px;
  color: var(--text);
  text-decoration: none;
}
.engine.err {
  color: var(--bad);
}
.pulse {
  width: 8px;
  height: 8px;
  margin: 0 8px;
  flex: none;
  border-radius: 50%;
  background: var(--good);
  animation: pulse 1.2s infinite;
}
@keyframes pulse {
  50% {
    opacity: 0.25;
  }
}
/* Narrow windows: the icons alone. */
@media (max-width: 1100px) and (min-width: 701px) {
  .app {
    grid-template-columns: 64px minmax(0, 1fr);
  }
  .word,
  .gtitle,
  .label {
    display: none;
  }
  .brand {
    padding: 0 4px 18px;
  }
  nav a {
    position: relative;
  }
  .count {
    position: absolute;
    top: 1px;
    right: -4px;
    min-width: 18px;
    padding: 0 4px;
    font-size: 12px;
    line-height: 1.4;
  }
}
/* Phones: a bottom bar, and everything else behind More. */
@media (max-width: 700px) {
  .app {
    display: block;
    padding-bottom: calc(62px + env(safe-area-inset-bottom, 0px));
  }
  .sidebar {
    position: fixed;
    inset: auto 0 0;
    z-index: 60;
    height: auto;
    max-height: 85vh;
    padding: 4px 6px calc(4px + env(safe-area-inset-bottom, 0px));
    border-top: 1px solid var(--line);
  }
  .brand,
  .gtitle,
  .foot {
    display: none;
  }
  nav {
    flex-direction: row;
    gap: 0;
  }
  .group {
    display: contents;
  }
  nav a:not(.tab) {
    display: none;
  }
  .more {
    display: flex;
  }
  nav a,
  .more {
    position: relative;
    flex: 1 1 0;
    flex-direction: column;
    justify-content: center;
    gap: 0;
    min-height: 52px;
    padding: 0 2px;
    font-size: 12px;
    text-align: center;
    line-height: 1.25;
  }
  .label {
    white-space: nowrap;
  }
  .count {
    position: absolute;
    top: 2px;
    left: 56%;
    margin: 0;
    font-size: 12px;
    line-height: 1.4;
  }
  .sidebar.open nav {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 4px;
  }
  .sidebar.open nav a {
    display: flex;
  }
  .phone-lang {
    display: flex;
    grid-column: 1 / -1;
    justify-content: center;
    padding: 6px 0;
  }
}
.help {
  color: var(--text);
  padding: 22px 26px;
  min-width: min(440px, 90vw);
}
.help::backdrop {
  background: rgb(0 0 0 / 45%);
}
.help h2 {
  margin: 0 0 14px;
}
.help-group {
  margin-bottom: 14px;
}
.help-row {
  display: grid;
  grid-template-columns: 130px 1fr;
  gap: 12px;
  padding: 3px 0;
}
.help-row kbd {
  justify-self: start;
}
</style>
