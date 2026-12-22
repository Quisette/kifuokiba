<template>
  <div class="page">
    <PageHead :title="$t('common.library')" jp="棋譜庫">
      <template #sub>{{ $t(hasFilter ? "library.found" : "library.count", { games: games.length }, games.length) }}</template>
      <button type="button" class="btn" :disabled="!games.length" @click="analyse(games.map((g) => g.id))">{{ $t("library.analyseShown") }}</button>
      <a class="btn" :class="{ disabled: !games.length }" :href="'/api/export/games' + qs({ ...f, utf8: '1' })" download :title="$t('library.everyGameShownAsKif')">{{ $t("library.exportShownZip") }}</a>
      <a class="btn" href="#/record">{{ $t("common.recordAGame") }}</a>
      <button type="button" class="btn primary" :aria-expanded="showImport" @click="showImport = !showImport">{{ $t("common.addGames") }}</button>
    </PageHead>
    <ImportPanel v-if="showImport" style="margin-bottom: 16px" />

    <form class="filters" @submit.prevent>
      <label class="field grow">
        {{ $t("library.search") }}
        <input v-model="f.q" type="search" :placeholder="$t('library.playerEventTagCommentNote')" />
      </label>
      <label class="field">
        {{ $t("common.mySide") }}
        <select v-model="f.side">
          <option value="">{{ $t("common.any") }}</option>
          <option value="black">☗ 先手</option>
          <option value="white">☖ 後手</option>
        </select>
      </label>
      <label class="field">
        {{ $t("common.result") }}
        <select v-model="f.result">
          <option value="">{{ $t("common.any") }}</option>
          <option value="win">{{ $t("library.won") }}</option>
          <option value="loss">{{ $t("library.lost") }}</option>
          <option value="draw">{{ $t("library.drawn") }}</option>
        </select>
      </label>
      <label class="field">
        {{ $t("common.opening") }}
        <select v-model="f.opening">
          <option value="">{{ $t("common.any") }}</option>
          <option v-for="o in facets?.openings ?? []" :key="o.value" :value="o.value">{{ o.value }} ({{ o.n }})</option>
        </select>
      </label>
      <details class="morefilters" :open="moreActive > 0">
        <summary class="btn">{{ $t("library.moreFilters") }}<span v-if="moreActive" class="mark l3">{{ moreActive }}</span></summary>
        <div class="grid-filters">
      <label class="field">
        {{ $t("library.castle") }}
        <select v-model="f.castle">
          <option value="">{{ $t("common.any") }}</option>
          <option v-for="o in facets?.castles ?? []" :key="o.value" :value="o.value">{{ o.value }} ({{ o.n }})</option>
        </select>
      </label>
      <label class="field">
        {{ $t("common.shape") }}
        <select v-model="f.matchup">
          <option value="">{{ $t("common.any") }}</option>
          <option v-for="o in facets?.matchups ?? []" :key="o.value" :value="o.value">{{ o.value }}</option>
        </select>
      </label>
      <label class="field">
        {{ $t("library.opponent") }}
        <input v-model="f.opponent" list="opponents" :placeholder="$t('common.any')" />
        <datalist id="opponents">
          <option v-for="o in facets?.players ?? []" :key="o.value" :value="o.value"></option>
        </datalist>
      </label>
      <label class="field">
        {{ $t("common.tag") }}
        <select v-model="f.tag">
          <option value="">{{ $t("common.any") }}</option>
          <optgroup v-if="facets?.tags.length" :label="$t('library.myTags')">
            <option v-for="o in facets.tags" :key="o.value" :value="o.value">{{ o.value }} ({{ o.n }})</option>
          </optgroup>
          <optgroup v-for="k in autoKinds" :key="k.kind" :label="k.label">
            <option v-for="o in k.tags" :key="o.value" :value="o.value">{{ o.value }} ({{ o.n }})</option>
          </optgroup>
        </select>
      </label>
      <label class="field">
        {{ $t("common.source") }}
        <select v-model="f.source">
          <option value="">{{ $t("common.any") }}</option>
          <option v-for="o in facets?.sources ?? []" :key="o.value" :value="o.value">{{ sourceName(o.value) }}</option>
        </select>
      </label>
      <label class="field">
        {{ $t("common.from") }}
        <input v-model="f.dateFrom" type="date" />
      </label>
      <label class="field">
        {{ $t("common.to") }}
        <input v-model="f.dateTo" type="date" />
      </label>
      <label class="field">
        {{ $t("library.analysis") }}
        <select v-model="f.analysed">
          <option value="">{{ $t("common.any") }}</option>
          <option value="yes">{{ $t("library.analysed") }}</option>
          <option value="no">{{ $t("library.notYet") }}</option>
        </select>
      </label>
        </div>
      </details>
    </form>
    <div v-if="collections.length || hasFilter" class="collections">
      <button type="button" class="chip" :class="{ on: !hasFilter }" @click="clear">{{ $t("library.allGames") }}</button>
      <button
        v-for="c in collections"
        :key="c.id"
        type="button"
        class="chip"
        :class="{ on: JSON.stringify(c.filter) === JSON.stringify(cleanFilter) }"
        @click="applyCollection(c.filter)"
        @contextmenu.prevent="deleteCollection(c)"
        :title="$t('library.rightClickToDelete')"
      >
        {{ c.name }}
      </button>
      <button v-if="hasFilter" type="button" class="chip" @click="saveCollection"><Icon name="add" />{{ $t("library.saveAsCollection") }}</button>
    </div>


    <div v-if="selected.size" class="bulk">
      <span>{{ $t("library.selected", { selected: selected.size }) }}</span>
      <button type="button" class="btn small" @click="analyse([...selected])">{{ $t("common.analyse") }}</button>
      <input v-model="bulkTag" :placeholder="$t('library.tag')" style="min-height: 30px; width: 140px" />
      <button type="button" class="btn small" :disabled="!bulkTag" @click="tagSelected(false)">{{ $t("library.addTag") }}</button>
      <button type="button" class="btn small" :disabled="!bulkTag" @click="tagSelected(true)">{{ $t("library.removeTag") }}</button>
      <button type="button" class="btn small danger" @click="deleteSelected">{{ $t("common.delete") }}</button>
      <button type="button" class="btn small" @click="selected.clear()">{{ $t("library.clear") }}</button>
    </div>

    <div class="scroll-x">
      <table class="grid">
        <thead>
          <tr>
            <th><input type="checkbox" :aria-label="$t('library.selectAll')" :checked="allSelected" @change="toggleAll" /></th>
            <th v-for="c in columns" :key="c.key">
              <button type="button" @click="sortBy(c.key)">
                {{ c.label }}<span v-if="f.sort === c.key">{{ f.desc ? " ▾" : " ▴" }}</span>
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="g in games.slice(0, visible)" :key="g.id" class="row" @click="open(g.id)">
            <td @click.stop><input type="checkbox" :aria-label="$t('library.selectGame', { id: g.id })" :checked="selected.has(g.id)" @change="toggle(g.id)" /></td>
            <td class="num" :title="g.date">{{ g.date.slice(0, 10) || "—" }}</td>
            <td>
              <span class="res" :class="g.myResult || 'none'">{{ resultChar(g.myResult) }}</span>
            </td>
            <td>
              <span :class="{ me: g.mySide === 'black' }">☗{{ g.black }}</span>
              <span class="muted versus">{{ $t("common.versus") }}</span>
              <span :class="{ me: g.mySide === 'white' }">☖{{ g.white }}</span>
            </td>
            <td>{{ g.strategy || "—" }}</td>
            <td class="muted">{{ g.black_castle || "—" }} / {{ g.white_castle || "—" }}</td>
            <td style="text-align: right">{{ g.move_count }}</td>
            <td class="muted">{{ g.time_control || "" }}</td>
            <td>
              <span v-if="g.analysis_status === 'done'" :title="$t('library.analysed')">{{ g.myAccuracy != null ? g.myAccuracy.toFixed(0) + "%" : "✓" }}</span>
              <span v-else-if="g.analysis_status === 'queued'" class="muted">{{ $t("library.queued") }}</span>
              <span v-else-if="g.analysis_status === 'imported'" class="muted" :title="$t('library.evalsFromTheFile')">{{ $t("library.file") }}</span>
              <span v-else class="muted">—</span>
            </td>
            <td><span v-if="g.mistakes" class="mark l3">{{ g.mistakes }}</span></td>
            <td>
              <span v-for="t in g.tags" :key="t" class="tag" style="margin-right: 4px">{{ t }}</span>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="games.length > visible" class="more">
        <button type="button" class="btn" @click="visible += PAGE">{{ $t("library.showMore", { n: Math.min(PAGE, games.length - visible) }) }}</button>
        <span class="muted small">{{ $t("library.ofShown", { visible, games: games.length }) }}</span>
      </div>
      <div v-if="!games.length" class="empty" style="margin-top: 12px">{{ $t("library.noGamesMatch") }} <button type="button" class="btn small" @click="clear">{{ $t("library.clearFilters") }}</button></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { api, GameListItem, live, qs, resultChar, toast } from "../api";
