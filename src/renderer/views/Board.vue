<template>
  <div class="page">
    <PageHead :title="$t('common.studyBoard')" jp="検討盤">
      <template #sub>{{ $t("board.playBothSidesFromAny") }}</template>
      <span v-if="studyId" class="study-title">
        <span class="muted small" role="status">{{ { saving: $t("common.saving"), saved: $t("board.saved"), error: $t("board.couldntSave"), "": "" }[saveState] }}</span>
        <label class="sr-only" for="study-title">{{ $t("board.studyTitle") }}</label>
        <input id="study-title" v-model="studyTitle" class="serif" />
        <a class="btn primary" :href="`#/drill/${studyId}?side=${drillSide}`" :title="$t('board.practiseTheStudysMovesFor')">{{ $t("board.drillThisStudy") }}</a>
      </span>
      <form v-else class="study-title" @submit.prevent="createStudy">
        <label class="sr-only" for="new-study-title">{{ $t("board.studyTitle") }}</label>
        <input id="new-study-title" v-model="newTitle" :placeholder="$t('board.titleEG4')" />
        <button type="submit" class="btn primary">{{ $t("board.saveStudy") }}</button>
      </form>
      <a v-if="backHref" class="btn" :href="backHref">{{ backHref === "#/joseki" ? $t("board.backToTheOpenings") : $t("common.backToTheGame") }}</a>
    </PageHead>

    <form class="setup" @submit.prevent="loadInput">
      <label class="sr-only" for="board-input">{{ $t("board.positionOrKifu") }}</label>
      <input
        id="board-input"
        v-model="input"
        :placeholder="$t('board.pasteAnSfenAUsi')"
        autocomplete="off"
        spellcheck="false"
      />
      <button type="submit" class="btn" :disabled="!input.trim()">{{ $t("board.setUp") }}</button>
      <button type="button" class="btn" @click="reset">{{ $t("board.initialPosition") }}</button>
    </form>
    <div v-if="inputError" class="error" role="alert">{{ inputError }}</div>

    <div class="layout">
      <section class="board-col">
        <div class="board-wrap">
          <div class="evalbar" role="img" :aria-label="$t('common.evaluationBarSente', { barPct: barPct.toFixed(0) })" :title="`☗ ${barPct.toFixed(0)}%`">
            <span class="w" :style="{ flex: flip ? barPct : 100 - barPct }"></span>
            <span class="b" :style="{ flex: flip ? 100 - barPct : barPct }"></span>
          </div>
          <div style="flex: 1; min-width: 0">
            <ShogiBoard
              :sfen="editing ? editSfen : shown.sfen"
              :last-move="editing ? null : lastMove"
              :arrows="editing ? [] : arrows"
              :arrow-sfen="threat && !editing ? threat.sfen : undefined"
              :flip="flip"
              :allow-move="!editing"
              :allow-edit="editing"
              :max-height="560"
              @move="play"
              @edit="applyEdit"
            />
          </div>
        </div>
        <div v-if="editing" class="nav">
          <button type="button" class="btn" @click="flip = !flip">{{ $t("common.flip") }}</button>
          <span class="here muted">{{ $t("board.editingThePosition") }}</span>
        </div>
        <div v-else class="nav">
          <button type="button" class="btn" :aria-label="$t('board.startPosition')" @click="cursor = 0"><Icon name="first_page" /></button>
          <button type="button" class="btn" :aria-label="$t('common.previousMove')" @click="step(-1)"><Icon name="chevron_left" /></button>
          <button type="button" class="btn" :aria-label="$t('common.nextMove')" @click="step(1)"><Icon name="chevron_right" /></button>
          <button type="button" class="btn" :aria-label="$t('common.lastMove')" @click="cursor = line.length - 1"><Icon name="last_page" /></button>
          <button type="button" class="btn" @click="flip = !flip">{{ $t("common.flip") }}</button>
          <span class="here serif">{{ cursor ? `${nth(shown.ply)} ${shown.text}` : $t("common.start") }}</span>
        </div>
      </section>

      <section class="panel moves-col">
        <ol class="moves" :aria-label="$t('common.moves2')">
          <li v-for="(p, i) in line" :key="i" :class="{ on: i === cursor, side: p.index > 0 }" :data-index="i" @click="cursor = i">
            <span class="n">{{ i ? p.ply : "" }}</span>
            <span class="m serif">{{ i ? p.text : "開始局面" }}</span>
            <span v-if="p.node.comment" class="cm" :title="$t('board.hasAComment')"><Icon name="edit_note" /></span>
            <button
              v-for="a in p.alts"
              :key="a.index"
              type="button"
              class="alt-mark"
              :title="$t('common.switchToTheVariation', { a: a.text })"
              @click.stop="switchTo(i, a.index)"
            >
              {{ $t("common.branch", { move: a.text }) }}
            </button>
            <span class="ev">{{ i && evalOf(p.sfen) ? evalText(evalOf(p.sfen)!.score ?? null, evalOf(p.sfen)!.mate ?? null) : "" }}</span>
          </li>
        </ol>
        <div v-if="!editing" class="row pad">
          <button type="button" class="btn small" :disabled="onMainLine" :title="$t('board.makeTheLineUpTo')" @click="makeMain">{{ $t("board.makeMainLine") }}</button>
          <button type="button" class="btn small" :disabled="cursor === 0" :title="$t('board.deleteThisMoveAndEverything')" @click="deleteVariation">{{ $t("board.deleteVariation") }}</button>
          <button type="button" class="btn small" :disabled="cursor >= line.length - 1" :title="$t('board.deleteTheMovesAfterThis')" @click="cutHere">{{ $t("board.deleteAfterHere") }}</button>
        </div>
        <div v-if="!editing" class="comment">
          <label class="cap" for="board-comment">{{ $t("board.commentOn", { cursor: cursor ? `${shown.ply}手目 ${shown.text}` : $t("board.theStart") }) }}</label>
          <textarea id="board-comment" v-model="comment" rows="3" :placeholder="$t('board.whyThisMoveWhatTo')"></textarea>
        </div>
      </section>

      <section v-if="editing" class="side-col">
        <div class="panel box edit">
          <div class="cap">{{ $t("board.editThePosition") }}</div>
          <p class="muted small">
            {{ $t("board.dragPiecesBetweenTheBoard") }}
          </p>
          <label class="field">
            {{ $t("board.startFrom") }}
            <select v-model="template" @change="applyTemplate">
              <option value="">{{ $t("board.keepTheCurrentPosition") }}</option>
              <option v-for="t in TEMPLATES" :key="t.sfen" :value="t.sfen">{{ t.label }}</option>
            </select>
          </label>
          <div class="field">
            <span>{{ $t("board.toMove") }}</span>
            <div class="row" role="group" :aria-label="$t('board.sideToMove')">
              <button type="button" class="chip" :class="{ on: editColor === 'black' }" :aria-pressed="editColor === 'black'" @click="setColor('black')">☗ 先手</button>
              <button type="button" class="chip" :class="{ on: editColor === 'white' }" :aria-pressed="editColor === 'white'" @click="setColor('white')">☖ 後手</button>
            </div>
          </div>
          <ul v-if="problems.length" class="problems" role="alert">
            <li v-for="p in problems" :key="p">{{ p }}</li>
          </ul>
          <div class="row">
            <button type="button" class="btn primary" :disabled="problems.length > 0" @click="finishEdit">{{ $t("board.done") }}</button>
            <button type="button" class="btn" @click="editing = false">{{ $t("common.cancel") }}</button>
          </div>
          <div class="muted small">{{ $t("board.doneStartsANewStudy") }}</div>
        </div>
      </section>

      <section v-else class="side-col">
        <div class="panel box">
          <div class="cap">{{ $t("common.engine") }}</div>
          <template v-if="!engineSet">
            <div class="muted">{{ $t("board.setAUsiEngineIn") }} <a href="#/settings">{{ $t("common.settings") }}</a> {{ $t("board.toSeeEvaluations") }}</div>
          </template>
          <template v-else>
            <div v-if="current" class="big">
              <span class="serif">{{ moverWin }}%</span>
              <span class="muted">{{ $t("board.toMove2", { evalText: evalText(topScore ?? null, topMate ?? null), sideToMove: sideToMove === "black" ? "☗" : "☖" }) }}</span>
            </div>
            <div v-else class="muted">{{ running ? $t("board.thinking") : $t("board.noEvaluationYet") }}</div>
            <div class="depth muted">
              <template v-if="current?.lines[0]?.depth">{{ $t("board.depthS", { depth: current.lines[0].depth, n: (current.elapsedMs / 1000).toFixed(1) }) }}</template>
              <span v-if="running" class="pulse" aria-hidden="true"></span>
              <button v-if="running" type="button" class="btn small" @click="stopSearch">{{ $t("common.stop") }}</button>
              <button v-else-if="current && !current.done" type="button" class="btn small" @click="restart">{{ $t("board.thinkAgain") }}</button>
            </div>
            <div v-if="current?.lines.length" class="lines">
              <button
                v-for="l in current.lines"
                :key="l.multipv"
                type="button"
                class="lrow"
                :title="$t('board.play', { split: l.text.split(' ')[0] })"
                @click="l.pv[0] && play(l.pv[0])"
              >
                <span class="lev">{{ evalText(l.score ?? null, l.mate ?? null) }}</span>
                <span class="serif">{{ l.text }}</span>
              </button>
            </div>
            <ThreatCheck :sfen="shown.sfen" @arrow="(a) => (threat = a)" />
            <label class="field">
              {{ $t("board.thinkForUpTo") }}
              <select v-model.number="maxMs">
                <option :value="3000">{{ $t("common.seconds", { n: 3 }) }}</option>
                <option :value="10000">{{ $t("common.seconds", { n: 10 }) }}</option>
                <option :value="30000">{{ $t("common.seconds", { n: 30 }) }}</option>
                <option :value="300000">{{ $t("board.n5Min") }}</option>
              </select>
            </label>
            <div v-if="engineError" class="error">{{ engineError }}</div>
          </template>
        </div>

        <div class="panel box">
          <div class="cap">{{ $t("board.thisPosition") }}</div>
          <div class="row">
            <button type="button" class="btn" :disabled="line.length < 2 || saving" @click="saveAsGame">{{ $t("board.saveAsGame") }}</button>
            <button
              v-if="gameId"
              type="button"
              class="btn"
              :disabled="!(hasAlts || anyComments) || saving"
              :title="$t('board.addThisBoardsVariationsAnd')"
              @click="saveIntoGame"
            >
              {{ $t("board.saveIntoTheGame") }}
            </button>
            <button type="button" class="btn" @click="notebookOpen = true">{{ $t("common.addToNotebook") }}</button>
            <a class="btn" :href="practiceHref" :title="$t('common.playThisPositionOutAgainst')">{{ $t("common.playItOut") }}</a>
            <a class="btn" :href="diagramHref" download>{{ $t("board.diagramSvg") }}</a>
            <button type="button" class="btn" @click="copyPosition">{{ $t("board.copyPosition") }}</button>
            <button type="button" class="btn" @click="startEdit">{{ $t("board.editPosition") }}</button>
          </div>
          <code class="sfen">{{ usiString }}</code>
        </div>
      </section>
    </div>

    <section v-if="studies.length" class="panel studies">
      <div class="cap">{{ $t("board.savedStudies") }}</div>
      <ul>
        <li v-for="st in studies" :key="st.id" :class="{ on: st.id === studyId }">
          <a :href="`#/board/${st.id}`" class="serif">{{ st.title }}</a>
          <span class="muted small">{{ $t("board.move", { moves: st.moves, toLocaleDateString: new Date(st.updated_at).toLocaleDateString(htmlLang) }, st.moves) }}</span>
          <a class="btn small" :href="`#/drill/${st.id}?side=${st.start_sfen.split(' ')[1] === 'w' ? 'white' : 'black'}`">{{ $t("common.drill") }}</a>
          <button type="button" class="btn small" :aria-label="$t('board.deleteTheStudy', { title: st.title })" @click="deleteStudy(st)">{{ $t("common.delete") }}</button>
        </li>
      </ul>
    </section>

    <AddToNotebook v-if="notebookOpen" :snippet="notebookSnippet" default-title="Study board" @close="notebookOpen = false" />
  </div>
