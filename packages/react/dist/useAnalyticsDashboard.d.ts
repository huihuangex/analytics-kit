import type { AnalyticsApi, AnalyticsDataSource, AnalyticsFilters, AnalyticsRecordsPage, AnalyticsSummary } from './types';
export interface UseAnalyticsDashboardOptions {
    api: AnalyticsApi;
    pageSize?: number;
    initialFilters?: Partial<AnalyticsFilters>;
    remoteEnabled?: boolean;
    immediate?: boolean;
    onError?: (message: string, error: unknown) => void;
    onUnauthorized?: () => void;
}
export interface AnalyticsDashboardState {
    filters: AnalyticsFilters;
    page: number;
    pageSize: number;
    summary: AnalyticsSummary | null;
    records: AnalyticsRecordsPage | null;
    loading: boolean;
    error: string;
    dataSource: AnalyticsDataSource;
    remoteAvailable: boolean;
    totalPages: number;
    isEmpty: boolean;
    updateFilter<K extends keyof AnalyticsFilters>(key: K, value: AnalyticsFilters[K]): void;
    applyKeywordFilters(path: string, target: string): void;
    setDataSource(source: AnalyticsDataSource): void;
    setPage(page: number): void;
    goPage(next: number): void;
    reload(): void;
    reloadFromFirstPage(): void;
}
/** 筛选状态 → summary / records 查询串（哨兵 all 不下发） */
export declare function buildAnalyticsQueryString(filters: AnalyticsFilters, page?: number, pageSize?: number): URLSearchParams;
export declare function useAnalyticsDashboard(options: UseAnalyticsDashboardOptions): AnalyticsDashboardState;
//# sourceMappingURL=useAnalyticsDashboard.d.ts.map