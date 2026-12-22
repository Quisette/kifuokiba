<template>
  <div class="page">
    <PageHead :title="$t('common.learn')" jp="入門">
      <template #sub>
        <template v-if="progress">{{ finished ? $t("learn.ofLessonsDone", { finished, lessons: LESSONS.length }) : $t("learn.fromHowThePiecesMove") }}</template>
      </template>
      <a class="btn" href="#/joseki">{{ $t("common.openingLines") }}</a>
      <a v-if="progress && next" class="btn primary" :href="`#/lesson/${next.id}`">{{ progress.size ? $t("learn.goOn", { title: next.title }) : $t("learn.startWithTheFirstLesson") }}</a>
    </PageHead>
    <div v-if="error" class="empty">{{ error }}</div>
    <div v-else-if="!progress" class="empty">{{ $t("common.loading") }}</div>
    <template v-else>
      <div class="bar" role="progressbar" :aria-label="$t('learn.lessonsDone')" :aria-valuenow="finished" aria-valuemin="0" :aria-valuemax="LESSONS.length"><span :style="{ width: (100 * finished) / LESSONS.length + '%' }"></span></div>
      <div class="chapters">
        <section v-for="(c, i) in chapters" :key="i" class="panel chapter">
          <h2><span class="n">{{ i + 1 }}</span> {{ c.title }}<span v-if="lang !== 'ja' && c.jp !== c.title" class="jp" lang="ja">{{ c.jp }}</span></h2>
          <ul>
            <li v-for="l in c.lessons" :key="l.id">
              <a :href="`#/lesson/${l.id}`" :class="{ next: l === next }">
                <span class="mark-col">
                  <span v-if="progress.get(l.id)?.done_at" class="res win" role="img" :aria-label="$t('learn.done')">○</span>
                </span>
                <span class="what">
                  <span class="title">{{ l.title }}<span v-if="lang !== 'ja' && l.jp !== l.title" class="jp" lang="ja">{{ l.jp }}</span></span>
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
import PageHead from "../components/PageHead.vue";
import { api, type LessonProgress } from "../api";
import { LESSONS } from "../../core/lessons/index";
import { lang, t } from "../lang";
import { chapters, lessons } from "../course";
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
  return p && !p.done_at && p.step > 0 ? t("learn.stepOf", { step: p.step + 1, steps: l.steps.length }) : t("learn.steps", { steps: l.steps.length });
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
