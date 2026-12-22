<template>
  <div class="page">
    <PageHead title="Opening lines" jp="定跡">
      <template #sub>{{ total }} openings, moves only. Browse one on the study board, or drill it from memory.</template>
      <a class="btn" href="#/learn">Back to Learn</a>
    </PageHead>
    <div class="groups">
      <section v-for="g in JOSEKI" :key="g.title" class="panel group">
        <h2>{{ g.title }}<span class="jp" lang="ja">{{ g.jp }}</span></h2>
        <ul>
          <li v-for="j in g.items" :key="j.id">
            <div class="what">
              <span class="title">{{ j.title }}<span class="jp" lang="ja">{{ j.jp }}</span></span>
              <span class="muted small">
                {{ j.side === "black" ? "☗" : "☖" }} · {{ j.lines }} line{{ j.lines === 1 ? "" : "s" }}, {{ j.count }} moves ·
                <a :href="j.source" target="_blank" rel="noopener noreferrer" :aria-label="`Where the moves of ${g.title}: ${j.title} come from`">source</a>
              </span>
            </div>
            <a class="btn small" :href="browse(j)" :aria-label="`Browse ${g.title}: ${j.title}`">Browse</a>
            <button v-if="!remote || studyOf(g, j)" type="button" class="btn small" :disabled="!studies || busy" :aria-label="`Drill ${g.title}: ${j.title}`" @click="drill(g, j)">Drill</button>
          </li>
        </ul>
      </section>
    </div>
    <p class="muted small from">
      The moves were read from <a href="https://www.shogilounge.com/" target="_blank" rel="noopener noreferrer"><span lang="ja">{{ JOSEKI_SOURCE }}</span></a>, which explains the ideas behind them (in Japanese). They date from 2018 to 2020 and
      no engine has checked them here. Drilling an opening first saves it as a study, so you can change it.
    </p>
  </div>
</template>

<script setup lang="ts">
// Opening lines: open one on the study board, or save it as a study and drill that.
import { onMounted, ref } from "vue";
import PageHead from "../components/PageHead.vue";
import { api, toast } from "../api";
import { go } from "../router";
import { JOSEKI, JOSEKI_SOURCE, type Joseki, type JosekiGroup } from "../../core/joseki/index";
import { parseTree } from "../../core/movetree";

const START = "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1";
// A phone may drill studies but not make them.
const remote = !["127.0.0.1", "localhost", "[::1]"].includes(location.hostname);
const total = JOSEKI.reduce((n, g) => n + g.items.length, 0);
const studies = ref<{ id: number; title: string }[] | null>(null);
const busy = ref(false);
onMounted(async () => {
  studies.value = await api.get<{ id: number; title: string }[]>("/api/studies").catch(() => []);
});

const browse = (j: Joseki) => `#/board?${new URLSearchParams({ moves: j.moves, ply: "0", back: "joseki", ...(j.side === "white" ? { flip: "1" } : {}) })}`;
const studyTitle = (g: JosekiGroup, j: Joseki) => `${g.title}: ${j.title} (${j.jp})`;
const studyOf = (g: JosekiGroup, j: Joseki) => studies.value?.find((s) => s.title === studyTitle(g, j));
async function drill(g: JosekiGroup, j: Joseki) {
  busy.value = true;
  try {
    const tree = { ...parseTree(j.moves), comment: `Moves from ${JOSEKI_SOURCE}: ${j.source}` };
    const st = studyOf(g, j) ?? (await api.post<{ id: number }>("/api/studies", { title: studyTitle(g, j), start_sfen: START, tree }));
    go(`drill/${st.id}?side=${j.side}`);
  } catch (e) {
    toast(String(e instanceof Error ? e.message : e));
    busy.value = false;
  }
}
</script>

<style scoped>
.groups {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 420px), 1fr));
  gap: 30px 36px;
  align-items: start;
}
.group {
  padding-top: 12px;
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
.from {
  max-width: 70ch;
  margin-top: 28px;
}
</style>
