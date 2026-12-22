<template>
  <div class="page">
    <PageHead :title="$t('common.mates')" jp="詰将棋">
      <div class="chips" role="tablist" :aria-label="$t('puzzles.puzzleSource')">
        <a class="chip" role="tab" :aria-selected="tab !== 'tsume'" :class="{ on: tab !== 'tsume' }" href="#/puzzles">{{ $t("puzzles.fromMyGames") }}</a>
        <a class="chip" role="tab" :aria-selected="tab === 'tsume'" :class="{ on: tab === 'tsume' }" href="#/puzzles?tab=tsume">{{ $t("puzzles.collections") }}</a>
      </div>
    </PageHead>
    <TsumeCollections v-if="tab === 'tsume'" />
    <template v-else>
    <div class="head">
      <span class="muted">{{ $t("puzzles.everyPositionInYourAnalysed") }}</span>
      <label class="muted small"><input v-model="all" type="checkbox" /> {{ $t("puzzles.includeTheOpponentsMates") }}</label>
    </div>
    <div v-if="puzzles && total > puzzles.length" class="muted small more">
      {{ $t("puzzles.showingOfMissed", { puzzles: puzzles.length, total, missed }) }}
      <button type="button" class="btn small" @click="limit += 60">{{ $t("puzzles.showMore") }}</button>
    </div>
    <div v-if="puzzles === null" class="empty">{{ $t("common.loading") }}</div>
    <div v-else-if="!puzzles.length" class="empty">{{ $t("puzzles.noMatesFoundYetThey") }}</div>
    <div v-else class="grid">
      <div v-for="p in puzzles" :key="`${p.gameId}-${p.ply}`" class="panel card">
        <ShogiBoard :sfen="p.sfen" compact :flip="p.side === 'white'" />
        <div class="meta">
          <span class="serif mate">{{ p.mateIn }}手詰</span>
          <span v-if="p.missed" class="mark l3">{{ $t("puzzles.missedInGame") }}</span>
          <span v-else-if="p.mine" class="mark found">{{ $t("puzzles.found") }}</span>
        </div>
        <div class="muted small">{{ $t("puzzles.toMoveVs", { side: p.side === "black" ? "☗" : "☖", date: p.date.slice(0, 10), black: p.black, white: p.white }) }}</div>
        <div class="row">
          <a class="btn small primary" :href="solveHref(p)">{{ $t("common.solve") }}</a>
          <a class="btn small" :href="`#/game/${p.gameId}?ply=${p.ply}`">{{ $t("common.game") }}</a>
          <button type="button" class="btn small" @click="reveal(p)">{{ shown.has(key(p)) ? p.bestText : $t("common.firstMove") }}</button>
        </div>
      </div>
    </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import PageHead from "../components/PageHead.vue";
import { api } from "../api";
import ShogiBoard from "../components/ShogiBoard.vue";
import TsumeCollections from "../components/TsumeCollections.vue";
import { route } from "../router";

type Puzzle = {
  gameId: number;
  ply: number;
  sfen: string;
  mateIn: number;
  side: "black" | "white";
  mine: boolean;
  missed: boolean;
  bestText: string;
  black: string;
  white: string;
  date: string;
};

const tab = computed(() => route.query.get("tab") ?? "");
const all = ref(false);
const limit = ref(60);
const puzzles = ref<Puzzle[] | null>(null);
const total = ref(0);
const missed = ref(0);
const shown = reactive(new Set<string>());
const key = (p: Puzzle) => `${p.gameId}-${p.ply}`;

watch(
  [all, limit],
  async () => {
    const r = await api.get<{ total: number; missed: number; puzzles: Puzzle[] }>(`/api/puzzles?mine=${all.value ? 0 : 1}&limit=${limit.value}`);
    puzzles.value = r.puzzles;
    total.value = r.total;
    missed.value = r.missed;
  },
  { immediate: true },
);

const solveHref = (p: Puzzle) => `#/practice?sfen=${encodeURIComponent(p.sfen)}&goal=mate&mate=${p.mateIn}&back=puzzles`;
function reveal(p: Puzzle) {
  shown.add(key(p));
}
</script>

<style scoped>
.head {
  display: flex;
  align-items: baseline;
  gap: 14px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}
.more {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 12px;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 16px;
}
.card {
  padding: 12px 0 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.meta {
  display: flex;
  gap: 8px;
  align-items: center;
}
.mate {
  font-size: 18px;
}
.mark.found {
  background: var(--win);
  color: var(--on-accent);
}
.row {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
label.small {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.chips {
  display: flex;
  gap: 6px;
}
.chips a {
  text-decoration: none;
}
</style>
