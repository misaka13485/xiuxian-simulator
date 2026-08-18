<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { rollDraft, useGameStore, type NewGameParams } from '@/store/game';
import { computeDerived } from '@/engine';
import { ATTRIBUTE_NAMES, SPIRIT_ROOT_QUALITIES } from '@/shared/constants';
import { ORIGINS } from '@/world/origins';
import type { GMIntent } from '@/gm/types';

const store = useGameStore();

/* ---------- 车卡 ---------- */
const name = ref('');
const gender = ref<'男' | '女'>('男');
const originIdx = ref(0);
const draft = ref<NewGameParams | null>(null);

function reroll() {
  draft.value = rollDraft(name.value.trim() || '无名散修', gender.value, originIdx.value);
}

function startGame() {
  if (!draft.value) reroll();
  if (!draft.value) return;
  store.newGame(draft.value);
  draft.value = null;
}

/* ---------- 游戏视图数据（收窄非空） ---------- */
const view = computed(() => {
  const c = store.character;
  const s = store.story;
  const g = store.game;
  if (!c || !s || !g) return null;
  const derived = computeDerived(c.attributes, c.realm, c.skills, c.equipment);
  return { c, s, g, derived };
});

const enemyPanel = computed(() => {
  const combat = view.value?.g.combat;
  if (!combat) return null;
  return {
    enemy: combat.enemy,
    round: combat.round,
    active: combat.active,
    log: combat.log.slice(-3),
  };
});

const attrKeys = ['comprehension', 'constitution', 'perception', 'fortune'] as const;

/* ---------- 历史自动滚动 ---------- */
const scrollBox = ref<HTMLElement | null>(null);
watch(
  () => store.history.length,
  async () => {
    await nextTick();
    scrollBox.value?.scrollTo({ top: scrollBox.value.scrollHeight, behavior: 'smooth' });
  },
);

/* ---------- 动作 ---------- */
function pick(intent: GMIntent) {
  store.act(intent);
}

const customInput = ref('');
function sendCustom() {
  const text = customInput.value.trim();
  if (!text) return;
  store.act({ type: 'custom', text });
  customInput.value = '';
}

function hintClass(hint?: 'danger' | 'safe' | 'recommend') {
  return hint ? `choice--${hint}` : '';
}

