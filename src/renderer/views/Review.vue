<template>
  <div class="page">
    <PageHead :title="$t('common.mistakeCards')" jp="復習">
      <label class="field">
        {{ $t("review.deck") }}
        <select v-model="deck" @change="load">
          <option value="">{{ $t("review.allCards") }}</option>
          <option value="phase:opening">{{ $t("review.only") }}</option>
          <option value="phase:middlegame">{{ $t("review.only2") }}</option>
          <option value="phase:endgame">{{ $t("review.only3") }}</option>
          <option value="kind:missed_mate">{{ $t("review.missedMates") }}</option>
          <option value="kind:manual">{{ $t("review.myOwnCards") }}</option>
          <option value="kind:guess">{{ $t("review.fromGuessTheMove") }}</option>
          <option value="leech:1">{{ $t("review.leechesMissed4Times") }}</option>
          <optgroup v-if="decks.length" :label="$t('review.myDecks')">
            <option v-for="d in decks" :key="d.id" :value="`deck:${d.id}`">{{ $t("review.due", { d: d.name, due: d.due }) }}</option>
          </optgroup>
          <option value="custom">{{ $t("review.custom") }}</option>
        </select>
      </label>
      <button v-if="savedDeck" type="button" class="btn" :title="$t('review.deleteTheDeckItsCards', { savedDeck: savedDeck.name })" @click="deleteDeck">{{ $t("review.deleteDeck") }}</button>
      <label class="field">
        {{ $t("review.mode") }}
        <select v-model="cram" @change="load">
          <option :value="false">{{ $t("review.dueToday") }}</option>
          <option :value="true">{{ $t("review.practiseAll") }}</option>
        </select>
      </label>
      <a class="btn" :href="`/api/cards/export/anki${deckQuery()}`" download="kifu-study-cards.txt" :title="$t('review.tabSeparatedFileForAnkis')">{{ $t("review.exportToAnki") }}</a>
    </PageHead>

    <form v-if="deck === 'custom'" class="builder" @submit.prevent="saveDeck">
      <label v-for="f in FACETS" :key="f.key" class="field">
        {{ f.label }}
        <select v-model="custom[f.key]" @change="load">
          <option value="">{{ $t("common.any") }}</option>
          <option v-for="o in facets?.[f.key] ?? []" :key="o.value" :value="o.value">{{ f.name(o.value) }} ({{ o.due }}/{{ o.total }})</option>
        </select>
      </label>
      <label class="field">
        {{ $t("common.phase") }}
        <select v-model="custom.phase" @change="load">
          <option value="">{{ $t("common.any") }}</option>
          <option value="opening">序盤</option>
          <option value="middlegame">中盤</option>
          <option value="endgame">終盤</option>
        </select>
      </label>
      <label class="field">
        {{ $t("review.deckName") }}
        <input v-model="deckName" :placeholder="$t('review.eGDrops')" />
      </label>
      <button type="submit" class="btn" :disabled="!deckName.trim() || !Object.values(custom).some(Boolean)">{{ $t("review.saveAsDeck") }}</button>
      <span class="muted small">{{ $t("review.countsAreDueTotal") }}</span>
    </form>

    <div v-if="loading" class="empty">{{ $t("common.loading") }}</div>
    <div v-else-if="!card" class="empty">
      <div class="serif" style="font-size: 20px; margin-bottom: 6px">{{ total ? $t("review.allDoneForNow") : $t("review.noCardsYet") }}</div>
      <div v-if="!total">{{ $t("review.cardsAreMadeAutomaticallyFrom") }}</div>
      <div v-if="session.reviewed" class="session">
        {{ $t("review.thisSessionCardRightFirst", { reviewed: session.reviewed, right: session.right, n: Math.round((session.right / session.reviewed) * 100), sessionMinutes }, session.reviewed) }}
        <template v-if="session.missedPhases.length"> {{ $t("review.mostMissesIn", { missedPhases: session.missedPhases[0] }) }}</template>
      </div>
      <div v-else-if="savedDeck">{{ $t("review.cardInThisDeck", { total: savedDeck.total }, savedDeck.total) }}</div>
      <div v-else-if="total">{{ $t("review.cardInAllNextOne", { total, nextDue }, total) }}</div>
      <div v-if="session.reviewed" class="row" style="justify-content: center; margin-top: 10px">
        <a class="btn small" href="#/puzzles">{{ $t("review.matesFromMyGames") }}</a>
        <a class="btn small" href="#/repertoire">{{ $t("common.openingDrill") }}</a>
      </div>
      <button v-if="total" type="button" class="btn" style="margin-top: 12px" @click="cram = true; load()">{{ $t("review.practiseAllAnyway") }}</button>
    </div>

    <div v-else class="layout">
      <section class="board-col">
        <div class="prompt">{{ $t("review.toMoveFindTheBetter", { side: card.side === "black" ? "☗" : "☖" }) }}</div>
        <div class="muted ctx">
          {{ $t("review.fromVsBeforeMove", { black: card.black, white: card.white, date: card.date ? "· " + card.date.slice(0, 10) : "", ply: card.ply }) }}
          <a :href="`#/game/${card.game_id}?ply=${card.ply - 1}`">{{ $t("review.openGameHere") }}</a>
          <span v-if="card.kind === 'missed_mate'" class="mark l4" style="margin-left: 6px">{{ $t("review.thereWasAMate") }}</span>
          <span v-if="card.kind === 'guess'" class="mark l1" style="margin-left: 6px" :title="$t('review.madeFromAGuessIn')">{{ $t("review.nextMove") }}</span>
          <span v-if="card.leech" class="mark l3" style="margin-left: 6px" :title="$t('review.missedTimes', { lapses: card.lapses })">{{ $t("review.leech") }}</span>
        </div>
        <ShogiBoard
          :sfen="shownSfen"
          :last-move="shownLast"
          :arrows="answer ? arrows : []"
          :flip="card.side === 'white'"
          :allow-move="!answer && !checking"
          :black-name="card.black || '先手'"
          :white-name="card.white || '後手'"
          :max-height="600"
          @move="onMove"
        />
        <div class="row" style="margin-top: 10px">
          <span class="muted">{{ checking ? $t("common.checkingYourMove") : answer ? "" : $t("common.playYourAnswerOnThe") }}</span>
          <span style="margin-left: auto; display: flex; gap: 8px">
            <button type="button" class="btn" :disabled="!!answer" @click="hint = true">{{ $t("common.hint") }}</button>
            <button type="button" class="btn" :disabled="!!answer" @click="reveal">{{ $t("review.showAnswer") }}</button>
          </span>
        </div>
        <div v-if="hint && !answer" class="hint">{{ $t("review.hintMoveYour", { hintText }) }}</div>
        <div v-if="card.note" class="hint"><Icon name="edit_note" /> {{ card.note }}</div>
      </section>

      <section class="side-col">
        <div class="panel box where">
          <div class="progress-label"><b>{{ index + 1 }}</b> {{ $t("review.of", { queue: queue.length }) }}</div>
          <div class="progress"><span :style="{ width: ((index + (answer ? 1 : 0)) / queue.length) * 100 + '%' }"></span></div>
          <div class="muted small">
            {{ $t("review.cardsInAllReviewedToday", { total: counts?.total ?? 0, reviewedToday: counts?.reviewedToday ?? 0 }) }}<template v-if="counts?.leeches">, <span :title="$t('review.cardsFailed4Times')">{{ $t("review.leech2", { leeches: counts.leeches }, counts.leeches) }}</span></template>
          </div>
        </div>
        <div v-if="answer" class="panel box">
          <div class="verdict serif" :class="answer.correct ? 'ok' : 'ng'">
            {{ answer.correct ? $t("review.good") : answer.revealed ? $t("review.answer") : $t("review.notQuite") }}
          </div>
          <div v-if="answer.checkedByEngine && answer.loss != null" class="muted" style="font-size: 13px">
            {{ $t("review.yourMoveLosesPtsOf", { loss: answer.loss.toFixed(1), okLoss }) }}
          </div>
          <div class="cmp">
            <template v-if="answer.answerText">
              <span class="cap">{{ $t("common.you") }}</span><span class="serif">{{ answer.answerText }}</span>
            </template>
            <span class="cap">{{ $t("common.best") }}</span><span class="serif">{{ card.bestText }}</span>
            <span class="cap">{{ $t("review.inGame") }}</span>
            <span class="serif">
              {{ card.playedText }} <span v-if="card.level >= 1" class="mark" :class="'l' + card.level">{{ term(["", "緩手", "疑問手", "悪手", "大悪手"][card.level]) }}</span>
              <span class="muted" style="font-family: var(--sans); font-size: 12px"> {{ $t("common.pts", { loss: card.loss.toFixed(1) }) }}</span>
            </span>
          </div>
          <WhyFacts v-if="why.length" :facts="why" :title="$t('review.whyTheGameMoveWas')" />
          <div v-if="card.threatText" class="threat-note">{{ $t("review.inTheGameYouIgnored") }} <b class="serif">{{ card.threatText }}</b>.</div>
          <div v-if="card.pvText" class="muted pv">{{ $t("review.line", { line: card.pvText }) }}</div>
          <div class="row">
            <button type="button" class="btn small" @click="replay">{{ replaying ? $t("common.stop") : $t("review.replayLine") }}</button>
            <button type="button" class="btn small" @click="notebookOpen = true">{{ $t("common.addToNotebook") }}</button>
            <a class="btn small" :href="`#/practice?sfen=${encodeURIComponent(card.sfen)}&back=review`" :title="$t('common.playThisPositionOutAgainst')">{{ $t("common.playItOut") }}</a>
            <button type="button" class="btn small" @click="suspend">{{ $t("review.suspendCard") }}</button>
          </div>
        </div>
        <div v-if="answer && card.leech" class="panel box leech">
          <div class="cap">{{ $t("review.missedTimes", { lapses: card.lapses }) }}</div>
          <div style="font-size: 13px">{{ $t("review.drillingAloneIsntStickingWrite") }}</div>
          <textarea v-model="noteDraft" rows="2" placeholder="e.g. 角の利きが通っている時は先に受ける" @blur="saveNote"></textarea>
          <div class="row">
            <a class="btn small" :href="`#/game/${card.game_id}?ply=${card.ply - 1}`">{{ $t("review.studyTheGame") }}</a>
            <button type="button" class="btn small" @click="saveNote">{{ $t("review.saveNote") }}</button>
          </div>
        </div>
        <div v-if="answer" class="grades">
          <div class="cap" style="grid-column: 1 / -1">{{ $t("review.howWellDidYouKnow") }}</div>
          <button
            v-for="r in ratings"
            :key="r"
            type="button"
            class="grade"
            :class="{ on: answer.suggested === r }"
            @click="rate(r)"
          >
            {{ RATING[r] }}
            <small>{{ preview(r) }}</small>
          </button>
        </div>
      </section>
    </div>

    <AddToNotebook
      v-if="notebookOpen && card"
      :snippet="`:::shogi-view{game=${card.game_id} ply=${card.ply - 1}}\n:::\n\n${$t('review.bestInGame', { bestText: card.bestText, playedText: card.playedText, pvText: card.pvText })}`"
      :default-title="$t('review.card', { bestText: card.bestText })"
      @close="notebookOpen = false"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from "vue";
