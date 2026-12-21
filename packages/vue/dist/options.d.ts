/**
 * 看板枚举、标签与格式化辅助（纯函数）
 * 口径与 @huihuangex/analytics-core 保持一致（本包自包含分发，类型/常量做结构镜像）
 */
import type { AnalyticsFilters, AnalyticsOption } from './types';
export declare const ALL_FILTER = "all";
export declare const SITE_OPTIONS: AnalyticsOption[];
export declare const EVENT_OPTIONS: AnalyticsOption[];
export declare const DEVICE_OPTIONS: AnalyticsOption[];
export declare const RANGE_OPTIONS: Array<{
    value: AnalyticsFilters['range'];
    label: string;
}>;
export declare const DEVICE_LABELS: Record<string, string>;
export declare const BROWSER_LABELS: Record<string, string>;
export declare const EVENT_LABELS: Record<string, string>;
export declare function defaultAnalyticsFilters(): AnalyticsFilters;
export declare function siteLabel(site: string, options?: AnalyticsOption[]): string;
/** 服务端存 UTC ISO，展示固定 UTC+8（YYYY-MM-DD HH:mm） */
export declare function formatTimestamp(iso: string): string;
/** 地区展示：空字段不留下多余分隔符 */
export declare function formatLocation(parts: Array<string | undefined>): string;
//# sourceMappingURL=options.d.ts.map