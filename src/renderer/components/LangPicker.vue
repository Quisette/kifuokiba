<template>
  <div class="langs" role="group" aria-label="言語 Language 語言">
    <button v-for="l in LANGS" :key="l.id" type="button" class="btn small" :class="{ on: l.id === lang }" :aria-pressed="l.id === lang" :lang="l.html" @click="setLang(l.id)">{{ l.name }}</button>
  </div>
</template>

<script setup lang="ts">
// Chooses the language of the app.
import { lang, LANGS, setLang } from "../lang";
</script>

<style scoped>
.langs {
  display: inline-flex;
  gap: 4px;
}
</style>
