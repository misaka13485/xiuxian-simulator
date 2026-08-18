/**
 * 随机数工具。
 *
 * 规则引擎要求「可测试、可复现」：所有随机行为都通过注入的 Rng 函数完成，
 * 测试中可传入固定种子的 PRNG（mulberry32），生产环境使用 Math.random。
 *
 * 对应《技术架构》§5：引擎独立于 AI、可确定性复现（红线②AI 不做算术）。
 */

export type Rng = () => number; // 返回 [0, 1)

/** 默认随机源（浏览器 / Node 的 Math.random） */
export function defaultRng(): Rng {
  return Math.random;
}

/**
 * mulberry32 —— 32 位种子确定性伪随机数生成器。
 * 用于单元测试与「同一骰点可复现」场景。
 */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 掷 n 面骰，返回 1–n */
export function d(sides: number, rng: Rng = defaultRng()): number {
  return Math.floor(rng() * sides) + 1;
}

/** 掷 D100（1–100） */
export function d100(rng: Rng = defaultRng()): number {
  return d(100, rng);
}

/** 掷 x 个 n 面骰之和 */
export function dx(count: number, sides: number, rng: Rng = defaultRng()): number {
  let sum = 0;
  for (let i = 0; i < count; i++) sum += d(sides, rng);
  return sum;
}

/** 区间随机整数（含端点） */
export function randInt(min: number, max: number, rng: Rng = defaultRng()): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

/** 区间随机实数 */
export function randFloat(min: number, max: number, rng: Rng = defaultRng()): number {
  return min + rng() * (max - min);
}

/** 依概率返回 true（p ∈ [0,1]） */
export function chance(p: number, rng: Rng = defaultRng()): boolean {
  return rng() < p;
}

/** 从数组中随机取一个元素 */
export function pick<T>(arr: readonly T[], rng: Rng = defaultRng()): T {
  return arr[Math.floor(rng() * arr.length)];
}

/** Fisher–Yates 洗牌（返回新数组） */
export function shuffle<T>(arr: readonly T[], rng: Rng = defaultRng()): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
