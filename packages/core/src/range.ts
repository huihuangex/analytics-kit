/**
 * 时间范围与 UTC+8 分日（纯函数）
 *
 * Function: 把 today/7d/30d/custom 解析成 UTC 闭开区间，并给出 UTC+8 的日期列表用于补趋势空档
 * Integration: filters.ts、store.ts、采集写入时的 day 计算
 * Tech: 全部用毫秒数运算，不依赖 Date 本地时区（服务器可能是 UTC，ECS 也可能是 CST，统一显式偏移）
 * Usage: const range = resolveAnalyticsRange('7d')；utc8DayOf(Date.now())
 *
 * 口径：展示与分日固定 UTC+8；库里的 created_at 是 UTC ISO 字符串，比较用字符串序（等价时间序）。
 */

import type { AnalyticsCounts, AnalyticsRangeKey, AnalyticsSeriesPoint } from './types.js';

/** UTC+8 相对 UTC 的偏移 */
export const UTC8_OFFSET_MS = 8 * 60 * 60 * 1000;

/** 一天的毫秒数（不处理闰秒，统计口径无影响） */
export const DAY_MS = 24 * 60 * 60 * 1000;

/** 自定义区间最大跨度（天） */
export const MAX_RANGE_DAYS = 366;

export interface ResolvedAnalyticsRange {
  /** 范围起点（含），UTC ISO */
  fromIso: string;
  /** 范围终点（不含），UTC ISO */
  toIso: string;
  /** 范围内的 UTC+8 日期（YYYY-MM-DD），从旧到新 */
  days: string[];
  /** 起始日期键（UTC+8） */
  fromKey: string;
  /** 结束日期键（UTC+8，含当天） */
  toKey: string;
}

export interface ResolveRangeOptions {
  /**
   * 严格模式（黑火口径）：custom 参数非法/from>to/跨度过大时抛 RangeError，由路由转 400。
   * 默认宽松模式（ahagil / 星语口径）：非法参数安静回落近 7 天，from>to 自动交换，不向看板报错。
   */
  strict?: boolean;
  /** 最大跨度（天），默认 366 */
  maxDays?: number;
}

/** 某时刻对应的 UTC+8 日期（YYYY-MM-DD） */
export function utc8DayOf(timeMs: number): string {
  return new Date(timeMs + UTC8_OFFSET_MS).toISOString().slice(0, 10);
}

/** Date 版本：UTC+8 日期键 */
export function dayKeyOf(date: Date): string {
  return utc8DayOf(date.getTime());
}

/** 某时刻所在 UTC+8 日的 00:00 对应的 UTC 毫秒数 */
export function startOfUtc8Day(timeMs: number): number {
  const shifted = new Date(timeMs + UTC8_OFFSET_MS);
  return Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) - UTC8_OFFSET_MS;
}

/** YYYY-MM-DD → 该 UTC+8 日 00:00 的毫秒数；格式或日期不合法返回 null */
export function parseUtc8Day(day: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const date = Number(match[3]);
  if (month < 1 || month > 12 || date < 1 || date > 31) return null;
  // 用 Date.UTC 校验真实日期（如 02-31 会滚动到 03-03，反查不一致即非法）
  const utc = Date.UTC(year, month - 1, date);
  const normalized = new Date(utc);
  if (
    normalized.getUTCFullYear() !== year ||
    normalized.getUTCMonth() !== month - 1 ||
    normalized.getUTCDate() !== date
  ) {
    return null;
  }
  return utc - UTC8_OFFSET_MS;
}

/** UTC+8 日期键的当日零点 → UTC ISO（例：2026-11-25 → 2026-11-24T16:00:00.000Z） */
export function shanghaiDayStartIso(dateKey: string): string {
  return new Date(`${dateKey}T00:00:00+08:00`).toISOString();
}

