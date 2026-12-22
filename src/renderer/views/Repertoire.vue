<template>
  <div class="page">
    <PageHead :title="$t('common.openingDrill')" jp="定跡ドリル">
      <template #sub>{{ $t("repertoire.theOpeningPositionsYouReach") }}</template>
      <div class="seg">
        <button type="button" class="btn small" :class="{ on: side === 'black' }" @click="side = 'black'">☗ 先手</button>
        <button type="button" class="btn small" :class="{ on: side === 'white' }" @click="side = 'white'">☖ 後手</button>
      </div>
      <label class="muted small"><input v-model="problemsOnly" type="checkbox" /> {{ $t("repertoire.onlyWhereMyUsualMove") }}</label>
      <a class="btn" href="#/explorer">{{ $t("repertoire.openings") }}</a>
    </PageHead>

    <div v-if="positions === null" class="empty">{{ $t("common.loading") }}</div>
    <div v-else-if="!queue.length" class="empty">
      {{ $t("repertoire.nothingToDrillYetPositions", { side: side === "black" ? "先手" : "後手" }) }}<template v-if="problemsOnly">{{ $t("repertoire.andYourUsualMoveThere") }}</template>.
    </div>
    <div v-else class="layout">
      <div>
        <ShogiBoard
          :key="pos.sfen"
          :sfen="shownSfen"
          :last-move="answer ? { prevSfen: pos.sfen, usi: answer } : null"
          :allow-move="!answer"
          :flip="side === 'white'"
          :max-height="620"
          @move="check"
        />
      </div>
      <div class="side">
        <section class="panel box">
          <div class="row spread">
            <span class="serif">{{ index + 1 }} / {{ queue.length }}</span>
            <span class="muted small">{{ $t("repertoire.rightWrong", { right, wrong }) }}</span>
          </div>
          <div class="muted small">{{ $t("repertoire.reachedInOfYourGames", { count: pos.count, ply: pos.ply + 1 }) }}</div>
          <div v-if="!answer" class="prompt">{{ $t("common.yourMove") }}</div>
          <template v-else>
            <div class="verdict" :class="ok ? 'good' : 'bad'"><Icon :name="ok ? 'check' : 'close'" />{{ ok ? $t("repertoire.good") : $t("repertoire.notOneOfTheGood") }}: {{ answerText }}</div>
            <div class="cap">{{ $t("repertoire.goodMoves") }}</div>
            <div v-for="a in pos.accepted" :key="a.usi" class="mv">
              <span class="serif">{{ a.text }}</span>
              <span class="tag">{{ { book: $t("repertoire.openingBook"), engine: $t("repertoire.engineBest"), yours: $t("repertoire.youPlayItWell") }[a.why] }}</span>
            </div>
            <div class="cap">{{ $t("repertoire.whatYouHavePlayed") }}</div>
            <div v-for="m in pos.played" :key="m.usi" class="mv">
              <span class="serif">{{ m.text }}</span>
              <span class="muted small">{{ m.count }}× · {{ m.avgLoss != null ? $t("repertoire.avg", { avgLoss: m.avgLoss.toFixed(1) }) : $t("common.notAnalysed") }}</span>
              <span v-if="!m.good" class="mark l2">{{ $t("repertoire.weak") }}</span>
            </div>
            <div class="row">
              <button type="button" class="btn primary" @click="next">{{ $t("common.next") }}<Icon name="arrow_forward" /></button>
              <a class="btn small" :href="`#/explorer?sfen=${encodeURIComponent(pos.sfen)}&side=${side}`">{{ $t("repertoire.openInExplorer") }}</a>
            </div>
          </template>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// Drill opening positions from your own games; answers are judged against the book, the engine and your good moves.
import { computed, ref, watch } from "vue";
import { Position, formatMove } from "tsshogi";
import PageHead from "../components/PageHead.vue";
import { api } from "../api";
import ShogiBoard from "../components/ShogiBoard.vue";
import Icon from "../components/Icon.vue";

type Move = { usi: string; text: string; count: number; avgLoss: number | null; good: boolean };
type Pos = { sfen: string; count: number; ply: number; played: Move[]; accepted: { usi: string; text: string; why: string }[]; problem: boolean };

const side = ref<"black" | "white">("black");
const problemsOnly = ref(false);
const positions = ref<Pos[] | null>(null);
const index = ref(0);
const answer = ref("");
const right = ref(0);
const wrong = ref(0);

watch(
  side,
  async () => {
    positions.value = null;
    positions.value = await api.get<Pos[]>(`/api/repertoire?side=${side.value}`);
    restart();
  },
  { immediate: true },
);
watch(problemsOnly, restart);

const queue = computed(() => (positions.value ?? []).filter((p) => !problemsOnly.value || p.problem));
const pos = computed(() => queue.value[index.value % Math.max(1, queue.value.length)]);
const ok = computed(() => pos.value.accepted.some((a) => a.usi === answer.value));
const answerText = computed(() => {
  const p = Position.newBySFEN(pos.value.sfen);
  const m = p?.createMoveByUSI(answer.value);
  return p && m ? formatMove(p, m) : answer.value;
});
const shownSfen = computed(() => {
  if (!answer.value) return pos.value.sfen;
  const p = Position.newBySFEN(pos.value.sfen)!;
  const m = p.createMoveByUSI(answer.value);
  if (m) p.doMove(m);
  return p.sfen;
});

function restart() {
  index.value = 0;
  answer.value = "";
  right.value = wrong.value = 0;
}
function check(usi: string) {
  if (answer.value) return;
  answer.value = usi;
  if (ok.value) right.value++;
  else wrong.value++;
}
function next() {
  answer.value = "";
  index.value = (index.value + 1) % queue.value.length;
}
</script>

<style scoped>
.seg {
  display: flex;
  gap: 4px;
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
.box {
  padding: 12px 0 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.row {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
}
.spread {
  justify-content: space-between;
}
.verdict.good {
  color: var(--good);
}
.verdict.bad {
  color: var(--bad);
}
.mv {
  display: flex;
  gap: 10px;
  align-items: baseline;
  font-size: 15px;
}
label.small {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
</style>
