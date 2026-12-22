<template>
  <div class="page">
    <PageHead title="Settings" jp="設定" />
    <div v-if="!s" class="empty">Loading…</div>
    <form v-else class="cols" @submit.prevent="save">
      <section class="panel box">
        <h3>You</h3>
        <label class="field">
          My player names (one per line; Shogi Wars, 81Dojo, Lishogi, real name…)
          <textarea v-model="names" rows="4" placeholder="Q&#10;quisette"></textarea>
        </label>
        <div class="muted small">Decides which side is you in each game: wins, stats and which mistakes become cards. Rank suffixes like “三段” are ignored.</div>
      </section>

      <section class="panel box">
        <h3>Appearance</h3>
        <label class="field">
          Theme
          <select v-model="theme">
            <option value="system">Follow the system</option>
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </label>
        <div class="muted small">Saved on this device only, and applied straight away.</div>
      </section>

      <section class="panel box">
        <h3>Online accounts</h3>
        <label class="field">
          Lishogi username
          <input v-model="s.accounts.lishogi" placeholder="your Lishogi name" autocomplete="off" />
        </label>
        <div class="row">
          <button type="button" class="btn" :disabled="!s.accounts.lishogi || syncing" @click="sync">{{ syncing ? "Fetching…" : "Save and fetch new games" }}</button>
          <span v-if="syncResult" class="small">{{ syncResult }}</span>
        </div>
        <div class="muted small">
          Pulls your finished standard games from lishogi.org (variants are skipped). Later fetches only ask for games since the last one. Add the same name under
          “My player names” so the app knows which side is you. Shogi Wars has no public API, so download its kifu and drop the files in instead.
        </div>
      </section>

      <section class="panel box">
        <h3>Watched folders</h3>
        <label class="field">
          Import kifu saved into these folders (one full path per line; subfolders included)
          <textarea v-model="folders" rows="3" placeholder="/Users/q/Documents/ShogiGUI/kifu&#10;C:\Users\q\Documents\将棋ウォーズ"></textarea>
        </label>
        <div class="row">
          <button type="button" class="btn" :disabled="!folders.trim() || scanning" @click="scan">{{ scanning ? "Scanning…" : "Save and scan now" }}</button>
          <span v-if="scanResult" class="small">{{ scanResult }}</span>
        </div>
        <div class="muted small">New and changed .kif, .kifu, .ki2, .csa and .jkf files are picked up while the app is open.</div>
      </section>

      <section class="panel box">
        <h3>Engine</h3>
        <label class="field">
          USI engine executable (full path)
          <input v-model="s.engine.path" placeholder="/Applications/YaneuraOu/YaneuraOu_NNUE-normal-clang++-apple-m1" />
        </label>
        <div class="row">
          <button type="button" class="btn" :disabled="!s.engine.path || testing" @click="test">{{ testing ? "Testing…" : "Test engine" }}</button>
          <span v-if="testResult" :style="{ color: testResult.ok ? 'var(--good)' : 'var(--bad)' }">
            {{ testResult.ok ? `OK: ${testResult.name} (best ${testResult.bestmove})` : testResult.error }}
          </span>
        </div>
        <div class="row">
          <label class="field">
            Time per move (ms)
            <input v-model.number="s.engine.movetimeMs" type="number" min="50" step="50" />
          </label>
          <label class="field">
            or nodes per move (0 = use time)
            <input v-model.number="s.engine.nodes" type="number" min="0" step="100000" />
          </label>
        </div>
        <label class="field">
          Double-check mistakes with a longer search (× time; 1 = off)
          <input v-model.number="s.engine.verifyFactor" type="number" min="1" max="20" step="1" style="width: 90px" />
        </label>
        <label class="field">
          Engine options (one per line, Name=Value)
          <textarea v-model="options" rows="4" placeholder="USI_Hash=1024&#10;Threads=4&#10;EvalDir=eval"></textarea>
        </label>
        <details v-if="testResult?.ok && engineOptions.length" class="opts">
          <summary class="muted small">This engine's {{ engineOptions.length }} options (click one to add it)</summary>
          <button v-for="o in engineOptions" :key="o.name" type="button" class="opt" :disabled="hasOption(o.name)" @click="addOption(o)">
            <code>{{ o.name }}</code>
            <span class="muted small">
              {{ o.type }}<template v-if="o.default !== undefined"> · default {{ o.default === "" ? "(empty)" : o.default }}</template><template v-if="o.min !== undefined"> · {{ o.min }}–{{ o.max }}</template><template v-if="o.vars"> · {{ o.vars.join(" / ") }}</template>
            </span>
          </button>
        </details>
        <label class="field">
          Opening book (YaneuraOu .db, optional)
          <input v-model="s.bookPath" placeholder="/path/to/user_book1.db" />
        </label>
        <div class="row">
          <button type="button" class="btn" :disabled="!s.bookPath || testingBook" @click="testBook">{{ testingBook ? "Reading…" : "Test book" }}</button>
          <span v-if="bookTest" role="status" :style="{ color: bookTest.ok ? 'var(--good)' : 'var(--bad)' }">
            <template v-if="bookTest.ok">OK: {{ bookTest.exact ? "" : "about " }}{{ bookTest.positions?.toLocaleString() }} positions<template v-if="bookTest.first?.length">, starting with {{ bookTest.first.join("、") }}</template></template>
            <template v-else>{{ bookTest.error }}</template>
          </span>
        </div>
        <div class="muted small">
          A large free one is YaneuraOu's
          <a href="https://github.com/yaneurao/YaneuraOu/releases/tag/new_petabook233" target="_blank" rel="noreferrer">新ペタショック定跡</a>
          (MIT, 73 MB to download, 493 MB unpacked). Unpack the .7z and enter the path of the .db file.
        </div>
        <label class="check"><input v-model="s.autoAnalyze" type="checkbox" /> Analyse new imports automatically</label>
        <div class="muted small">
          A real engine is needed for meaningful analysis, for example YaneuraOu with a 水匠 NNUE eval. For testing, the bundled
          <code>tools/mock-usi-engine.mjs</code> speaks USI but only counts material.
        </div>
      </section>

      <section class="panel box">
        <h3>Second engine</h3>
        <div class="muted small">Optional. A second USI engine (or the same one with other options) to compare a game's analysis with, from the game view.</div>
        <label class="field">
          USI engine executable (full path)
          <input v-model="s.engine2.path" placeholder="/path/to/another/engine" />
        </label>
        <div class="row">
          <button type="button" class="btn" :disabled="!s.engine2.path || testing2" @click="test2">{{ testing2 ? "Testing…" : "Test engine" }}</button>
          <span v-if="testResult2" :style="{ color: testResult2.ok ? 'var(--good)' : 'var(--bad)' }">
            {{ testResult2.ok ? `OK: ${testResult2.name} (best ${testResult2.bestmove})` : testResult2.error }}
          </span>
        </div>
        <label class="field">
          Time per move (ms)
          <input v-model.number="s.engine2.movetimeMs" type="number" min="50" step="50" />
        </label>
        <label class="field">
          Engine options (one per line, Name=Value)
          <textarea v-model="options2" rows="3" placeholder="Threads=2&#10;EvalDir=eval2"></textarea>
        </label>
      </section>

      <section class="panel box">
        <h3>Strategy tags</h3>
        <div class="muted small">
          Optional. <a href="https://github.com/akicho8/bioshogi" target="_blank" rel="noreferrer">bioshogi</a> recognises over 500 戦法, 囲い and 手筋 and tags every game with them, move by move. It is a separate
          program (AGPL-3.0) that you install yourself, like an engine: see “bioshogi” in the README.
        </div>
        <label class="check"><input v-model="s.bioshogi.enabled" type="checkbox" /> Tag my games with bioshogi</label>
        <label class="field">
          bioshogi folder (empty if installed as a gem)
          <input v-model="s.bioshogi.path" placeholder="/path/to/bioshogi" />
        </label>
        <label class="field">
          Ruby
          <input v-model="s.bioshogi.ruby" placeholder="ruby" />
        </label>
        <div class="row">
          <button type="button" class="btn" :disabled="testingTags" @click="testTags">{{ testingTags ? "Testing…" : "Test bioshogi" }}</button>
          <button v-if="tagger?.enabled" type="button" class="btn" :disabled="tagger.running" @click="retag">Tag every game again</button>
          <span v-if="tagTest" :style="{ color: tagTest.ok ? 'var(--good)' : 'var(--bad)' }">
            {{ tagTest.ok ? `OK: version ${tagTest.version}, found ${tagTest.example?.join("、")}` : tagTest.error }}
          </span>
        </div>
        <div v-if="tagger?.enabled" class="muted small" role="status">
          <template v-if="tagger.running">Tagging {{ tagger.done }} of {{ tagger.total }}…</template>
          <template v-else>{{ tagger.tagged }} games tagged<template v-if="tagger.untagged">, {{ tagger.untagged }} to go</template>.</template>
          <span v-if="tagger.error" class="warn"> {{ tagger.error }}</span>
        </div>
      </section>

      <section class="panel box">
        <h3>Mistake grading</h3>
        <div class="muted small">Win-rate loss thresholds in percentage points, the same defaults as ShogiHome (sigmoid 600).</div>
        <div class="row">
          <label class="field" v-for="(l, i) in ['緩手', '疑問手', '悪手', '大悪手']" :key="l">
            {{ l }} ≥
            <input v-model.number="s.grading.thresholds[i]" type="number" min="0" max="100" step="1" style="width: 80px" />
          </label>
        </div>
        <label class="field">
          Sigmoid coefficient
          <input v-model.number="s.grading.coefficientInSigmoid" type="number" min="100" step="50" style="width: 120px" />
        </label>
      </section>

      <section class="panel box">
        <h3>Cards</h3>
        <label class="field">
          Make cards from my
          <select v-model.number="s.cardMinLevel">
            <option :value="2">疑問手 and worse</option>
            <option :value="3">悪手 and worse</option>
            <option :value="4">大悪手 only</option>
          </select>
        </label>
        <label class="field">
          A different move counts as correct within (win-rate points of the best)
          <input v-model.number="s.cardOkLoss" type="number" min="0" max="30" step="0.5" style="width: 100px" />
        </label>
        <label class="field">
          Scheduler
          <select v-model="s.scheduler">
            <option value="sm2">SM-2 (classic Anki)</option>
            <option value="fsrs">FSRS v4.5 (fewer reviews for the same recall)</option>
          </select>
        </label>
        <label v-if="s.scheduler === 'fsrs'" class="field">
          Target recall ({{ Math.round(s.desiredRetention * 100) }}%)
          <input v-model.number="s.desiredRetention" type="range" min="0.75" max="0.97" step="0.01" />
        </label>
      </section>

      <section class="panel box">
        <h3>Backup</h3>
        <div class="muted small">Everything (games, analysis, cards, notes, settings) lives in one SQLite file. Download a copy now and then.</div>
        <div class="row">
          <a class="btn" href="/api/backup" download>Download library backup</a>
          <label class="btn" :class="{ disabled: restoring }">
            {{ restoring ? "Restoring…" : "Restore from a backup…" }}
            <input type="file" accept=".db,application/vnd.sqlite3" hidden :disabled="restoring" @change="restore" />
          </label>
        </div>
        <div class="muted small">Restoring merges the backup into this library: its games, analysis, cards with their history and notes are added; nothing here is deleted.</div>
        <label class="field">
          Daily backups to keep (0 = off)
          <input v-model.number="s.autoBackupKeep" type="number" min="0" max="365" style="width: 90px" />
        </label>
        <div v-if="backups?.dir" class="muted small">
          Saved in <code>{{ backups.dir }}</code>.
          <template v-if="backups.files.length"> Latest: {{ backups.files[0].date }} ({{ (backups.files[0].size / 1048576).toFixed(1) }} MB), {{ backups.files.length }} kept.</template>
          <template v-else> None yet.</template>
        </div>
      </section>

      <section v-if="lan && !remote" class="panel box">
        <h3>Phone access</h3>
        <div class="muted small">
          Review cards, solve puzzles and guess moves from a phone on the same Wi-Fi. The phone needs the link below once; it can't change settings, import or
          delete anything.
        </div>
        <label class="check">
          <input type="checkbox" :checked="lan.enabled" @change="setLan({ enabled: ($event.target as HTMLInputElement).checked })" />
          Allow phones on this network
        </label>
        <div v-if="lan.error" class="warn">{{ lan.error }}</div>
        <div v-if="lan.running" class="lan">
          <!-- Server-made SVG from the qrcode package. -->
          <div v-if="lan.qrSvg" class="qr" role="img" aria-label="QR code for the phone link" v-html="lan.qrSvg"></div>
          <div>
            <div v-for="u in lan.urls" :key="u" class="small"><code>{{ u }}</code></div>
            <div v-if="!lan.urls.length" class="muted small">This computer isn't on a network right now.</div>
            <div class="row" style="margin-top: 8px">
              <button type="button" class="btn small" @click="rotateLan">New link</button>
              <span class="muted small">Makes the old link and phones that used it stop working.</span>
            </div>
          </div>
        </div>
        <label class="field">
          Port
          <input :value="lan.port" type="number" min="1024" max="65535" style="width: 8em" @change="setLan({ port: Number(($event.target as HTMLInputElement).value) })" />
        </label>
      </section>

      <div class="save-row">
        <button type="submit" class="btn primary">Save settings</button>
        <span class="muted small">Saving re-grades analysed games, so labels and cards follow the new settings.</span>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { api, live, Settings, toast } from "../api";
