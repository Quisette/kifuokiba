<template>
  <div v-if="status?.configured" class="panel box second">
    <div class="cap">{{ status.engine ? $t("secondOpinion.titleFrom", { engine: status.engine }) : $t("secondOpinion.title") }}</div>
    <template v-if="status.running">
      <div class="muted">{{ $t("secondOpinion.comparingPositions", { done: status.done, total: status.total }) }}</div>
      <div class="bar"><span :style="{ width: (status.total ? (status.done / status.total) * 100 : 0) + '%' }"></span></div>
    </template>
    <div v-else-if="status.error" class="error">{{ status.error }}</div>
    <template v-if="r && !status.running">
      <div class="sum">
        <div>
          <span class="muted">{{ $t("secondOpinion.agreement") }}</span> {{ $t("secondOpinion.ofMovesGradedTheSame", { agreement: r.agreement != null ? Math.round(r.agreement) + "%" : "–", moves: r.moves }) }}
        </div>
        <div><span class="muted">{{ $t("secondOpinion.differentBestMove") }}</span> {{ $t("secondOpinion.inPosition", { bestMovesDiffer: r.bestMovesDiffer }, r.bestMovesDiffer) }}</div>
      </div>
      <ol v-if="r.disagreements.length" class="dis">
        <li v-for="d in r.disagreements" :key="d.ply">
          <button type="button" class="row-btn" :title="$t('secondOpinion.goToMove', { ply: d.ply })" @click="emit('jump', d.ply)">
            <span class="serif">{{ d.ply }}手 {{ d.text }}</span>
            <span v-if="d.main.level !== d.second.level" class="vs">
              <span :class="'lv l' + d.main.level">{{ d.main.label || "fine" }} −{{ d.main.loss }}</span>
              {{ $t("secondOpinion.vs") }}
              <span :class="'lv l' + d.second.level">{{ d.second.label || "fine" }} −{{ d.second.loss }}</span>
            </span>
            <span v-if="d.winBefore.main != null && d.winBefore.second != null && Math.abs(d.winBefore.main - d.winBefore.second) >= 15" class="muted small">
              {{ $t("secondOpinion.vsBeforeIt", { main: d.winBefore.main, second: d.winBefore.second }) }}
            </span>
            <span v-if="d.bestMain && d.bestSecond && d.bestMain !== d.bestSecond" class="muted small">{{ $t("secondOpinion.bestVs", { bestMain: d.bestMain, bestSecond: d.bestSecond }) }}</span>
          </button>
        </li>
      </ol>
      <div v-else class="muted">{{ $t("secondOpinion.theEnginesAgreeOnEvery") }}</div>
    </template>
    <button v-if="!status.running" type="button" class="btn small" @click="start">{{ r ? $t("secondOpinion.compareAgain") : $t("secondOpinion.compareWith", { engine: status.engine || $t("secondOpinion.theSecondEngine") }) }}</button>
  </div>
</template>

<script setup lang="ts">
// The second engine's view of this game: where it grades moves differently
// from the main analysis. The comparison runs on the server; this polls it.
import { computed, onMounted, onUnmounted, ref } from "vue";
import { api, toast } from "../api";

type Side = { level: number; label: string; loss: number };
type Disagreement = { ply: number; text: string; side: string; main: Side; second: Side; winBefore: { main: number | null; second: number | null }; bestMain: string; bestSecond: string };
type Status = {
  configured: boolean;
  running: boolean;
  done: number;
  total: number;
  engine: string;
  error: string;
  result: { engine: string; moves: number; agreement: number | null; bestMovesDiffer: number; disagreements: Disagreement[] } | null;
};

const props = defineProps<{ gameId: number }>();
const emit = defineEmits<{ jump: [ply: number] }>();
const status = ref<Status | null>(null);
const r = computed(() => status.value?.result ?? null);
let timer: ReturnType<typeof setTimeout> | undefined;

async function refresh() {
  status.value = await api.get<Status>(`/api/games/${props.gameId}/compare`).catch(() => null);
  clearTimeout(timer);
  if (status.value?.running) timer = setTimeout(refresh, 700);
}
async function start() {
  try {
    await api.post(`/api/games/${props.gameId}/compare`);
  } catch (e) {
    toast(String(e instanceof Error ? e.message : e));
  }
  await refresh();
}
onMounted(refresh);
onUnmounted(() => clearTimeout(timer));
</script>

<style scoped>
.box {
  padding: 12px 0 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.sum {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
}
.bar {
  height: 6px;
  border-radius: 3px;
  background: var(--line);
  overflow: hidden;
}
.bar span {
  display: block;
  height: 100%;
  background: var(--accent);
}
.error {
  color: var(--bad);
  font-size: 13px;
}
.dis {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 280px;
  overflow-y: auto;
}
.row-btn {
  all: unset;
  box-sizing: border-box;
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  align-items: baseline;
  padding: 6px 8px;
  border: 1px solid var(--line);
  border-radius: 6px;
  cursor: pointer;
}
.row-btn:hover,
.row-btn:focus-visible {
  border-color: var(--accent);
}
.vs {
  font-size: 12px;
}
.lv.l3,
.lv.l4 {
  color: var(--bad);
  font-weight: 600;
}
</style>
