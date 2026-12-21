/**
 * React 包对外的公共结构类型（与 @huihuangex/analytics-core 结构一致）
 *
 * Integration: analytics-react 以自包含产物分发，公共声明不直接依赖 core 包；
 *              运行时仍复用 core 的纯函数，测试中做结构兼容断言。
 * Tech: 纯类型，无运行时依赖。
 */
export type AnalyticsEventType = 'view' | 'click';
export type AnalyticsRangeKey = 'today' | '7d' | '30d' | 'custom';
export type AnalyticsDataSource = 'local' | 'remote';
export interface AnalyticsCounts {
    views: number;
    clicks: number;
    visitors: number;
}
export interface AnalyticsSeriesPoint extends AnalyticsCounts {
    date: string;
}
export interface AnalyticsTopItem {
    value: string;
    count: number;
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
export interface AnalyticsSummary {
    range: {
        from: string;
        to: string;
    };
    cards: {
        today: AnalyticsCounts;
        week: AnalyticsCounts;
        month: AnalyticsCounts;
    };
    series: AnalyticsSeriesPoint[];
    sites: string[];
    locations: AnalyticsLocations;
    top: AnalyticsTop;
}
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
export interface AnalyticsRecordsPage {
    data: AnalyticsRecordItem[];
    meta: AnalyticsRecordsMeta;
}
/** 看板筛选状态（下拉统一用 all 哨兵值） */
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
/** 采集载荷（浏览器 → 服务端） */
export interface AnalyticsCollectEvent {
    event: AnalyticsEventType;
    path: string;
    target?: string;
    target_text?: string;
    referrer?: string;
    visitor?: string;
}
/** 看板数据接口适配器（站点自行决定 URL 前缀、鉴权与远程只读代理） */
export interface AnalyticsApi {
    fetchSummary(params: URLSearchParams, source?: AnalyticsDataSource): Promise<AnalyticsSummary>;
    fetchRecords(params: URLSearchParams, source?: AnalyticsDataSource): Promise<AnalyticsRecordsPage>;
    /** 探测线上只读数据源是否可用；不提供则不显示数据源下拉 */
    probeRemote?(): Promise<boolean>;
}
export interface AnalyticsOption {
    value: string;
    label: string;
}
//# sourceMappingURL=types.d.ts.map