</template>

<script setup lang="ts">
// A free board for studying any position: not tied to a saved game. The line
// (start position + moves + cursor) lives in the URL so it can be linked.
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { Color, InitialPositionSFEN, Position, PositionChange, Record as KRecord, RecordFormatType, detectRecordFormat, exportKIF, formatMove, importCSA, importJKFString, importKI2, importKIF } from "tsshogi";
import { api, evalText, live, toast, winRate } from "../api";
import { route } from "../router";
import PageHead from "../components/PageHead.vue";
import ShogiBoard from "../components/ShogiBoard.vue";
import AddToNotebook from "../components/AddToNotebook.vue";
import ThreatCheck from "../components/ThreatCheck.vue";
import { liveSearch, LiveResult } from "../live";
import { setupProblems } from "../../core/setup";
import { MoveTree, addComments, emptyTree, formatTree, hasComments, hasVariations, parseTree, pruneIllegal, recordToTree, selectedLine, treeToRecord } from "../../core/movetree";
import { findJoseki, josekiNotes, josekiTree } from "../../core/joseki/index";
import { htmlLang, nth, t } from "../lang";
import Icon from "../components/Icon.vue";

type Alt = { index: number; text: string };
type Step = { sfen: string; usi: string; text: string; ply: number; prevSfen: string; node: MoveTree; index: number; alts: Alt[] };

