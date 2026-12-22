<template>
  <div v-if="!game" class="page"><div class="empty">{{ error || "Loading…" }}</div></div>
  <div v-else class="page game">
    <header class="title-row">
      <div class="who">
        <h1>
          <span :class="{ me: game.mySide === 'black' }">☗{{ game.black || "先手" }}</span>
          <span class="vs">対</span>
          <span :class="{ me: game.mySide === 'white' }">☖{{ game.white || "後手" }}</span>
        </h1>
        <div class="muted meta">
          <span v-if="game.myResult" class="res" :class="game.myResult">{{ resultChar(game.myResult) }}</span>
          {{ [game.date.slice(0, 10), game.event || game.time_control, game.strategy, `${game.move_count}手`].filter(Boolean).join(" · ") }}
          {{ resultText }}
        </div>
      </div>
      <div class="actions">
        <button type="button" class="btn" :disabled="cursor === 0 || variation.length > 0" title="A review card from the position before this move" @click="makeCard">Make card</button>
        <button type="button" class="btn" @click="notebookOpen = true">Add to notebook</button>
        <a class="btn primary" :href="boardHref" title="Open this line on a free board to try other moves">Study board</a>
        <details class="menu">
          <summary class="btn" aria-label="More actions">More</summary>
          <div class="menu-list float" @click="closeMenu">
            <a :href="`#/practice?sfen=${encodeURIComponent(cur.sfen)}&back=game/${id}`">Play it out against the engine</a>
            <a :href="`#/guess?game=${id}&ply=${cursor}`">Guess the moves</a>
            <a :href="`#/recall?game=${id}`">Replay from memory</a>
            <button type="button" @click="writeReview">Write review note</button>
            <button type="button" @click="analyse">{{ game.analysis_status === "done" ? "Analyse again" : "Analyse" }}</button>
            <hr />
            <a :href="`/api/games/${id}/export?format=kif`" download>Export KIF (with evals)</a>
            <a :href="`/api/games/${id}/export?format=csa`" download>Export CSA</a>
            <a :href="`/api/games/${id}/note?portable=1&download=1`" download title="Markdown with :::shogi-view boards for personal-shogi-note">Export review note (.mdx)</a>
            <a :href="diagramHref" download>Export this position (.svg)</a>
          </div>
        </details>
      </div>
    </header>

    <div class="layout">
      <section class="board-col">
        <div class="board-wrap">
          <div class="evalbar" role="img" :aria-label="`Evaluation bar: sente ${barPct.toFixed(0)}%`" :title="`☗ ${barPct.toFixed(0)}%`">
            <span class="w" :style="{ flex: flip ? barPct : 100 - barPct }"></span>
            <span class="b" :style="{ flex: flip ? 100 - barPct : barPct }"></span>
          </div>
          <div style="flex: 1; min-width: 0">
            <ShogiBoard
              :sfen="shownSfen"
              :last-move="shownLastMove"
              :arrows="arrows"
              :arrow-sfen="threat && !variation.length ? threat.sfen : undefined"
              :flip="flip"
              :allow-move="true"
              :black-name="game.black || '先手'"
              :white-name="game.white || '後手'"
              :max-height="boardMax"
              @move="onBoardMove"
            />
          </div>
        </div>
        <div class="nav">
          <span class="here serif">
            <template v-if="variation.length">変化 {{ variationText }}</template>
            <template v-else>{{ cursor }}手目 {{ cur.text }}</template>
          </span>
          <button type="button" class="btn" aria-label="First move" @click="jump(0)">|◀</button>
          <button type="button" class="btn" aria-label="Previous move" @click="step(-1)">◀</button>
          <button type="button" class="btn" aria-label="Next move" @click="step(1)">▶</button>
          <button type="button" class="btn" aria-label="Last move" @click="jump(game.plies.length - 1)">▶|</button>
          <button type="button" class="btn bad" :disabled="!prevMistake" title="Previous mistake ([)" @click="prevMistake && jump(prevMistake)">◀ 悪手</button>
          <button type="button" class="btn bad" :disabled="!nextMistake" title="Next mistake (])" @click="nextMistake && jump(nextMistake)">悪手 ▶</button>
          <button type="button" class="btn" title="Flip the board (f)" @click="flip = !flip">Flip</button>
        </div>
        <WhyFacts v-if="!variation.length && game.plies[cursor]?.why.length" :facts="game.plies[cursor].why" :title="`Why ${game.plies[cursor].text} was a mistake`" />
        <div v-if="variation.length" class="var">
          <div v-if="activeBranch" class="branch-note">
            <b>変化 from the file</b>: {{ activeBranch.texts.join(" ") }}
            <div v-if="activeBranch.comment" class="muted">{{ activeBranch.comment }}</div>
          </div>
          <div>
            <b>{{ activeBranch ? "Engine on this line" : "Trying your own line" }}</b> from move {{ cursor }}.
            <span v-if="varEval">Engine: {{ evalText(varEval.score ?? null, varEval.mate ?? null) }} · best {{ varEval.bestText }}</span>
            <span v-else-if="varBusy" class="muted">evaluating…</span>
          </div>
          <div class="row">
            <button type="button" class="btn small" @click="variation.pop(); evalVariation()">Undo</button>
            <button type="button" class="btn small" @click="variation = []">Back to game</button>
          </div>
        </div>
        <div class="graph">
          <div class="graph-head">
            <span class="muted small">Winning chances, ☗ above the line. Click to jump.</span>
            <span class="row">
              <button type="button" class="btn small" :class="{ on: mode === 'winrate' }" @click="mode = 'winrate'">Win %</button>
              <button type="button" class="btn small" :class="{ on: mode === 'cp' }" @click="mode = 'cp'">Eval</button>
            </span>
          </div>
          <EvalGraph :plies="game.plies" :current="cursor" :mode="mode" @jump="jump" />
          <div v-if="!hasEvals" class="muted" style="font-size: 12px">No evaluations yet. Analyse the game, or import a kifu that already has eval comments.</div>
        </div>
      </section>

      <section class="panel moves-col">
        <ol ref="moveList" class="moves" tabindex="0" aria-label="棋譜 Moves">
          <li
            v-for="p in game.plies"
            :key="p.ply"
            :class="{ on: p.ply === cursor }"
            :data-ply="p.ply"
            @click="jump(p.ply)"
          >
            <span class="n">{{ p.ply || "" }}</span>
            <span class="m serif">{{ p.ply === 0 ? "開始局面" : p.text }}<b v-if="p.user_mark" class="umark">{{ p.user_mark }}</b></span>
            <span v-if="p.comment.trim() && p.ply" class="cm" title="Has comment">✎</span>
            <span v-if="p.level >= 2" class="mark" :class="'l' + p.level">{{ p.label }}</span>
            <span v-if="bookPlies.has(p.ply)" class="book-mark" title="Opening book move">定</span>
            <button
              v-for="(b, bi) in branchPlies.get(p.ply) ?? []"
              :key="'b' + bi"
              type="button"
              class="branch-mark"
              :title="`Variation in the file: ${b.texts.slice(0, 4).join(' ')}${b.texts.length > 4 ? ' …' : ''}`"
              @click.stop="showBranch(b)"
            >
              変{{ (branchPlies.get(p.ply)?.length ?? 0) > 1 ? bi + 1 : "" }}
            </button>
            <span v-if="p.tsumeroText" class="mark threat" :title="`Overlooked 詰めろ: ${p.tsumeroText}`">詰めろ</span>
            <span v-else-if="p.missedThreat" class="mark threat" :title="`Missed the threat ${p.threatText}`">狙</span>
            <span v-if="p.missed" class="mark l4" :title="p.missed === 'mate' ? 'Missed a forced mate' : 'Threw away a won position'">{{ missedLabel(p.missed) }}</span>
            <span class="ev">{{ p.ply ? evalText(p.score, p.mate) : "" }}</span>
          </li>
        </ol>
        <div v-if="cursor > 0" class="umarks" role="group" :aria-label="`My mark on move ${cursor}`">
          <button
            v-for="m in MARKS"
            :key="m"
            type="button"
            class="chip"
            :class="{ on: cur.user_mark === m }"
            :aria-pressed="cur.user_mark === m"
            :title="MARK_TITLES[m]"
            @click="setMark(cur.user_mark === m ? '' : m)"
          >
            {{ m }}
          </button>
        </div>
        <div class="comment">
          <label class="cap" for="cmt">Comment on move {{ cursor }}</label>
          <textarea id="cmt" v-model="commentDraft" rows="3" placeholder="Your note on this move (saved into the KIF)…" @blur="saveComment"></textarea>
        </div>
      </section>

      <section class="side-col">
        <div class="tabs" role="tablist" aria-label="Side panel">
          <button v-for="t in TABS" :key="t.key" type="button" role="tab" :aria-selected="tab === t.key" :class="{ on: tab === t.key }" @click="tab = t.key">{{ t.label }}</button>
        </div>
        <EnginePanel v-show="tab === 'engine'" :ply="cur" :next="next" :engine-name="game.analysis_engine" @lines="(l) => (multi = l)" @threat="(a) => (threat = a)" />
        <SecondOpinion v-show="tab === 'engine'" :game-id="id" @jump="jump" />

        <div v-show="tab === 'game'" class="box">
          <h3>Summary</h3>
          <div class="sum">
            <div><span class="muted">Accuracy</span> ☗ {{ fmtPct(game.accuracy_black) }} · ☖ {{ fmtPct(game.accuracy_white) }}</div>
            <div><span class="muted">悪手+</span> ☗ {{ mistakeCount("black") }} · ☖ {{ mistakeCount("white") }}</div>
            <div v-if="game.plies.some((p) => p.missed)">
              <span class="muted">詰み・勝ち逃し</span> ☗ {{ missedCount("black") }} · ☖ {{ missedCount("white") }}
            </div>
            <div v-if="game.turning_ply">
              <span class="muted">Turning point</span>
              <a href="#" @click.prevent="jump(game.turning_ply!)">{{ game.turning_ply }}手 {{ game.plies[game.turning_ply]?.text }}</a>
            </div>
            <div v-if="bookInfo?.configured && bookInfo.leftBookAt">
              <span class="muted">Left the book</span>
              <a href="#" @click.prevent="jump(bookInfo.leftBookAt)">{{ bookInfo.leftBookAt }}手 {{ game.plies[bookInfo.leftBookAt]?.text }}</a>
              <span v-if="bookInfo.alternatives.length" class="muted"> (book: {{ bookInfo.alternatives.map((a) => a.text).join(", ") }})</span>
            </div>
            <div><span class="muted">Time used</span> ☗ {{ fmtTime("black") }} · ☖ {{ fmtTime("white") }}</div>
          </div>
        </div>

        <div v-show="tab === 'game'" class="panel box">
          <h3>Opening and castles</h3>
          <div class="sum">
            <div v-if="game.classification.opening">{{ game.classification.opening.name }} ({{ game.classification.opening.ply }}手)</div>
            <div v-for="s in sides" :key="s">
              <span class="muted">{{ s === "black" ? "☗" : "☖" }}</span>
              {{ game.classification.sideOpening[s]?.name ?? game.classification.style[s] }}
              <div class="timeline">
                <a v-for="c in game.classification.castles[s]" :key="c.ply" href="#" class="tag" @click.prevent="jump(c.ply)">{{ c.name }} {{ c.ply }}</a>
                <a v-for="c in game.classification.tactics[s]" :key="'t' + c.ply + c.name" href="#" class="tag tactic" @click.prevent="jump(c.ply)">{{ c.name }}</a>
              </div>
            </div>
            <div v-if="game.strategy_header" class="muted">File says: {{ game.strategy_header }}</div>
          </div>
        </div>

        <div v-show="tab === 'notes'" class="box">
          <label for="gnotes"><h3>Notes on this game</h3></label>
          <textarea id="gnotes" v-model="notesDraft" rows="7" placeholder="What did you learn from this game?" @blur="saveNotes"></textarea>
        </div>
        <div v-show="tab === 'notes'" class="panel box">
          <h3>Tags</h3>
          <div class="tags">
            <span v-for="t in game.tags" :key="t" class="tag">
              #{{ t }}
              <button type="button" class="x" :aria-label="`Remove tag ${t}`" @click="removeTag(t)">×</button>
            </span>
            <form @submit.prevent="addTag">
              <label class="sr-only" for="newtag">New tag</label>
              <input id="newtag" v-model="newTag" placeholder="Add a tag" class="tag-input" />
            </form>
          </div>
        </div>
        <div v-if="game.autoTags.length" v-show="tab === 'game'" class="panel box auto-tags">
          <h3>Strategies and techniques</h3>
          <p class="muted small">Found by bioshogi. Click one to see it.</p>
          <div v-for="s in sides" :key="s">
            <b>{{ s === "black" ? "☗" : "☖" }} {{ s === game.mySide ? "me" : (s === "black" ? game.black : game.white) }}</b>
            <div class="timeline">
              <template v-for="t in game.autoTags.filter((x) => x.side === s)" :key="t.name">
                <a v-if="t.ply" href="#" class="tag" :class="t.kind" :title="t.times > 1 ? `${t.times} times, first on move ${t.ply}` : `Move ${t.ply}`" @click.prevent="jump(t.ply)">{{ t.name }}<small>{{ t.ply }}</small></a>
                <span v-else class="tag note">{{ t.name }}</span>
              </template>
            </div>
          </div>
        </div>
        <div v-show="tab === 'game'" class="panel box links">
          <h3>From here</h3>
          <a v-if="game.opponent" :href="`#/player/${encodeURIComponent(game.opponent || '')}`">My record against {{ game.opponent }}</a>
          <a href="#" @click.prevent="findPosition">Other games with this position</a>
          <div v-if="posHits" class="hits">
            <div v-if="!posHits.length" class="muted">No other games reached it.</div>
            <a v-for="h in posHits" :key="h.gameId" :href="`#/game/${h.gameId}`" class="tag">#{{ h.gameId }} {{ h.game.black }} vs {{ h.game.white }} ({{ h.ply }}手)</a>
          </div>
          <a :href="explorerLink">This position in my openings</a>
        </div>

        <div v-if="similar.length" v-show="tab === 'game'" class="panel box">
          <h3>Similar games</h3>
          <a v-for="g in similar" :key="g.id" :href="`#/game/${g.id}`" class="similar">
            <span class="res" :class="g.myResult || 'none'">{{ resultChar(g.myResult) }}</span>
            <span>{{ g.date.slice(0, 10) }}</span>
            <span class="muted">vs {{ g.opponent }}</span>
            <span class="muted">{{ g.strategy }}</span>
          </a>
        </div>
      </section>
    </div>


    <AddToNotebook
      v-if="notebookOpen"
      :snippet="notebookSnippet"
      :default-title="`${game.black} vs ${game.white} ${cursor}手`"
      @close="notebookOpen = false"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { InitialPositionSFEN, Move, Position, formatPV } from "tsshogi";