/** 日期键加减天数（按 UTC 自然日推移，避免夏令时影响） */
export function addDaysToKey(dateKey: string, delta: number): string {
  const base = new Date(`${dateKey}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + delta);
  return base.toISOString().slice(0, 10);
}

/** 生成 [fromMs, toMs) 覆盖的 UTC+8 日期列表（防御上限 maxDays） */
export function listUtc8Days(fromMs: number, toMs: number, maxDays: number = MAX_RANGE_DAYS): string[] {
  const days: string[] = [];
  if (!(toMs > fromMs)) return days;
  let cursor = startOfUtc8Day(fromMs);
  while (cursor < toMs && days.length < maxDays) {
    days.push(utc8DayOf(cursor));
    cursor += DAY_MS;
  }
  return days;
}

/** 日期键序列（含首尾，最多 maxDays 个） */
export function buildDateKeys(fromKey: string, toKey: string, maxDays: number = MAX_RANGE_DAYS): string[] {
  const keys: string[] = [];
  let cursor = fromKey;
  for (let i = 0; i < maxDays; i += 1) {
    keys.push(cursor);
    if (cursor >= toKey) break;
    cursor = addDaysToKey(cursor, 1);
  }
  return keys;
}

function rangeFromMs(fromMs: number, toMs: number, maxDays: number): ResolvedAnalyticsRange {
  const fromKey = utc8DayOf(fromMs);
  const toKey = utc8DayOf(toMs - 1);
  return {
    fromIso: new Date(fromMs).toISOString(),
    toIso: new Date(toMs).toISOString(),
    days: listUtc8Days(fromMs, toMs, maxDays),
    fromKey,
    toKey
  };
}

/** 最近 N 天（含今天）的 UTC+8 闭开区间 */
function lastDays(nowMs: number, days: number, maxDays: number): ResolvedAnalyticsRange {
  const todayStart = startOfUtc8Day(nowMs);
  return rangeFromMs(todayStart - (days - 1) * DAY_MS, todayStart + DAY_MS, maxDays);
}

/**
 * 解析统计范围：
 * - today / 7d / 30d：最近 N 天（含今天），终点为次日 00:00（UTC+8）；
 * - custom：from/to 为 UTC+8 日期字符串（含首尾）。
 * 宽松模式（默认）：任一参数非法、from>to 或跨度超限时回落近 7 天（from>to 会自动交换顺序）。
 * 严格模式（strict=true）：抛出 RangeError，由调用方转成 400。
 */
export function resolveAnalyticsRange(
  key: AnalyticsRangeKey | string | null | undefined,
  from?: string | null,
  to?: string | null,
  nowMs: number = Date.now(),
  options: ResolveRangeOptions = {}
): ResolvedAnalyticsRange {
  const strict = options.strict === true;
  const maxDays = options.maxDays ?? MAX_RANGE_DAYS;
  const preset = key === 'today' || key === '30d' || key === 'custom' ? key : '7d';

  if (preset === 'today') return lastDays(nowMs, 1, maxDays);
  if (preset === '30d') return lastDays(nowMs, 30, maxDays);
  if (preset === '7d') return lastDays(nowMs, 7, maxDays);

  const fromText = typeof from === 'string' ? from.trim() : '';
  const toText = typeof to === 'string' ? to.trim() : '';
  const fromMs = fromText ? parseUtc8Day(fromText) : null;
  const toMs = toText ? parseUtc8Day(toText) : null;

  if (fromMs === null || toMs === null) {
    if (strict) throw new RangeError('自定义区间需要合法的 from / to（YYYY-MM-DD）');
    return lastDays(nowMs, 7, maxDays);
  }

  const start = Math.min(fromMs, toMs);
  const end = Math.max(fromMs, toMs);
  if (strict) {
    if (toMs < fromMs) throw new RangeError('结束日期不能早于开始日期');
    const spanDays = Math.round((toMs - fromMs) / DAY_MS) + 1;
    if (spanDays > maxDays) throw new RangeError(`区间不能超过 ${maxDays} 天`);
  }
  const spanDays = Math.round((end - start) / DAY_MS) + 1;
  if (spanDays > maxDays) {
    // 宽松模式下超长区间截到最近 maxDays 天，避免单请求扫全表
    const cappedStart = end - (maxDays - 1) * DAY_MS;
    return rangeFromMs(cappedStart, end + DAY_MS, maxDays);
  }
  return rangeFromMs(start, end + DAY_MS, maxDays);
}

/**
 * 趋势数据补齐：把每天的行数据填成连续日期序列（没有数据的天补 0，图不断档）。
 */
export function buildDateSeries(
  days: string[],
  rows: Map<string, AnalyticsCounts>
): AnalyticsSeriesPoint[] {
  return days.map((date) => {
    const hit = rows.get(date);
    return {
      date,
      views: hit?.views ?? 0,
      clicks: hit?.clicks ?? 0,
      visitors: hit?.visitors ?? 0
    };
  });
}