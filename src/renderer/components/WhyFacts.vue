<template>
  <div class="why">
    <div class="cap">{{ title }}</div>
    <ul>
      <li v-for="f in facts" :key="f.kind">{{ f.text }}</li>
    </ul>
  </div>
</template>

<script setup lang="ts">
// Checked facts about a mistake (see src/core/why.ts).
defineProps<{ title: string; facts: { kind: string; text: string }[] }>();
</script>

<style scoped>
.why {
  margin: 12px 0;
  padding: 10px 14px;
  background: var(--panel-2);
}
ul {
  margin: 4px 0 0;
  padding-left: 18px;
  line-height: 1.7;
}
</style>