const STANDARD = InitialPositionSFEN.STANDARD;

function treeFromQuery(text: string, sfen: string): MoveTree {
  try {
    return pruneIllegal(parseTree(text), sfen);
  } catch {
    return emptyTree();
  }
}
const start = ref(Position.newBySFEN(route.query.get("sfen") ?? "")?.sfen ?? STANDARD);
const tree = ref<MoveTree>(treeFromQuery(route.query.get("moves") ?? "", start.value));
// Child index chosen at each depth; past its end the line follows main moves.
const path = ref<number[]>((route.query.get("path") ?? "").split(".").filter(Boolean).map(Number));
const cursor = ref(0);
const flip = ref(route.query.get("flip") === "1");
const backHref = route.query.get("back") ? "#/" + route.query.get("back") : "";
// The game this board was opened from, which its variations can be saved into.
/** The opening line shown, and which of its later positions: "yagura-kani.0". */
const opening = route.query.get("joseki") ?? "";
const gameId = ref(Number(route.query.get("game")) || 0);
// A saved study (#/board/<id>) saves itself as it changes; other boards live in the URL only.
const studyId = ref(Number(route.params[0]) || 0);
const studyTitle = ref("");
const saveState = ref<"" | "saving" | "saved" | "error">("");

const line = computed<Step[]>(() => {
  const nodes = selectedLine(tree.value, path.value);
  const pos = Position.newBySFEN(start.value)!;
  const firstPly = Number(start.value.split(" ")[3] ?? 1) - 1;
  const out: Step[] = [{ sfen: pos.sfen, usi: "", text: "", ply: firstPly, prevSfen: "", node: tree.value, index: 0, alts: [] }];
  for (let d = 1; d < nodes.length; d++) {
    const { node, index } = nodes[d];
    const parent = nodes[d - 1].node;
    const prevSfen = pos.sfen;
    const alts = parent.children.flatMap((c, i) => {
      if (i === index) return [];
      const m = pos.createMoveByUSI(c.usi);
      return m ? [{ index: i, text: formatMove(pos, m) }] : [];
    });
    const m = pos.createMoveByUSI(node.usi)!;
    const text = formatMove(pos, m);
    pos.doMove(m);
    out.push({ sfen: pos.sfen, usi: node.usi, text, ply: out[d - 1].ply + 1, prevSfen, node, index, alts });
  }
  return out;
});
const moves = computed(() => line.value.slice(1).map((s) => s.usi));
cursor.value = Math.min(Math.max(Number(route.query.get("ply") ?? line.value.length - 1) || 0, 0), line.value.length - 1);

