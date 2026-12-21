/**
 * 访问统计查询状态（Vue composable，看板专用）
 *
 * Function: 筛选条件 → 查询串 → summary + records 并行拉取 → 三态（loading/error/data）+ 分页 + 数据源切换
 * Integration: AnalyticsDashboard 内部使用；也可单独用于站点自定义看板
 * Tech: Vue 3 reactivity（ref/reactive/computed/onMounted/watch）；请求在 onMounted 发起，SSR 不执行
 * Usage: const query = useAnalyticsQuery({ api, pageSize: 20 })
 */
import { type Ref } from 'vue';
import type { AnalyticsApi, AnalyticsDataSource, AnalyticsFilters, AnalyticsRecordsPage, AnalyticsSummary } from './types';
export interface UseAnalyticsQueryOptions {
    api: AnalyticsApi;
    pageSize?: number;
    initialFilters?: Partial<AnalyticsFilters>;
    /** 是否探测并展示 remote 数据源（默认：api.probeRemote 存在时开启） */
    remoteEnabled?: boolean;
    /** 挂载后立即加载（默认 true） */
    immediate?: boolean;
    /** 失败回调（toast / 日志）；401 时也会触发 */
    onError?: (message: string, error: unknown) => void;
    /** 401 回调（跳登录页 / 提示会话过期） */
    onUnauthorized?: () => void;
}
export interface AnalyticsQueryState {
    filters: AnalyticsFilters;
    page: Ref<number>;
    pageSize: Ref<number>;
    summary: Ref<AnalyticsSummary | null>;
    records: Ref<AnalyticsRecordsPage | null>;
    loading: Ref<boolean>;
    error: Ref<string>;
    dataSource: Ref<AnalyticsDataSource>;
    remoteAvailable: Ref<boolean>;
    totalPages: Ref<number>;
    isEmpty: Ref<boolean>;
    load: () => Promise<void>;
    reloadFromFirstPage: () => Promise<void>;
    goPage: (next: number) => Promise<void>;
    detectRemoteSource: () => Promise<void>;
}
/** 筛选状态 → summary / records 查询串（哨兵 all 不下发） */
export declare function buildAnalyticsQueryString(filters: AnalyticsFilters, page?: number, pageSize?: number): URLSearchParams;
export declare function useAnalyticsQuery(options: UseAnalyticsQueryOptions): AnalyticsQueryState;
//# sourceMappingURL=useAnalyticsQuery.d.ts.map