import { go, route } from "../router";
import PageHead from "../components/PageHead.vue";
import ImportPanel from "../components/ImportPanel.vue";
import { sourceName, t, term } from "../lang";
import Icon from "../components/Icon.vue";

type Facet = { value: string; n: number };
type Facets = Record<"openings" | "castles" | "opponents" | "players" | "tags" | "sources" | "matchups", Facet[]> & { autoTags: (Facet & { kind: string })[] };
type Filter = Record<string, string | boolean>;

const blank = () => ({
  q: "",
  side: "",
  result: "",
  opening: "",
  castle: "",
  matchup: "",
  opponent: "",
  tag: "",
  source: "",
  dateFrom: "",
  dateTo: "",
  analysed: "",
  sort: "date",
  desc: true as boolean,
});
const f = reactive(blank());
// Filters arrive from links like #/library?opening=四間飛車.
for (const [k, v] of route.query.entries()) if (k in f) (f as Record<string, unknown>)[k] = k === "desc" ? v !== "false" : v;

const games = ref<GameListItem[]>([]);
const facets = ref<Facets | null>(null);
const collections = ref<{ id: number; name: string; filter: Filter }[]>([]);
const selected = reactive(new Set<number>());
const showImport = ref(false);
const bulkTag = ref("");

const columns = [
  { key: "date", label: t("common.date") },
  { key: "myResult", label: t("common.result") },
  { key: "black", label: t("library.players") },
  { key: "strategy", label: t("common.opening") },
  { key: "black_castle", label: t("library.castles") },
  { key: "move_count", label: t("common.moves3") },
  { key: "time_control", label: t("library.time") },
  { key: "myAccuracy", label: t("common.accuracy") },
  { key: "mistakes", label: term("悪手") },
  { key: "tags", label: t("common.tags") },
];

