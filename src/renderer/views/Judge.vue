<template>
  <div class="page">
    <PageHead :title="$t('common.judgePositions')" jp="形勢判断">
      <template #sub>{{ $t("judge.positionsFromYourGamesSay") }}</template>
      <label class="field inline">
        <span class="muted small">{{ $t("common.phase") }}</span>
        <select v-model="phase" @change="load">
          <option value="">{{ $t("common.any") }}</option>
          <option value="opening">{{ $t("judge.opening") }}</option>
          <option value="middlegame">{{ $t("judge.middlegame") }}</option>
          <option value="endgame">{{ $t("judge.endgame") }}</option>
        </select>
      </label>
    </PageHead>
    <div v-if="error" class="empty">{{ error }}</div>
    <div v-else-if="loaded && !pos" class="empty">
      {{ $t("judge.noPositionsToJudgeThey", { phase: phase ? $t("judge.inThisPhase") : "" }) }} <a href="#/library">{{ $t("judge.openTheLibrary") }}</a> {{ $t("judge.andAnalyseSome") }}
    </div>
    <div v-else-if="pos" class="layout">
      <div>
        <ShogiBoard :sfen="pos.sfen" :last-move="pos.lastMove" :arrows="answer?.best ? [{ usi: answer.best.usi }] : []" :flip="pos.side === 'white'" :max-height="640" />
      </div>
      <div class="side">
        <section class="panel box">
          <div class="ask">{{ $t("judge.youAreToMoveAfter", { sideMark: sideMark(pos.side), sideMark2: sideMark(turn), ply: pos.ply }) }}</div>
          <div class="bands" role="group" :aria-label="$t('judge.howDoYouStand')">
            <button
              v-for="(b, i) in BANDS"
              :key="i"
              type="button"
              :class="['band', { guess: answer?.guess === i, actual: answer?.actual === i }]"
              :disabled="!!answer || busy"
              @click="submit(i)"
            >
              <kbd>{{ i + 1 }}</kbd><span class="jp">{{ b.jp }}</span><span>{{ b.en }}</span>
              <span class="tagline">{{ answer?.actual === i ? $t("common.engine") : "" }}{{ answer?.actual === i && answer.guess === i ? " · " : "" }}{{ answer?.guess === i ? $t("common.you") : "" }}</span>
            </button>
          </div>
          <div v-if="answer" class="answer" aria-live="polite">
            <div class="verdict">{{ verdict }}</div>
            <dl>
              <dt>{{ $t("judge.winningChance") }}</dt>
              <dd>{{ $t("judge.forYou", { n: Math.round(answer.win) }) }} <span class="muted">{{ $t("judge.isGoodFor", { evalText: evalText(answer.score, answer.mate) }) }}</span></dd>
              <dt>{{ $t("judge.piecesYouThem") }}</dt>
              <dd>{{ answer.material.length ? answer.material.map((m) => `${m.piece} ${m.mine}–${m.theirs}`).join("、") : $t("judge.theSame") }}</dd>
              <template v-if="answer.best"><dt>{{ $t("judge.bestMove") }}</dt><dd>{{ answer.best.text }}</dd></template>
            </dl>
            <div class="muted small">{{ $t("judge.theOtherThingsToWeigh") }}</div>
            <div class="row">
              <button ref="nextBtn" type="button" class="btn primary" @click="load">{{ $t("common.next") }}<Icon name="arrow_forward" /></button>
              <a class="btn" :href="`#/game/${pos.gameId}?ply=${pos.ply}`">{{ $t("common.openTheGame") }}</a>
            </div>
          </div>
        </section>
        <section v-if="stats?.total" class="panel box">
          <div class="cap">{{ $t("judge.soFar") }}</div>
          <table>
            <thead><tr><th></th><th>{{ $t("judge.judged") }}</th><th>{{ $t("common.right") }}</th><th>{{ $t("judge.oneOff") }}</th></tr></thead>
            <tbody>
              <tr v-for="r in rows" :key="r.label"><th>{{ r.label }}</th><td>{{ r.total }}</td><td>{{ pct(r.right, r.total) }}</td><td>{{ pct(r.near, r.total) }}</td></tr>
            </tbody>
          </table>
          <div v-if="biasText" class="small">{{ biasText }}</div>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from "vue";
import PageHead from "../components/PageHead.vue";
import ShogiBoard from "../components/ShogiBoard.vue";
import { api, evalText, sideMark } from "../api";
import { t } from "../lang";
import Icon from "../components/Icon.vue";

type Side = "black" | "white";
type Sum = { total: number; right: number; near: number; bias: number };
type Stats = Sum & { phases: (Sum & { phase: string })[] };
type Pos = { gameId: number; ply: number; sfen: string; side: Side; phase: string; lastMove: { prevSfen: string; usi: string } | null };
type Answer = {
  guess: number;
  actual: number;
  win: number;
  score: number | null;
  mate: number | null;
  material: { piece: string; mine: number; theirs: number }[];
  best: { usi: string; text: string } | null;
};

