<template>
  <div class="page">
    <PageHead :title="$t('common.recordAGame')" jp="対局を記録">
      <template #sub>{{ $t("recordGame.playBothSidesMovesOn") }}</template>

    </PageHead>
    <div class="layout">
      <div>
        <ShogiBoard
          :sfen="current.sfen"
          :last-move="lastMove"
          allow-move
          :flip="flip"
          :black-name="meta.black || '先手'"
          :white-name="meta.white || '後手'"
          :max-height="640"
          @move="play"
        />
        <div class="row" style="margin-top: 10px">
          <button type="button" class="btn" :disabled="!moves.length" @click="undo"><Icon name="undo" />{{ $t("common.undo") }}</button>
          <button type="button" class="btn" @click="flip = !flip">{{ $t("common.flip") }}</button>
          <span class="muted small">{{ moves.length }}手 · {{ sideToMove }}番</span>
        </div>
      </div>

      <div class="side">
        <section class="panel box">
          <div class="grid2">
            <label class="field">☗ 先手 <input v-model="meta.black" :placeholder="$t('recordGame.name')" /></label>
            <label class="field">☖ 後手 <input v-model="meta.white" :placeholder="$t('recordGame.name')" /></label>
            <label class="field">{{ $t("common.date") }} <input v-model="meta.date" type="date" /></label>
            <label class="field">{{ $t("recordGame.event") }} <input v-model="meta.event" :placeholder="$t('recordGame.eG')" /></label>
          </div>
          <label class="field">
            {{ $t("common.result") }}
            <select v-model="meta.end">
              <option value="resign">{{ $t("recordGame.resigned", { sideToMove }) }}</option>
              <option value="timeout">{{ $t("recordGame.lostOnTime", { sideToMove }) }}</option>
              <option value="repetitionDraw">{{ $t("recordGame.draw") }}</option>
              <option value="enteringOfKing">{{ $t("recordGame.declaredWin", { sideToMove }) }}</option>
              <option value="interrupt">{{ $t("recordGame.unfinished") }}</option>
            </select>
          </label>
          <label class="field">{{ $t("common.notes") }} <textarea v-model="meta.notes" rows="2" :placeholder="$t('recordGame.anythingToRememberAboutThis')"></textarea></label>
          <div class="row">
            <button type="button" class="btn primary" :disabled="!moves.length || saving" @click="save">{{ $t("recordGame.saveToLibrary") }}</button>
            <button type="button" class="btn danger" :disabled="!moves.length" @click="reset">{{ $t("recordGame.clear") }}</button>
          </div>
        </section>

        <section class="panel box moves">
          <div class="cap">{{ $t("common.moves") }}</div>
          <ol v-if="moves.length">
            <li v-for="(m, i) in texts" :key="i"><span class="muted">{{ i + 1 }}</span> {{ m }}</li>
          </ol>
          <div v-else class="muted small">{{ $t("recordGame.dragOrClickPiecesTo") }}</div>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// Over-the-board games: play the moves in, then save as KIF through the normal import.
import { computed, reactive, ref, watch } from "vue";
import { Color, InitialPositionSFEN, Position, Record, RecordMetadataKey, SpecialMoveType, exportKIF, formatMove } from "tsshogi";
import PageHead from "../components/PageHead.vue";
import { api, live, toast } from "../api";
import { go } from "../router";
import ShogiBoard from "../components/ShogiBoard.vue";
import { t } from "../lang";
import Icon from "../components/Icon.vue";

const DRAFT_KEY = "kifu-study.record-draft";
type Draft = { moves: string[]; meta: typeof meta };

// Local date, not UTC: a game played in Japan before 9am is still today's.
const now = new Date();
const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
const meta = reactive({ black: "", white: "", date: today, event: "", end: "resign", notes: "" });
const moves = ref<string[]>([]);
const flip = ref(false);
const saving = ref(false);

// An unsaved game survives a reload or an accidental tab switch.
try {
  const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null") as Draft | null;
  if (d) {
    moves.value = d.moves;
    Object.assign(meta, d.meta);
  }
} catch {
  /* storage unavailable */
}
watch(
  [moves, meta],
  () => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ moves: moves.value, meta }));
    } catch {
      /* storage unavailable */
    }
  },
  { deep: true },
);

const line = computed(() => {
  const pos = Position.newBySFEN(InitialPositionSFEN.STANDARD)!;
  const steps: { sfen: string; prevSfen: string; usi: string; text: string }[] = [];
  for (const usi of moves.value) {
    const m = pos.createMoveByUSI(usi);
    if (!m || !pos.isValidMove(m)) break;
    const prevSfen = pos.sfen;
    const text = formatMove(pos, m);
    pos.doMove(m);
    steps.push({ sfen: pos.sfen, prevSfen, usi, text });
  }
  return { pos, steps };
});
const current = computed(() => ({ sfen: line.value.pos.sfen }));
const lastMove = computed(() => {
  const s = line.value.steps.at(-1);
  return s ? { prevSfen: s.prevSfen, usi: s.usi } : null;
});
const texts = computed(() => line.value.steps.map((s) => s.text));
const sideToMove = computed(() => (line.value.pos.color === Color.BLACK ? "☗" : "☖"));

function play(usi: string) {
  moves.value = [...moves.value, usi];
}
function undo() {
  moves.value = moves.value.slice(0, -1);
}
function reset() {
  if (!confirm(t("recordGame.clearThisGame"))) return;
  moves.value = [];
  Object.assign(meta, { black: "", white: "", date: today, event: "", end: "resign", notes: "" });
}

async function save() {
  const rec = Record.newByUSI("position startpos moves " + moves.value.join(" "));
  if (rec instanceof Error) return toast(rec.message);
  const m = rec.metadata;
  if (meta.black) m.setStandardMetadata(RecordMetadataKey.BLACK_NAME, meta.black);
  if (meta.white) m.setStandardMetadata(RecordMetadataKey.WHITE_NAME, meta.white);
  if (meta.date) m.setStandardMetadata(RecordMetadataKey.START_DATETIME, meta.date.replaceAll("-", "/"));
  m.setStandardMetadata(RecordMetadataKey.TOURNAMENT, meta.event || "対面対局");
  rec.goto(Number.MAX_SAFE_INTEGER);
  rec.append(meta.end as SpecialMoveType);
  saving.value = true;
  try {
    const r = await api.post<{ results: { status: string; id?: number; error?: string }[] }>("/api/import", { text: exportKIF(rec) });
    const res = r.results[0];
    if (res.status === "error") return toast(res.error ?? t("recordGame.couldNotSave"));
    if (meta.notes && res.id) await api.patch(`/api/games/${res.id}`, { notes: meta.notes });
    live.libraryVersion++;
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* storage unavailable */
    }
    moves.value = [];
    toast(res.status === "duplicate" ? t("recordGame.thatGameIsAlreadyIn") : t("recordGame.gameSaved"));
    if (res.id) go(`game/${res.id}`);
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(300px, 1fr);
  gap: 36px;
  align-items: start;
}
@media (max-width: 1000px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
.side {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.box {
  padding: 12px 0 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.grid2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.row {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
}
.moves ol {
  margin: 0;
  padding: 0;
  list-style: none;
  columns: 3 120px;
  font-size: 15px;
}
.moves li {
  padding: 2px 0;
}
</style>
