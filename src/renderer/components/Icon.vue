<template>
  <svg class="icon" viewBox="0 -960 960 960" aria-hidden="true"><path :d="ICONS[name]" /></svg>
</template>

<script setup lang="ts">
// A Material icon, sized by the text around it. It says nothing by itself: a
// button with only an icon needs an aria-label and a title.
import { ICONS, type IconName } from "../icons";
defineProps<{ name: IconName }>();
</script>

<style scoped>
.icon {
  display: inline-block;
  width: 1.3em;
  height: 1.3em;
  flex: none;
  fill: currentColor;
  vertical-align: -0.28em;
}
</style>
