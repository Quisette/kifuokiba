<template>
  <div class="page">
    <PageHead :title="goalMate ? (mateLen ? $t('practice.mateIn', { mateLen }) : $t('practice.findTheMate')) : goalConvert ? $t('common.winItAgain') : $t('common.playItOut')" :jp="goalMate ? '詰将棋' : goalConvert ? '勝ち切り' : '実戦練習'">
      <template #sub>
        <template v-if="goalMate">{{ $t("practice.toMoveAndMateEvery", { mySideMark }) }}</template>
        <template v-else-if="goalConvert">{{ $t("practice.youWereWinningHereAnd", { keep: KEEP }) }}</template>
        <template v-else>{{ $t("practice.youPlayFromThisPosition", { mySideMark }) }}</template>
      </template>
      <a v-if="backHref" class="btn" :href="backHref">{{ $t("practice.back") }}</a>
    </PageHead>
    <div v-if="!start" class="empty">{{ $t("practice.noPositionGivenOpenA") }}</div>
    <div v-else class="layout">
      <div>
        <ShogiBoard
          :sfen="current"
          :last-move="lastMove"
          :allow-move="state === 'yours'"
          :flip="mySide === 'white'"
          :black-name="mySide === 'black' ? $t('common.you') : opponent"
          :white-name="mySide === 'white' ? $t('common.you') : opponent"
          :max-height="640"
          @move="play"
        />
      </div>
      <div class="side">
        <section class="panel box">
          <div class="status" :class="state">{{ statusText }}</div>
          <div v-if="warning" class="warning" role="status">{{ warning }}</div>
          <div v-if="!goalMate || myWinRate !== null" class="bar" :title="evalLabel">
            <span :style="{ width: (myWinRate ?? 50) + '%' }"></span>
          </div>
          <div v-if="!goalMate || myWinRate !== null" class="muted small">{{ evalLabel }}</div>
          <label v-if="!goalMate" class="field">
            {{ $t("practice.engineTimePerMove") }}
            <select v-model.number="movetimeMs" :disabled="state === 'thinking'">
              <option :value="100">{{ $t("practice.n01SWeak") }}</option>
              <option :value="500">{{ $t("common.seconds", { n: 0.5 }) }}</option>
              <option :value="2000">{{ $t("common.seconds", { n: 2 }) }}</option>
              <option :value="5000">{{ $t("practice.n5SStrong") }}</option>
            </select>
          </label>
          <div class="row">
            <button type="button" class="btn" :disabled="state === 'thinking' || myMoves === 0" @click="takeBack"><Icon name="undo" />{{ $t("practice.takeBack") }}</button>
            <button type="button" class="btn" :disabled="state === 'thinking' || moves.length === 0" @click="restart">{{ $t("practice.restart") }}</button>
            <button type="button" class="btn danger" :disabled="state !== 'yours' && state !== 'stuck'" @click="resign">{{ goalMate ? $t("practice.giveUp") : $t("practice.resign") }}</button>
          </div>
        </section>
        <section class="panel box moves">
          <div class="cap">{{ $t("common.moves") }}</div>
          <ol v-if="texts.length" :start="startPly + 1">
            <li v-for="(t, i) in texts" :key="i">{{ t }}</li>
          </ol>
          <div v-else class="muted small">{{ $t("common.yourMove") }}</div>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// Play a position out against the configured USI engine, one /api/analyze-position call per engine move.
// In a mate puzzle the app's own solver defends; the engine is asked only when the solver can't tell.
import { computed, nextTick, ref, watch } from "vue";
import { Color, Position, formatMove } from "tsshogi";
import { api, evalText, winRate } from "../api";
import { route } from "../router";
import PageHead from "../components/PageHead.vue";
import ShogiBoard from "../components/ShogiBoard.vue";
import { defendTsume, withDefenderHand } from "../../core/tsume";
import { t } from "../lang";
import Icon from "../components/Icon.vue";