import { api, evalText, GameDetail, live, resultChar, toast, winRate } from "../api";
import { go, route } from "../router";
import ShogiBoard from "../components/ShogiBoard.vue";
import WhyFacts from "../components/WhyFacts.vue";
import EvalGraph from "../components/EvalGraph.vue";
import AddToNotebook from "../components/AddToNotebook.vue";
import SecondOpinion from "../components/SecondOpinion.vue";
import EnginePanel, { CandidateLine } from "../components/EnginePanel.vue";
import { addLine, emptyTree, formatTree } from "../../core/movetree";

const props = defineProps<{ id: number }>();
const game = ref<GameDetail | null>(null);
const error = ref("");
const cursor = ref(Number(route.query.get("ply") ?? 0));
const explorerLink = computed(() => {
  if (!game.value) return "#/explorer";
  const p = new URLSearchParams();
  if (!game.value.initial_sfen.startsWith(InitialPositionSFEN.STANDARD.split(" ").slice(0, 3).join(" "))) p.set("sfen", game.value.initial_sfen);
  const ms = game.value.plies.slice(1, cursor.value + 1).map((x) => x.usi);
  if (ms.length) p.set("moves", ms.join(","));
  if (game.value.mySide) p.set("side", game.value.mySide);
  return "#/explorer?" + p.toString();
});
// The board, the move buttons and the eval graph fit one screen together.
const boardMax = Math.max(360, Math.min(660, window.innerHeight - 400));
const TABS = [
  { key: "engine", label: "Engine" },
  { key: "game", label: "This game" },
  { key: "notes", label: "Notes" },
] as const;
const tab = ref<(typeof TABS)[number]["key"]>("engine");
const flip = ref(false);
const mode = ref<"winrate" | "cp">("winrate");
const newTag = ref("");
const commentDraft = ref("");
// My own annotation symbols on moves (stored apart from the KIF comment).
const MARKS = ["!!", "!", "!?", "?!", "?", "??"];
const MARK_TITLES: Record<string, string> = { "!!": "Brilliant", "!": "Good", "!?": "Interesting", "?!": "Dubious", "?": "Mistake", "??": "Blunder" };
async function setMark(mark: string) {
  const p = cur.value;
  const ply = cursor.value;
  const before = p.user_mark;
  p.user_mark = mark;
  try {
    await api.put(`/api/games/${props.id}/marks/${ply}`, { mark });
  } catch (e) {
    p.user_mark = before;
    toast(String(e));
  }
}
const notesDraft = ref("");
const notebookOpen = ref(false);
const moveList = ref<HTMLElement | null>(null);
const sides = ["black", "white"] as const;

