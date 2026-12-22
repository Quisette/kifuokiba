<template>
  <div class="page" :lang="htmlLang">
    <PageHead :title="lesson?.title ?? 'Lesson'" :jp="lessonLang === 'ja' || lesson?.jp === lesson?.title ? '' : lesson?.jp">
      <template v-if="lesson" #sub>{{ lesson.summary }}</template>
      <LangPicker />
      <a class="btn small" href="#/learn">{{ say("レッスン一覧", "All lessons", "所有課程") }}</a>
    </PageHead>
    <div v-if="!lesson" class="empty">{{ say("そのレッスンはありません。", "There is no such lesson.", "沒有這一課。") }} <a href="#/learn">{{ say("レッスン一覧", "All lessons", "所有課程") }}</a></div>
    <div v-else-if="!loaded" class="empty">{{ say("読み込み中…", "Loading…", "載入中…") }}</div>
    <div v-else class="layout">
      <div class="board">
        <ShogiBoard
          :key="`${index}:${turn}:${round}`"
          :sfen="sfen"
          :last-move="lastMove"
          :arrows="arrows"
          :allow-move="step.kind === 'play' && state === 'ask' && !over"
          :flip="flip"
          :black-name="flip ? say('相手', 'Opponent', '對方') : say('あなた', 'You', '你')"
          :white-name="flip ? say('あなた', 'You', '你') : say('相手', 'Opponent', '對方')"
          :max-height="620"
          @move="answer"
        />
      </div>
      <div class="side">
        <section v-if="over" class="panel box">
          <div class="verdict good" role="status">{{ say("レッスン完了", "Lesson done", "這一課完成了") }}</div>
          <p v-if="message" class="text">{{ message }}</p>
          <div class="row">
            <a v-if="following" class="btn primary" :href="`#/lesson/${following.id}`">{{ say("次へ：", "Next: ", "下一課：") }}{{ following.title }}</a>
            <a v-else class="btn primary" href="#/learn">{{ say("レッスン一覧", "All lessons", "所有課程") }}</a>
            <button type="button" class="btn" @click="open(0)">{{ say("もう一度", "Do it again", "再上一次") }}</button>
          </div>
          <template v-if="lesson.related?.length">
            <div class="cap">{{ say("アプリで続ける", "Go on in the app", "在程式裡繼續") }}</div>
            <a v-for="l in lesson.related" :key="l.href" :href="l.href">{{ l.label }}</a>
          </template>
          <template v-if="lesson.reading?.length">
            <div class="cap">{{ say("もっと読む", "Further reading", "延伸閱讀") }}</div>
            <a v-for="l in lesson.reading" :key="l.href" :href="l.href" target="_blank" rel="noopener noreferrer">{{ l.label }}</a>
          </template>
        </section>
        <section v-else class="panel box">
          <ol class="steps" :aria-label="say('ステップ', 'Steps', '小節')">
            <li v-for="(_, i) in lesson.steps" :key="i">
              <button type="button" :class="{ on: i === index }" :aria-current="i === index ? 'step' : undefined" :aria-label="say(`ステップ ${i + 1}`, `Step ${i + 1}`, `第 ${i + 1} 節`)" :disabled="i > furthest" @click="open(i)">{{ i + 1 }}</button>
            </li>
          </ol>
          <template v-if="step.kind === 'text'">
            <p v-for="(t, i) in step.text.split('\n\n')" :key="i" class="text">{{ t }}</p>
          </template>
          <template v-else>
            <div class="prompt">{{ prompt }}</div>
            <div v-if="step.kind === 'choose'" class="choices">
              <button
                v-for="(c, i) in step.choices"
                :key="i"
                type="button"
                class="btn choice"
                :class="{ right: state === 'right' && c.right, wrong: picked === i && !c.right }"
                :disabled="state === 'right'"
                @click="choose(i)"
                @mouseenter="pointed = i"
                @mouseleave="pointed = -1"
                @focus="pointed = i"
                @blur="pointed = -1"
              >
                {{ choiceText(c) }}
              </button>
            </div>
          </template>
          <div role="status" class="feedback">
            <div v-if="state === 'right'" class="verdict good">✓ {{ shown ? say("この手です", "This is the move", "就是這一手") : say("正解", "Right", "正確") }}</div>
            <div v-else-if="state === 'wrong'" class="verdict bad">✗ {{ say("これではありません", "Not this one", "不是這個") }}</div>
            <p v-if="message" class="text">{{ message }}</p>
            <p v-if="hinted && state !== 'right' && step.kind === 'play'" class="text hint"><b>{{ say("ヒント：", "Hint.", "提示：") }}</b> {{ step.turns[turn].hint }}</p>
          </div>
          <WaitBar :ms="wait" />
          <div class="row">
            <button v-if="step.kind === 'play' && state === 'wrong'" type="button" class="btn primary" @click="retry">{{ say("もう一度指す", "Try again", "再試一次") }}</button>
            <template v-if="step.kind === 'play' && (state === 'ask' || state === 'wrong')">
              <button v-if="!hinted" type="button" class="btn" @click="hinted = true">{{ say("ヒント", "Hint", "提示") }}</button>
              <button v-if="hinted || state === 'wrong'" type="button" class="btn" @click="show">{{ say("答えを見る", "Show the move", "直接看答案") }}</button>
            </template>
            <!-- A right answer moves on by itself; an answer that was shown waits. -->
            <button v-if="step.kind === 'text' || (state === 'right' && lastTurn && shown)" type="button" class="btn primary" @click="next">{{ index === lesson.steps.length - 1 ? say("完了", "Finish", "完成") : say("次へ →", "Next →", "下一節 →") }}</button>
            <span v-if="step.kind === 'play' && step.turns.length > 1" class="muted small">{{ say(`${turn + 1}／${step.turns.length} 手目`, `Move ${turn + 1} of ${step.turns.length}`, `第 ${turn + 1}／${step.turns.length} 手`) }}</span>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// One lesson: text and board steps, judged here with core/lesson.ts. The server
