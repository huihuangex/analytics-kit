/**
 * 访问统计模块共享类型与常量（单一契约来源）
 *
 * Function: 事件、站点、设备、查询条件、接口回包的类型与枚举；采集/存储/看板三处共用
 * Integration: core 各模块、packages/vue、packages/react、三站后端适配层
 * Tech: 纯类型与常量，无运行期依赖（可被客户端安全引用）
 */
/** 事件类型：浏览与点击共用一张表，避免两套索引与 UV 口径 */
export declare const ANALYTICS_EVENT_TYPES: readonly ["view", "click"];
export type AnalyticsEventType = (typeof ANALYTICS_EVENT_TYPES)[number];
/** 站点标识：一律由服务端按 Host 解析，浏览器传值不采信 */
export declare const ANALYTICS_SITES: readonly ["ecs", "vercel-cn", "vercel-global", "vercel", "local", "unknown"];
export type AnalyticsSite = string;
/** 设备归类：由服务端从 UA 派生 */
export declare const ANALYTICS_DEVICES: readonly ["desktop", "mobile", "tablet", "bot", "unknown"];
export type AnalyticsDevice = (typeof ANALYTICS_DEVICES)[number];
/** 浏览器归类：由服务端从 UA 派生 */
export declare const ANALYTICS_BROWSERS: readonly ["wechat", "edge", "opera", "chrome", "firefox", "safari", "ie", "other", "unknown"];
export type AnalyticsBrowser = (typeof ANALYTICS_BROWSERS)[number];
/** 时间范围口径 */
export declare const ANALYTICS_RANGE_KEYS: readonly ["today", "7d", "30d", "custom"];
export type AnalyticsRangeKey = (typeof ANALYTICS_RANGE_KEYS)[number];
/** 采集载荷（浏览器 → 服务端；时间一律由服务端生成，载荷不含时间字段） */
export interface AnalyticsCollectEvent {
    event: AnalyticsEventType;
    /** 页面路径：只记 pathname，必须以 / 开头 */
    path: string;
    /** 点击对象标识（data-analytics → #id → aria-label/title → 标签:文案） */
    target?: string;
    /** 点击对象可见文案（≤60） */
    target_text?: string;
    referrer?: string;
    /** 浏览器本地随机访客 ID（服务端 HMAC 后落库） */
    visitor?: string;
}
/** 采集归一化后的事件（字段已截断、白名单校验通过） */
export interface AnalyticsEventInput {
    event_type: AnalyticsEventType;
    path: string;
    target: string;
    target_text: string;
    referrer: string;
    visitor: string;
}
/** 落库行：事件 + 服务端派生字段 */
export interface AnalyticsEventRecord extends AnalyticsEventInput {
    created_at: string;
    /** UTC+8 日期键（YYYY-MM-DD），写入时计算，供概览/趋势按天聚合（两库通用） */
    day: string;
    site: string;
    country: string;
    region: string;
    city: string;
    ip_masked: string;
    device: string;
    browser: string;
    ua: string;
}
/** 卡片计数（PV / 点击 / UV） */
export interface AnalyticsCounts {
    views: number;
    clicks: number;
    visitors: number;
}
/** 趋势图单日数据点（date 为 UTC+8 日期） */
export interface AnalyticsSeriesPoint extends AnalyticsCounts {
    date: string;
}
/** Top 榜单项 */
export interface AnalyticsTopItem {
    value: string;
    count: number;
    /** 仅热门页面提供：该路径的独立访客数 */
    visitors?: number;
}
export interface AnalyticsTop {
    pages: AnalyticsTopItem[];
    targets: AnalyticsTopItem[];
    referrers: AnalyticsTopItem[];
    devices: AnalyticsTopItem[];
    browsers: AnalyticsTopItem[];
    regions: AnalyticsTopItem[];
}
export interface AnalyticsLocations {
    countries: string[];
    regions: string[];
    cities: string[];
}
/** 概览接口返回 */
export interface AnalyticsSummary {
    /** 查询区间的 UTC ISO 闭开边界（from 含，to 不含） */
    range: {
        from: string;
        to: string;
    };
    /** 固定口径：今日 / 近 7 天 / 近 30 天，不随筛选区间变化 */
    cards: {
        today: AnalyticsCounts;
        week: AnalyticsCounts;
        month: AnalyticsCounts;
    };
    series: AnalyticsSeriesPoint[];
    /** 库里出现过的站点标识（不受当前筛选影响），用于筛选下拉 */
    sites: string[];
    locations: AnalyticsLocations;
    top: AnalyticsTop;
}
/** 单条事件明细（管理端；不返回 visitor 哈希） */
export interface AnalyticsRecordItem {
    id: number;
    event_type: AnalyticsEventType;
    created_at: string;
    site: string;
    country: string;
    region: string;
    city: string;
    ip_masked: string;
    path: string;
    target: string;
    target_text: string;
    referrer: string;
    device: string;
    browser: string;
}
export interface AnalyticsRecordsMeta {
    total: number;
    page: number;
    pageSize: number;
}
/** 明细分页返回（统一 data/meta 契约） */
export interface AnalyticsRecordsPage {
    data: AnalyticsRecordItem[];
    meta: AnalyticsRecordsMeta;
}
/** 概览查询条件（fromIso/toIso 为 UTC 闭开区间；days 为 UTC+8 日期列表，用于补齐趋势） */
export interface AnalyticsSummaryFilters {
    range: AnalyticsRangeKey;
    fromIso: string;
    toIso: string;
    days: string[];
    site?: string;
    country?: string;
    region?: string;
    city?: string;
}
/** 明细查询条件 */
export interface AnalyticsRecordFilters extends AnalyticsSummaryFilters {
    event?: AnalyticsEventType;
    device?: string;
    path?: string;
    target?: string;
    page: number;
    pageSize: number;
}
/** 看板筛选状态（下拉统一用 all 哨兵值，不能是空字符串） */
export interface AnalyticsFilters {
    range: AnalyticsRangeKey;
    from: string;
    to: string;
    site: string;
    country: string;
    region: string;
    city: string;
    event: string;
    device: string;
    path: string;
    target: string;
}
/** 接口统一回包外壳 */
export type AnalyticsApiResponse<T> = {
    ok: true;
    data: T;
} | {
    ok: false;
    error: string;
};
/** 详情区域解析结果（缺失字段为空串） */
export interface AnalyticsRegion {
    country: string;
    region: string;
    city: string;
}
//# sourceMappingURL=types.d.ts.map