/**
 * 管理接口查询参数解析与前端查询串构造（纯函数）
 *
 * Function: URLSearchParams → summary / records 筛选条件；筛选状态 → 查询串
 * Integration: 管理路由、packages/vue、packages/react 的查询逻辑
 * Tech: 白名单枚举 + 长度截断；站点/设备只接受受控取值，防注入与脏维度；非法值一律降级而不是报错
 */
import { type ResolveRangeOptions } from './range.js';
import type { AnalyticsFilters, AnalyticsRecordFilters, AnalyticsSummaryFilters } from './types.js';
/** 「全部」哨兵值（下拉 value 不能是空串） */
export declare const ALL_FILTER = "all";
/** 正整数解析：非法返回兜底值，并夹在 [1, max] 内 */
export declare function positiveInt(raw: string | null | undefined, fallback: number, max: number): number;
export declare function parseSummaryFilters(params: URLSearchParams, nowMs?: number, rangeOptions?: ResolveRangeOptions): AnalyticsSummaryFilters;
export declare function parseRecordsFilters(params: URLSearchParams, nowMs?: number, rangeOptions?: ResolveRangeOptions): AnalyticsRecordFilters;
/** 看板默认筛选：近 7 天、全部站点、全部地区、全部事件/设备 */
export declare function defaultAnalyticsFilters(): AnalyticsFilters;
/** 筛选状态 → 查询串；summary 不需要分页参数，由调用方不传 page/pageSize 即可 */
export declare function buildAnalyticsQuery(filters: AnalyticsFilters, page?: number, pageSize?: number): URLSearchParams;
/** 站点选项固定展示（数据里出现额外站点时由调用处追加） */
export declare const SITE_OPTIONS: Array<{
    value: string;
    label: string;
}>;
export declare const EVENT_OPTIONS: Array<{
    value: string;
    label: string;
}>;
export declare const DEVICE_OPTIONS: Array<{
    value: string;
    label: string;
}>;
/** 站点标识 → 中文标签，未知值原样展示 */
export declare function siteLabelOf(site: string): string;
/** 设备/浏览器展示文案 */
export declare const DEVICE_LABELS: Record<string, string>;
export declare const BROWSER_LABELS: Record<string, string>;
export declare const EVENT_LABELS: Record<string, string>;
//# sourceMappingURL=filters.d.ts.map