async function load() {
  try {
    game.value = await api.get<GameDetail>(`/api/games/${props.id}`);
    notesDraft.value = game.value.notes;
    if (cursor.value > game.value.plies.length - 1) cursor.value = 0;
    if (game.value.mySide === "white" && !route.query.get("flip")) flip.value = true;
    commentDraft.value = cur.value.comment;
    void nextTick(showCurrent);
  } catch (e) {
    error.value = String(e);
  }
}
onMounted(load);
type Similar = { id: number; date: string; opponent: string; myResult: string; strategy: string };
const similar = ref<Similar[]>([]);
onMounted(async () => {
  similar.value = await api.get<Similar[]>(`/api/games/${props.id}/similar`).catch(() => []);
});
type Branch = { ply: number; usis: string[]; texts: string[]; comment: string };
const branches = ref<Branch[]>([]);
const branchPlies = computed(() => {
  const m = new Map<number, Branch[]>();
  for (const b of branches.value) m.set(b.ply, [...(m.get(b.ply) ?? []), b]);
  return m;
});
const activeBranch = ref<Branch | null>(null);
onMounted(async () => {
  branches.value = await api.get<Branch[]>(`/api/games/${props.id}/branches`).catch(() => []);
});
// Show a stored variation: go to the position before it, then play it out as a line.
async function showBranch(b: Branch) {
  jump(b.ply - 1);
  await nextTick();
  variation.value = [...b.usis];
  activeBranch.value = b;
  void evalVariation();
}
type BookInfo = { configured: boolean; inBook: number[]; leftBookAt: number | null; alternatives: { usi: string; text: string }[] };
const bookInfo = ref<BookInfo | null>(null);
const bookPlies = computed(() => new Set(bookInfo.value?.inBook ?? []));
onMounted(async () => {
  try {
    bookInfo.value = await api.get<BookInfo>(`/api/games/${props.id}/book`);
  } catch {
    // An unreadable book shouldn't break the game view; Settings reports it.
  }
});
watch(
  () => live.libraryVersion,
  () => {
    if (game.value) void load();
  },
);