import PageHead from "../components/PageHead.vue";
import { theme } from "../theme";

const s = ref<Settings | null>(null);
const names = ref("");
const options = ref("");
const testing = ref(false);
type LanInfo = { enabled: boolean; running: boolean; port: number; urls: string[]; qrSvg: string; error: string };
const lan = ref<LanInfo | null>(null);
// Opened from a phone: phone access is managed on the computer only.
const remote = !["127.0.0.1", "localhost", "[::1]"].includes(location.hostname);
async function setLan(patch: { enabled?: boolean; port?: number }) {
  try {
    lan.value = await api.put<LanInfo>("/api/lan", patch);
  } catch (e) {
    toast(String(e));
  }
}
async function rotateLan() {
  lan.value = await api.post<LanInfo>("/api/lan/token");
}
const backups = ref<{ dir: string; files: { name: string; date: string; size: number }[] } | null>(null);
type EngineOption = { name: string; type: string; default?: string; min?: number; max?: number; vars?: string[] };
const testResult = ref<{ ok: boolean; name?: string; bestmove?: string; error?: string; options?: EngineOption[] } | null>(null);
// The app sets these itself; showing them would only invite conflicts.
const MANAGED = new Set(["USI_Ponder", "MultiPV", "USI_AnalyseMode"]);
const engineOptions = computed(() => (testResult.value?.options ?? []).filter((o) => o.type !== "button" && !MANAGED.has(o.name)));
const hasOption = (name: string) => options.value.split("\n").some((l) => l.split("=")[0].trim() === name);
function addOption(o: EngineOption) {
  const value = o.default ?? (o.type === "check" ? "true" : "");
  options.value = (options.value.trim() ? options.value.trimEnd() + "\n" : "") + `${o.name}=${value}`;
}

