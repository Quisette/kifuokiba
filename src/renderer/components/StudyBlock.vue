<template>
  <figure class="note-board study-block panel">
    <div v-if="error" class="muted">{{ error }}</div>
    <template v-else-if="study">
      <div class="title serif">{{ study.title }}</div>
      <ShogiBoard :sfen="line[idx].sfen" :last-move="idx ? { prevSfen: line[idx].prevSfen, usi: line[idx].usi } : null" :max-height="420" />
      <figcaption>
        <button type="button" class="btn small" :aria-label="$t('common.previousMove')" :disabled="idx === 0" @click="idx--"><Icon name="chevron_left" /></button>
        <button type="button" class="btn small" :aria-label="$t('common.nextMove')" :disabled="idx === line.length - 1" @click="idx++"><Icon name="chevron_right" /></button>
        <span class="serif">{{ idx ? `${nth(line[idx].ply)} ${line[idx].text}` : $t("common.start") }}</span>
        <button v-for="a in line[idx].alts" :key="a.index" type="button" class="alt" :title="$t('common.switchToTheVariation', { a: a.text })" @click="switchTo(idx, a.index)">
          {{ $t("common.branch", { move: a.text }) }}
        </button>
        <a :href="`#/board/${id}?ply=${idx}${path.length ? '&path=' + path.join('.') : ''}`" class="muted">{{ $t("studyBlock.openStudy") }}<Icon name="arrow_forward" /></a>
      </figcaption>
      <p v-if="line[idx].comment" class="comment">{{ line[idx].comment }}</p>
    </template>
    <div v-else class="muted">{{ $t("studyBlock.loadingStudy") }}</div>
  </figure>
</template>

<script setup lang="ts">
// A saved study inside a notebook page: step through its lines, switch to
// variations at 変 chips, and read the comment on each move. Read-only.
import { computed, onMounted, ref } from "vue";
import { Position, formatMove } from "tsshogi";
import { api } from "../api";
import { MoveTree, selectedLine } from "../../core/movetree";
import ShogiBoard from "./ShogiBoard.vue";
import { nth, t } from "../lang";
import Icon from "./Icon.vue";

const props = defineProps<{ id: number }>();
const study = ref<{ title: string; start_sfen: string; tree: MoveTree } | null>(null);
const error = ref("");
const path = ref<number[]>([]);
const idx = ref(0);

const line = computed(() => {
  const st = study.value!;
  const nodes = selectedLine(st.tree, path.value);
  const pos = Position.newBySFEN(st.start_sfen)!;
  const first = Number(st.start_sfen.split(" ")[3] ?? 1) - 1;
  const out = [{ sfen: pos.sfen, prevSfen: "", usi: "", text: "", ply: first, comment: st.tree.comment ?? "", alts: [] as { index: number; text: string }[] }];
  for (let d = 1; d < nodes.length; d++) {
    const parent = nodes[d - 1].node;
    const { node, index } = nodes[d];
    const alts = parent.children.flatMap((c, i) => {
      const m = i === index ? null : pos.createMoveByUSI(c.usi);
      return m ? [{ index: i, text: formatMove(pos, m) }] : [];
    });
    const m = pos.createMoveByUSI(node.usi);
    if (!m) break;
    const prevSfen = pos.sfen;
    const text = formatMove(pos, m);
    pos.doMove(m);
    out.push({ sfen: pos.sfen, prevSfen, usi: node.usi, text, ply: out[d - 1].ply + 1, comment: node.comment ?? "", alts });
  }
  return out;
});

function switchTo(depth: number, index: number) {
  path.value = [...selectedLine(study.value!.tree, path.value).slice(1, depth).map((n) => n.index), index];
}

onMounted(async () => {
  if (!props.id) {
    error.value = t("studyBlock.thisStudyBlockHasNo");
    return;
  }
  try {
    study.value = await api.get(`/api/studies/${props.id}`);
  } catch {
    error.value = t("studyBlock.studyIsntInTheLibrary", { id: props.id });
  }
});
</script>

<style scoped>
.note-board {
  margin: 14px 0;
  padding: 12px;
  max-width: 760px;
}
.title {
  font-size: 16px;
  margin-bottom: 8px;
}
figcaption {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-top: 8px;
  flex-wrap: wrap;
}
.alt {
  font: inherit;
  font-size: 12px;
  color: var(--muted);
  background: var(--panel-2);
  border: 1px solid var(--line-2);
  border-radius: 4px;
  padding: 1px 6px;
  cursor: pointer;
}
.alt:hover {
  border-color: var(--accent);
  color: var(--text);
}
.comment {
  margin: 8px 0 0;
  white-space: pre-wrap;
  font-size: 14px;
}
</style>