import { Position } from "tsshogi";
import PageHead from "../components/PageHead.vue";
import { api, Card, qs, Settings, toast } from "../api";
import { route } from "../router";
import { Rating } from "../../core/sm2";
import { scheduleCard, SchedulerName } from "../../core/scheduler";
import ShogiBoard from "../components/ShogiBoard.vue";
import WhyFacts from "../components/WhyFacts.vue";
import AddToNotebook from "../components/AddToNotebook.vue";
import { htmlLang, t, term } from "../lang";
import Icon from "../components/Icon.vue";

type Answer = {
  correct: boolean;
  loss: number | null;
  suggested: Rating;
  checkedByEngine: boolean;
  answerText?: string;
  revealed?: boolean;
  usi?: string;
};

const ratings: Rating[] = ["again", "hard", "good", "easy"];
const queue = ref<Card[]>([]);
const index = ref(0);
const loading = ref(true);
// The Today page links to a saved deck with ?deck=<id>.
// ?opponent=<name> (from a prep sheet) opens the deck builder with that opponent picked.
const deck = ref(route.query.get("deck") ? `deck:${route.query.get("deck")}` : route.query.get("opponent") ? "custom" : "");
// A prep sheet link practises all of that opponent's cards, not just the due ones.
const cram = ref(!!route.query.get("opponent"));
const answer = ref<Answer | null>(null);
const why = ref<{ kind: string; text: string }[]>([]);
watch(answer, async (a) => {
  why.value = [];
  const id = card.value?.id;
  if (!a || !id) return;
  const facts = await api.get<typeof why.value>(`/api/cards/${id}/why`).catch(() => []);
  if (card.value?.id === id && answer.value) why.value = facts;
});
const checking = ref(false);
const hint = ref(false);
const notebookOpen = ref(false);
const counts = ref<{ due: number; total: number; reviewedToday: number; leeches: number; nextDueAt: number | null } | null>(null);
const okLoss = ref(3);
const sched = ref<{ scheduler: SchedulerName; desiredRetention: number }>({ scheduler: "sm2", desiredRetention: 0.9 });
const userMove = ref<string | null>(null);
const replayLine = ref<string[]>([]);
const replaying = ref(false);
const total = computed(() => counts.value?.total ?? 0);
const card = computed(() => queue.value[index.value] ?? null);

