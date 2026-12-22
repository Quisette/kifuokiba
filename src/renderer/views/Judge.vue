<template>
  <div class="page">
    <PageHead title="Judge positions" jp="形勢判断">
      <template #sub>Positions from your games. Say who is better before the engine does.</template>
      <label class="field inline">
        <span class="muted small">Phase</span>
        <select v-model="phase" @change="load">
          <option value="">Any</option>
          <option value="opening">Opening</option>
          <option value="middlegame">Middlegame</option>
          <option value="endgame">Endgame</option>
        </select>
      </label>
    </PageHead>
    <div v-if="error" class="empty">{{ error }}</div>
    <div v-else-if="loaded && !pos" class="empty">
      No positions to judge{{ phase ? " in this phase" : "" }}. They come from analysed games: <a href="#/library">open the library</a> and analyse some.
    </div>
    <div v-else-if="pos" class="layout">
      <div>
        <ShogiBoard :sfen="pos.sfen" :last-move="pos.lastMove" :arrows="answer?.best ? [{ usi: answer.best.usi }] : []" :flip="pos.side === 'white'" :max-height="640" />
      </div>
      <div class="side">
        <section class="panel box">
          <div class="ask">You are {{ sideMark(pos.side) }}. {{ sideMark(turn) }} to move after move {{ pos.ply }}.</div>
          <div class="bands" role="group" aria-label="How do you stand?">
            <button
              v-for="(b, i) in BANDS"
              :key="i"
              type="button"
              :class="['band', { guess: answer?.guess === i, actual: answer?.actual === i }]"
              :disabled="!!answer || busy"
              @click="submit(i)"
            >
              <kbd>{{ i + 1 }}</kbd><span class="jp">{{ b.jp }}</span><span>{{ b.en }}</span>
              <span class="tagline">{{ answer?.actual === i ? "Engine" : "" }}{{ answer?.actual === i && answer.guess === i ? " · " : "" }}{{ answer?.guess === i ? "You" : "" }}</span>
            </button>
          </div>
          <div v-if="answer" class="answer" aria-live="polite">
            <div class="verdict">{{ verdict }}</div>
            <dl>
              <dt>Winning chance</dt>
              <dd>{{ Math.round(answer.win) }}% for you <span class="muted">({{ evalText(answer.score, answer.mate) }}, + is good for ☗)</span></dd>
              <dt>Pieces, you – them</dt>
              <dd>{{ answer.material.length ? answer.material.map((m) => `${m.piece} ${m.mine}–${m.theirs}`).join("、") : "the same" }}</dd>
              <template v-if="answer.best"><dt>Best move</dt><dd>{{ answer.best.text }}</dd></template>
            </dl>
            <div class="muted small">The other things to weigh: how active the pieces are, how safe each king is, and whose move it is.</div>
            <div class="row">
              <button ref="nextBtn" type="button" class="btn primary" @click="load">Next →</button>
              <a class="btn" :href="`#/game/${pos.gameId}?ply=${pos.ply}`">Open the game</a>
            </div>
          </div>
        </section>
        <section v-if="stats?.total" class="panel box">
          <div class="cap">So far</div>
          <table>
            <thead><tr><th></th><th>Judged</th><th>Right</th><th>One off</th></tr></thead>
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
  { jp: "敗勢", en: "Clearly worse" },
  { jp: "不利", en: "Worse" },
  { jp: "互角", en: "About even" },
  { jp: "有利", en: "Better" },
  { jp: "勝勢", en: "Clearly better" },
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
  if (!d) return "Right.";
  return `${Math.abs(d) === 1 ? "One step off" : `${Math.abs(d)} steps off`}: you stand ${d > 0 ? "worse" : "better"} than you thought.`;
});
const rows = computed(() => {
  const s = stats.value;
  if (!s) return [];
  return [{ label: "All", ...s }, ...s.phases.filter((p) => p.total).map((p) => ({ label: p.phase[0].toUpperCase() + p.phase.slice(1), ...p }))];
});
const biasText = computed(() => {
  const s = stats.value;
  if (!s || s.total < ENOUGH) return "";
  if (s.bias > 0.3) return "You tend to think you stand better than you do.";
  if (s.bias < -0.3) return "You tend to think you stand worse than you do.";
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
