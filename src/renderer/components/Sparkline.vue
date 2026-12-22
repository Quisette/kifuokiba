<template>
  <svg class="spark" viewBox="0 0 100 28" preserveAspectRatio="none" role="img" :aria-label="$t('sparkline.winningChancesOverTheGame', { values: values.at(-1) })">
    <polygon :points="`0,14 ${pts} 100,14`" />
    <line x1="0" y1="14" x2="100" y2="14" />
    <polyline :points="pts" />
  </svg>
</template>

<script setup lang="ts">
// A game's winning chances (0–100, mine) as a small curve around the 50% line.
import { computed } from "vue";

const props = defineProps<{ values: number[] }>();
const pts = computed(() => props.values.map((v, i) => `${((i / Math.max(1, props.values.length - 1)) * 100).toFixed(1)},${(27 - v * 0.26).toFixed(1)}`).join(" "));
</script>

<style scoped>
.spark {
  display: block;
  width: 100%;
  height: 30px;
}
polygon {
  fill: rgb(var(--good-rgb) / 0.14);
}
line {
  stroke: var(--line-2);
  vector-effect: non-scaling-stroke;
}
polyline {
  fill: none;
  stroke: var(--good);
  stroke-width: 1.75;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}
</style>