const shown = computed(() => line.value[cursor.value]);
const lastMove = computed(() => (cursor.value ? { prevSfen: shown.value.prevSfen, usi: shown.value.usi } : null));
const sideToMove = computed(() => (shown.value.sfen.split(" ")[1] === "w" ? "white" : "black"));
const pathTo = (depth: number) => line.value.slice(1, depth + 1).map((s) => s.index);

function play(usi: string) {
  // A move that isn't the next one becomes a variation; the old line stays.
  const node = shown.value.node;
  let i = node.children.findIndex((c) => c.usi === usi);
  if (i < 0) i = node.children.push({ usi, children: [] }) - 1;
  path.value = [...pathTo(cursor.value), i];
  cursor.value++;
}
function switchTo(depth: number, index: number) {
  path.value = [...pathTo(depth - 1), index];
  cursor.value = depth;
}
function step(d: number) {
  cursor.value = Math.min(Math.max(cursor.value + d, 0), line.value.length - 1);
}
function cutHere() {
  shown.value.node.children = [];
}
// The current line becomes the main line at every branch point on the way here.
function makeMain() {
  for (let d = 1; d <= cursor.value; d++) {
    const parent = line.value[d - 1].node;
    const i = line.value[d].index;
    if (i) parent.children.unshift(...parent.children.splice(i, 1));
  }
  path.value = [];
}
function deleteVariation() {
  const d = cursor.value;
  if (!d) return;
  line.value[d - 1].node.children.splice(line.value[d].index, 1);
  path.value = pathTo(d - 1);
  cursor.value = d - 1;
}
const onMainLine = computed(() => line.value.slice(1, cursor.value + 1).every((s) => s.index === 0));
const hasAlts = computed(() => hasVariations(tree.value));
// Starting over leaves a saved study as it was and begins a new, unsaved board.
function detach() {
  studyId.value = 0;
  studyTitle.value = "";
  saveState.value = "";
}
function reset() {
  detach();
  start.value = STANDARD;
  tree.value = emptyTree();
  path.value = [];
  cursor.value = 0;
  gameId.value = 0;
  input.value = "";
  inputError.value = "";
}