// ---- decks: built-in ("phase:opening"), saved ("deck:3") or custom
type Facet = { value: string; total: number; due: number };
type FacetKey = "myOpening" | "opponent" | "tag" | "moveKind" | "side";
type SavedDeck = { id: number; name: string; due: number; total: number };
const KIND_NAMES: Record<string, string> = { drop: t("common.drops"), capture: t("common.captures"), check: t("common.checks"), promotion: t("common.promotions"), king: t("common.king"), quiet: t("common.quiet") };
const FACETS: { key: FacetKey; label: string; name: (v: string) => string }[] = [
  { key: "myOpening", label: t("common.myOpening"), name: (v) => v },
  { key: "opponent", label: t("common.opponent"), name: (v) => v },
  { key: "tag", label: t("common.tag"), name: (v) => "#" + v },
  { key: "moveKind", label: t("review.kindOfMove"), name: (v) => KIND_NAMES[v] ?? v },
  { key: "side", label: t("common.side"), name: (v) => (v === "black" ? "☗ 先手" : "☖ 後手") },
];
const decks = ref<SavedDeck[]>([]);
const facets = ref<Record<FacetKey, Facet[]> | null>(null);
const custom = reactive<Record<FacetKey | "phase", string>>({ myOpening: "", opponent: route.query.get("opponent") ?? "", tag: "", moveKind: "", side: "", phase: "" });
const deckName = ref("");
const savedDeck = computed(() => (deck.value.startsWith("deck:") ? decks.value.find((d) => `deck:${d.id}` === deck.value) : undefined));
function deckQuery(extra: Record<string, unknown> = {}) {
  if (deck.value === "custom") return qs({ ...custom, ...extra });
  const [k, v] = deck.value.split(":");
  return qs({ ...(k ? { [k]: v } : {}), ...extra });
}
async function saveDeck() {
  const d = await api.post<{ id: number; name: string }>("/api/decks", { name: deckName.value, filter: { ...custom } });
  decks.value = await api.get<SavedDeck[]>("/api/decks");
  deck.value = `deck:${d.id}`;
  deckName.value = "";
  toast(t("review.savedTheDeck", { d: d.name }));
  await load();
}
async function deleteDeck() {
  if (!savedDeck.value || !confirm(t("review.deleteTheDeckItsCards2", { savedDeck: savedDeck.value.name }))) return;
  await api.del(`/api/decks/${savedDeck.value.id}`);
  deck.value = "";
  await load();
}

