<template>
  <div>
    <section class="panel box importer">
      <div class="cap">Import problems</div>
      <div class="muted small">
        Tsume KIF/KI2/CSA files (one problem each, the answer as the moves), SFEN lines with optional answer moves (<code>&lt;sfen&gt; moves G*1b</code>), or
        JSON/NDJSON with <code>sfen</code> and <code>answer</code>, or a whole book as shogimap-crawler writes it.
        Each answer is checked: legal, every move check, and as short as the mate can be.
      </div>
      <div class="row">
        <input v-model="name" placeholder="Collection name (default: file name)" aria-label="Collection name" style="min-width: 260px" />
        <label class="btn" :class="{ disabled: importing }">
          {{ importing ? "Importing…" : "Choose files…" }}
          <input type="file" multiple hidden :disabled="importing" accept=".kif,.kifu,.ki2,.csa,.jkf,.txt,.sfen,.json,.ndjson,.jsonl" @change="importFiles" />
        </label>
      </div>
    </section>

    <section class="panel box importer">
      <div class="cap">From GitHub</div>
      <div class="muted small">
        A public repository of tsume kifu, with a folder per mate length.
        <a :href="`https://github.com/${SUGGESTED}`" target="_blank" rel="noreferrer">{{ SUGGESTED }}</a> has about 2,200 problems of 1 to 17 moves. They are downloaded into your own library.
      </div>
      <div class="row">
        <input v-model="repo" aria-label="GitHub repository" placeholder="owner/name" style="min-width: 260px" />
        <button type="button" class="btn" :disabled="github?.running" @click="importGithub">{{ github?.running ? "Downloading…" : "Download" }}</button>
        <span v-if="github?.repo" class="small" role="status" :class="{ warn: github.error }">
          <template v-if="github.error">{{ github.error }}</template>
          <template v-else-if="github.running">{{ github.done }} of {{ github.total || "…" }}</template>
          <template v-else>{{ github.added }} added<template v-if="github.skipped">, {{ github.skipped }} unreadable</template>.</template>
        </span>
      </div>
    </section>

    <div v-if="!collections.length" class="empty">No collections yet.</div>
    <div v-else class="cols">
      <button
        v-for="c in collections"
        :key="c.collection"
        type="button"
        class="chip"
        :class="{ on: c.collection === current }"
        @click="open(c.collection)"
      >
        {{ c.collection }} <span class="muted">{{ c.solved }}/{{ c.problems }}</span>
      </button>
    </div>

    <template v-if="current">
      <div class="row progress">
        <span class="muted small">{{ solvedCount }} of {{ problems.length }} solved · failed ones and new ones first</span>
        <span v-if="unchecked" class="muted small" role="status">Checking answers: {{ unchecked }} to go</span>
        <button v-if="doubts.length || onlyDoubts" type="button" class="chip" :class="{ on: onlyDoubts }" :aria-pressed="onlyDoubts" @click="onlyDoubts = !onlyDoubts">{{ doubts.length }} to look at</button>
        <button type="button" class="btn small danger" style="margin-left: auto" @click="remove">Delete collection</button>
      </div>
      <div class="grid">
        <div v-for="t in listed.slice(0, limit)" :key="t.id" class="panel card">
          <ShogiBoard :sfen="t.sfen" compact :flip="t.sfen.split(' ')[1] === 'w'" />
          <div class="meta">
            <span class="serif mate">{{ t.mate_len ? `${t.mate_len}手詰` : "詰将棋" }}</span>
            <span v-if="t.last_result === 'solved'" class="mark found">solved</span>
            <span v-else-if="t.last_result === 'failed'" class="mark l3">failed</span>
            <span class="muted small title">{{ t.title }}</span>
          </div>
          <p v-if="t.checked === 'unproved'" class="muted small unproved">The answer mates, but the app couldn't prove it is the shortest.</p>
          <p v-for="n in notes(t)" :key="n" class="note small">{{ n }}.</p>
          <div class="row">
            <a class="btn small primary" :href="solveHref(t)">Solve</a>
            <button v-if="t.firstText" type="button" class="btn small" @click="shown.add(t.id)">{{ shown.has(t.id) ? t.firstText : "First move" }}</button>
          </div>
        </div>
      </div>
      <button v-if="listed.length > limit" type="button" class="btn" style="margin-top: 16px" @click="limit += PAGE">Show more ({{ listed.length - limit }} left)</button>
    </template>
  </div>
</template>