onMounted(async () => {
  s.value = await api.get<Settings>("/api/settings");
  backups.value = await api.get<{ dir: string; files: { name: string; date: string; size: number }[] }>("/api/backups").catch(() => null);
  if (!remote) lan.value = await api.get<LanInfo>("/api/lan").catch(() => null);
  names.value = s.value.myNames.join("\n");
  folders.value = (s.value.watchFolders ?? []).join("\n");
  options.value = Object.entries(s.value.engine.options)
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  options2.value = Object.entries(s.value.engine2.options)
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
});

function parseOptions(text = options.value): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const line of text.split("\n")) {
    const m = /^\s*([^=]+?)\s*=\s*(.*?)\s*$/.exec(line);
    if (m) out[m[1]] = /^-?\d+$/.test(m[2]) ? Number(m[2]) : m[2];
  }
  return out;
}

async function save() {
  if (!s.value) return;
  s.value.myNames = names.value.split("\n").map((x) => x.trim()).filter(Boolean);
  s.value.engine.options = parseOptions();
  s.value.engine2.options = parseOptions(options2.value);
  s.value.watchFolders = folders.value.split("\n").map((x) => x.trim()).filter(Boolean);
  s.value = await api.put<Settings>("/api/settings", s.value);
  toast("Settings saved");
  void loadTagger();
}
const folders = ref("");
const scanning = ref(false);
const scanResult = ref("");
async function scan() {
  scanning.value = true;
  scanResult.value = "";
  try {
    await save();
    const r = await api.post<{ scanned: number; added: number[]; duplicates: number; errors: unknown[]; missing: string[] }>("/api/watch/scan", {});
    scanResult.value =
      `${r.added.length} new, ${r.duplicates} already here` +
      (r.errors.length ? `, ${r.errors.length} unreadable` : "") +
      (r.missing.length ? `. Not found: ${r.missing.join(", ")}` : "");
  } catch (e) {
    scanResult.value = String(e);
  } finally {
    scanning.value = false;
  }
}