async function load() {
  loading.value = true;
  [decks.value, facets.value] = await Promise.all([api.get<SavedDeck[]>("/api/decks"), deck.value === "custom" ? api.get<Record<FacetKey, Facet[]>>("/api/cards/facets") : facets.value]);
  queue.value = await api.get<Card[]>("/api/cards" + deckQuery({ due: cram.value ? "" : "1" }));
  queue.value = queue.value.filter((c) => !c.suspended);
  if (cram.value) queue.value.sort(() => Math.random() - 0.5);
  // The Today page shows one card: start with it, and answer it if a move was already played there.
  const first = queue.value.findIndex((c) => c.id === Number(route.query.get("card")));
  if (first > 0) queue.value.unshift(...queue.value.splice(first, 1));
  index.value = 0;
  resetCard();
  counts.value = await api.get("/api/cards/counts");
  const st = await api.get<Settings>("/api/settings");
  okLoss.value = st.cardOkLoss;
  sched.value = { scheduler: st.scheduler, desiredRetention: st.desiredRetention };
  loading.value = false;
  if (first >= 0 && route.query.get("play") && !playedFromLink) {
    playedFromLink = true;
    void onMove(route.query.get("play")!);
  }
}
let playedFromLink = false;
onMounted(load);

function resetCard() {
  answer.value = null;
  hint.value = false;
  userMove.value = null;
  replayLine.value = [];
  stopReplay();
}

