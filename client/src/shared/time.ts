/**
 * 游戏时间工具 —— 时辰推进与展示。
 *
 * 对应《世界观设定 v1.3》§2：一年 12 月、一月 30 日、一日 4 时辰（早/午/晚/夜）。
 * 时间由 store 在应用 GM 响应后统一推进（GM 只声明推进的时辰数）。
 */

import type { GameTime } from './types';

/** 时辰名（下标 0–3） */
export const PERIOD_NAMES = ['早', '午', '晚', '夜'] as const;

/** 一日时辰数 */
export const PERIODS_PER_DAY = 4;

/** 一月日数（简化历法） */
export const DAYS_PER_MONTH = 30;

/** 一年月数 */
export const MONTHS_PER_YEAR = 12;

/** 推进 N 个时辰（可能跨日/跨月/跨年） */
export function advanceTime(time: GameTime, periods: number): GameTime {
  let { year, month, day, period } = time;
  period += periods;
  while (period >= PERIODS_PER_DAY) {
    period -= PERIODS_PER_DAY;
    day += 1;
    if (day > DAYS_PER_MONTH) {
      day = 1;
      month += 1;
      if (month > MONTHS_PER_YEAR) {
        month = 1;
        year += 1;
      }
    }
  }
  return { year, month, day, period };
}

/** 时间格式化：九州历 X 年 X 月 X 日 早时 */
export function formatTime(time: GameTime): string {
  return `九州历${time.year}年${time.month}月${time.day}日${PERIOD_NAMES[time.period]}时`;
}

/** 两个时间点相差的时辰数（用于冷却等，近似计算） */
export function periodDiff(a: GameTime, b: GameTime): number {
  const toPeriods = (t: GameTime) =>
    ((t.year * MONTHS_PER_YEAR + t.month) * DAYS_PER_MONTH + t.day) * PERIODS_PER_DAY + t.period;
  return toPeriods(a) - toPeriods(b);
}