// only keeps how far the lesson got.
import { computed, onMounted, onUnmounted, ref, shallowRef } from "vue";
import { Color, Position } from "tsshogi";
import LangPicker from "../components/LangPicker.vue";
import PageHead from "../components/PageHead.vue";
import ShogiBoard from "../components/ShogiBoard.vue";
import WaitBar from "../components/WaitBar.vue";
import { useAutoNext } from "../autoNext";
import { api, toast, type LessonProgress } from "../api";
import { route } from "../router";
import { htmlLang, lessonLang, lessons, say } from "../lessonLang";
import { afterMove, answers, meets, missText, type Choice, type ChooseStep, type PlayStep, type Step } from "../../core/lesson";
import { moveText } from "../../core/notation";

const at = lessons.value.findIndex((l) => l.id === route.params[0]);
const lesson = computed(() => (at < 0 ? undefined : lessons.value[at]));
const following = computed(() => (at < 0 ? undefined : lessons.value[at + 1]));

const loaded = ref(false);
const index = ref(0);
const furthest = ref(0);
const over = ref(false);
const turn = ref(0);
/** Bumped to redraw the board as it was after a wrong move. */
const round = ref(0);
const state = ref<"ask" | "wrong" | "right">("ask");
/** Worked out when read, so that it follows a change of language. */
const said = shallowRef<() => string>(() => "");
const message = computed(() => said.value());
const hinted = ref(false);
/** The move was shown rather than found. */
const shown = ref(false);
const picked = ref(-1);
const pointed = ref(-1);
/** The position asked about, and the one on the board (after an answer). */
const asked = ref("");
const sfen = ref("");
const lastMove = ref<{ prevSfen: string; usi: string } | null>(null);
let timer = 0;
const { wait, start: moveOn, stop } = useAutoNext(() => next());

