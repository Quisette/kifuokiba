<template>
  <section
    class="import"
    :class="{ 'drop-active': dragging }"
    @dragover.prevent="dragging = true"
    @dragleave.prevent="dragging = false"
    @drop.prevent="onDrop"
  >
    <div class="drop">
      <div class="words">
        <h2>{{ $t("common.addGames") }}</h2>
        <div class="muted">{{ $t("importPanel.dropKifuFilesHereOr") }}</div>
      </div>
      <div class="row">
        <label class="btn primary">
          {{ $t("importPanel.chooseFiles") }}
          <input type="file" multiple accept=".kif,.kifu,.ki2,.ki2u,.csa,.jkf,.sfen,.txt" class="sr-only" @change="onPick" />
        </label>
        <button type="button" class="btn" @click="showPaste = !showPaste">{{ $t("importPanel.pasteText") }}</button>
        <button v-if="lishogiUser" type="button" class="btn" :disabled="busy" @click="syncLishogi" :title="$t('importPanel.fetchNewGamesFor', { lishogiUser })">
          {{ $t("importPanel.fetchFromLishogi") }}
        </button>
      </div>
    </div>
    <div v-if="showPaste" class="paste">
      <label for="paste-box" class="cap">{{ $t("importPanel.pasteKifuKifKi2Csa") }}</label>
      <textarea id="paste-box" v-model="pasteText" rows="6" placeholder="手合割：平手&#10;１ ７六歩(77)&#10;…"></textarea>
      <div class="row">
        <button type="button" class="btn primary" :disabled="!pasteText.trim() || busy" @click="importPaste">{{ $t("importPanel.importPastedText") }}</button>
        <button type="button" class="btn" @click="readClipboard">{{ $t("importPanel.fromClipboard") }}</button>
      </div>
    </div>
    <div v-if="busy" class="muted">{{ $t("common.importing") }}</div>
    <div v-if="results.length" class="results">
      <div class="cap">{{ $t("importPanel.thisImportNewDuplicateError", { added, dups, errors }) }}</div>
      <table class="grid">
        <tbody>
          <tr v-for="(r, i) in results" :key="i">
            <td>{{ r.name }}</td>
            <td>
              <span v-if="r.status === 'added'" class="tag" style="border-color: var(--good); color: var(--good)">{{ $t("importPanel.new") }}</span>
              <span v-else-if="r.status === 'duplicate'" class="tag">{{ $t("importPanel.duplicateMerged") }}</span>
              <span v-else class="tag" style="border-color: var(--bad); color: var(--bad)">{{ r.error }}</span>
            </td>
            <td>
              <a v-if="r.id" :href="`#/game/${r.id}`">{{ $t("importPanel.open") }}</a>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { api, fileToBase64, live, Settings, toast } from "../api";
import { t } from "../lang";

type Result = { status: "added" | "duplicate" | "error"; name: string; id?: number; error?: string };
const emit = defineEmits<{ imported: [results: Result[]] }>();

const dragging = ref(false);
const busy = ref(false);
const showPaste = ref(false);
const pasteText = ref("");
const results = ref<Result[]>([]);
const added = computed(() => results.value.filter((r) => r.status === "added").length);
const dups = computed(() => results.value.filter((r) => r.status === "duplicate").length);
const errors = computed(() => results.value.filter((r) => r.status === "error").length);

const lishogiUser = ref("");
onMounted(async () => {
  lishogiUser.value = (await api.get<Settings>("/api/settings")).accounts?.lishogi ?? "";
});
async function syncLishogi() {
  busy.value = true;
  try {
    const r = await api.post<{ fetched: number; added: number[]; duplicates: number; skipped: number; errors: string[] }>("/api/sync/lishogi", {});
    live.libraryVersion++;
    toast(t("importPanel.lishogiNewAlreadyInThe", { added: r.added.length, duplicates: r.duplicates, skipped: r.skipped ? t("importPanel.skippedVariantsOrAborted", { skipped: r.skipped }) : "" }));
  } catch (e) {
    toast(String(e));
  } finally {
    busy.value = false;
  }
}

async function send(body: unknown) {
  busy.value = true;
  try {
    const r = await api.post<{ results: Result[] }>("/api/import", body);
    results.value = [...r.results, ...results.value];
    live.libraryVersion++;
    emit("imported", r.results);
    const n = r.results.filter((x) => x.status === "added").length;
    toast(t("importPanel.gameImported", { n }, n));
  } catch (e) {
    toast(String(e));
  } finally {
    busy.value = false;
  }
}

async function importFiles(files: FileList | File[]) {
  const list = [...files];
  // Send in batches so a big folder does not make one huge request.
  for (let i = 0; i < list.length; i += 50) {
    const batch = await Promise.all(list.slice(i, i + 50).map(async (f) => ({ name: f.name, data: await fileToBase64(f) })));
    await send({ files: batch });
  }
}

function onDrop(e: DragEvent) {
  dragging.value = false;
  if (e.dataTransfer?.files.length) void importFiles(e.dataTransfer.files);
  else {
    const text = e.dataTransfer?.getData("text/plain");
    if (text) void send({ text });
  }
}
function onPick(e: Event) {
  const input = e.target as HTMLInputElement;
  if (input.files?.length) void importFiles(input.files);
  input.value = "";
}
async function importPaste() {
  await send({ text: pasteText.value });
  pasteText.value = "";
}
async function readClipboard() {
  try {
    pasteText.value = await navigator.clipboard.readText();
  } catch {
    toast(t("importPanel.clipboardIsNotReadableHere"));
  }
}
</script>

<style scoped>
.import {
  padding: 18px 20px;
  background: var(--panel-2);
  border-radius: 6px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.drop {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 24px;
}
.words {
  flex: 1 1 320px;
}
.row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.paste {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.results {
  max-height: 260px;
  overflow: auto;
}
</style>
