/**
 * 看板请求适配器（默认实现 + 站点自定义入口）
 *
 * Function: 统一生成 summary / records 请求、401 识别、回包归一化（兼容 data/meta 与 items/total 两种旧结构）
 * Integration: useAnalyticsQuery / AnalyticsDashboard；站点可传自己的 fetcher 或完整自定义 api
 * Tech: 只用 fetch，不依赖 Nuxt / axios；remote 数据源前缀可选
 * Usage: const api = createAnalyticsApi({ localPrefix: '/api/admin/analytics', remotePrefix: '/api/admin/sync/analytics' })
 */
import type { AnalyticsApi, AnalyticsRecordsPage, AnalyticsSummary } from './types';
/** 登录过期：由组件/composable 层提示重新登录或跳登录页 */
export declare class AnalyticsUnauthorizedError extends Error {
    readonly status = 401;
    constructor(message?: string);
}
export interface CreateAnalyticsApiOptions {
    /** 本地/默认接口前缀（默认 '/api/admin/analytics'） */
    localPrefix?: string;
    /** 线上只读代理前缀（如 '/api/admin/sync/analytics'）；不传则没有 remote 数据源 */
    remotePrefix?: string;
    /** 远程可用性探测接口（如 '/api/admin/sync/status'）；或直接提供 probeRemote */
    probePath?: string;
    /** 自定义 fetch（测试或带 csrf 头等场景） */
    fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
    /** 自定义远程可用性探测（优先于 probePath） */
    probeRemote?: () => Promise<boolean>;
}
/** 把 summary 回包归一化成 { range, cards, series, sites, locations, top } */
export declare function normalizeSummaryPayload(payload: unknown): AnalyticsSummary;
/** 把明细回包归一化成 { data, meta }（兼容 ahagil 的 { items, total, page, pageSize }） */
export declare function normalizeRecordsPayload(payload: unknown, fallbackPage?: number, fallbackPageSize?: number): AnalyticsRecordsPage;
/** 创建默认看板 API（基于 fetch） */
export declare function createAnalyticsApi(options?: CreateAnalyticsApiOptions): AnalyticsApi;
//# sourceMappingURL=api.d.ts.map