const cur = computed(() => game.value!.plies[cursor.value]);
const next = computed(() => game.value!.plies[cursor.value + 1]);
const hasEvals = computed(() => game.value!.plies.some((p) => p.score !== null || p.mate !== null));

watch(cursor, () => {
  commentDraft.value = cur.value?.comment ?? "";
  variation.value = [];
  posHits.value = null;
  void nextTick(showCurrent);
});
// Scrolls the move list only; scrollIntoView would move the page too on a phone.
function showCurrent() {
  const list = moveList.value;
  const li = list?.querySelector<HTMLElement>(".on");
  if (!list || !li) return;
  const top = li.offsetTop - list.offsetTop;
  if (top < list.scrollTop || top + li.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top - list.clientHeight / 2;
}

function jump(ply: number) {
  if (!game.value) return;
  cursor.value = Math.max(0, Math.min(game.value.plies.length - 1, ply));
}
function step(d: number) {
  if (variation.value.length && d < 0) {
    variation.value.pop();
    void evalVariation();
    return;
  }
  jump(cursor.value + d);
}

const mistakes = computed(() => game.value!.plies.filter((p) => (p.level >= 3 || p.missed) && (!game.value!.mySide || p.side === game.value!.mySide)).map((p) => p.ply));
const prevMistake = computed(() => [...mistakes.value].reverse().find((p) => p < cursor.value));
const nextMistake = computed(() => mistakes.value.find((p) => p > cursor.value));

function onKey(e: KeyboardEvent) {
  const t = e.target as HTMLElement;
  if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT") return;
  if (e.key === "ArrowRight") step(1);
  else if (e.key === "ArrowLeft") step(-1);
  else if (e.key === "Home") jump(0);
  else if (e.key === "End") jump(game.value!.plies.length - 1);
  else if (e.key === "]" && nextMistake.value) jump(nextMistake.value);
  else if (e.key === "[" && prevMistake.value) jump(prevMistake.value);
  else if (e.key === "f") flip.value = !flip.value;
  else return;
  e.preventDefault();
}
onMounted(() => window.addEventListener("keydown", onKey));
onUnmounted(() => window.removeEventListener("keydown", onKey));

// ---- variation ("try your own move")
const variation = ref<string[]>([]);
watch(variation, (v) => {
  // Leaving the stored line (undo past its start, back to game) clears the label.
  if (activeBranch.value && (v.length === 0 || v.some((u, i) => activeBranch.value!.usis[i] !== u))) activeBranch.value = null;
}, { deep: true });
const varEval = ref<{ score?: number; mate?: number; bestText: string } | null>(null);
const varBusy = ref(false);
const variationPositions = computed(() => {
  const pos = Position.newBySFEN(cur.value.sfen)!;
  const list: { sfen: string; prev: string; usi: string; text: string }[] = [];
  for (const u of variation.value) {
    const prev = pos.sfen;
    const m = pos.createMoveByUSI(u);
    if (!m) break;
    pos.doMove(m);
    list.push({ sfen: pos.sfen, prev, usi: u, text: "" });
  }
  return list;
});
const shownSfen = computed(() => variationPositions.value.at(-1)?.sfen ?? cur.value.sfen);
const shownLastMove = computed(() => {
  const v = variationPositions.value.at(-1);
  if (v) return { prevSfen: v.prev, usi: v.usi };
  if (cursor.value === 0) return null;
  return { prevSfen: game.value!.plies[cursor.value - 1].sfen, usi: cur.value.usi };
});
const variationText = computed(() => {
  const start = Position.newBySFEN(cur.value.sfen);
  if (!start) return "";
  const pos = start.clone();
  const moves: Move[] = [];
  for (const u of variation.value) {
    const m = pos.createMoveByUSI(u);
    if (!m || !pos.doMove(m)) break;
    moves.push(m);
  }
  return formatPV(start, moves);
});

function onBoardMove(usi: string) {
  // Playing the game's next move just steps forward.
  if (!variation.value.length && next.value && next.value.usi === usi) {
    jump(cursor.value + 1);
    return;
  }
  variation.value.push(usi);
  void evalVariation();
}
async function evalVariation() {
  varEval.value = null;
  if (!variation.value.length) return;
  varBusy.value = true;
  try {
    const r = await api.post<{ score?: number; mate?: number; best: string; lines: { text: string }[] }>("/api/analyze-position", {
      sfen: cur.value.sfen,
      moves: variation.value,
    });
    varEval.value = { score: r.score, mate: r.mate, bestText: r.lines[0]?.text ?? r.best };
  } catch (e) {
    varEval.value = null;
    toast(String(e).includes("No engine") ? "Set an engine in Settings to evaluate your own moves" : String(e));
  } finally {
    varBusy.value = false;
  }
}

// ---- engine panel
const barPct = computed(() => {
  const p = variation.value.length ? null : cur.value;
  const w = p ? winRate(p.score, p.mate) : varEval.value ? winRate(varEval.value.score ?? null, varEval.value.mate ?? null) : null;
  return w ?? 50;
});
// The opponent's threat (a move in the passed position) replaces the other arrows while shown.
const threat = ref<{ usi: string; sfen: string } | null>(null);
const arrows = computed(() => {
  if (variation.value.length) return [];
  if (threat.value) return [{ usi: threat.value.usi }];
  if (multi.value.length) return multi.value.map((l) => ({ usi: l.pv[0], score: l.scoreSide }));
  return cur.value.best_usi ? [{ usi: cur.value.best_usi }] : [];
});
// Candidate moves streamed by the engine panel, shown as arrows.
const multi = ref<CandidateLine[]>([]);

const resultText = computed(() => {
  const g = game.value!;
  const r = g.result === "black" ? "先手勝" : g.result === "white" ? "後手勝" : g.result === "draw" ? "引き分け" : "";
  return r ? `· ${r}` : "";
});
const fmtPct = (v: number | null) => (v == null ? "–" : v.toFixed(0) + "%");
const missedCount = (side: string) => game.value!.plies.filter((p) => p.side === side && p.missed).length;
const missedLabel = (m: string) => (m === "mate" ? "詰み逃し" : "勝ち逃し");
const mistakeCount = (side: string) => game.value!.plies.filter((p) => p.side === side && p.level >= 3).length;
const fmtTime = (side: string) => {
  const ms = game.value!.plies.filter((p) => p.side === side).reduce((a, p) => a + p.elapsed_ms, 0);
  if (!ms) return "–";
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

// ---- edits
async function saveComment() {
  if (!game.value || commentDraft.value === cur.value.comment) return;
  await api.put(`/api/games/${props.id}/comments/${cursor.value}`, { comment: commentDraft.value });
  cur.value.comment = commentDraft.value;
  toast("Comment saved");
}
async function saveNotes() {
  if (!game.value || notesDraft.value === game.value.notes) return;
  await api.patch(`/api/games/${props.id}`, { notes: notesDraft.value });
  game.value.notes = notesDraft.value;
}
async function addTag() {
  const t = newTag.value.trim();
  if (!t || !game.value) return;
  await api.patch(`/api/games/${props.id}`, { tags: [...game.value.tags, t] });
  game.value.tags = [...new Set([...game.value.tags, t])];
  newTag.value = "";
}
async function removeTag(t: string) {
  await api.patch(`/api/games/${props.id}`, { tags: game.value!.tags.filter((x) => x !== t) });
  game.value!.tags = game.value!.tags.filter((x) => x !== t);
}
async function analyse() {
  try {
    await api.post("/api/analysis", { ids: [props.id], force: true });
    toast("Analysis queued");
  } catch (e) {
    toast(String(e));
  }
}
async function makeCard() {
  try {
    await api.post("/api/cards", { gameId: props.id, ply: cursor.value });
    toast(`Card made from the position before move ${cursor.value}`);
    void load();
  } catch (e) {
    toast(String(e));
  }
}
function closeMenu(e: Event) {
  (e.currentTarget as HTMLElement).closest("details")?.removeAttribute("open");
}
// A notebook page with the game summary and each big mistake as a board, ready to annotate.
async function writeReview() {
  try {
    const page = await api.post<{ id: number }>(`/api/games/${props.id}/note`, {});
    go(`notes/${page.id}`);
  } catch (e) {
    toast(String(e));
  }
}
// The game with its stored variations (and any line being tried here), on the free study board.
const boardHref = computed(() => {
  const g = game.value!;
  const main = g.plies.slice(1).map((p) => p.usi);
  const tree = emptyTree();
  addLine(tree, main);
  for (const b of branches.value) addLine(tree, [...main.slice(0, b.ply - 1), ...b.usis]);
  const path = variation.value.length ? addLine(tree, [...main.slice(0, cursor.value), ...variation.value]) : [];
  const ply = variation.value.length ? path.length : cursor.value;
  const q = new URLSearchParams({ sfen: g.plies[0].sfen, moves: formatTree(tree), ply: String(ply), game: String(props.id), back: `game/${props.id}` });
  if (path.some((i) => i)) q.set("path", path.join("."));
  return "#/board?" + q.toString();
});
const diagramHref = computed(() => {
  const p = cur.value;
  const q = new URLSearchParams({ sfen: p.sfen, download: "1", flip: flip.value ? "1" : "0" });
  if (p.usi) q.set("last", p.usi);
  if (cursor.value > 0) q.set("caption", `${cursor.value}手目 ${p.text}`);
  return "/api/diagram.svg?" + q.toString();
});
const notebookSnippet = computed(() => {
  if (variation.value.length) {
    return `:::shogi-view\nsfen ${cur.value.sfen} moves ${variation.value.join(" ")}\n:::`;
  }
  return `:::shogi-view{game=${props.id} ply=${cursor.value}}\n:::`;
});

const posHits = ref<{ gameId: number; ply: number; game: { black: string; white: string } }[] | null>(null);
async function findPosition() {
  const hits = await api.get<typeof posHits.value>(`/api/position-search?sfen=${encodeURIComponent(cur.value.sfen)}`);
  posHits.value = (hits ?? []).filter((h) => h.gameId !== props.id);
}
</script>

<style scoped>
.title-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 24px;
  align-items: flex-end;
  margin-bottom: 18px;
}
.who {
  flex: 1 1 360px;
  min-width: 0;
}
h1 {
  font-size: 24px;
  font-weight: 500;
}
h1 .me {
  font-weight: 900;
}
h1 .vs {
  margin: 0 0.4em;
  font-size: 16px;
  color: var(--muted);
}
.meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
}
.actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 236px 280px;
  gap: 22px;
  align-items: start;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr) 260px;
  }
  .side-col {
    grid-column: 1 / -1;
  }
}
@media (max-width: 820px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
.board-col,
.side-col {
  min-width: 0;
}
.nav {
  display: flex;
  gap: 6px;
  align-items: center;
  flex-wrap: wrap;
  margin-top: 12px;
}
.here {
  flex: 1 1 150px;
  font-size: 18px;
}
.nav .btn {
  padding: 0 12px;
}
.nav .btn.bad {
  color: var(--bad);
}
.var {
  margin-top: 12px;
  padding: 10px 14px;
  display: flex;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  background: var(--good-bg);
  border-radius: 6px;
}
.graph {
  margin-top: 16px;
}
.moves-col {
  display: flex;
  flex-direction: column;
}
.moves-col .moves {
  max-height: max(300px, calc(100vh - 380px));
}
.side-col {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.tabs {
  display: flex;
  border-bottom: 2px solid var(--accent);
}
.tabs button {
  flex: 1;
  min-height: 38px;
  border: 0;
  border-radius: 5px 5px 0 0;
  background: transparent;
  color: var(--text);
  font: inherit;
  font-weight: 500;
  cursor: pointer;
}
.tabs button.on {
  background: var(--select);
  color: var(--on-select);
  font-weight: 700;
}
.box {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.panel.box {
  padding-top: 12px;
}
.umarks {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 4px;
  padding-top: 10px;
}
.umarks .chip {
  justify-content: center;
  min-height: 32px;
  padding: 0;
}
.comment {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 12px;
}
.mark.threat {
  border-color: var(--bad);
  color: var(--bad);
}
.similar {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 13px;
  padding: 4px 2px;
  color: var(--text);
  text-decoration: none;
  flex-wrap: wrap;
}
.similar:hover {
  background: var(--panel-2);
}
.tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  align-items: center;
}
.tags .x {
  all: unset;
  cursor: pointer;
  margin-left: 4px;
}
.tag-input {
  min-height: 26px;
  width: 90px;
  font-size: 12px;
}
.branch-note {
  margin-bottom: 6px;
}
.row {
  display: flex;
  gap: 6px;
}
.sum {
  font-size: 13px;
  line-height: 1.8;
}
.timeline {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin: 2px 0 6px;
}
.timeline .tag {
  text-decoration: none;
}
.auto-tags p {
  margin: -4px 0 4px;
}
.auto-tags .tag {
  color: var(--text);
}
.auto-tags .tag small {
  margin-left: 4px;
  color: var(--muted);
}
.auto-tags .attack,
.auto-tags .defense {
  border-color: var(--accent);
  font-weight: 700;
}
.auto-tags a.tag:hover {
  background: var(--panel-2);
}
.timeline .tactic {
  border-style: dashed;
}
.hits {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  font-size: 12px;
}
.graph-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 6px;
}
</style>