const syncing = ref(false);
const syncResult = ref("");
async function sync() {
  syncing.value = true;
  syncResult.value = "";
  try {
    await save();
    const r = await api.post<{ fetched: number; added: number[]; duplicates: number; skipped: number; errors: string[] }>("/api/sync/lishogi", {});
    syncResult.value = `${r.added.length} new, ${r.duplicates} already here` + (r.errors.length ? `, ${r.errors.length} failed` : "");
  } catch (e) {
    syncResult.value = String(e);
  } finally {
    syncing.value = false;
  }
}
const restoring = ref(false);
async function restore(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  restoring.value = true;
  try {
    const r = await fetch("/api/restore", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: await file.arrayBuffer() });
    const j = await r.json();
    if (!r.ok) return toast(j.error ?? "Could not restore that file", 6000);
    toast(`Restored ${j.games} games (${j.added} new), ${j.cards} cards with ${j.reviews} reviews, ${j.pages} pages`, 6000);
    live.libraryVersion++;
  } finally {
    restoring.value = false;
  }
}
type TaggerStatus = { enabled: boolean; running: boolean; done: number; total: number; tagged: number; untagged: number; error: string };
const tagger = ref<TaggerStatus | null>(null);
const testingTags = ref(false);
const tagTest = ref<{ ok: boolean; version?: string; example?: string[]; error?: string } | null>(null);
let taggerTimer: ReturnType<typeof setTimeout> | undefined;
async function loadTagger() {
  clearTimeout(taggerTimer);
  if (remote) return;
  tagger.value = await api.get<TaggerStatus>("/api/tagger").catch(() => null);
  if (tagger.value?.running) taggerTimer = setTimeout(loadTagger, 700);
}
onMounted(loadTagger);
onUnmounted(() => clearTimeout(taggerTimer));
async function testTags() {
  testingTags.value = true;
  tagTest.value = null;
  try {
    tagTest.value = await api.post("/api/tagger/test", s.value!.bioshogi);
  } finally {
    testingTags.value = false;
  }
}
async function retag() {
  await api.post("/api/tagger/run", { redo: true });
  await loadTagger();
}
const testingBook = ref(false);
const bookTest = ref<{ ok: boolean; positions?: number; exact?: boolean; first?: string[]; error?: string } | null>(null);
async function testBook() {
  testingBook.value = true;
  bookTest.value = null;
  try {
    bookTest.value = await api.post("/api/book/test", { path: s.value!.bookPath });
  } catch (e) {
    bookTest.value = { ok: false, error: String(e) };
  } finally {
    testingBook.value = false;
  }
}
const options2 = ref("");
const testing2 = ref(false);
const testResult2 = ref<{ ok: boolean; name?: string; bestmove?: string; error?: string } | null>(null);
async function test2() {
  testing2.value = true;
  testResult2.value = null;
  try {
    testResult2.value = await api.post("/api/engine/test", { path: s.value!.engine2.path });
  } finally {
    testing2.value = false;
  }
}
async function test() {
  testing.value = true;
  testResult.value = null;
  try {
    testResult.value = await api.post("/api/engine/test", { path: s.value!.engine.path });
  } finally {
    testing.value = false;
  }
}
</script>

