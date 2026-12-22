<template>
  <header class="page-head">
    <div class="titles">
      <h1>{{ title }}<span v-if="jp && lang === 'en'" class="jp" lang="ja">{{ jp }}</span></h1>
      <p v-if="$slots.sub" class="sub"><slot name="sub"></slot></p>
    </div>
    <div v-if="$slots.default" class="tools"><slot></slot></div>
  </header>
</template>

<script setup lang="ts">
// The top of every page: title, its Japanese name when the app is in English, one line of context, and
// the page's controls on the right.
import { lang } from "../lang";

defineProps<{ title: string; jp?: string }>();
</script>

<style scoped>
.page-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 14px 24px;
  margin-bottom: 22px;
}
.titles {
  min-width: 0;
  flex: 1 1 320px;
}
.jp {
  margin-left: 0.6em;
  font-size: 15px;
  font-weight: 500;
  color: var(--muted);
}
.sub {
  margin: 4px 0 0;
  color: var(--muted);
}
.tools {
  min-width: 0;
  max-width: 100%;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 8px;
}
</style>
