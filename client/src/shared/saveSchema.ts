/**
 * 存档 Schema 与版本迁移。
 *
 * 对应《技术架构 v1.2》§7.3 存档 schema，并落实独立评审的两处修正：
 * - D3：五维英文语义键统一为 spiritRoot/comprehension/constitution/perception/fortune；
 *      体质字段 physique；灵根种类 spiritRootType（旧键名一律迁移废弃）。
 * - D8：story.history 仅保留最近 N 轮原文，超限压缩进 summary（增长有上限）。
 */

import type { SaveData, StoryEntry, StoryState } from './types';

/** 存档 schema 当前版本 */
export const SAVE_SCHEMA_VERSION = 1;

/** D8：history 保留的最近轮数上限 */
export const HISTORY_LIMIT = 10;

/** D8：summary 摘要长度上限（字符），超限截断保留最近 */
export const SUMMARY_LIMIT = 2000;

/** 历史条目压缩成摘要时的单条字数上限 */
const SUMMARY_ENTRY_LIMIT = 80;

/**
 * D3：旧键名 → 新键名迁移表。
 * 旧存档（如历史版本）若存在这些键，迁移到新语义键。
 */
const LEGACY_ATTRIBUTE_KEYS: Record<string, string> = {
  wuXing: 'comprehension', // 旧「悟性」键名语义错误 → 悟性
  lingGenType: 'spiritRootType', // 灵根种类字段
};

/** 压缩单条历史为摘要行 */
function compressEntry(entry: StoryEntry): string {
  const roleMark = entry.role === 'player' ? '你说' : entry.role === 'system' ? '系统' : 'GM';
  const text = entry.content.replace(/\s+/g, ' ').trim();
  const clipped = text.length > SUMMARY_ENTRY_LIMIT ? text.slice(0, SUMMARY_ENTRY_LIMIT) + '…' : text;
  return `【第${entry.turn}轮｜${roleMark}】${clipped}`;
}

/**
 * D8：向 story 追加一条历史，并维护「最近 N 轮原文 + 摘要压缩」结构。
 * - 新条目进入 history 尾部；
 * - history 超过 HISTORY_LIMIT 时，把最旧一条压缩进 summary；
 * - summary 超过 SUMMARY_LIMIT 时截断，保留最近部分（增长有上限）。
 */
export function appendStoryEntry(story: StoryState, entry: StoryEntry): StoryState {
  const history = [...story.history, entry];
  let summary = story.summary;

  while (history.length > HISTORY_LIMIT) {
    const overflow = history.shift()!;
    summary = (summary ? summary + '\n' : '') + compressEntry(overflow);
  }

  // summary 增长上限：超长截断，保留最近的部分
  if (summary.length > SUMMARY_LIMIT) {
    summary = '……（前文省略）\n' + summary.slice(-SUMMARY_LIMIT);
  }

  return { ...story, history, summary, turn: entry.turn };
}

/**
 * D3：迁移旧版属性键名。传入的 attributes 若含旧键，则映射到新键。
 */
export function migrateAttributes(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...raw };
  for (const [legacy, modern] of Object.entries(LEGACY_ATTRIBUTE_KEYS)) {
    if (legacy in raw && !(modern in raw)) {
      out[modern] = raw[legacy];
    }
    delete out[legacy];
  }
  return out;
}

/** 校验并迁移存档到当前 schema 版本（占位实现，未来版本升级时扩展） */
export function migrateSave(raw: unknown): SaveData {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('存档数据非法');
  }
  const data = raw as SaveData;
  if (data.schemaVersion !== SAVE_SCHEMA_VERSION) {
    // 版本升级迁移入口（当前为 v1，无历史版本需要处理）
    data.schemaVersion = SAVE_SCHEMA_VERSION;
  }
  return data;
}
