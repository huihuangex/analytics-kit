/**
 * @huihuangex/analytics-vue 入口
 *
 * 导出：AnalyticsDashboard（一体化看板）、AnalyticsTrend（趋势图）、
 *       useAnalyticsQuery（查询状态 composable）、createAnalyticsApi / 回包归一化、
 *       installAnalyticsTracker（Nuxt 埋点安装）、枚举与格式化辅助、公共类型
 */

export { default as AnalyticsDashboard } from './components/AnalyticsDashboard.vue';
export { default as AnalyticsTrend } from './components/AnalyticsTrend.vue';
export { installAnalyticsTracker } from './tracker';
export type {
    AnalyticsNuxtAppLike,
    AnalyticsRouterLike,
    AnalyticsTrackerHandle,
    InstallAnalyticsTrackerOptions
} from './tracker';
export { AnalyticsUnauthorizedError, createAnalyticsApi, normalizeRecordsPayload, normalizeSummaryPayload } from './api';
export type { CreateAnalyticsApiOptions } from './api';
export { buildAnalyticsQueryString, useAnalyticsQuery } from './useAnalyticsQuery';
export type { AnalyticsQueryState, UseAnalyticsQueryOptions } from './useAnalyticsQuery';
export {
    ALL_FILTER,
    BROWSER_LABELS,
    DEVICE_LABELS,
    DEVICE_OPTIONS,
    EVENT_LABELS,
    EVENT_OPTIONS,
    RANGE_OPTIONS,
    SITE_OPTIONS,
    defaultAnalyticsFilters,
    formatLocation,
    formatTimestamp,
    siteLabel
} from './options';
export type * from './types';