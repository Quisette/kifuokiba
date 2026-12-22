<template>
  <div class="page">
    <div v-if="error" class="empty">{{ error }} <a href="#/stats">{{ $t("player.backToStats") }}</a></div>
    <div v-else-if="!p" class="empty">{{ $t("common.loading") }}</div>
    <template v-else>
      <PageHead :title="p.name" jp="対戦相手">
        <template #sub>
          {{ $t("player.gamesTo", { games: p.totals.games, firstPlayed: p.firstPlayed.slice(0, 10), lastPlayed: p.lastPlayed.slice(0, 10) }) }}<template v-if="p.theirRating">{{ $t("player.rating", { theirRating: p.theirRating }) }}</template>
        </template>
        <a class="btn" :href="`#/library?opponent=${encodeURIComponent(p.name)}`">{{ $t("player.openInLibrary") }}</a>
        <a class="btn" :href="`#/explorer?opponent=${encodeURIComponent(p.name)}`">{{ $t("player.openingsAgainstThem") }}</a>
        <button type="button" class="btn primary" :disabled="writing" :title="$t('player.aNotebookPageToPrepare')" @click="writePrep">{{ $t("player.writePrepSheet") }}</button>
      </PageHead>

      <div class="tiles panel">
        <div>
          <div class="cap">{{ $t("player.myRecord") }}</div>
          <div class="stat">{{ p.totals.wins }}<small>勝</small> {{ p.totals.losses }}<small>敗</small><template v-if="p.totals.draws"> {{ p.totals.draws }}<small>分</small></template></div>
        </div>
        <div>
          <div class="cap">{{ $t("common.winRate") }}</div>
          <div class="stat">{{ p.totals.winRate != null ? Math.round(p.totals.winRate) : "–" }}<small>%</small></div>
        </div>
        <div>
          <div class="cap">{{ $t("player.recentForm") }}</div>
          <div class="form">
            <span v-for="(r, i) in p.form" :key="i" class="res" :class="{ W: 'win', L: 'loss', D: 'draw' }[r] ?? 'none'">{{ { W: "○", L: "●", D: "△" }[r] ?? "–" }}</span>
          </div>
        </div>
        <div>
          <div class="cap">{{ $t("player.myAccuracyVsThem") }}</div>
          <div class="stat">{{ p.meanAccuracy != null ? p.meanAccuracy.toFixed(0) : "–" }}<small v-if="p.meanAccuracy != null">%</small></div>
        </div>
      </div>

      <div class="cols">
        <section class="panel box">
          <div class="cap">{{ $t("player.whatTheyPlayMyScore") }}</div>
          <ScoreRows :rows="p.theirOpenings" />
        </section>
        <section class="panel box">
          <div class="cap">{{ $t("player.theirCastlesMyScore") }}</div>
          <ScoreRows :rows="p.theirCastles" />
        </section>
        <section class="panel box">
          <div class="cap">{{ $t("player.whatIPlayedMyScore") }}</div>
          <ScoreRows :rows="p.myOpenings" />
        </section>
      </div>

      <section class="panel box">
        <div class="cap">{{ $t("common.gamesNav") }}</div>
        <a v-for="g in p.games" :key="g.id" :href="`#/game/${g.id}`" class="game">
          <span class="res" :class="g.myResult || 'none'">{{ resultChar(g.myResult) }}</span>
          <span>{{ g.date.slice(0, 10) }}</span>
          <span class="muted">{{ g.mySide === "black" ? "☗" : "☖" }}</span>
          <span>{{ g.strategy }}</span>
          <span class="muted">{{ g.move_count }}手</span>
          <span v-if="g.mistakes" class="mark l3">{{ term("悪手") }} {{ g.mistakes }}</span>
        </a>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { defineComponent, h, ref, watch } from "vue";
import PageHead from "../components/PageHead.vue";
import { api, GameListItem, resultChar, toast } from "../api";
import { go, route } from "../router";
import { t, term } from "../lang";

const writing = ref(false);
async function writePrep() {
  if (!p.value) return;
  writing.value = true;
  try {
    const page = await api.post<{ id: number }>("/api/notes/prep", { opponent: p.value.name });
    go(`notes/${page.id}`);
  } catch (e) {
    toast(String(e instanceof Error ? e.message : e));
  } finally {
    writing.value = false;
  }
}

type Row = { name: string; games: number; wins: number; losses: number; draws: number; winRate: number | null };
type Profile = {
  name: string;
  totals: Row;
  firstPlayed: string;
  lastPlayed: string;
  theirOpenings: Row[];
  theirCastles: Row[];
  myOpenings: Row[];
  form: string;
  meanAccuracy: number | null;
  theirRating: number | null;
  games: GameListItem[];
};

const p = ref<Profile | null>(null);
const error = ref("");
watch(
  () => route.params[0],
  async (name) => {
    p.value = null;
    error.value = "";
    try {
      p.value = await api.get<Profile>(`/api/players/${encodeURIComponent(decodeURIComponent(name ?? ""))}`);
    } catch (e) {
      error.value = String(e);
    }
  },
  { immediate: true },
);

const ScoreRows = defineComponent({
  props: { rows: { type: Array as () => Row[], required: true } },
  setup(props) {
    return () =>
      props.rows.length
        ? h(
            "div",
            props.rows.map((r) =>
              h("div", { class: "srow", title: `${r.wins}勝 ${r.losses}敗 ${r.draws}分` }, [
                h("span", { class: "sname" }, r.name),
                h("span", { class: "sbar" }, [
                  h("span", { class: "w", style: { flex: r.wins } }),
                  h("span", { class: "d", style: { flex: r.draws } }),
                  h("span", { class: "l", style: { flex: r.losses } }),
                ]),
                h("span", { class: "snum" }, `${r.wins}-${r.losses}`),
              ]),
            ),
          )
        : h("div", { class: "muted small" }, t("player.notClassifiedYet"));
  },
});
</script>

<style scoped>
.tiles {
  display: flex;
  flex-wrap: wrap;
  gap: 28px;
  padding: 14px 0 0;
  margin-bottom: 16px;
}
.form {
  display: flex;
  gap: 4px;
  margin-top: 6px;
}
.cols {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}
.box {
  padding: 12px 0 0;
}
.box .cap {
  margin-bottom: 10px;
}
:deep(.srow) {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 100px 40px;
  gap: 10px;
  align-items: center;
  font-size: 13px;
  padding: 3px 0;
}
:deep(.sbar) {
  display: flex;
  height: 8px;
  border-radius: 4px;
  overflow: hidden;
  background: var(--line);
}
:deep(.sbar .w) {
  background: var(--win);
}
:deep(.sbar .d) {
  background: var(--draw);
}
:deep(.sbar .l) {
  background: var(--lost);
}
:deep(.snum) {
  text-align: right;
  color: var(--muted);
}
.game {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 6px 4px;
  color: var(--text);
  text-decoration: none;
  font-size: 13px;
  flex-wrap: wrap;
  border-bottom: 1px solid var(--line-soft);
}
.game:hover {
  background: var(--panel-2);
}
</style>