type Line = { score?: number; mate?: number };
type SearchReply = { best: string; score?: number; mate?: number; lines: Line[] };
/** stuck: a move that ends the try, but can be taken back. */
type State = "yours" | "thinking" | "stuck" | "won" | "lost" | "error";

// Mate puzzles: the user must keep a forced mate on every move.
const goalMate = route.query.get("goal") === "mate";
const given = Position.newBySFEN(route.query.get("sfen") ?? "")?.sfen ?? "";
const start = goalMate && given ? withDefenderHand(given) : given;
const opponent = goalMate ? t("practice.defence") : t("common.engine");
const startPly = Number(start.split(" ")[3] ?? 1) - 1;
const backHref = route.query.get("back") ? "#/" + route.query.get("back") : "";
const mySide = start && Position.newBySFEN(start)!.color === Color.WHITE ? "white" : "black";
const mySideMark = mySide === "black" ? "☗" : "☖";
const mateLen = goalMate ? Number(route.query.get("mate")) || 0 : 0;
// A problem from a tsume collection: its first outcome is recorded.
const tsumeId = Number(route.query.get("tsume")) || 0;
// A won position to convert: warn as soon as the winning chances drop below KEEP.
const goalConvert = route.query.get("goal") === "convert";
const KEEP = 70;
const lowest = ref<number | null>(null);
let recorded = false;
const state = ref<State>("yours");
watch(state, (v) => (v === "won" ? recordResult(true) : v === "lost" ? recordResult(false) : undefined));
function recordResult(solved: boolean) {
  if (!tsumeId || recorded) return;
  recorded = true;
  void api.post(`/api/tsume/${tsumeId}/result`, { solved }).catch(() => (recorded = false));
}
const warning = ref("");

const moves = ref<string[]>([]);
const error = ref("");
const movetimeMs = ref(500);
// Engine evals are black's view; null until the engine has looked.
const score = ref<number | null>(null);
const mate = ref<number | null>(null);

const line = computed(() => {
  const pos = Position.newBySFEN(start)!;
  const steps: { prevSfen: string; usi: string; text: string }[] = [];
  for (const usi of moves.value) {
    const m = pos.createMoveByUSI(usi);
    if (!m || !pos.isValidMove(m)) break;
    const prevSfen = pos.sfen;
    const text = formatMove(pos, m);
    pos.doMove(m);
    steps.push({ prevSfen, usi, text });
  }
  return { sfen: pos.sfen, steps };
});
const current = computed(() => (start ? line.value.sfen : ""));
const lastMove = computed(() => line.value.steps.at(-1) ?? null);
const texts = computed(() => line.value.steps.map((s) => s.text));
const myMoves = computed(() => Math.ceil(moves.value.length / 2));

const myWinRate = computed(() => {
  const r = winRate(score.value, mate.value);
  return r === null ? null : mySide === "black" ? r : 100 - r;
});
const evalLabel = computed(() =>
  score.value === null && mate.value === null ? t("practice.noEvaluationYet") : t("practice.yourWinningChances", { evalText: evalText(score.value, mate.value), n: Math.round(myWinRate.value ?? 50) }),
);
const statusText = computed(
  () =>
    ({
      yours: t("practice.yourMove"),
      stuck: t("practice.notCheck"),
      thinking: goalMate ? t("practice.lookingForAWayOut") : t("practice.engineIsThinking"),
      won: goalMate
        ? t("practice.solvedInMove", { myMoves: myMoves.value }, myMoves.value)
        : goalConvert && lowest.value !== null
          ? t("practice.youWonTheEngineResigned", { keep: lowest.value >= KEEP ? t("practice.neverDroppingBelow", { keep: KEEP }) : "" })
          : t("practice.youWonTheEngineResigned2"),
      lost: t("practice.youLost"),
      error: error.value,
    })[state.value],
);