// ---- editing a position by hand
const TEMPLATES = [
  { label: t("board.even"), sfen: STANDARD },
  { label: t("board.tsumeOneKing"), sfen: InitialPositionSFEN.TSUME_SHOGI },
  { label: t("board.tsumeBothKings"), sfen: InitialPositionSFEN.TSUME_SHOGI_2KINGS },
  { label: t("board.lanceHandicap"), sfen: InitialPositionSFEN.HANDICAP_LANCE },
  { label: t("board.bishopHandicap"), sfen: InitialPositionSFEN.HANDICAP_BISHOP },
  { label: t("board.rookHandicap"), sfen: InitialPositionSFEN.HANDICAP_ROOK },
  { label: t("board.twoPieces"), sfen: InitialPositionSFEN.HANDICAP_2PIECES },
  { label: t("board.fourPieces"), sfen: InitialPositionSFEN.HANDICAP_4PIECES },
  { label: t("board.sixPieces"), sfen: InitialPositionSFEN.HANDICAP_6PIECES },
];
const editing = ref(false);
const editSfen = ref("");
const template = ref("");
const editColor = computed(() => (editSfen.value.split(" ")[1] === "w" ? "white" : "black"));
const problems = computed(() => (editing.value ? setupProblems(editSfen.value) : []));
// Move numbers restart at 1 for a position set up by hand.
const withMoveOne = (sfen: string) => sfen.split(" ").slice(0, 3).join(" ") + " 1";
function startEdit() {
  cancel();
  editSfen.value = withMoveOne(shown.value.sfen);
  template.value = "";
  editing.value = true;
}
function applyEdit(changes: PositionChange[]) {
  const pos = Position.newBySFEN(editSfen.value);
  if (!pos) return;
  for (const c of changes) pos.edit(c);
  editSfen.value = pos.sfen;
}
function applyTemplate() {
  if (template.value) editSfen.value = template.value;
}
function setColor(c: "black" | "white") {
  const pos = Position.newBySFEN(editSfen.value);
  if (!pos) return;
  pos.setColor(c === "black" ? Color.BLACK : Color.WHITE);
  editSfen.value = pos.sfen;
}
function finishEdit() {
  if (problems.value.length) return;
  detach();
  start.value = withMoveOne(editSfen.value);
  tree.value = emptyTree();
  path.value = [];
  cursor.value = 0;
  gameId.value = 0;
  editing.value = false;
}

// ---- setting up from pasted text
const input = ref("");
const inputError = ref("");
function parseInput(text: string): KRecord | Error {
  let src = text.replace(/^﻿/, "").trim();
  if (/^[1-9lnsgkrbpLNSGKRBP+/]+\s+[bw]\s/.test(src)) src = "sfen " + src;
  if (/^(sfen|startpos)\b/.test(src)) src = "position " + src;
  switch (detectRecordFormat(src)) {
    case RecordFormatType.KIF:
      return importKIF(src);
    case RecordFormatType.KI2:
      return importKI2(src);
    case RecordFormatType.CSA:
      return importCSA(src);
    case RecordFormatType.JKF:
      return importJKFString(src);
    case RecordFormatType.USEN:
      return KRecord.newByUSEN(src);
    case RecordFormatType.USI:
    case RecordFormatType.SFEN:
      return KRecord.newByUSI(src);
  }
  return new Error(t("board.notAPositionOrKifu"));
}
function loadInput() {
  const rec = parseInput(input.value);
  if (rec instanceof Error) {
    inputError.value = rec.message;
    return;
  }
  inputError.value = "";
  detach();
  start.value = rec.initialPosition.sfen;
  tree.value = recordToTree(rec);
  path.value = [];
  gameId.value = 0;
  cursor.value = line.value.length - 1;
  input.value = "";
}