<script setup lang="ts">
// Mate problems imported from files (see src/server/tsume.ts), solved in Practice's mate mode.
import { computed, onMounted, onUnmounted, reactive, ref } from "vue";
import { api, fileToBase64, toast } from "../api";
import { go, route } from "../router";
import ShogiBoard from "./ShogiBoard.vue";

type Collection = { collection: string; problems: number; solved: number; tried: number; unchecked: number };
type Problem = { id: number; title: string; sfen: string; mate_len: number; last_result: string; firstText: string; checked: string; note: string; source_note: string };

const name = ref("");
const importing = ref(false);
const collections = ref<Collection[]>([]);
const current = ref(route.query.get("collection") ?? "");
const problems = ref<Problem[]>([]);
const shown = reactive(new Set<number>());
const solvedCount = computed(() => problems.value.filter((p) => p.last_result === "solved").length);

const notes = (t: Problem) => [t.note, t.source_note].filter(Boolean);
const doubts = computed(() => problems.value.filter((t) => notes(t).length));
const onlyDoubts = ref(false);
const listed = computed(() => (onlyDoubts.value ? doubts.value : problems.value));
const unchecked = computed(() => collections.value.find((c) => c.collection === current.value)?.unchecked ?? 0);
let checking: ReturnType<typeof setTimeout> | undefined;
let gone = false;
onUnmounted(() => {
  gone = true;
  clearTimeout(checking);
});

async function refresh() {
  clearTimeout(checking);
  collections.value = await api.get<Collection[]>("/api/tsume");
  if (!collections.value.some((c) => c.collection === current.value)) current.value = collections.value[0]?.collection ?? "";
  problems.value = current.value ? await api.get<Problem[]>(`/api/tsume/problems?collection=${encodeURIComponent(current.value)}`) : [];
  if (unchecked.value && !gone) checking = setTimeout(refresh, 1500);
}
onMounted(refresh);

const PAGE = 48;
const limit = ref(PAGE);
const SUGGESTED = "Crossing-Void/tsume-shogi";
const repo = ref(SUGGESTED);
const github = ref<{ running: boolean; repo: string; done: number; total: number; added: number; skipped: number; error: string } | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;
async function pollGithub() {
  clearTimeout(timer);
  const was = github.value?.running;
  github.value = await api.get("/api/tsume/github");
  if (github.value?.running) timer = setTimeout(pollGithub, 700);
  else if (was) await refresh();
}
async function importGithub() {
  try {
    github.value = await api.post("/api/tsume/github", { repo: repo.value });
    await pollGithub();
  } catch (err) {
    toast(String(err));
  }
}
onMounted(pollGithub);
onUnmounted(() => clearTimeout(timer));

function open(c: string) {
  go(`puzzles?tab=tsume&collection=${encodeURIComponent(c)}`);
  current.value = c;
  limit.value = PAGE;
  onlyDoubts.value = false;
  void refresh();
}

async function importFiles(e: Event) {
  const input = e.target as HTMLInputElement;
  const files = [...(input.files ?? [])];
  input.value = "";
  if (!files.length) return;
  importing.value = true;
  let added = 0;
  let found = 0;
  let last = "";
  try {
    for (const f of files) {
      const r = await api.post<{ collection: string; found: number; added: number }>("/api/tsume/import", {
        base64: await fileToBase64(f),
        fileName: f.name,
        collection: name.value,
      });
      added += r.added;
      found += r.found;
      last = r.collection;
    }
    toast(found ? `Imported ${added} problem${added === 1 ? "" : "s"}${found > added ? ` (${found - added} already there)` : ""}.` : "No problems found in those files.");
    if (last) current.value = last;
  } catch (err) {
    toast(String(err));
  } finally {
    importing.value = false;
    await refresh();
  }
}

async function remove() {
  if (!confirm(`Delete the collection “${current.value}” and its results?`)) return;
  await api.del(`/api/tsume?collection=${encodeURIComponent(current.value)}`);
  current.value = "";
  await refresh();
}

const solveHref = (t: Problem) =>
  `#/practice?sfen=${encodeURIComponent(t.sfen)}&goal=mate&mate=${t.mate_len}&tsume=${t.id}&back=${encodeURIComponent(`puzzles?tab=tsume&collection=${encodeURIComponent(current.value)}`)}`;
</script>

<style scoped>
.unproved {
  margin: 0;
}
.note {
  margin: 0;
  color: var(--bad);
}
.importer {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 16px;
}
.row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
}
.cols {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.progress {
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
.title {
  margin-left: auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 50%;
}
.mark.found {
  background: var(--win);
}
</style>
