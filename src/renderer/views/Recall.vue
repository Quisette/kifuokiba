<template>
  <div class="page">
    <PageHead title="Replay from memory" jp="並べ直し">
      <template #sub>
        <template v-if="game">{{ game.black }} vs {{ game.white }}<template v-if="game.date"> · {{ game.date }}</template></template>
        <template v-else>Play one of your games again without looking. Where you get stuck, the moves often had no plan behind them.</template>
      </template>
      <a v-if="game" class="btn small" href="#/recall">Other games</a>
      <a v-if="game" class="btn small" :href="`#/game/${game.id}?ply=${idx}`">Open the game</a>
    </PageHead>
    <div v-if="error" class="empty">{{ error }}</div>

    <template v-else-if="!gameId">
      <div v-if="list && !list.length" class="empty">No games yet. <a href="#/library">Import one</a> first.</div>
      <ul v-else-if="list" class="games panel">
        <li v-for="g in list" :key="g.id">
          <a :href="`#/recall?game=${g.id}`">
            <span class="date muted">{{ g.date || "no date" }}</span>
            <span>{{ g.black }} vs {{ g.white }}</span>
            <span class="muted">{{ g.moves }} moves</span>
            <span class="last">{{ g.last ? attemptText(g.last) : "" }}</span>
          </a>
        </li>
      </ul>
    </template>

    <div v-else-if="game" class="layout">
      <div>
        <ShogiBoard
          :sfen="game.plies[idx].sfen"
          :last-move="lastMove"
          :allow-move="yours"
          :flip="game.mySide === 'white'"
          :black-name="game.black"
          :white-name="game.white"
          :max-height="640"
          @move="play"
        />
      </div>
      <div class="side">
        <section class="panel box">
          <template v-if="!done">
            <div class="status" aria-live="polite">{{ status }}</div>
            <div class="row">
              <button type="button" class="btn" :disabled="hinted" @click="hint">Hint</button>
              <button type="button" class="btn" @click="show">Show the move</button>
              <button type="button" class="btn" :disabled="!asked" @click="finish">Stop here</button>
            </div>
            <label class="field">
              Moves to remember
              <select v-model="side" @change="restart">
                <option value="both">Both sides</option>
                <option value="black">☗ only</option>
                <option value="white">☖ only</option>
              </select>
            </label>
          </template>
          <template v-else>
            <div class="status" aria-live="polite">{{ summary }}</div>
            <div class="row"><button type="button" class="btn primary" @click="restart">Again</button></div>
          </template>
          <div class="score">
            <div><b>{{ asked - missed.length }}</b><span>remembered</span></div>
            <div><b>{{ missed.length }}</b><span>forgotten</span></div>
            <div><b>{{ missed[0] ?? "–" }}</b><span>first forgotten move</span></div>
          </div>
        </section>
        <section v-if="missed.length" class="panel box">
          <div class="cap">Forgotten</div>
          <ol class="log">
            <li v-for="p in missed" :key="p">
              <a :href="`#/game/${game.id}?ply=${p}`">{{ p }}. {{ game.plies[p].text }}</a>
              <span v-if="game.plies[p].level >= 2" :class="['mark', 'l' + game.plies[p].level]">{{ LABELS[game.plies[p].level] }}</span>
            </li>
          </ol>
        </section>
        <section v-if="history.length" class="panel box">
          <div class="cap">Earlier</div>
          <div v-for="h in history.slice(0, 5)" :key="h.at" class="small">{{ new Date(h.at).toLocaleDateString() }} · {{ attemptText(h) }}</div>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// Replay a game from memory. Moves are compared here; only the outcome goes to the server.
import { computed, ref } from "vue";
import PageHead from "../components/PageHead.vue";
import ShogiBoard from "../components/ShogiBoard.vue";
import { api, sideMark, toast, type GameDetail } from "../api";
import { route } from "../router";

type Side = "both" | "black" | "white";
type Attempt = { at: number; side: Side; asked: number; missed: number[] };
type Item = { id: number; black: string; white: string; date: string; moves: number; last: Attempt | null };

const LABELS = ["", "緩手", "疑問手", "悪手", "大悪手"];
const gameId = Number(route.query.get("game")) || 0;
const list = ref<Item[] | null>(null);
const game = ref<GameDetail | null>(null);
const history = ref<Attempt[]>([]);
const error = ref("");
const side = ref<Side>("both");
const idx = ref(0);
const asked = ref(0);
const missed = ref<number[]>([]);
const wrong = ref("");
const hinted = ref(false);
const done = ref(false);

