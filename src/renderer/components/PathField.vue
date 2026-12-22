<template>
  <div class="path-field">
    <label class="field">
      {{ label }}
      <input v-model="path" :placeholder="placeholder" />
    </label>
    <button v-if="canPick" type="button" class="btn" :aria-label="$t('settings.chooseFor', { label })" @click="choose">
      <Icon name="folder_open" />{{ $t("settings.choose") }}
    </button>
  </div>
</template>

<script setup lang="ts">
import type { PickKind } from "../../core/pick";
import { canPick, pick } from "../pick";
import Icon from "./Icon.vue";

const props = defineProps<{ label: string; kind: PickKind; placeholder?: string }>();
const path = defineModel<string>({ required: true });
async function choose() {
  const [chosen] = await pick(props.kind, path.value);
  if (chosen) path.value = chosen;
}
</script>

<style scoped>
.path-field {
  display: flex;
  gap: 8px;
  align-items: flex-end;
}
.field {
  flex: 1;
  min-width: 0;
}
.btn {
  flex: none;
}
</style>