<style scoped>
.opts {
  display: flex;
  flex-direction: column;
}
.opts summary {
  cursor: pointer;
  margin-bottom: 6px;
}
.opt {
  display: flex;
  gap: 10px;
  align-items: baseline;
  width: 100%;
  text-align: left;
  background: none;
  border: 0;
  border-top: 1px solid var(--line-soft);
  color: var(--text);
  padding: 5px 2px;
  cursor: pointer;
  font: inherit;
}
.opt:disabled {
  opacity: 0.45;
  cursor: default;
}
.opt:hover:not(:disabled) code {
  color: var(--accent);
}
.cols {
  max-width: 940px;
  display: flex;
  flex-direction: column;
  gap: 36px;
}
.lan {
  display: flex;
  gap: 16px;
  align-items: center;
  flex-wrap: wrap;
}
.qr {
  width: 168px;
  height: 168px;
  background: #fff;
  padding: 6px;
  border-radius: 6px;
}
.qr :deep(svg) {
  width: 100%;
  height: 100%;
}
.warn {
  color: var(--bad);
  font-size: 13px;
}
/* Each section's name sits in a column of its own, like the labels on a form. */
@media (min-width: 900px) {
  .box {
    position: relative;
    padding-left: 240px !important;
  }
  .box h3 {
    position: absolute;
    left: 0;
    top: 14px;
    width: 210px;
  }
}
.box {
  padding: 14px 0 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.row {
  display: flex;
  gap: 12px;
  align-items: flex-end;
  flex-wrap: wrap;
}
.check {
  display: flex;
  gap: 8px;
  align-items: center;
}
.save-row {
  position: sticky;
  bottom: 0;
  z-index: 5;
  padding: 14px 0;
  background: var(--bg);
  border-top: 1px solid var(--line);
  display: flex;
  gap: 12px;
  align-items: center;
}
</style>
