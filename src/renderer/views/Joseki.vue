<template>
  <div class="page" :lang="htmlLang">
    <PageHead :title="say('定跡', 'Opening lines', '定跡')" :jp="lessonLang === 'en' ? '定跡' : ''">
      <template #sub>{{ say(`${total} の定跡。検討盤で並べるか、暗記して指してみましょう。`, `${total} openings. Browse one on the study board, or drill it from memory.`, `${total} 個定跡。可以在研究盤上排，或背著下。`) }}</template>
      <LangPicker />
      <input v-model="filter" type="search" class="find" :placeholder="say('定跡を探す（例：四間飛車）', 'Find an opening, 四間飛車', '找定跡，例如 四間飛車')" :aria-label="say('定跡を探す', 'Find an opening', '找定跡')" />
      <a class="btn" href="#/learn">{{ say("入門へ戻る", "Back to Learn", "回到入門") }}</a>
    </PageHead>
    <div v-if="!groups.length" class="empty">{{ say("その名前の定跡はありません。", "No opening by that name.", "沒有這個名稱的定跡。") }}</div>
    <div class="groups">
      <section v-for="g in groups" :key="g.title" class="panel group">
        <h2><span lang="ja" :class="{ jp: english }">{{ g.jp }}</span><span lang="en" :class="{ jp: !english }">{{ g.title }}</span></h2>
        <ul>
          <li v-for="j in g.items" :key="j.id">
            <div class="what">
              <span class="title"><span lang="ja" :class="{ jp: english }">{{ j.jp }}</span><span lang="en" :class="{ jp: !english }">{{ j.title }}</span></span>
              <span class="muted small">
                {{ j.side === "black" ? "☗" : "☖" }} · {{ say(`${j.lines} 変化・${j.count} 手`, `${j.lines} line${j.lines === 1 ? "" : "s"}, ${j.count} moves`, `${j.lines} 條變化、${j.count} 手`) }} ·
                <template v-for="(s, i) in j.sources" :key="s"><a :href="s" target="_blank" rel="noopener noreferrer" :aria-label="say(`${name(g, j)}の出典 ${i + 1}`, `Page ${i + 1} the moves of ${name(g, j)} come from`, `${name(g, j)} 的出處 ${i + 1}`)">{{ i ? i + 1 : say("出典", "source", "出處") }}</a>{{ " " }}</template>
              </span>
              <span v-if="j.positions.length" class="small spots">
                <span class="muted">{{ say("途中の局面", "Later positions", "中途局面") }}</span>
                <a v-for="(_, i) in j.positions" :key="i" :href="browse(j, i)" :aria-label="say(`${name(g, j)}の局面 ${i + 1}`, `Position ${i + 1} of ${name(g, j)}`, `${name(g, j)} 的局面 ${i + 1}`)">{{ i + 1 }}</a>
              </span>
            </div>
            <a v-if="j.moves" class="btn small" :href="browse(j)" :aria-label="say(`${name(g, j)}を並べる`, `Browse ${name(g, j)}`, `排 ${name(g, j)}`)">{{ say("並べる", "Browse", "排棋") }}</a>
            <button v-if="j.moves && (!remote || studyOf(g, j))" type="button" class="btn small" :disabled="!studies || busy" :aria-label="say(`${name(g, j)}を練習する`, `Drill ${name(g, j)}`, `練習 ${name(g, j)}`)" @click="drill(g, j)">{{ say("練習", "Drill", "練習") }}</button>
          </li>
        </ul>
      </section>
    </div>
    <p class="muted small from">
      {{ say("手順の出典：", "The moves were read from ", "棋步出處：") }}<template v-for="(s, i) in JOSEKI_SITES" :key="s.href">{{ i ? say("、", " and ", "、") : "" }}<a :href="s.href" target="_blank" rel="noopener noreferrer"><span lang="ja">{{ s.name }}</span></a></template>{{
        say(
          "。各手の説明（中国語・繁体字）は、出典を参考にこのアプリのために書いたものです。2010〜2020年の内容で、ここではエンジンの検証をしていないため、今では古くなった手順もあります。練習を始めると研究として保存されるので、自由に書きかえられます。",
          ". The reasons for the moves, in Traditional Chinese, were written for this app with those pages as reference. The lines date from 2010 to 2020 and no engine has checked them here, so some are out of date. Drilling an opening first saves it as a study, so you can change it.",
          "。每手的說明是參考出處、為本程式另外寫的。內容是 2010～2020 年的，這裡沒有用引擎驗證過，有些已經過時。開始練習時會存成一份研究，可以自行修改。",
        )
      }}
    </p>
  </div>
