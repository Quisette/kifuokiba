<template>
  <div class="page" :lang="htmlLang">
    <PageHead :title="say('入門', 'Learn', '入門課程')" :jp="lessonLang === 'en' ? '入門' : ''">
      <template #sub>
        <template v-if="progress">{{ finished ? say(`${LESSONS.length} レッスン中 ${finished} 完了。`, `${finished} of ${LESSONS.length} lessons done.`, `${LESSONS.length} 課中已完成 ${finished} 課。`) : say("駒の動かし方から最初の戦法まで。将棋を知らなくても始められます。", "From how the pieces move to your first openings. No experience needed.", "從棋子的走法到最初的戰法，不需要任何經驗。") }}</template>
      </template>
      <LangPicker />
      <a class="btn" href="#/joseki">{{ say("定跡", "Opening lines", "定跡") }}</a>
      <a v-if="progress && next" class="btn primary" :href="`#/lesson/${next.id}`">{{ progress.size ? say(`続きから：${next.title}`, `Go on: ${next.title}`, `繼續：${next.title}`) : say("最初のレッスンから始める", "Start with the first lesson", "從第一課開始") }}</a>
    </PageHead>
    <div v-if="error" class="empty">{{ error }}</div>
    <div v-else-if="!progress" class="empty">{{ say("読み込み中…", "Loading…", "載入中…") }}</div>
    <template v-else>
      <div class="bar" role="progressbar" :aria-label="say('完了したレッスン', 'Lessons done', '已完成的課')" :aria-valuenow="finished" aria-valuemin="0" :aria-valuemax="LESSONS.length"><span :style="{ width: (100 * finished) / LESSONS.length + '%' }"></span></div>
      <div class="chapters">
        <section v-for="(c, i) in chapters" :key="i" class="panel chapter">
          <h2><span class="n">{{ i + 1 }}</span> {{ c.title }}<span v-if="lessonLang !== 'ja' && c.jp !== c.title" class="jp" lang="ja">{{ c.jp }}</span></h2>
          <ul>
            <li v-for="l in c.lessons" :key="l.id">
              <a :href="`#/lesson/${l.id}`" :class="{ next: l === next }">
                <span class="mark-col">
                  <span v-if="progress.get(l.id)?.done_at" class="res win" role="img" :aria-label="say('完了', 'Done', '已完成')">○</span>
                </span>
                <span class="what">
                  <span class="title">{{ l.title }}<span v-if="lessonLang !== 'ja' && l.jp !== l.title" class="jp" lang="ja">{{ l.jp }}</span></span>
                  <span class="muted small">{{ l.summary }}</span>
                </span>
                <span class="muted small state">{{ state(l) }}</span>
              </a>
            </li>
          </ul>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
// The course: chapters of lessons, what's done, and where to go on.
import { computed, onMounted, ref } from "vue";
import LangPicker from "../components/LangPicker.vue";
import PageHead from "../components/PageHead.vue";
import { api, type LessonProgress } from "../api";
import { LESSONS } from "../../core/lessons/index";
import { chapters, htmlLang, lessonLang, lessons, say } from "../lessonLang";
import type { Lesson } from "../../core/lesson";

const progress = ref<Map<string, LessonProgress> | null>(null);
const error = ref("");
onMounted(async () => {
  try {
    progress.value = new Map((await api.get<LessonProgress[]>("/api/lessons")).map((p) => [p.lesson, p]));
  } catch (e) {
    error.value = String(e instanceof Error ? e.message : e);
  }
});

const finished = computed(() => LESSONS.filter((l) => progress.value?.get(l.id)?.done_at).length);
// The lesson left half-way most recently (the list is newest first), or else the first one not done.
const next = computed(() => {
  const open = [...(progress.value?.values() ?? [])].find((p) => !p.done_at && p.step > 0);
  return lessons.value.find((l) => l.id === open?.lesson) ?? lessons.value.find((l) => !progress.value?.get(l.id)?.done_at);
});
function state(l: Lesson): string {
  const p = progress.value?.get(l.id);
  return p && !p.done_at && p.step > 0 ? say(`${p.step + 1}／${l.steps.length} ステップ`, `step ${p.step + 1} of ${l.steps.length}`, `第 ${p.step + 1}／${l.steps.length} 節`) : say(`${l.steps.length} ステップ`, `${l.steps.length} steps`, `${l.steps.length} 節`);
}
</script>

<style scoped>
.bar {
  height: 6px;
  margin-bottom: 26px;
  background: var(--line-soft);
  border-radius: 3px;
  overflow: hidden;
}
.bar span {
  display: block;
  height: 100%;
  background: var(--good);
}
.chapters {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 380px), 1fr));
  gap: 30px 36px;
  align-items: start;
}
.chapter {
  padding-top: 12px;
}
.n {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.jp {
  margin-left: 0.6em;
  font-size: 13px;
  font-weight: 500;
  color: var(--muted);
}
ul {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
}
li + li {
  border-top: 1px solid var(--line-soft);
}
li a {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr) auto;
  gap: 8px;
  align-items: center;
  padding: 10px 6px;
  color: var(--text);
  text-decoration: none;
}
li a:hover {
  background: var(--row-alt);
}
li a.next .title {
  text-decoration: underline;
  text-underline-offset: 4px;
}
.what {
  display: flex;
  flex-direction: column;
}
.title {
  font-weight: 700;
}
.state {
  white-space: nowrap;
}
</style>