const shownPositions = computed(() => {
  if (!card.value) return [];
  const pos = Position.newBySFEN(card.value.sfen)!;
  const out: { sfen: string; prev: string; usi: string }[] = [];
  const line = replayLine.value.length ? replayLine.value : userMove.value ? [userMove.value] : [];
  for (const u of line) {
    const prev = pos.sfen;
    const m = pos.createMoveByUSI(u);
    if (!m || !pos.doMove(m)) break;
    out.push({ sfen: pos.sfen, prev, usi: u });
  }
  return out;
});
const shownSfen = computed(() => shownPositions.value.at(-1)?.sfen ?? card.value?.sfen ?? "");
const shownLast = computed(() => {
  const l = shownPositions.value.at(-1);
  return l ? { prevSfen: l.prev, usi: l.usi } : null;
});
const arrows = computed(() => (shownPositions.value.length ? [] : card.value ? [{ usi: card.value.best_usi }] : []));

const pieceNames: Record<string, string> = {
  pawn: t("review.pawn"), lance: t("review.lance"), knight: t("review.knight"), silver: t("review.silver"), gold: t("review.gold"), bishop: t("review.bishop"),
  rook: t("review.rook"), king: t("review.king"), promPawn: "と", promLance: "成香", promKnight: "成桂", promSilver: "成銀", horse: t("review.horse"), dragon: t("review.dragon"),
};
const hintText = computed(() => {
  if (!card.value) return "";
  const m = Position.newBySFEN(card.value.sfen)?.createMoveByUSI(card.value.best_usi);
  if (!m) return "?";
  const name = pieceNames[m.pieceType] ?? m.pieceType;
  return typeof m.from === "string" ? t("review.fromYourHandDrop", { name }) : name;
});

async function onMove(usi: string) {
  if (!card.value) return;
  userMove.value = usi;
  checking.value = true;
  try {
    const r = await api.post<Answer & { legal: boolean }>(`/api/cards/${card.value.id}/answer`, { usi });
    if (!r.legal) {
      userMove.value = null;
      toast(t("review.thatMoveIsNotLegal"));
      return;
    }
    answer.value = { ...r, usi };
  } catch (e) {
    toast(String(e));
    userMove.value = null;
  } finally {
    checking.value = false;
  }
}
function reveal() {
  answer.value = { correct: false, loss: null, suggested: "again", checkedByEngine: false, revealed: true };
}

function preview(r: Rating) {
  if (!card.value) return "";
  const c = card.value;
  const now = Date.now();
  const n = scheduleCard(
    {
      repetitions: c.repetitions,
      intervalDays: c.interval_days,
      ease: c.ease,
      dueAt: c.due_at,
      lapses: c.lapses,
      stability: c.stability,
      difficulty: c.difficulty,
      lastReviewAt: c.last_review_at,
    },
    r,
    now,
    sched.value,
  );
  const mins = (n.dueAt - now) / 60000;
  return mins < 60 ? t("review.minutes", { n: Math.round(mins) }) : t("review.days", { n: n.intervalDays });
}

const noteDraft = ref("");
watch(card, (c) => (noteDraft.value = c?.note ?? ""), { immediate: true });
async function saveNote() {
  const c = card.value;
  if (!c || noteDraft.value === c.note) return;
  await api.patch(`/api/cards/${c.id}`, { note: noteDraft.value });
  c.note = noteDraft.value;
  toast(t("review.noteSavedToTheCard"));
}

// Tally for the end-of-session summary; a card counts once, on its first rating.
const session = reactive({ reviewed: 0, right: 0, startedAt: Date.now(), seen: new Set<number>(), misses: {} as Record<string, number>, missedPhases: [] as string[] });
const PHASE_JA: Record<string, string> = { opening: "序盤", middlegame: "中盤", endgame: "終盤" };
const sessionMinutes = computed(() => {
  const m = Math.max(1, Math.round((Date.now() - session.startedAt) / 60000));
  return t("review.min", { m });
});
async function rate(r: Rating) {
  if (!card.value) return;
  if (!session.seen.has(card.value.id)) {
    session.seen.add(card.value.id);
    session.reviewed++;
    if (answer.value?.correct) session.right++;
    else {
      const ph = PHASE_JA[card.value.phase] ?? card.value.phase;
      session.misses[ph] = (session.misses[ph] ?? 0) + 1;
      session.missedPhases = Object.entries(session.misses).sort((a, b) => b[1] - a[1]).map(([k]) => k);
    }
  }
  const res = await api.post<{ becameLeech: boolean; lapses: number }>(`/api/cards/${card.value.id}/rate`, {
    rating: r,
    usi: answer.value?.usi ?? "",
    loss: answer.value?.loss ?? null,
  });
  if (res.becameLeech) toast(t("review.missedTimesSoThisCard", { lapses: res.lapses }), 6000);
  card.value.lapses = res.lapses;
  card.value.leech = card.value.leech || res.becameLeech;
  counts.value = await api.get("/api/cards/counts");
  // "Again" comes back at the end of this session.
  if (r === "again" && !cram.value) queue.value.push({ ...card.value, repetitions: 0 });
  index.value++;
  resetCard();
}
async function suspend() {
  if (!card.value) return;
  await api.patch(`/api/cards/${card.value.id}`, { suspended: true });
  toast(t("review.cardSuspended"));
  index.value++;
  resetCard();
}

