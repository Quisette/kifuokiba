<template>
  <div v-if="ms" :key="ms" class="wait" aria-hidden="true"><span :style="{ animationDuration: ms + 'ms' }"></span></div>
</template>

<script setup lang="ts">
// Fills up while the page waits to move on by itself.
defineProps<{ ms: number }>();
</script>

<style scoped>
.wait {
  height: 4px;
  max-width: 220px;
  background: var(--line-soft);
  border-radius: 2px;
  overflow: hidden;
}
.wait span {
  display: block;
  height: 100%;
  background: var(--good);
  transform-origin: left;
  animation: fill linear both;
}
@keyframes fill {
  from {
    transform: scaleX(0);
  }
}
@media (prefers-reduced-motion: reduce) {
  .wait span {
    animation: none;
  }
}
</style>
