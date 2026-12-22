<template>
  <div class="page">
    <PageHead title="Opening lines" jp="定跡">
      <template #sub>{{ total }} openings, moves only. Browse one on the study board, or drill it from memory.</template>
      <input v-model="filter" type="search" class="find" placeholder="Find an opening, 四間飛車" aria-label="Find an opening" />
      <a class="btn" href="#/learn">Back to Learn</a>
    </PageHead>
    <div v-if="!groups.length" class="empty">No opening by that name.</div>
    <div class="groups">
      <section v-for="g in groups" :key="g.title" class="panel group">
        <h2>{{ g.title }}<span class="jp" lang="ja">{{ g.jp }}</span></h2>
        <ul>
          <li v-for="j in g.items" :key="j.id">
            <div class="what">
              <span class="title">{{ j.title }}<span class="jp" lang="ja">{{ j.jp }}</span></span>
              <span class="muted small">
                {{ j.side === "black" ? "☗" : "☖" }} · {{ j.lines }} line{{ j.lines === 1 ? "" : "s" }}, {{ j.count }} moves ·
                <template v-for="(s, i) in j.sources" :key="s"><a :href="s" target="_blank" rel="noopener noreferrer" :aria-label="`Page ${i + 1} the moves of ${g.title}: ${j.title} come from`">{{ i ? i + 1 : "source" }}</a>{{ " " }}</template>
              </span>
              <span v-if="j.positions.length" class="small spots">
                <span class="muted">Later positions</span>
                <a v-for="(p, i) in j.positions" :key="i" :href="browse(j, p)" :aria-label="`Position ${i + 1} of ${g.title}: ${j.title}`">{{ i + 1 }}</a>
              </span>
            </div>
            <a v-if="j.moves" class="btn small" :href="browse(j)" :aria-label="`Browse ${g.title}: ${j.title}`">Browse</a>
            <button v-if="j.moves && (!remote || studyOf(g, j))" type="button" class="btn small" :disabled="!studies || busy" :aria-label="`Drill ${g.title}: ${j.title}`" @click="drill(g, j)">Drill</button>
          </li>
        </ul>
      </section>
    </div>
    <p class="muted small from">
      The moves were read from <template v-for="(s, i) in JOSEKI_SITES" :key="s.href">{{ i ? " and " : "" }}<a :href="s.href" target="_blank" rel="noopener noreferrer"><span lang="ja">{{ s.name }}</span></a></template>, which explain the ideas behind them (in Japanese). They date from 2010 to 2020 and
      no engine has checked them here, so some are out of date. Drilling an opening first saves it as a study, so you can change it.
    </p>
  </div>
</template>

<script setup lang="ts">
// Opening lines: open one on the study board, or save it as a study and drill that.
import { computed, onMounted, ref } from "vue";
import PageHead from "../components/PageHead.vue";
import { api, toast } from "../api";
import { go } from "../router";
import { JOSEKI, JOSEKI_SITES, siteOf, type Joseki, type JosekiGroup, type JosekiPosition } from "../../core/joseki/index";
import { parseTree } from "../../core/movetree";

// A phone may drill studies but not make them.
const remote = !["127.0.0.1", "localhost", "[::1]"].includes(location.hostname);
const total = JOSEKI.reduce((n, g) => n + g.items.length, 0);
const studies = ref<{ id: number; title: string }[] | null>(null);
const busy = ref(false);
const filter = ref("");
const groups = computed(() => {
  const words = filter.value.toLowerCase().split(/\s+/).filter(Boolean);
  return JOSEKI.map((g) => ({ ...g, items: g.items.filter((j) => words.every((w) => `${g.title} ${g.jp} ${j.title} ${j.jp}`.toLowerCase().includes(w))) })).filter((g) => g.items.length);
});
onMounted(async () => {
  studies.value = await api.get<{ id: number; title: string }[]>("/api/studies").catch(() => []);
});

const browse = (j: Joseki, p?: JosekiPosition) => `#/board?${new URLSearchParams({ sfen: p?.sfen ?? j.start, moves: p?.moves ?? j.moves, ply: "0", back: "joseki", ...(j.side === "white" ? { flip: "1" } : {}) })}`;
const studyTitle = (g: JosekiGroup, j: Joseki) => `${g.title}: ${j.title} (${j.jp})`;
const studyOf = (g: JosekiGroup, j: Joseki) => studies.value?.find((s) => s.title === studyTitle(g, j));
async function drill(g: JosekiGroup, j: Joseki) {
  busy.value = true;
  try {
    const tree = { ...parseTree(j.moves), comment: `Moves from ${siteOf(j.sources[0])}: ${j.sources.join(" ")}` };
    const st = studyOf(g, j) ?? (await api.post<{ id: number }>("/api/studies", { title: studyTitle(g, j), start_sfen: j.start, tree }));
    go(`drill/${st.id}?side=${j.side}`);
  } catch (e) {
    toast(String(e instanceof Error ? e.message : e));
    busy.value = false;
  }
}
</script>

<style scoped>
.groups {
  columns: 2 420px;
  column-gap: 36px;
}
.group {
  padding-top: 12px;
  margin-bottom: 30px;
}
h2 {
  break-after: avoid;
}
li {
  break-inside: avoid;
}
.jp {
  margin-left: 0.6em;
  font-size: 13px;
  font-weight: 500;
  color: var(--muted);
}
ul {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
}
li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: 8px;
  align-items: center;
  padding: 10px 6px;
}
li + li {
  border-top: 1px solid var(--line-soft);
}
.what {
  display: flex;
  flex-direction: column;
}
.title {
  font-weight: 700;
}
.spots {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
}
.find {
  width: 230px;
}
.from {
  max-width: 70ch;
  margin-top: 28px;
}
</style>