const step = computed<Step>(() => lesson.value!.steps[index.value]);
const lastTurn = computed(() => step.value.kind !== "play" || turn.value === step.value.turns.length - 1);
const prompt = computed(() => {
  const s = step.value;
  return s.kind === "text" ? "" : ((s.kind === "play" && s.turns[turn.value].prompt) || s.prompt);
});
// You sit at the bottom: the board turns when a step has you play ☖.
const flip = computed(() => step.value.kind === "play" && Position.newBySFEN(step.value.sfen)?.color === Color.WHITE);
const arrows = computed(() => {
  const s = step.value;
  if (over.value) return [];
  if (s.kind === "text") return (s.arrows ?? []).map((usi) => ({ usi }));
  if (s.kind !== "choose") return [];
  const one = pointed.value >= 0 ? pointed.value : picked.value;
  return (one >= 0 ? [s.choices[one]] : s.choices).flatMap((c) => (c.usi ? [{ usi: c.usi }] : []));
});
const choiceText = (c: Choice) => c.text ?? moveText(step.value.sfen, c.usi!);

function open(i: number) {
  clearTimeout(timer);
  stop();
  over.value = false;
  index.value = i;
  furthest.value = Math.max(furthest.value, i);
  turn.value = 0;
  ask(step.value.sfen, null);
  said.value = () => "";
  save(i, false);
}
function ask(position: string, last: typeof lastMove.value) {
  asked.value = sfen.value = Position.newBySFEN(position)!.sfen;
  lastMove.value = last;
  state.value = "ask";
  hinted.value = shown.value = false;
  picked.value = pointed.value = -1;
  round.value++;
}
function save(i: number, done: boolean) {
  api.put(`/api/lessons/${lesson.value!.id}`, { step: i, done }).catch((e) => toast(`${say("進み具合を保存できませんでした", "Progress not saved", "進度沒有存到")}: ${e instanceof Error ? e.message : e}`));
}

function answer(usi: string) {
  const s = step.value;
  if (s.kind !== "play" || state.value !== "ask") return;
  const t = s.turns[turn.value];
  const after = afterMove(asked.value, usi);
  if (!after) return;
  sfen.value = after.sfen;
  lastMove.value = { prevSfen: asked.value, usi };
  if (!meets(asked.value, usi, t.goal)) {
    state.value = "wrong";
    const position = asked.value;
    const n = turn.value;
    said.value = () => (step.value as PlayStep).turns[n].wrong?.[usi] ?? missText(position, usi, t.goal, lessonLang.value);
    return;
  }
  state.value = "right";
  if (!t.reply) {
    said.value = () => (step.value as PlayStep).done;
    if (!shown.value) moveOn(message.value);
    return;
  }
  said.value = () => "";
  const reply = t.reply;
  timer = window.setTimeout(() => {
    const next = afterMove(after.sfen, reply)!;
    turn.value++;
    ask(next.sfen, { prevSfen: after.sfen, usi: reply });
    const text = moveText(after.sfen, reply);
    said.value = () => say(`正解。相手の応手は ${text} です。`, `Right. The answer: ${text}.`, `正確。對方的應手：${text}。`);
  }, 800);
}
function retry() {
  const kept = hinted.value;
  const before = lastMoveBefore();
  ask(asked.value, before);
  hinted.value = kept;
  said.value = () => "";
}
/** The opponent's reply that led to this turn, to mark it again after a retry. */
function lastMoveBefore() {
  const s = step.value;
  if (s.kind !== "play" || !turn.value) return null;
  let pos = s.sfen;
  for (const [i, t] of s.turns.slice(0, turn.value).entries()) {
    const mid = afterMove(pos, answers(pos, t.goal)[0])!.sfen;
    if (i === turn.value - 1) return afterMove(mid, t.reply!)?.sfen === asked.value ? { prevSfen: mid, usi: t.reply! } : null;
    pos = afterMove(mid, t.reply!)!.sfen;
  }
  return null;
}
function show() {
  const s = step.value;
  if (s.kind !== "play") return;
  const usi = answers(asked.value, s.turns[turn.value].goal)[0];
  retry();
  shown.value = true;
  answer(usi);
}
function choose(i: number) {
  const s = step.value;
  if (s.kind !== "choose" || state.value === "right") return;
  const c = s.choices[i];
  picked.value = i;
  pointed.value = -1;
  state.value = c.right ? "right" : "wrong";
  said.value = () => (step.value as ChooseStep).choices[i].why;
  if (c.right) moveOn(message.value);
}
function next() {
  stop();
  if (index.value < lesson.value!.steps.length - 1) return open(index.value + 1);
  save(index.value, true);
  over.value = true;
}