</template>

<script setup lang="ts">
// Opening lines: open one on the study board, or save it as a study and drill that.
import { computed, onMounted, ref } from "vue";
import LangPicker from "../components/LangPicker.vue";
import PageHead from "../components/PageHead.vue";
import { api, toast } from "../api";
import { go } from "../router";
import { htmlLang, lessonLang, say } from "../lessonLang";
import { JOSEKI, JOSEKI_SITES, josekiNotes, josekiTree, siteOf, type Joseki, type JosekiGroup } from "../../core/joseki/index";
import { addComments, type MoveTree } from "../../core/movetree";

// A phone may drill studies but not make them.
const remote = !["127.0.0.1", "localhost", "[::1]"].includes(location.hostname);
const total = JOSEKI.reduce((n, g) => n + g.items.length, 0);
const studies = ref<{ id: number; title: string }[] | null>(null);
const busy = ref(false);
const filter = ref("");
const groups = computed(() => {
  const words = filter.value.toLowerCase().split(/\s+/).filter(Boolean);
  return JOSEKI.map((g) => ({ ...g, items: g.items.filter((j) => words.every((w) => `${g.title} ${g.jp} ${j.title} ${j.jp}`.toLowerCase().includes(w))) })).filter((g) => g.items.length);
});
onMounted(async () => {
  studies.value = await api.get<{ id: number; title: string }[]>("/api/studies").catch(() => []);
});

const english = computed(() => lessonLang.value === "en");
const name = (g: JosekiGroup, j: Joseki) => (english.value ? `${g.title}: ${j.title}` : `${g.jp}：${j.jp}`);
const browse = (j: Joseki, at?: number) => `#/board?${new URLSearchParams({ sfen: at === undefined ? j.start : j.positions[at].sfen, moves: at === undefined ? j.moves : j.positions[at].moves, ply: "0", back: "joseki", joseki: at === undefined ? j.id : `${j.id}.${at}`, ...(j.side === "white" ? { flip: "1" } : {}) })}`;
const studyTitle = (g: JosekiGroup, j: Joseki) => `${g.jp}：${j.jp}`;
// Studies saved before the Japanese names were the main ones carry the English one.
const studyOf = (g: JosekiGroup, j: Joseki) => studies.value?.find((s) => s.title === studyTitle(g, j) || s.title === `${g.title}: ${j.title} (${j.jp})`);
async function drill(g: JosekiGroup, j: Joseki) {
  busy.value = true;
  try {
    const tree = josekiTree(j, await josekiNotes(j.id));
    let st: { id: number } | undefined = studyOf(g, j);
    if (!st) {
      tree.comment = [tree.comment, `出典：${siteOf(j.sources[0])} ${j.sources.join(" ")}`].filter(Boolean).join("\n\n");
      st = await api.post<{ id: number }>("/api/studies", { title: studyTitle(g, j), start_sfen: j.start, tree });
    } else if (!remote) {
      // A study saved before the reasons were written gets them, where it has no comment of its own.
      const saved = (await api.get<{ tree: MoveTree }>(`/api/studies/${st.id}`)).tree;
      if (addComments(saved, tree)) await api.put(`/api/studies/${st.id}`, { tree: saved });
    }
    go(`drill/${st.id}?side=${j.side}`);
  } catch (e) {
    toast(String(e instanceof Error ? e.message : e));
    busy.value = false;
  }
}
</script>

<style scoped>
.groups {
  columns: 2 420px;
  column-gap: 36px;
}
.group {
  padding-top: 12px;
  margin-bottom: 30px;
}
h2 {
  break-after: avoid;
}
li {
  break-inside: avoid;
}
h2,
.title {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 0.6em;
}
.jp {
  order: 1;
  font-size: 13px;
  font-weight: 500;
  color: var(--muted);
}
ul {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
}
li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: 8px;
  align-items: center;
  padding: 10px 6px;
}
li + li {
  border-top: 1px solid var(--line-soft);
}
.what {
  display: flex;
  flex-direction: column;
}
.title {
  font-weight: 700;
}
.spots {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
}
.find {
  width: 230px;
}
.from {
  max-width: 70ch;
  margin-top: 28px;
}
</style>