// bioshogi's tags, when it is set up.
const autoKinds = computed(() =>
  [
    { kind: "attack", label: t("library.strategies") },
    { kind: "defense", label: t("library.castles2") },
    { kind: "technique", label: t("library.techniques") },
    { kind: "note", label: t("library.kindsOfGame") },
  ]
    .map((k) => ({ ...k, tags: (facets.value?.autoTags ?? []).filter((t) => t.kind === k.kind) }))
    .filter((k) => k.tags.length),
);
const cleanFilter = computed(() => {
  const out: Filter = {};
  for (const [k, v] of Object.entries(f)) if (v !== "" && k !== "sort" && k !== "desc") out[k] = v;
  return out;
});
const moreActive = computed(() => ["castle", "matchup", "opponent", "tag", "source", "dateFrom", "dateTo", "analysed"].filter((k) => (f as Record<string, unknown>)[k]).length);
const hasFilter = computed(() => Object.keys(cleanFilter.value).length > 0);

// Large libraries: render rows in pages; filters, sorting and bulk actions still cover every match.
const PAGE = 200;
const visible = ref(PAGE);

async function load() {
  games.value = await api.get<GameListItem[]>("/api/games" + qs(f));
  visible.value = PAGE;
  for (const id of [...selected]) if (!games.value.some((g) => g.id === id)) selected.delete(id);
}
async function loadMeta() {
  [facets.value, collections.value] = await Promise.all([api.get<Facets>("/api/facets"), api.get<{ id: number; name: string; filter: Filter }[]>("/api/collections")]);
}
onMounted(() => {
  void load();
  void loadMeta();
});
let timer: ReturnType<typeof setTimeout> | undefined;
watch(f, () => {
  clearTimeout(timer);
  timer = setTimeout(load, 150);
});
watch(
  () => live.libraryVersion,
  () => {
    void load();
    void loadMeta();
  },
);