const BANDS = [
  { jp: "敗勢", en: t("judge.clearlyWorse") },
  { jp: "不利", en: t("judge.worse") },
  { jp: "互角", en: t("judge.aboutEven") },
  { jp: "有利", en: t("judge.better") },
  { jp: "勝勢", en: t("judge.clearlyBetter") },
];
/** Too few judgements say nothing about a habit. */
const ENOUGH = 10;

const phase = ref("");
const pos = ref<Pos | null>(null);
const answer = ref<Answer | null>(null);
const stats = ref<Stats | null>(null);
const loaded = ref(false);
const busy = ref(false);
const error = ref("");
const nextBtn = ref<HTMLButtonElement | null>(null);

const turn = computed<Side>(() => (pos.value?.sfen.split(" ")[1] === "w" ? "white" : "black"));
const verdict = computed(() => {
  const a = answer.value;
  if (!a) return "";
  const d = a.guess - a.actual;
  if (!d) return t("judge.right");
  return t("judge.stepOffYouStandThan", { d: d > 0 ? t("judge.worse2") : t("judge.better2"), n: Math.abs(d) }, Math.abs(d));
});
const rows = computed(() => {
  const s = stats.value;
  if (!s) return [];
  return [{ label: t("common.all"), ...s }, ...s.phases.filter((p) => p.total).map((p) => ({ label: { opening: t("judge.opening"), middlegame: t("judge.middlegame"), endgame: t("judge.endgame") }[p.phase] ?? p.phase, ...p }))];
});
const biasText = computed(() => {
  const s = stats.value;
  if (!s || s.total < ENOUGH) return "";
  if (s.bias > 0.3) return t("judge.youTendToThinkYou");
  if (s.bias < -0.3) return t("judge.youTendToThinkYou2");
  return "";
});
const pct = (n: number, of: number) => `${Math.round((n / of) * 100)}%`;

async function load() {
  busy.value = true;
  try {
    const r = await api.get<{ position: Pos | null; stats: Stats }>(`/api/judge${phase.value ? `?phase=${phase.value}` : ""}`);
    pos.value = r.position;
    stats.value = r.stats;
    answer.value = null;
    loaded.value = true;
  } catch (e) {
    error.value = String(e);
  } finally {
    busy.value = false;
  }
}
async function submit(guess: number) {
  if (!pos.value || answer.value || busy.value) return;
  busy.value = true;
  try {
    const r = await api.post<Answer & { stats: Stats }>("/api/judge", { gameId: pos.value.gameId, ply: pos.value.ply, guess });
    answer.value = r;
    stats.value = r.stats;
    await nextTick();
    nextBtn.value?.focus();
  } catch (e) {
    error.value = String(e);
  } finally {
    busy.value = false;
  }
}
function onKey(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  if (e.ctrlKey || e.metaKey || e.altKey || (t && (t.tagName === "INPUT" || t.tagName === "SELECT"))) return;
  if (!answer.value && /^[1-5]$/.test(e.key)) void submit(Number(e.key) - 1);
  else if (answer.value && !busy.value && (e.key === "ArrowRight" || (e.key === "Enter" && t?.tagName !== "BUTTON" && t?.tagName !== "A"))) void load();
  else return;
  e.preventDefault();
}
onMounted(() => window.addEventListener("keydown", onKey));
onUnmounted(() => window.removeEventListener("keydown", onKey));
void load();
</script>

<style scoped>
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
.side,
.box,
.answer {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.box {
  padding: 12px 0 0;
}
.inline {
  display: flex;
  align-items: center;
  gap: 8px;
}
.bands {
  display: flex;
  flex-direction: column;
}
.band {
  display: grid;
  grid-template-columns: 1.8em 3em 1fr auto;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 10px;
  text-align: left;
  font: inherit;
  color: inherit;
  background: none;
  border: 0;
  border-bottom: 1px solid var(--line);
  cursor: pointer;
}
.band:hover:not(:disabled) {
  background: var(--panel-2);
}
.band:disabled {
  cursor: default;
}
.band.actual {
  background: var(--select);
  color: var(--on-select);
}
.band.guess:not(.actual) {
  box-shadow: inset 0 0 0 2px var(--select);
}
.band .jp {
  font-weight: 700;
}
.tagline {
  font-size: 13px;
}
.verdict {
  font-size: 18px;
  font-weight: 700;
}
dl {
  margin: 0;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 6px 14px;
}
dt {
  color: var(--muted);
}
dd {
  margin: 0;
}
.row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
th {
  text-align: left;
  font-weight: 400;
}
td {
  font-variant-numeric: tabular-nums;
}
</style>