// ---- URL: replaceState keeps it linkable without a hashchange (which scrolls to the top)
const usiString = computed(() => {
  const base = start.value === STANDARD ? "position startpos" : `position sfen ${start.value}`;
  return moves.value.length ? `${base} moves ${moves.value.join(" ")}` : base;
});
watch([start, tree, path, cursor, flip, gameId, studyId], () => {
  if (loadingStudy) return;
  const q = new URLSearchParams();
  // A saved study's moves are on the server; its URL only says where on the board you are.
  if (!studyId.value) {
    if (start.value !== STANDARD) q.set("sfen", start.value);
    if (tree.value.children.length) q.set("moves", formatTree(tree.value));
    if (gameId.value) q.set("game", String(gameId.value));
    if (opening) q.set("joseki", opening);
  }
  if (path.value.some((i) => i)) q.set("path", path.value.join("."));
  if (cursor.value !== moves.value.length) q.set("ply", String(cursor.value));
  if (flip.value) q.set("flip", "1");
  if (backHref) q.set("back", backHref.slice(2));
  const s = q.toString();
  history.replaceState(null, "", "#/board" + (studyId.value ? `/${studyId.value}` : "") + (s ? "?" + s : ""));
}, { deep: true });

// ---- saved studies
let loadingStudy = false;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let savePending = false;
const studyBody = () => ({ title: studyTitle.value, start_sfen: start.value, tree: tree.value, game_id: gameId.value || null });
async function saveStudy() {
  clearTimeout(saveTimer);
  if (!studyId.value || !savePending) return;
  savePending = false;
  try {
    await api.put(`/api/studies/${studyId.value}`, studyBody());
    saveState.value = savePending ? "saving" : "saved";
  } catch {
    saveState.value = "error";
  }
}
watch([start, tree, studyTitle, gameId], () => {
  if (!studyId.value || loadingStudy) return;
  savePending = true;
  saveState.value = "saving";
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveStudy, 800);
}, { deep: true });
const newTitle = ref("");
async function createStudy() {
  try {
    const st = await api.post<{ id: number; title: string }>("/api/studies", { ...studyBody(), title: newTitle.value });
    loadingStudy = true;
    studyId.value = st.id;
    studyTitle.value = st.title;
    newTitle.value = "";
    saveState.value = "saved";
    loadingStudy = false;
    toast(t("board.savedTheStudyChangesNow", { title: st.title }));
    void loadStudies();
  } catch (e) {
    toast(String(e instanceof Error ? e.message : e));
  }
}
async function loadStudy(id: number) {
  loadingStudy = true;
  try {
    const st = await api.get<{ title: string; start_sfen: string; tree: MoveTree; game_id: number | null }>(`/api/studies/${id}`);
    start.value = st.start_sfen;
    tree.value = st.tree;
    gameId.value = st.game_id ?? 0;
    studyTitle.value = st.title;
    const ply = route.query.get("ply");
    cursor.value = Math.min(ply !== null ? Number(ply) || 0 : Infinity, line.value.length - 1);
  } catch {
    toast(t("board.thatStudyIsntThereAny"));
    studyId.value = 0;
  } finally {
    await nextTick();
    loadingStudy = false;
  }
}
type StudySummary = { id: number; title: string; start_sfen: string; moves: number; updated_at: number };
const studies = ref<StudySummary[]>([]);
async function loadStudies() {
  studies.value = await api.get<StudySummary[]>("/api/studies").catch(() => []);
}
async function deleteStudy(st: StudySummary) {
  if (!confirm(t("board.deleteTheStudy2", { title: st.title }))) return;
  await api.del(`/api/studies/${st.id}`);
  if (st.id === studyId.value) detach();
  await loadStudies();
}
// An opening line brings the reasons for its moves.
async function bringOpeningNotes() {
  const [id, at] = opening.split(".");
  const j = findJoseki(id);
  if (j) addComments(tree.value, josekiTree(j, await josekiNotes(id), at ? Number(at) : undefined));
}
// A board opened from a game brings the game's comments onto its main line.
async function bringGameComments() {
  const g = await api.get<{ plies: { usi: string; comment: string }[] }>(`/api/games/${gameId.value}`).catch(() => null);
  if (!g) return;
  let node: MoveTree | undefined = tree.value;
  if (g.plies[0]?.comment.trim() && !node.comment) node.comment = g.plies[0].comment.trim();
  for (const p of g.plies.slice(1)) {
    node = node?.children.find((c) => c.usi === p.usi);
    if (!node) break;
    if (p.comment.trim() && !node.comment) node.comment = p.comment.trim();
  }
}

// The current move's comment (the root's is about the start position).
const comment = computed({
  get: () => shown.value.node.comment ?? "",
  set: (v: string) => {
    if (v.trim()) shown.value.node.comment = v;
    else delete shown.value.node.comment;
  },
});
const anyComments = computed(() => hasComments(tree.value));
// Drill the side that moves first in the study unless the board is flipped to the other one.
const drillSide = computed(() => {
  const first = start.value.split(" ")[1] === "w" ? "white" : "black";
  return flip.value ? (first === "black" ? "white" : "black") : first;
});