function sortBy(key: string) {
  if (f.sort === key) f.desc = !f.desc;
  else {
    f.sort = key;
    f.desc = true;
  }
}
function clear() {
  Object.assign(f, blank());
}
function applyCollection(filter: Filter) {
  Object.assign(f, blank(), filter);
}
async function saveCollection() {
  const name = prompt(t("library.collectionName"), f.opening || f.tag || f.opponent || t("library.myCollection"));
  if (!name) return;
  await api.post("/api/collections", { name, filter: cleanFilter.value });
  await loadMeta();
}
async function deleteCollection(c: { id: number; name: string }) {
  if (!confirm(t("library.deleteCollection", { c: c.name }))) return;
  await api.del(`/api/collections/${c.id}`);
  await loadMeta();
}
function open(id: number) {
  go(`game/${id}`);
}
const allSelected = computed(() => games.value.length > 0 && games.value.every((g) => selected.has(g.id)));
function toggle(id: number) {
  if (selected.has(id)) selected.delete(id);
  else selected.add(id);
}
function toggleAll() {
  if (allSelected.value) selected.clear();
  else games.value.forEach((g) => selected.add(g.id));
}
async function analyse(ids: number[]) {
  try {
    await api.post("/api/analysis", { ids });
    toast(t("library.queuedGameSForAnalysis", { ids: ids.length }));
    void load();
  } catch (e) {
    toast(String(e));
  }
}
async function tagSelected(remove: boolean) {
  await api.post("/api/games/bulk-tag", { ids: [...selected], tag: bulkTag.value, remove });
  await load();
  await loadMeta();
}
async function deleteSelected() {
  if (!confirm(t("library.deleteGameSFromThe", { selected: selected.size }))) return;
  for (const id of selected) await api.del(`/api/games/${id}`);
  selected.clear();
  await load();
  await loadMeta();
}
</script>

<style scoped>
.versus {
  margin: 0 0.4em;
}
.collections {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 10px;
  margin-bottom: 14px;
}
.filters > .field {
  min-width: 130px;
}
.filters .grow {
  flex: 1 1 240px;
}
.morefilters summary {
  list-style: none;
}
.morefilters[open] {
  flex-basis: 100%;
}
.grid-filters {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 10px;
  margin-top: 10px;
  padding: 14px;
  background: var(--panel-2);
  border-radius: 6px;
}
.num {
  font-variant-numeric: tabular-nums;
}
.more {
  display: flex;
  gap: 12px;
  align-items: center;
  margin-top: 12px;
}
.bulk {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 10px 14px;
  background: var(--panel-2);
  border-radius: 6px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}
.me {
  font-weight: 700;
}
</style>
