<template>
  <div class="langs" role="group" aria-label="言語 Language">
    <button v-for="l in LANGS" :key="l.id" type="button" class="btn small" :class="{ on: l.id === lessonLang }" :aria-pressed="l.id === lessonLang" :lang="l.html" @click="setLessonLang(l.id)">{{ l.name }}</button>
  </div>
</template>

<script setup lang="ts">
// Chooses the language of the learning pages.
import { LANGS, lessonLang, setLessonLang } from "../lessonLang";
</script>

<style scoped>
.langs {
  display: inline-flex;
  gap: 4px;
}
</style>
