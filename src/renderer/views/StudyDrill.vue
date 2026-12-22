<template>
  <div class="page">
    <PageHead :title="$t('studyDrill.studyDrill')" jp="研究ドリル">
      <template #sub><template v-if="data">{{ data.title }}</template></template>
      <div class="seg" role="group" :aria-label="$t('studyDrill.sideToDrill')">
        <button type="button" class="btn small" :class="{ on: side === 'black' }" :aria-pressed="side === 'black'" @click="setSide('black')">☗ 先手</button>
        <button type="button" class="btn small" :class="{ on: side === 'white' }" :aria-pressed="side === 'white'" @click="setSide('white')">☖ 後手</button>
      </div>
      <label class="muted small"><input v-model="all" type="checkbox" @change="load" /> {{ $t("studyDrill.practiseAllNotJustDue") }}</label>
      <a class="btn small" :href="`#/board/${id}`">{{ $t("studyDrill.backToTheStudy") }}</a>
    </PageHead>

    <div v-if="error" class="empty">{{ error }}</div>
    <div v-else-if="!data" class="empty">{{ $t("common.loading") }}</div>
    <div v-else-if="!pos" class="empty">
      <div class="serif" style="font-size: 20px; margin-bottom: 6px">{{ data.total ? $t("studyDrill.doneForNow") : $t("studyDrill.nothingToDrillForThis") }}</div>
      <template v-if="data.total">
        <div v-if="answered">{{ $t("studyDrill.thisSessionOfRightFirst", { right, answered }) }}</div>
        <div>{{ $t("studyDrill.positionInThisStudyFor", { total: data.total, mark }, data.total) }}</div>
        <div v-if="before" class="before"><LastNote /></div>
        <button type="button" class="btn" style="margin-top: 10px" @click="practiseAll">{{ $t("studyDrill.practiseAllAnyway") }}</button>
      </template>
      <div v-else>{{ $t("studyDrill.theStudyHasNoMoves", { mark }) }}</div>
    </div>
    <div v-else class="layout">
      <div>
        <ShogiBoard
          :key="pos.key + ':' + round"
          :sfen="shownSfen"
          :last-move="result ? { prevSfen: pos.sfen, usi: played } : pos.lastMove"
          :arrows="result && !result.correct ? result.accepted.filter((a) => a.main).map((a) => ({ usi: a.usi })) : []"
          :allow-move="!result && !busy"
          :flip="side === 'white'"
          :max-height="620"
          @move="answer"
        />
      </div>
      <div class="side">
        <section class="panel box">
          <div class="row spread">
            <span class="serif">{{ index + 1 }} / {{ queue.length }}</span>
            <span class="muted small">{{ $t("studyDrill.rightMissed", { right, right2: answered - right }) }}</span>
          </div>
          <div class="muted small">{{ $t("studyDrill.moveOfTheStudy", { depth: pos.depth + 1 }) }}{{ pos.isNew ? $t("studyDrill.new") : "" }}</div>
          <template v-if="!result">
            <p v-if="pos.lastMove && pos.lastComment" class="comment"><b lang="ja">{{ moveText(pos.lastMove.prevSfen, pos.lastMove.usi) }}</b> {{ pos.lastComment }}</p>
            <div class="prompt">{{ $t("studyDrill.yourMoveWhatDoesThe") }}</div>
            <div v-if="before" class="before"><LastNote /></div>
          </template>
          <template v-else>
            <div class="verdict" :class="result.correct ? 'good' : 'bad'" role="status">
              <Icon :name="result.correct ? 'check' : 'close'" />{{ result.correct ? (result.main ? $t("studyDrill.theStudysMove") : $t("studyDrill.inTheStudyAsA")) : $t("studyDrill.notInTheStudy") }}
            </div>
            <div class="cap">{{ $t("studyDrill.theStudysMoves") }}</div>
            <div v-for="a in result.accepted" :key="a.usi">
              <div class="mv">
                <span class="serif" lang="ja">{{ a.main ? "★ " : "" }}{{ a.text }}</span>
                <span v-if="a.usi === played" class="muted small">{{ $t("studyDrill.yourMove") }}</span>
              </div>
              <p v-if="a.comment" class="comment">{{ a.comment }}</p>
            </div>
            <div class="muted small">{{ result.correct ? dueText(result.dueAt) : $t("studyDrill.itComesBackBeforeThe") }}</div>
            <WaitBar :ms="wait" />
            <div v-if="!result.correct" class="row">
              <button type="button" class="btn primary" @click="next">{{ $t("common.next") }}<Icon name="arrow_forward" /></button>
              <a class="btn small" :href="`#/board/${id}?ply=${pos.depth}${pos.path.some((i) => i) ? '&path=' + pos.path.join('.') : ''}`">{{ $t("studyDrill.openInTheStudy") }}</a>
            </div>
          </template>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// Drill a saved study: each position where the chosen side is to move, asking
