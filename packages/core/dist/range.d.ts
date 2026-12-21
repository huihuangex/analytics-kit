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
export declare const UTC8_OFFSET_MS: number;
/** 一天的毫秒数（不处理闰秒，统计口径无影响） */
export declare const DAY_MS: number;
/** 自定义区间最大跨度（天） */
export declare const MAX_RANGE_DAYS = 366;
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
export declare function utc8DayOf(timeMs: number): string;
/** Date 版本：UTC+8 日期键 */
export declare function dayKeyOf(date: Date): string;
/** 某时刻所在 UTC+8 日的 00:00 对应的 UTC 毫秒数 */
export declare function startOfUtc8Day(timeMs: number): number;
/** YYYY-MM-DD → 该 UTC+8 日 00:00 的毫秒数；格式或日期不合法返回 null */
export declare function parseUtc8Day(day: string): number | null;
/** UTC+8 日期键的当日零点 → UTC ISO（例：2026-11-25 → 2026-11-24T16:00:00.000Z） */
export declare function shanghaiDayStartIso(dateKey: string): string;
/** 日期键加减天数（按 UTC 自然日推移，避免夏令时影响） */
export declare function addDaysToKey(dateKey: string, delta: number): string;
/** 生成 [fromMs, toMs) 覆盖的 UTC+8 日期列表（防御上限 maxDays） */
export declare function listUtc8Days(fromMs: number, toMs: number, maxDays?: number): string[];
/** 日期键序列（含首尾，最多 maxDays 个） */
export declare function buildDateKeys(fromKey: string, toKey: string, maxDays?: number): string[];
/**
 * 解析统计范围：
 * - today / 7d / 30d：最近 N 天（含今天），终点为次日 00:00（UTC+8）；
 * - custom：from/to 为 UTC+8 日期字符串（含首尾）。
 * 宽松模式（默认）：任一参数非法、from>to 或跨度超限时回落近 7 天（from>to 会自动交换顺序）。
 * 严格模式（strict=true）：抛出 RangeError，由调用方转成 400。
 */
export declare function resolveAnalyticsRange(key: AnalyticsRangeKey | string | null | undefined, from?: string | null, to?: string | null, nowMs?: number, options?: ResolveRangeOptions): ResolvedAnalyticsRange;
/**
 * 趋势数据补齐：把每天的行数据填成连续日期序列（没有数据的天补 0，图不断档）。
 */
export declare function buildDateSeries(days: string[], rows: Map<string, AnalyticsCounts>): AnalyticsSeriesPoint[];
//# sourceMappingURL=range.d.ts.map