function onKey(e: KeyboardEvent) {
  const t = e.target as HTMLElement;
  // On a button or a link, Enter and Space are for that.
  if (["INPUT", "TEXTAREA", "SELECT", "BUTTON", "A"].includes(t.tagName) || over.value || !loaded.value) return;
  if (e.key !== "Enter" && e.key !== "ArrowRight" && e.key !== " ") return;
  if (step.value.kind === "text" || (state.value === "right" && lastTurn.value)) {
    e.preventDefault();
    next();
  } else if (state.value === "wrong" && step.value.kind === "play") {
    e.preventDefault();
    retry();
  }
}
onMounted(async () => {
  window.addEventListener("keydown", onKey);
  if (!lesson.value) return;
  const p = await api.get<LessonProgress[]>("/api/lessons").then(
    (all) => all.find((x) => x.lesson === lesson.value!.id),
    () => undefined,
  );
  const last = lesson.value.steps.length - 1;
  furthest.value = p ? (p.done_at ? last : Math.min(p.step, last)) : 0;
  open(p && !p.done_at ? furthest.value : 0);
  loaded.value = true;
});
onUnmounted(() => {
  clearTimeout(timer);
  window.removeEventListener("keydown", onKey);
});
</script>

<style scoped>
/* Keep the whole board and the hand below it on a phone's screen. */
@media (max-width: 700px) {
  .page :deep(.sub) {
    display: none;
  }
  .page :deep(.page-head) {
    gap: 8px;
    margin-bottom: 12px;
  }
  .page :deep(.titles) {
    flex-basis: 0;
  }
  .page :deep(h1) {
    font-size: 22px;
  }
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(300px, 1fr);
  gap: 36px;
  align-items: start;
}
.box {
  padding: 12px 0 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
/* What to do comes before the board when they are stacked. */
@media (max-width: 1000px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
  }
  .side {
    order: -1;
  }
}
.steps {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  list-style: none;
  margin: 0;
  padding: 0;
}
.steps button {
  font: inherit;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 1px solid var(--line-2);
  border-radius: 5px;
  background: var(--panel);
  color: var(--text);
  cursor: pointer;
}
.steps button.on {
  background: var(--select);
  border-color: var(--select);
  color: var(--on-select);
  font-weight: 700;
}
.steps button:disabled {
  border-color: var(--line-soft);
  color: var(--muted);
  cursor: default;
}
.text {
  margin: 0;
  font-size: 16px;
  line-height: 1.7;
  max-width: 60ch;
}
.prompt {
  line-height: 1.4;
}
.choices {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
}
@media (max-width: 700px) {
  .choices {
    flex-flow: row wrap;
  }
}
.choice {
  min-height: 44px;
  font-size: 16px;
  text-align: left;
  white-space: normal;
}
.choice:disabled {
  opacity: 1;
  color: var(--muted);
}
.choice.right {
  border-color: var(--good);
  color: var(--good);
  font-weight: 700;
}
.choice.wrong {
  border-color: var(--bad);
  color: var(--bad);
}
.feedback {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.feedback:empty {
  display: none;
}
.verdict.good {
  color: var(--good);
}
.verdict.bad {
  color: var(--bad);
}
.row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
}
</style>