function pct(v: number, max: number): string {
  if (max <= 0) return '0%';
  return `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
}
</script>

<template>
  <div class="app">
    <!-- ============ 车卡界面 ============ -->
    <div v-if="!store.started" class="creation">
      <h1 class="title">跑团修仙器</h1>
      <p class="subtitle">一命一骰，逆天改命</p>

      <div class="card">
        <div class="field-row">
          <label>道号</label>
          <input v-model="name" class="input" placeholder="无名散修" maxlength="12" />
        </div>

        <div class="field-row">
          <label>性别</label>
          <div class="seg">
            <button :class="{ active: gender === '男' }" @click="gender = '男'">男</button>
            <button :class="{ active: gender === '女' }" @click="gender = '女'">女</button>
          </div>
        </div>

        <div class="field-row col">
          <label>出身</label>
          <div class="origins">
            <button
              v-for="o in ORIGINS"
              :key="o.id"
              class="origin"
              :class="{ active: originIdx === o.id }"
              @click="originIdx = o.id"
            >
              <span class="origin-name">{{ o.name }}</span>
              <span class="origin-desc">{{ o.desc }}</span>
              <span class="origin-ling">灵石 ×{{ o.lingshi }}</span>
            </button>
          </div>
        </div>

        <div v-if="draft" class="roll-result">
          <div class="roll-line">
            <span class="tag">灵根</span>
            <b>{{ draft.spiritRootType }}灵根（{{ draft.spiritRootQuality }}）</b>
            <span class="muted">{{ SPIRIT_ROOT_QUALITIES[draft.spiritRootQuality].desc }}</span>
          </div>
          <div v-if="draft.physique !== '无'" class="roll-line">
            <span class="tag">体质</span>
            <b>{{ draft.physique }}</b>
          </div>
          <div class="roll-line attrs">
            <span v-for="k in attrKeys" :key="k" class="attr">
              {{ ATTRIBUTE_NAMES[k] }} <b>{{ draft.attributes[k] }}</b>
            </span>
          </div>
        </div>

        <div class="actions">
          <button class="btn" @click="reroll">掷骰定命</button>
          <button class="btn btn--primary" :disabled="!draft" @click="startGame">踏入仙途</button>
        </div>
      </div>
    </div>

    <!-- ============ 游戏界面 ============ -->
    <div v-else-if="view" class="game">
      <!-- 状态栏 -->
      <header class="statusbar">
        <div class="id">
          <span class="name">{{ view.c.name }}</span>
          <span class="realm">{{ view.c.realm.stage }}·{{ view.c.realm.layer }}</span>
        </div>
        <div class="bars">
          <div class="bar"><span class="bar-label">气血</span><i class="fill fill-hp" :style="{ width: pct(view.c.hp, view.derived.maxHp) }"></i><em>{{ view.c.hp }}/{{ view.derived.maxHp }}</em></div>
          <div class="bar"><span class="bar-label">法力</span><i class="fill fill-mp" :style="{ width: pct(view.c.mp, view.derived.maxMp) }"></i><em>{{ view.c.mp }}/{{ view.derived.maxMp }}</em></div>
        </div>
        <div class="stats">
          <span>心境 {{ view.c.mind }}</span>
          <span>修为 {{ view.c.cultivation }}</span>
          <span>灵石 {{ view.c.lingshi }}</span>
          <span>气运 {{ view.c.luckPoints }}</span>
        </div>
        <div class="meta">
          <span>{{ store.timeText }}</span>
          <span class="scene">{{ view.s.scene }}</span>
        </div>
      </header>

      <!-- 战斗面板 -->
      <section v-if="enemyPanel" class="enemy-panel">
        <div class="enemy-id">
          <span class="enemy-name">{{ enemyPanel.enemy.name }}</span>
          <span class="enemy-type">{{ enemyPanel.enemy.type }} · {{ enemyPanel.enemy.realm.stage }}{{ enemyPanel.enemy.realm.layer }}</span>
          <span class="round">第 {{ enemyPanel.round }} 回合</span>
        </div>
        <div class="bar"><span class="bar-label">敌方气血</span><i class="fill fill-enemy" :style="{ width: pct(enemyPanel.enemy.hp, enemyPanel.enemy.maxHp) }"></i><em>{{ enemyPanel.enemy.hp }}/{{ enemyPanel.enemy.maxHp }}</em></div>
        <div v-if="enemyPanel.log.length" class="combat-log">
          <p v-for="(line, i) in enemyPanel.log" :key="i">{{ line }}</p>
        </div>
      </section>

      <!-- 叙事流 -->
      <main ref="scrollBox" class="story">
        <div v-for="(e, i) in store.history" :key="i" class="entry" :class="`entry--${e.role}`">
          <div class="content">{{ e.content }}</div>
          <div v-if="e.deltas?.length" class="deltas">
            <span v-for="d in e.deltas" :key="d" class="delta">{{ d }}</span>
          </div>
          <div v-if="e.dice?.length" class="dice">
            <div v-for="d in e.dice" :key="d.seq" class="die">
              <span class="die-detail">{{ d.detail }}</span>
              <span class="die-roll">{{ d.roll }}</span>
              <span v-if="d.tier" class="die-tier">{{ d.tier }}</span>
            </div>
          </div>
        </div>
      </main>

      <!-- 操作区 -->
      <footer class="actions-panel">
        <div class="choices">
          <button
            v-for="ch in store.choices"
            :key="ch.id"
            class="choice"
            :class="hintClass(ch.hint)"
            @click="pick(ch.intent)"
          >
            {{ ch.label }}
          </button>
        </div>
        <div class="free-input">
          <input
            v-model="customInput"
            class="input"
            placeholder="自由行动，如：去后山采药、拜访师父……"
            @keyup.enter="sendCustom"
          />
          <button class="btn btn--primary" @click="sendCustom">行动</button>
          <button class="btn btn--ghost" @click="store.reset()">重开</button>
        </div>
      </footer>
    </div>
  </div>
</template>

<style>
* {
  box-sizing: border-box;
}
html,
body,
#app {
  height: 100%;
  margin: 0;
}
body {
  font-family: 'PingFang SC', 'Microsoft YaHei', 'Noto Serif SC', serif;
  color: #e8dfc8;
  background:
    radial-gradient(1200px 600px at 50% -10%, #2a2418 0%, transparent 60%),
    radial-gradient(900px 500px at 90% 110%, #1c241f 0%, transparent 55%),
    #12100c;
}
.app {
  height: 100%;
}
</style>

<style scoped>
.title {
  margin: 0;
  font-size: 42px;
  letter-spacing: 0.35em;
  text-align: center;
  color: #d8b96a;
  text-shadow: 0 0 18px rgba(216, 185, 106, 0.35);
}
.subtitle {
  text-align: center;
  color: #8d8266;
  letter-spacing: 0.5em;
  margin: 6px 0 22px;
}

/* 车卡 */
.creation {
  max-width: 760px;
  margin: 0 auto;
  padding: 40px 20px 80px;
}
.card {
  background: rgba(30, 26, 18, 0.75);
  border: 1px solid #3d3626;
  border-radius: 14px;
  padding: 24px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.5);
}
.field-row {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 18px;
}
.field-row.col {
  flex-direction: column;
  align-items: stretch;
}
.field-row > label {
  width: 48px;
  color: #b7a878;
  flex-shrink: 0;
}
.input {
  flex: 1;
  background: #1b1710;
  border: 1px solid #4a402a;
  color: #f0e6cf;
  padding: 10px 14px;
  border-radius: 8px;
  font-size: 15px;
  outline: none;
}
.input:focus {
  border-color: #d8b96a;
}
.seg {
  display: flex;
  gap: 8px;
}
.seg button {
  padding: 8px 22px;
  background: #1b1710;
  border: 1px solid #4a402a;
  color: #b7a878;
  border-radius: 8px;
  cursor: pointer;
}
.seg button.active {
  border-color: #d8b96a;
  color: #d8b96a;
  background: #2a2418;
}
.origins {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 10px;
}
.origin {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px;
  background: #1b1710;
  border: 1px solid #4a402a;
  border-radius: 10px;
  color: #e8dfc8;
  cursor: pointer;
  text-align: left;
}
.origin.active {
  border-color: #d8b96a;
  background: #2a2418;
}
.origin-name {
  font-weight: 700;
  color: #d8b96a;
}
.origin-desc {
  font-size: 12px;
  color: #8d8266;
}
.origin-ling {
  font-size: 12px;
  color: #6f9e6f;
}
.roll-result {
  margin: 16px 0;
  padding: 14px;
  background: #14110c;
  border: 1px dashed #4a402a;
  border-radius: 10px;
}
.roll-line {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}
.roll-line:last-child {
  margin-bottom: 0;
}
.tag {
  background: #2a2418;
  color: #d8b96a;
  border: 1px solid #4a402a;
  padding: 2px 10px;
  border-radius: 20px;
  font-size: 12px;
}
.muted {
  color: #8d8266;
  font-size: 13px;
}
.attrs {
  display: flex;
  gap: 16px;
}
.attr {
  color: #b7a878;
  font-size: 14px;
}
.attr b {
  color: #f0e6cf;
}
.actions {
  display: flex;
  gap: 12px;
  justify-content: center;
  margin-top: 8px;
}
.btn {
  padding: 11px 30px;
  background: #1b1710;
  border: 1px solid #4a402a;
  color: #e8dfc8;
  border-radius: 10px;
  cursor: pointer;
  font-size: 15px;
  letter-spacing: 0.15em;
  transition: all 0.15s;
}
.btn:hover:not(:disabled) {
  border-color: #d8b96a;
  color: #d8b96a;
}
.btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.btn--primary {
  background: linear-gradient(180deg, #4a3d1c, #37290f);
  border-color: #d8b96a;
  color: #f5e3ad;
}
.btn--ghost {
  border-color: transparent;
  color: #8d8266;
}

/* 游戏 */
.game {
  height: 100%;
  display: flex;
  flex-direction: column;
}
.statusbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  padding: 12px 20px;
  background: rgba(24, 20, 13, 0.92);
  border-bottom: 1px solid #3d3626;
}
.id {
  display: flex;
  align-items: baseline;
  gap: 10px;
}
.name {
  font-size: 20px;
  font-weight: 700;
  color: #f0e6cf;
}
.realm {
  color: #d8b96a;
  font-size: 14px;
}
.bars {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 220px;
}
.bar {
  display: flex;
  align-items: center;
  gap: 8px;
  position: relative;
  background: #14110c;
  border: 1px solid #3d3626;
  border-radius: 20px;
  padding: 3px 10px 3px 6px;
  overflow: hidden;
  min-width: 200px;
}
.bar-label {
  font-size: 12px;
  color: #b7a878;
  flex-shrink: 0;
  z-index: 1;
}
.fill {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  border-radius: 20px 0 0 20px;
  transition: width 0.3s;
}
.fill-hp {
  background: linear-gradient(90deg, #7a2d2d, #b5453a);
}
.fill-mp {
  background: linear-gradient(90deg, #2d4a7a, #3a6ab5);
}
.fill-enemy {
  background: linear-gradient(90deg, #5a2d6a, #9a4ab5);
}
.bar em {
  font-style: normal;
  font-size: 12px;
  color: #e8dfc8;
  margin-left: auto;
  z-index: 1;
}
.stats {
  display: flex;
  gap: 16px;
  color: #b7a878;
  font-size: 14px;
}
.meta {
  margin-left: auto;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  color: #8d8266;
  font-size: 12px;
  gap: 2px;
}
.scene {
  color: #d8b96a;
}

/* 敌人面板 */
.enemy-panel {
  padding: 12px 20px;
  background: rgba(40, 22, 30, 0.7);
  border-bottom: 1px solid #5a2d3a;
}
.enemy-id {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 8px;
}
.enemy-name {
  font-size: 17px;
  font-weight: 700;
  color: #f0a0a0;
}
.enemy-type {
  color: #b7a878;
  font-size: 13px;
}
.round {
  margin-left: auto;
  color: #8d8266;
  font-size: 13px;
}
.combat-log {
  margin-top: 8px;
}
.combat-log p {
  margin: 3px 0;
  font-size: 13px;
  color: #cbb9a8;
}

/* 叙事流 */
.story {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  scroll-behavior: smooth;
}
.entry {
  margin-bottom: 16px;
  max-width: 78%;
}
.entry--gm {
  margin-right: auto;
}
.entry--player {
  margin-left: auto;
  text-align: right;
}
.entry--player .content {
  color: #9fc4a8;
  background: rgba(38, 50, 38, 0.5);
  border-color: #3a5a3a;
  display: inline-block;
  text-align: left;
}
.entry--system .content {
  color: #8d8266;
  font-style: italic;
}
.content {
  color: #e8dfc8;
  line-height: 1.75;
  font-size: 15px;
  background: rgba(30, 26, 18, 0.6);
  border: 1px solid #3d3626;
  border-radius: 10px;
  padding: 10px 14px;
  white-space: pre-wrap;
}
.deltas {
  margin-top: 6px;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.delta {
  font-size: 12px;
  color: #d8b96a;
  background: #2a2418;
  border: 1px solid #4a402a;
  border-radius: 20px;
  padding: 2px 10px;
}
.dice {
  margin-top: 8px;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.die {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #14110c;
  border: 1px solid #3d3626;
  border-radius: 8px;
  padding: 6px 10px;
  font-size: 13px;
}
.die-detail {
  color: #b7a878;
}
.die-roll {
  font-weight: 700;
  color: #f0e6cf;
  font-size: 15px;
}
.die-tier {
  color: #d8b96a;
}

/* 操作区 */
.actions-panel {
  padding: 14px 20px;
  background: rgba(24, 20, 13, 0.95);
  border-top: 1px solid #3d3626;
}
.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
}
.choice {
  padding: 10px 18px;
  background: #1b1710;
  border: 1px solid #4a402a;
  color: #e8dfc8;
  border-radius: 10px;
  cursor: pointer;
  font-size: 14px;
  letter-spacing: 0.05em;
  transition: all 0.15s;
}
.choice:hover {
  border-color: #d8b96a;
  color: #d8b96a;
  background: #2a2418;
}
.choice--danger {
  border-color: #7a2d2d;
  color: #e08a8a;
}
.choice--safe {
  border-color: #3a5a3a;
  color: #9fc4a8;
}
.choice--recommend {
  border-color: #d8b96a;
  color: #f5e3ad;
}
.free-input {
  display: flex;
  gap: 10px;
}
</style>