async function play(usi: string) {
  if (state.value !== "yours") return;
  moves.value = [...moves.value, usi];
  state.value = "thinking";
  const local = goalMate ? await defend() : null;
  if (local?.settled) return;
  try {
    const r = await api.post<SearchReply>("/api/analyze-position", { sfen: start, moves: moves.value, movetimeMs: movetimeMs.value });
    score.value = r.score ?? null;
    mate.value = r.mate ?? null;
    const myMateSign = mySide === "black" ? 1 : -1;
    warning.value =
      goalMate && r.best && !(r.mate !== undefined && r.mate * myMateSign > 0)
        ? t("practice.thatMoveLetsTheKing")
        : "";
    if (goalConvert && myWinRate.value !== null) {
      lowest.value = Math.min(lowest.value ?? 100, myWinRate.value);
      if (myWinRate.value < KEEP) warning.value = t("practice.yourWinningChancesAreDown", { n: Math.round(myWinRate.value) });
    }
    if (!r.best || r.best === "win") {
      // "resign", or "win" for an entering-king declaration by the engine.
      state.value = r.best === "win" ? "lost" : "won";
      return;
    }
    // A mate-in-1 reply from the engine ends the game once it is played.
    const engineSign = mySide === "black" ? -1 : 1;
    const matesNow = r.mate !== undefined && r.mate * engineSign === 1;
    moves.value = [...moves.value, r.best];
    state.value = matesNow ? "lost" : "yours";
  } catch (e) {
    if (local?.reply) {
      moves.value = [...moves.value, local.reply];
      warning.value = t("practice.thisOneIsTooDeep");
      state.value = "yours";
      return;
    }
    moves.value = moves.value.slice(0, -1);
    error.value = String(e);
    state.value = "error";
    setTimeout(() => state.value === "error" && (state.value = "yours"), 4000);
  }
}

/** Answers my move in a mate puzzle. Not settled when the solver ran out before it could tell. */
async function defend(): Promise<{ settled: boolean; reply?: string }> {
  // Let the board show my move first.
  await nextTick();
  await new Promise((r) => setTimeout(r, 30));
  const pos = Position.newBySFEN(current.value)!;
  const r = defendTsume(current.value);
  score.value = mate.value = null;
  if (r.result === "quiet") {
    if (!tsumeId) return { settled: false };
    warning.value = t("practice.thatIsntCheckInTsume");
    state.value = "stuck";
    return { settled: true };
  }
  if (r.result === "mated") {
    warning.value = "";
    state.value = "won";
    return { settled: true };
  }
  const text = formatMove(pos, pos.createMoveByUSI(r.reply)!);
  const left = mateLen - moves.value.length;
  if (r.result === "holds") {
    warning.value = "";
    mate.value = r.plies * (mySide === "black" ? 1 : -1);
  } else if (r.result === "escapes") warning.value = t("practice.getsAwayNoChecksLead", { text });
  else if (mateLen && r.plies >= left) warning.value = t("practice.afterThereIsNoMate", { text, plies: r.plies });
  else return { settled: false, reply: r.reply };
  moves.value = [...moves.value, r.reply];
  state.value = "yours";
  return { settled: true };
}

function takeBack() {
  warning.value = "";
  // Back to before my last move (and the engine's reply to it).
  const n = moves.value.length % 2 === 0 ? 2 : 1;
  moves.value = moves.value.slice(0, -n);
  state.value = "yours";
}
function restart() {
  warning.value = "";
  lowest.value = null;
  moves.value = [];
  score.value = mate.value = null;
  state.value = "yours";
}
function resign() {
  state.value = "lost";
}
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
.side {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.box {
  padding: 12px 0 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.status.won {
  color: var(--win);
}
.status.lost,
.status.error {
  color: var(--bad);
}
.warning {
  color: var(--bad);
  font-size: 13px;
}
.bar {
  height: 10px;
  border-radius: 5px;
  background: var(--line);
  overflow: hidden;
}
.bar span {
  display: block;
  height: 100%;
  background: var(--win);
  transition: width 0.3s;
}
.row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.moves ol {
  margin: 0;
  padding-left: 2.5em;
  columns: 3 120px;
  font-size: 15px;
}
</style>