const lastPly = computed(() => (game.value?.plies.length ?? 1) - 1);
const turn = computed(() => (game.value?.plies[idx.value].sfen.split(" ")[1] === "w" ? "white" : "black"));
const yours = computed(() => !done.value && idx.value < lastPly.value);
const next = computed(() => game.value!.plies[idx.value + 1]);
const lastMove = computed(() => (idx.value ? { prevSfen: game.value!.plies[idx.value - 1].sfen, usi: game.value!.plies[idx.value].usi } : null));
const status = computed(() => {
  const at = `Move ${idx.value + 1}, ${sideMark(turn.value)}:`;
  if (hinted.value) return `${at} ${hintText.value}`;
  return wrong.value ? `${at} not what was played. Try again.` : `${at} what was played?`;
});
const hintText = computed(() => {
  const usi = next.value.usi;
  if (usi[1] === "*") return "a piece was dropped from hand.";
  return `the piece on ${usi[0]}${"一二三四五六七八九"["abcdefghi".indexOf(usi[1])]} moved.`;
});
const summary = computed(() => {
  const n = asked.value;
  if (!missed.value.length) return `All ${n} moves remembered.`;
  return `${n - missed.value.length} of ${n} remembered. The first one forgotten was move ${missed.value[0]}.`;
});
const attemptText = (a: Attempt) =>
  `${a.asked - a.missed.length} of ${a.asked}${a.side === "both" ? "" : ` (${sideMark(a.side)} only)`}${a.missed.length ? `, first forgotten: ${a.missed[0]}` : ""}`;

function miss() {
  if (missed.value.at(-1) !== idx.value + 1) missed.value = [...missed.value, idx.value + 1];
}
function play(usi: string) {
  if (!yours.value) return;
  if (usi === next.value.usi) return advance();
  wrong.value = usi;
  miss();
}
function hint() {
  hinted.value = true;
  miss();
}
function show() {
  miss();
  advance();
}
function advance() {
  asked.value++;
  idx.value++;
  settle();
}
/** On to the next move to remember; the other side's moves play themselves. */
function settle() {
  wrong.value = "";
  hinted.value = false;
  while (idx.value < lastPly.value && side.value !== "both" && turn.value !== side.value) idx.value++;
  if (idx.value >= lastPly.value) void finish();
}
async function finish() {
  if (done.value) return;
  done.value = true;
  // A move being tried when stopping wasn't finished, so it doesn't count.
  missed.value = missed.value.filter((p) => p <= idx.value);
  if (!asked.value) return;
  try {
    const saved = await api.post<Attempt>(`/api/games/${gameId}/recall`, { side: side.value, asked: asked.value, missed: missed.value });
    history.value = [saved, ...history.value];
  } catch (e) {
    toast(String(e));
  }
}
function restart() {
  idx.value = 0;
  asked.value = 0;
  missed.value = [];
  done.value = false;
  settle();
}

(async () => {
  try {
    if (!gameId) list.value = await api.get<Item[]>("/api/recall");
    else {
      history.value = await api.get<Attempt[]>(`/api/games/${gameId}/recall`);
      game.value = await api.get<GameDetail>(`/api/games/${gameId}`);
      settle();
    }
  } catch {
    error.value = "That game isn't in the library.";
  }
})();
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
.box {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.box {
  padding: 12px 0 0;
}
.status {
  font-size: 18px;
}
.row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.score {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}
.score div {
  display: flex;
  flex-direction: column;
}
.score b {
  font-size: 22px;
}
.score span {
  font-size: 13px;
  color: var(--muted);
}
.games,
.log {
  list-style: none;
  margin: 0;
  padding: 0;
}
.games a {
  display: grid;
  grid-template-columns: 7em minmax(0, 1fr) 6em 16em;
  gap: 12px;
  align-items: center;
  min-height: 44px;
  color: inherit;
  text-decoration: none;
  border-bottom: 1px solid var(--line);
}
.games a:hover {
  background: var(--panel-2);
}
@media (max-width: 720px) {
  .games a {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 2px 12px;
    padding: 8px 0;
  }
}
.log li {
  padding: 3px 0;
}
</style>
