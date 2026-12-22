<template>
  <div class="page">
    <PageHead :title="$t('common.settings')" jp="設定" />
    <div v-if="!s" class="empty">{{ $t("common.loading") }}</div>
    <form v-else class="cols" @submit.prevent="save">
      <section class="panel box">
        <h3>{{ $t("common.you") }}</h3>
        <label class="field">
          {{ $t("settings.myPlayerNamesOnePer") }}
          <textarea v-model="names" rows="4" placeholder="Q&#10;quisette"></textarea>
        </label>
        <div class="muted small">{{ $t("settings.decidesWhichSideIsYou") }}</div>
      </section>

      <section class="panel box">
        <h3>{{ $t("settings.appearance") }}</h3>
        <label class="field">
          {{ $t("settings.theme") }}
          <select v-model="theme">
            <option value="system">{{ $t("settings.followTheSystem") }}</option>
            <option value="dark">{{ $t("settings.dark") }}</option>
            <option value="light">{{ $t("settings.light") }}</option>
          </select>
        </label>
        <div class="field">
          {{ $t("settings.language") }}
          <LangPicker />
        </div>
        <div class="muted small">{{ $t("settings.savedOnThisDeviceOnly") }}</div>
      </section>

      <section class="panel box">
        <h3>{{ $t("settings.onlineAccounts") }}</h3>
        <label class="field">
          {{ $t("settings.lishogiUsername") }}
          <input v-model="s.accounts.lishogi" :placeholder="$t('settings.yourLishogiName')" autocomplete="off" />
        </label>
        <div class="row">
          <button type="button" class="btn" :disabled="!s.accounts.lishogi || syncing" @click="sync">{{ syncing ? $t("settings.fetching") : $t("settings.saveAndFetchNewGames") }}</button>
          <span v-if="syncResult" class="small">{{ syncResult }}</span>
        </div>
        <div class="muted small">
          {{ $t("settings.pullsYourFinishedStandardGames") }}
        </div>
      </section>

      <section class="panel box">
        <h3>{{ $t("settings.watchedFolders") }}</h3>
        <label class="field">
          {{ $t("settings.importKifuSavedIntoThese") }}
          <textarea v-model="folders" rows="3" placeholder="/Users/q/Documents/ShogiGUI/kifu&#10;C:\Users\q\Documents\将棋ウォーズ"></textarea>
        </label>
        <div class="row">
          <button v-if="canPick" type="button" class="btn" @click="addFolders"><Icon name="folder_open" />{{ $t("settings.addFolders") }}</button>
          <button type="button" class="btn" :disabled="!folders.trim() || scanning" @click="scan">{{ scanning ? $t("settings.scanning") : $t("settings.saveAndScanNow") }}</button>
          <span v-if="scanResult" class="small">{{ scanResult }}</span>
        </div>
        <div class="muted small">{{ $t("settings.newAndChangedKifKifu") }}</div>
      </section>

      <section class="panel box">
        <h3>{{ $t("common.engine") }}</h3>
        <PathField v-model="s.engine.path" :label="$t('settings.usiEngineExecutableFullPath')" kind="engine" placeholder="/Applications/YaneuraOu/YaneuraOu_NNUE-normal-clang++-apple-m1" />
        <div class="row">
          <button type="button" class="btn" :disabled="!s.engine.path || testing" @click="test">{{ testing ? $t("settings.testing") : $t("settings.testEngine") }}</button>
          <span v-if="testResult" :style="{ color: testResult.ok ? 'var(--good)' : 'var(--bad)' }">
            {{ testResult.ok ? $t("settings.okBest", { testResult: testResult.name, bestmove: testResult.bestmove }) : testResult.error }}
          </span>
        </div>
        <div class="row">
          <label class="field">
            {{ $t("settings.timePerMoveMs") }}
            <input v-model.number="s.engine.movetimeMs" type="number" min="50" step="50" />
          </label>
          <label class="field">
            {{ $t("settings.orNodesPerMove0") }}
            <input v-model.number="s.engine.nodes" type="number" min="0" step="100000" />
          </label>
        </div>
        <label class="field">
          {{ $t("settings.doubleCheckMistakesWithA") }}
          <input v-model.number="s.engine.verifyFactor" type="number" min="1" max="20" step="1" style="width: 90px" />
        </label>
        <label class="field">
          {{ $t("settings.engineOptionsOnePerLine") }}
          <textarea v-model="options" rows="4" placeholder="USI_Hash=1024&#10;Threads=4&#10;EvalDir=eval"></textarea>
        </label>
        <details v-if="testResult?.ok && engineOptions.length" class="opts">
          <summary class="muted small">{{ $t("settings.thisEnginesOptionsClickOne", { engineOptions: engineOptions.length }) }}</summary>
          <button v-for="o in engineOptions" :key="o.name" type="button" class="opt" :disabled="hasOption(o.name)" @click="addOption(o)">
            <code>{{ o.name }}</code>
            <span class="muted small">
              {{ o.type }}<template v-if="o.default !== undefined"> {{ $t("settings.default", { default: o.default === "" ? "(empty)" : o.default }) }}</template><template v-if="o.min !== undefined"> · {{ o.min }}–{{ o.max }}</template><template v-if="o.vars"> · {{ o.vars.join(" / ") }}</template>
            </span>
          </button>
        </details>
        <PathField v-model="s.bookPath" :label="$t('settings.openingBookYaneuraouDbOptional')" kind="book" placeholder="/path/to/user_book1.db" />
        <div class="row">
          <button type="button" class="btn" :disabled="!s.bookPath || testingBook" @click="testBook">{{ testingBook ? $t("settings.reading") : $t("settings.testBook") }}</button>
          <span v-if="bookTest" role="status" :style="{ color: bookTest.ok ? 'var(--good)' : 'var(--bad)' }">
            <template v-if="bookTest.ok">{{ $t("settings.okPositions", { exact: bookTest.exact ? "" : "about ", positions: bookTest.positions?.toLocaleString(htmlLang) }) }}<template v-if="bookTest.first?.length">{{ $t("settings.startingWith", { first: bookTest.first.join("、") }) }}</template></template>
            <template v-else>{{ bookTest.error }}</template>
          </span>
        </div>
        <div class="muted small">
          {{ $t("settings.aLargeFreeOneIs") }}
          <a href="https://github.com/yaneurao/YaneuraOu/releases/tag/new_petabook233" target="_blank" rel="noreferrer">新ペタショック定跡</a>
          {{ $t("settings.mit73MbToDownload") }}
        </div>
        <label class="check"><input v-model="s.autoAnalyze" type="checkbox" /> {{ $t("settings.analyseNewImportsAutomatically") }}</label>
        <div class="muted small">
          {{ $t("settings.aRealEngineIsNeeded") }}
          <code>tools/mock-usi-engine.mjs</code> {{ $t("settings.speaksUsiButOnlyCounts") }}
        </div>
      </section>

      <section class="panel box">
        <h3>{{ $t("settings.secondEngine") }}</h3>
        <div class="muted small">{{ $t("settings.optionalASecondUsiEngine") }}</div>
        <PathField v-model="s.engine2.path" :label="$t('settings.usiEngineExecutableFullPath')" kind="engine" placeholder="/path/to/another/engine" />
        <div class="row">
          <button type="button" class="btn" :disabled="!s.engine2.path || testing2" @click="test2">{{ testing2 ? $t("settings.testing") : $t("settings.testEngine") }}</button>
          <span v-if="testResult2" :style="{ color: testResult2.ok ? 'var(--good)' : 'var(--bad)' }">
            {{ testResult2.ok ? $t("settings.okBest2", { testResult2: testResult2.name, bestmove: testResult2.bestmove }) : testResult2.error }}
          </span>
        </div>
        <label class="field">
          {{ $t("settings.timePerMoveMs") }}
          <input v-model.number="s.engine2.movetimeMs" type="number" min="50" step="50" />
        </label>
        <label class="field">
          {{ $t("settings.engineOptionsOnePerLine") }}
          <textarea v-model="options2" rows="3" placeholder="Threads=2&#10;EvalDir=eval2"></textarea>
        </label>
      </section>

      <section class="panel box">
        <h3>{{ $t("settings.strategyTags") }}</h3>
        <div class="muted small">
          {{ $t("settings.optional") }} <a href="https://github.com/akicho8/bioshogi" target="_blank" rel="noreferrer">bioshogi</a> {{ $t("settings.recognisesOver500AndAnd") }}
        </div>
        <label class="check"><input v-model="s.bioshogi.enabled" type="checkbox" /> {{ $t("settings.tagMyGamesWithBioshogi") }}</label>
        <PathField v-model="s.bioshogi.path" :label="$t('settings.bioshogiFolderEmptyIfInstalled')" kind="bioshogi" placeholder="/path/to/bioshogi" />
        <PathField v-model="s.bioshogi.ruby" label="Ruby" kind="ruby" placeholder="ruby" />
        <div class="row">
          <button type="button" class="btn" :disabled="testingTags" @click="testTags">{{ testingTags ? $t("settings.testing") : $t("settings.testBioshogi") }}</button>
          <button v-if="tagger?.enabled" type="button" class="btn" :disabled="tagger.running" @click="retag">{{ $t("settings.tagEveryGameAgain") }}</button>
          <span v-if="tagTest" :style="{ color: tagTest.ok ? 'var(--good)' : 'var(--bad)' }">
            {{ tagTest.ok ? $t("settings.okVersionFound", { version: tagTest.version, example: tagTest.example?.join("、") }) : tagTest.error }}
          </span>
        </div>
        <div v-if="tagger?.enabled" class="muted small" role="status">
          <template v-if="tagger.running">{{ $t("settings.taggingOf", { done: tagger.done, total: tagger.total }) }}</template>
          <template v-else>{{ $t("settings.gamesTagged", { tagged: tagger.tagged }) }}<template v-if="tagger.untagged">{{ $t("settings.toGo", { untagged: tagger.untagged }) }}</template>.</template>
          <span v-if="tagger.error" class="warn"> {{ tagger.error }}</span>
        </div>
      </section>

      <section class="panel box">
        <h3>{{ $t("settings.mistakeGrading") }}</h3>
        <div class="muted small">{{ $t("settings.winRateLossThresholdsIn") }}</div>
        <div class="row">
          <label class="field" v-for="(l, i) in ['緩手', '疑問手', '悪手', '大悪手']" :key="l">
            {{ term(l) }} ≥
            <input v-model.number="s.grading.thresholds[i]" type="number" min="0" max="100" step="1" style="width: 80px" />
          </label>
        </div>
        <label class="field">
          {{ $t("settings.sigmoidCoefficient") }}
          <input v-model.number="s.grading.coefficientInSigmoid" type="number" min="100" step="50" style="width: 120px" />
        </label>
      </section>

      <section class="panel box">
        <h3>{{ $t("settings.cards") }}</h3>
        <label class="field">
          {{ $t("settings.makeCardsFromMy") }}
          <select v-model.number="s.cardMinLevel">
            <option :value="2">{{ $t("settings.andWorse") }}</option>
            <option :value="3">{{ $t("settings.andWorse2") }}</option>
            <option :value="4">{{ $t("settings.only") }}</option>
          </select>
        </label>
        <label class="field">
          {{ $t("settings.aDifferentMoveCountsAs") }}
          <input v-model.number="s.cardOkLoss" type="number" min="0" max="30" step="0.5" style="width: 100px" />
        </label>
        <label class="field">
          {{ $t("settings.scheduler") }}
          <select v-model="s.scheduler">
            <option value="sm2">{{ $t("settings.sm2ClassicAnki") }}</option>
            <option value="fsrs">{{ $t("settings.fsrsV45FewerReviews") }}</option>
          </select>
        </label>
        <label v-if="s.scheduler === 'fsrs'" class="field">
          {{ $t("settings.targetRecall", { n: Math.round(s.desiredRetention * 100) }) }}
          <input v-model.number="s.desiredRetention" type="range" min="0.75" max="0.97" step="0.01" />
        </label>
      </section>

      <section class="panel box">
        <h3>{{ $t("settings.backup") }}</h3>
        <div class="muted small">{{ $t("settings.everythingGamesAnalysisCardsNotes") }}</div>
        <div class="row">
          <a class="btn" href="/api/backup" download>{{ $t("settings.downloadLibraryBackup") }}</a>
          <label class="btn" :class="{ disabled: restoring }">
            {{ restoring ? $t("settings.restoring") : $t("settings.restoreFromABackup") }}
            <input type="file" accept=".db,application/vnd.sqlite3" hidden :disabled="restoring" @change="restore" />
          </label>
        </div>
        <div class="muted small">{{ $t("settings.restoringMergesTheBackupInto") }}</div>
        <label class="field">
          {{ $t("settings.dailyBackupsToKeep0") }}
          <input v-model.number="s.autoBackupKeep" type="number" min="0" max="365" style="width: 90px" />
        </label>
        <div v-if="backups?.dir" class="muted small">
          {{ $t("settings.savedIn") }} <code>{{ backups.dir }}</code>
          <template v-if="backups.files.length"> {{ $t("settings.latestMbKept", { date: backups.files[0].date, n: (backups.files[0].size / 1048576).toFixed(1), files: backups.files.length }) }}</template>
          <template v-else> {{ $t("settings.noneYet") }}</template>
        </div>
      </section>

      <section v-if="lan && !remote" class="panel box">
        <h3>{{ $t("settings.phoneAccess") }}</h3>
        <div class="muted small">
          {{ $t("settings.reviewCardsSolvePuzzlesAnd") }}
        </div>
        <label class="check">
          <input type="checkbox" :checked="lan.enabled" @change="setLan({ enabled: ($event.target as HTMLInputElement).checked })" />
          {{ $t("settings.allowPhonesOnThisNetwork") }}
        </label>
        <div v-if="lan.error" class="warn">{{ lan.error }}</div>
        <div v-if="lan.running" class="lan">
          <!-- Server-made SVG from the qrcode package. -->
          <div v-if="lan.qrSvg" class="qr" role="img" :aria-label="$t('settings.qrCodeForThePhone')" v-html="lan.qrSvg"></div>
          <div>
            <div v-for="u in lan.urls" :key="u" class="small"><code>{{ u }}</code></div>
            <div v-if="!lan.urls.length" class="muted small">{{ $t("settings.thisComputerIsntOnA") }}</div>
            <div class="row" style="margin-top: 8px">
              <button type="button" class="btn small" @click="rotateLan">{{ $t("settings.newLink") }}</button>
              <span class="muted small">{{ $t("settings.makesTheOldLinkAnd") }}</span>
            </div>
          </div>
        </div>
        <label class="field">
          {{ $t("settings.port") }}
          <input :value="lan.port" type="number" min="1024" max="65535" style="width: 8em" @change="setLan({ port: Number(($event.target as HTMLInputElement).value) })" />
        </label>
      </section>

      <div class="save-row">
        <button type="submit" class="btn primary">{{ $t("settings.saveSettings") }}</button>
        <span class="muted small">{{ $t("settings.savingReGradesAnalysedGames") }}</span>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { api, live, Settings, toast } from "../api";