// ---- engine: one streamed search at a time; finished (or stopped) results are kept per position
const engineSet = ref(true);
const maxMs = ref(10_000);
const cache = ref(new Map<string, LiveResult>());
const partial = ref<{ key: string; result: LiveResult } | null>(null);
const running = ref(false);
const engineError = ref("");
const cacheKey = (sfen: string) => `${maxMs.value}|${sfen.split(" ").slice(0, 3).join(" ")}`;
const evalOf = (sfen: string) => cache.value.get(cacheKey(sfen));
const current = computed<LiveResult | undefined>(() => {
  const key = cacheKey(shown.value.sfen);
  return cache.value.get(key) ?? (partial.value?.key === key ? partial.value.result : undefined);
});
const topScore = computed(() => current.value?.score ?? current.value?.lines[0]?.score);
const topMate = computed(() => current.value?.mate ?? current.value?.lines[0]?.mate);

let stopStream: (() => void) | null = null;
function cancel() {
  stopStream?.();
  stopStream = null;
  running.value = false;
}
function analyse() {
  cancel();
  if (!engineSet.value || editing.value) return;
  const key = cacheKey(shown.value.sfen);
  if (cache.value.has(key)) return;
  engineError.value = "";
  running.value = true;
  // The whole line goes to the engine so it can see repetitions.
  stopStream = liveSearch(
    { sfen: start.value, moves: moves.value.slice(0, cursor.value), multipv: 3, maxMs: maxMs.value },
    {
      update: (r) => {
        partial.value = { key, result: r };
        if (r.done) {
          cache.value.set(key, r);
          running.value = false;
          stopStream = null;
        }
      },
      error: (msg) => {
        engineError.value = msg;
        running.value = false;
        stopStream = null;
      },
    },
  );
}
// Stopping early keeps what the engine found so far, shown with "Think again".
function stopSearch() {
  cancel();
}
function restart() {
  cache.value.delete(cacheKey(shown.value.sfen));
  analyse();
}
let timer: ReturnType<typeof setTimeout> | undefined;
watch([() => shown.value.sfen, maxMs, editing], () => {
  clearTimeout(timer);
  cancel();
  // Wait a moment so stepping quickly through a line doesn't start a search per move.
  timer = setTimeout(analyse, 250);
});

const moverWin = computed(() => {
  const r = current.value ? winRate(topScore.value ?? null, topMate.value ?? null) : null;
  if (r === null) return "–";
  return Math.round(sideToMove.value === "black" ? r : 100 - r);
});
const barPct = computed(() => {
  return (current.value ? winRate(topScore.value ?? null, topMate.value ?? null) : null) ?? 50;
});
// While a threat is shown, its arrow (in the passed position) replaces the engine's lines.
const threat = ref<{ usi: string; sfen: string } | null>(null);
watch(editing, () => (threat.value = null));
const arrows = computed(() =>
  threat.value ? [{ usi: threat.value.usi }] : (current.value?.lines ?? []).filter((l) => l.pv[0]).map((l) => ({ usi: l.pv[0], score: l.scoreCP })),
);

// ---- actions
const notebookOpen = ref(false);
// A saved study embeds whole, with its variations and comments; otherwise the current line.
const notebookSnippet = computed(() => (studyId.value ? `:::shogi-study{id=${studyId.value}}\n:::` : `:::shogi-view{move=${cursor.value}}\n${usiString.value}\n:::`));
const practiceHref = computed(() => `#/practice?sfen=${encodeURIComponent(shown.value.sfen)}&back=${encodeURIComponent(location.hash.slice(2))}`);
const diagramHref = computed(() => `/api/diagram.svg?${new URLSearchParams({ sfen: shown.value.sfen, download: "1", flip: flip.value ? "1" : "0" })}`);

const saving = ref(false);
async function saveAsGame() {
  saving.value = true;
  try {
    // KIF keeps the variations as 変化.
    const text = exportKIF(treeToRecord(start.value, tree.value));
    const r = await api.post<{ results: { status: string; id: number; error?: string }[] }>("/api/import", { text });
    const first = r.results[0];
    if (!first || first.status === "error") throw new Error(first?.error ?? t("board.importFailed"));
    live.libraryVersion++;
    toast(first.status === "added" ? t("board.savedToTheLibrary") : t("board.thisLineIsAlreadyIn"));
    location.hash = `#/game/${first.id}`;
  } catch (e) {
    toast(String(e instanceof Error ? e.message : e));
  } finally {
    saving.value = false;
  }
}
async function saveIntoGame() {
  saving.value = true;
  try {
    const r = await api.post<{ branches: number }>(`/api/games/${gameId.value}/variations`, { tree: tree.value });
    toast(t("board.savedTheGameNowHas", { branches: r.branches }, r.branches));
  } catch (e) {
    toast(String(e instanceof Error ? e.message : e));
  } finally {
    saving.value = false;
  }
}
async function copyPosition() {
  try {
    await navigator.clipboard.writeText(usiString.value);
    toast(t("board.copiedThePosition"));
  } catch {
    toast(t("board.couldntReachTheClipboardSelect"));
  }
}