let timer: ReturnType<typeof setInterval> | undefined;
function stopReplay() {
  clearInterval(timer);
  replaying.value = false;
}
function replay() {
  if (replaying.value) {
    stopReplay();
    replayLine.value = [];
    return;
  }
  const pv = (card.value?.pv || card.value?.best_usi || "").split(" ").filter(Boolean);
  replayLine.value = [];
  replaying.value = true;
  let i = 0;
  timer = setInterval(() => {
    if (i >= pv.length) return stopReplay();
    replayLine.value = pv.slice(0, ++i);
  }, 900);
}
onUnmounted(stopReplay);

function onKey(e: KeyboardEvent) {
  if (!answer.value) return;
  const k = { "1": "again", "2": "hard", "3": "good", "4": "easy" }[e.key] as Rating | undefined;
  if (k) void rate(k);
  else if (e.key === " " || e.key === "Enter") void rate(answer.value.suggested);
}
onMounted(() => window.addEventListener("keydown", onKey));
onUnmounted(() => window.removeEventListener("keydown", onKey));

const RATING: Record<string, string> = { again: t("common.again"), hard: t("review.hard"), good: t("review.good2"), easy: t("review.easy") };
const nextDue = computed(() => {
  const at = counts.value?.nextDueAt;
  if (at == null) return t("review.whenYouMakeMoreCards");
  const mins = Math.max(1, Math.round((at - Date.now()) / 60000));
  if (mins < 60) return t("review.inMin", { mins });
  if (mins < 48 * 60) return t("review.inH", { n: Math.round(mins / 60) });
  const on = new Date(at).toLocaleDateString(htmlLang.value);
  return t("review.on", { on });
});
</script>

<style scoped>
.threat-note {
  font-size: 13px;
  color: var(--bad);
}
.builder {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 10px 14px;
  padding: 14px;
  background: var(--panel-2);
  border-radius: 6px;
  margin-bottom: 16px;
}
.leech {
  border-color: var(--bad);
}
.progress-label b {
  font-size: 30px;
  font-weight: 900;
}
.progress {
  height: 6px;
  background: var(--line);
  border-radius: 4px;
  display: flex;
}
.progress span {
  background: var(--accent);
  border-radius: 4px;
}
.layout {
  display: flex;
  flex-wrap: wrap;
  gap: 36px;
  align-items: flex-start;
}
.board-col {
  flex: 1.7 1 480px;
  min-width: 0;
  max-width: 900px;
}
.ctx {
  font-size: 13px;
  margin: 4px 0 10px;
}
.row {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
}
.hint {
  background: var(--panel-2);
  border-radius: 6px;
  margin-top: 10px;
  padding: 10px 12px;
}
.side-col {
  flex: 1 1 300px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.box {
  padding: 12px 0 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.session {
  max-width: 520px;
  margin: 0 auto;
  line-height: 1.6;
}
.verdict {
  font-size: 22px;
}
.verdict.ok {
  color: var(--good);
}
.verdict.ng {
  color: var(--bad);
}
.cmp {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 6px 12px;
  align-items: baseline;
  font-size: 15px;
}
.pv {
  font-size: 13px;
  line-height: 1.6;
}
.grades {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.grade {
  font: inherit;
  min-height: 60px;
  border: 1px solid var(--line-2);
  border-radius: 6px;
  background: var(--panel);
  color: var(--text);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}
.grade.on {
  border-color: var(--select);
  background: var(--select);
  color: var(--on-select);
}
.grade.on small {
  color: inherit;
}
.grade small {
  font-size: 12px;
  font-weight: 400;
  color: var(--muted);
}
</style>