import Icon from "../components/Icon.vue";
import LangPicker from "../components/LangPicker.vue";
import PageHead from "../components/PageHead.vue";
import PathField from "../components/PathField.vue";
import { askCanPick, canPick, pick } from "../pick";
import { theme } from "../theme";
import { htmlLang, t, term } from "../lang";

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
  toast(t("settings.settingsSaved"));
  void loadTagger();
}
const folders = ref("");
async function addFolders() {
  const lines = folders.value.split("\n").map((x) => x.trim()).filter(Boolean);
  const chosen = await pick("watch", lines.at(-1));
  if (chosen.length) folders.value = [...new Set([...lines, ...chosen])].join("\n");
}
const scanning = ref(false);
const scanResult = ref("");
async function scan() {
  scanning.value = true;
  scanResult.value = "";
  try {
    await save();
    const r = await api.post<{ scanned: number; added: number[]; duplicates: number; errors: unknown[]; missing: string[] }>("/api/watch/scan", {});
    scanResult.value =
      t("settings.newAlreadyHere", { added: r.added.length, duplicates: r.duplicates }) +
      (r.errors.length ? t("settings.unreadable", { errors: r.errors.length }) : "") +
      (r.missing.length ? t("settings.notFound", { missing: r.missing.join(", ") }) : "");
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
    syncResult.value = t("settings.newAlreadyHere", { added: r.added.length, duplicates: r.duplicates }) + (r.errors.length ? t("settings.failed", { errors: r.errors.length }) : "");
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
    if (!r.ok) return toast(j.error ?? t("settings.couldNotRestoreThatFile"), 6000);
    toast(t("settings.restoredGamesNewCardsWith", { games: j.games, added: j.added, cards: j.cards, reviews: j.reviews, pages: j.pages }), 6000);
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
if (!remote) void askCanPick();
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