// for the study's move. Answers are scheduled on the server (SM-2); a miss is
// asked again at the end of this session. A right answer moves on by itself, and
// its reason stays on the page under the next question.
import { computed, h, onMounted, onUnmounted, ref } from "vue";
import { Position } from "tsshogi";
import PageHead from "../components/PageHead.vue";
import WaitBar from "../components/WaitBar.vue";
import { useAutoNext } from "../autoNext";
import { lang, t } from "../lang";
import { moveText } from "../../core/notation";
import { api, toast } from "../api";
import { route } from "../router";
import ShogiBoard from "../components/ShogiBoard.vue";
import Icon from "../components/Icon.vue";

type Accepted = { usi: string; text: string; main: boolean; comment: string };
type DrillPos = { sfen: string; key: string; depth: number; path: number[]; lastMove: { prevSfen: string; usi: string } | null; accepted: Accepted[]; lastComment: string; isNew: boolean };
type DrillData = { title: string; total: number; due: number; positions: DrillPos[] };
type Result = { correct: boolean; main: boolean; accepted: Accepted[]; dueAt: number };

const id = Number(route.params[0]) || 0;
const side = ref<"black" | "white">(route.query.get("side") === "white" ? "white" : "black");
const all = ref(false);
const data = ref<DrillData | null>(null);
const error = ref("");
const queue = ref<DrillPos[]>([]);
const index = ref(0);
const round = ref(0);
const result = ref<Result | null>(null);
const played = ref("");
const busy = ref(false);
const answered = ref(0);
const right = ref(0);
const missed = new Set<string>();

const { wait, start: moveOn, stop } = useAutoNext(() => next());
/** The last right answer with its reason. */
const before = ref<Accepted | null>(null);
const LastNote = () => [h("div", { class: "cap" }, t("studyDrill.theMoveBefore")), h("p", { class: "comment" }, [h("b", { lang: "ja" }, before.value!.text), " " + before.value!.comment])];
const mark = computed(() => (side.value === "black" ? "☗" : "☖"));

const pos = computed(() => queue.value[index.value] ?? null);
const shownSfen = computed(() => {
  if (!pos.value) return "";
  if (!result.value) return pos.value.sfen;
  const p = Position.newBySFEN(pos.value.sfen)!;
  const m = p.createMoveByUSI(played.value);
  if (m) p.doMove(m);
  return p.sfen;
});

async function load() {
  stop();
  before.value = null;
  error.value = "";
  try {
    data.value = await api.get<DrillData>(`/api/studies/${id}/drill?side=${side.value}${all.value ? "&all=1" : ""}`);
  } catch (e) {
    error.value = String(e instanceof Error ? e.message : e);
    return;
  }
  queue.value = [...data.value.positions];
  index.value = 0;
  result.value = null;
  missed.clear();
}
function setSide(s: "black" | "white") {
  side.value = s;
  history.replaceState(null, "", `#/drill/${id}?side=${s}`);
  void load();
}
function practiseAll() {
  all.value = true;
  void load();
}

async function answer(usi: string) {
  if (!pos.value || result.value) return;
  busy.value = true;
  played.value = usi;
  try {
    result.value = await api.post<Result>(`/api/studies/${id}/drill`, { side: side.value, sfen: pos.value.sfen, usi });
    // Count first tries only; a re-asked miss doesn't change the score.
    if (!missed.has(pos.value.key)) {
      answered.value++;
      if (result.value.correct) right.value++;
    }
    if (!result.value.correct && !missed.has(pos.value.key)) {
      missed.add(pos.value.key);
      queue.value.push(pos.value);
    }
    const hit = result.value.accepted.find((a) => a.usi === usi);
    before.value = hit?.comment ? hit : null;
    if (result.value.correct) moveOn(1800);
  } catch (e) {
    toast(String(e instanceof Error ? e.message : e));
    played.value = "";
  } finally {
    busy.value = false;
  }
}
function next() {
  stop();
  result.value = null;
  played.value = "";
  index.value++;
  round.value++;
}
const dueText = (at: number) => {
  const d = Math.round((at - Date.now()) / 86_400_000);
  return d <= 0 ? t("studyDrill.nextTimeInAFew") : t("studyDrill.nextTimeInDay", { d }, d);
};

function onKey(e: KeyboardEvent) {
  const t = e.target as HTMLElement;
  if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT") return;
  if (result.value && (e.key === "Enter" || e.key === "ArrowRight" || e.key === " ")) {
    e.preventDefault();
    next();
  }
}
onMounted(() => {
  window.addEventListener("keydown", onKey);
  void load();
});
onUnmounted(() => window.removeEventListener("keydown", onKey));
</script>

<style scoped>
.title {
  font-size: 18px;
}
.seg {
  display: inline-flex;
  gap: 4px;
}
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
.box {
  padding: 12px 0 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
}
.spread {
  justify-content: space-between;
}
.verdict.good {
  color: var(--good);
}
.verdict.bad {
  color: var(--bad);
}
.mv {
  display: flex;
  gap: 10px;
  align-items: baseline;
}
.side :deep(.comment),
.empty :deep(.comment) {
  margin: 0;
  white-space: pre-wrap;
  border-left: 3px solid var(--accent);
  padding-left: 10px;
}
.before {
  margin-top: 8px;
  color: var(--muted);
}
</style>
