<template>
  <div class="page">
    <PageHead :title="$t('common.openingLines')" jp="定跡">
      <template #sub>{{ $t("joseki.openingsBrowseOneOnThe", { total }) }}</template>
      <input v-model="filter" type="search" class="find" :placeholder="$t('joseki.findAnOpening')" :aria-label="$t('joseki.findAnOpening2')" />
      <a class="btn" href="#/learn">{{ $t("joseki.backToLearn") }}</a>
    </PageHead>
    <div v-if="!groups.length" class="empty">{{ $t("joseki.noOpeningByThatName") }}</div>
    <div class="groups">
      <section v-for="g in groups" :key="g.title" class="panel group">
        <h2><span lang="ja" :class="{ jp: english }">{{ g.jp }}</span><span lang="en" :class="{ jp: !english }">{{ g.title }}</span></h2>
        <ul>
          <li v-for="j in g.items" :key="j.id">
            <div class="what">
              <span class="title"><span lang="ja" :class="{ jp: english }">{{ j.jp }}</span><span lang="en" :class="{ jp: !english }">{{ j.title }}</span></span>
              <span class="muted small">
                {{ j.side === "black" ? "☗" : "☖" }} · {{ $t("joseki.lineMoves", { lines: j.lines, count: j.count }, j.lines) }} ·
                <template v-for="(s, i) in j.sources" :key="s"><a :href="s" target="_blank" rel="noopener noreferrer" :aria-label="$t('joseki.pageTheMovesOfCome', { i: i + 1, name: name(g, j) })">{{ i ? i + 1 : $t("joseki.source") }}</a>{{ " " }}</template>
              </span>
              <span v-if="j.positions.length" class="small spots">
                <span class="muted">{{ $t("joseki.laterPositions") }}</span>
                <a v-for="(_, i) in j.positions" :key="i" :href="browse(j, i)" :aria-label="$t('joseki.positionOf', { i: i + 1, name: name(g, j) })">{{ i + 1 }}</a>
              </span>
            </div>
            <a v-if="j.moves" class="btn small" :href="browse(j)" :aria-label="$t('joseki.browse', { name: name(g, j) })">{{ $t("joseki.browse2") }}</a>
            <button v-if="j.moves && (!remote || studyOf(g, j))" type="button" class="btn small" :disabled="!studies || busy" :aria-label="$t('joseki.drill', { name: name(g, j) })" @click="drill(g, j)">{{ $t("common.drill") }}</button>
          </li>
        </ul>
      </section>
    </div>
    <p class="muted small from">
      {{ $t("joseki.theMovesWereReadFrom") }}<template v-for="(s, i) in JOSEKI_SITES" :key="s.href">{{ i ? $t("joseki.and") : "" }}<a :href="s.href" target="_blank" rel="noopener noreferrer"><span lang="ja">{{ s.name }}</span></a></template>{{
        $t("joseki.theReasonsForTheMoves")
      }}
    </p>
  </div>
</template>

<script setup lang="ts">
// Opening lines: open one on the study board, or save it as a study and drill that.
import { computed, onMounted, ref } from "vue";
import PageHead from "../components/PageHead.vue";
import { api, toast } from "../api";
import { go } from "../router";
import { lang, t } from "../lang";
import { JOSEKI, JOSEKI_SITES, josekiNotes, josekiTree, siteOf, type Joseki, type JosekiGroup } from "../../core/joseki/index";
import { addComments, type MoveTree } from "../../core/movetree";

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

const english = computed(() => lang.value === "en");
const name = (g: JosekiGroup, j: Joseki) => (english.value ? `${g.title}: ${j.title}` : `${g.jp}：${j.jp}`);
const browse = (j: Joseki, at?: number) => `#/board?${new URLSearchParams({ sfen: at === undefined ? j.start : j.positions[at].sfen, moves: at === undefined ? j.moves : j.positions[at].moves, ply: "0", back: "joseki", joseki: at === undefined ? j.id : `${j.id}.${at}`, ...(j.side === "white" ? { flip: "1" } : {}) })}`;
const studyTitle = (g: JosekiGroup, j: Joseki) => `${g.jp}：${j.jp}`;
// Studies saved before the Japanese names were the main ones carry the English one.
const studyOf = (g: JosekiGroup, j: Joseki) => studies.value?.find((s) => s.title === studyTitle(g, j) || s.title === `${g.title}: ${j.title} (${j.jp})`);
async function drill(g: JosekiGroup, j: Joseki) {
  busy.value = true;
  try {
    const tree = josekiTree(j, await josekiNotes(j.id));
    let st: { id: number } | undefined = studyOf(g, j);
    if (!st) {
      tree.comment = [tree.comment, t("joseki.sourceNote", { source: `${siteOf(j.sources[0])} ${j.sources.join(" ")}` })].filter(Boolean).join("\n\n");
      st = await api.post<{ id: number }>("/api/studies", { title: studyTitle(g, j), start_sfen: j.start, tree });
    } else if (!remote) {
      // A study saved before the reasons were written gets them, where it has no comment of its own.
      const saved = (await api.get<{ tree: MoveTree }>(`/api/studies/${st.id}`)).tree;
      if (addComments(saved, tree)) await api.put(`/api/studies/${st.id}`, { tree: saved });
    }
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
h2,
.title {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 0.6em;
}
.jp {
  order: 1;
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