function onKey(e: KeyboardEvent) {
  const t = e.target as HTMLElement;
  if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || e.ctrlKey || e.metaKey || e.altKey) return;
  if (editing.value && e.key !== "f") return;
  if (e.key === "ArrowRight") step(1);
  else if (e.key === "ArrowLeft") step(-1);
  else if (e.key === "Home") cursor.value = 0;
  else if (e.key === "End") cursor.value = line.value.length - 1;
  else if (e.key === "f") flip.value = !flip.value;
  else return;
  e.preventDefault();
}
onMounted(async () => {
  window.addEventListener("keydown", onKey);
  try {
    const s = await api.get<{ engine: { path: string } }>("/api/settings");
    engineSet.value = !!s.engine.path;
  } catch {
    engineSet.value = false;
  }
  if (studyId.value) await loadStudy(studyId.value);
  else if (gameId.value) await bringGameComments();
  else if (opening) await bringOpeningNotes();
  void loadStudies();
  analyse();
});
onUnmounted(() => {
  void saveStudy();
  window.removeEventListener("keydown", onKey);
  clearTimeout(timer);
  cancel();
});

// Keep the current move in view in a long line.
watch(cursor, (i) => {
  setTimeout(() => document.querySelector(`.moves li[data-index="${i}"]`)?.scrollIntoView({ block: "nearest" }), 0);
});
</script>

<style scoped>
.setup {
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
}
.setup input {
  flex: 1;
  min-width: 0;
}
.error {
  color: var(--bad);
  font-size: 13px;
  margin-bottom: 8px;
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 236px 280px;
  gap: 22px;
  align-items: start;
  margin-top: 16px;
}
@media (max-width: 1100px) {
  .layout {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }
  .board-col {
    grid-column: 1 / -1;
  }
}
@media (max-width: 700px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
  .setup {
    flex-wrap: wrap;
  }
}
.nav {
  display: flex;
  gap: 6px;
  align-items: center;
  flex-wrap: wrap;
  margin-top: 10px;
}
.here {
  margin-left: auto;
  font-size: 18px;
}
.moves-col {
  display: flex;
  flex-direction: column;
}
.moves li.side:not(.on) .m {
  color: var(--info-text);
}
.pad {
  padding: 8px 0 12px;
}
.side-col {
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
.big {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
}
.big .serif {
  font-size: 32px;
}
.edit p {
  margin: 0;
}
.problems {
  margin: 0;
  padding-left: 1.2em;
  color: var(--bad);
  font-size: 13px;
}
.study-title {
  display: flex;
  flex-wrap: wrap;
  min-width: 0;
  align-items: baseline;
  gap: 8px;
}
.study-title input {
  font-size: 18px;
  width: 14em;
  max-width: 100%;
}
.comment {
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.comment textarea {
  width: 100%;
  resize: vertical;
}
.studies {
  margin-top: 32px;
  padding-top: 12px;
}
.studies ul {
  list-style: none;
  margin: 6px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.studies li {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 4px 6px;
  border-radius: 6px;
}
.studies li a.serif {
  flex: 1;
  min-width: 0;
}
.depth {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  min-height: 28px;
}
.pulse {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--accent);
  animation: pulse 1s ease-in-out infinite;
}
@keyframes pulse {
  50% {
    opacity: 0.25;
  }
}
@media (prefers-reduced-motion: reduce) {
  .pulse {
    animation: none;
  }
}
.lines {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.lrow {
  display: flex;
  gap: 10px;
  text-align: left;
  background: none;
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 6px 8px;
  color: inherit;
  font: inherit;
  cursor: pointer;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.lrow:hover {
  border-color: var(--accent);
}
.lev {
  min-width: 4.5em;
  color: var(--muted);
  font-size: 13px;
}
.row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.sfen {
  font-size: 11px;
  word-break: break-all;
  color: var(--muted);
  user-select: all;
}
.studies li.on {
  background: var(--panel-2);
  font-weight: 700;
}
ol.moves {
  max-height: 440px;
}
</style>
