/**
 * 访问统计查询状态（Vue composable，看板专用）
 *
 * Function: 筛选条件 → 查询串 → summary + records 并行拉取 → 三态（loading/error/data）+ 分页 + 数据源切换
 * Integration: AnalyticsDashboard 内部使用；也可单独用于站点自定义看板
 * Tech: Vue 3 reactivity（ref/reactive/computed/onMounted/watch）；请求在 onMounted 发起，SSR 不执行
 * Usage: const query = useAnalyticsQuery({ api, pageSize: 20 })
 */

import { computed, onMounted, reactive, ref, watch, type Ref } from 'vue';
import { AnalyticsUnauthorizedError } from './api';
import { ALL_FILTER, defaultAnalyticsFilters } from './options';
import type {
    AnalyticsApi,
    AnalyticsDataSource,
    AnalyticsFilters,
    AnalyticsRecordsPage,
    AnalyticsSummary
} from './types';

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
export function buildAnalyticsQueryString(
    filters: AnalyticsFilters,
    page?: number,
    pageSize?: number
): URLSearchParams {
    const params = new URLSearchParams({ range: filters.range });
    if (filters.range === 'custom') {
        if (filters.from) params.set('from', filters.from);
        if (filters.to) params.set('to', filters.to);
    }
    for (const key of ['site', 'country', 'region', 'city', 'event', 'device'] as const) {
        const value = filters[key];
        if (value && value !== ALL_FILTER) params.set(key, value);
    }
    if (filters.path.trim()) params.set('path', filters.path.trim());
    if (filters.target.trim()) params.set('target', filters.target.trim());
    if (page) params.set('page', String(page));
    if (pageSize) params.set('pageSize', String(pageSize));
    return params;
}

function describeError(error: unknown): string {
    if (error instanceof AnalyticsUnauthorizedError) return '登录已过期，请重新登录后再试';
    const message = error instanceof Error ? error.message : String(error ?? '加载失败');
    if (/Failed to fetch|NetworkError|Load failed|fetch failed/i.test(message)) {
        return `${message}（无法连接服务，可能服务正在重启或端口不通，请刷新页面后重试）`;
    }
    return message || '加载失败';
}

export function useAnalyticsQuery(options: UseAnalyticsQueryOptions): AnalyticsQueryState {
    const filters = reactive<AnalyticsFilters>({ ...defaultAnalyticsFilters(), ...options.initialFilters });
    const page = ref(1);
    const pageSize = ref(options.pageSize ?? 20);
    const summary = ref<AnalyticsSummary | null>(null);
    const records = ref<AnalyticsRecordsPage | null>(null);
    const loading = ref(true);
    const error = ref('');
    const dataSource = ref<AnalyticsDataSource>('local');
    const remoteAvailable = ref(false);

    const totalPages = computed(() => Math.max(1, Math.ceil((records.value?.meta.total ?? 0) / (records.value?.meta.pageSize || pageSize.value))));
    const isEmpty = computed(() => {
        const points = summary.value?.series ?? [];
        const traffic = points.reduce((sum, point) => sum + point.views + point.clicks, 0);
        return traffic === 0 && (records.value?.meta.total ?? 0) === 0;
    });

    /** 拉取概览 + 明细（并行）；401 单独走 onUnauthorized，其余错误进入 error 态 */
    async function load(): Promise<void> {
        loading.value = true;
        error.value = '';
        const summaryParams = buildAnalyticsQueryString(filters);
        const recordsParams = buildAnalyticsQueryString(filters, page.value, pageSize.value);
        try {
            const [nextSummary, nextRecords] = await Promise.all([
                options.api.fetchSummary(summaryParams, dataSource.value),
                options.api.fetchRecords(recordsParams, dataSource.value)
            ]);
            summary.value = nextSummary;
            records.value = nextRecords;
            // 筛选后页数变少时回到最后一页，避免停在空白页
            const maxPage = Math.max(1, Math.ceil(nextRecords.meta.total / (nextRecords.meta.pageSize || pageSize.value)));
            if (page.value > maxPage) {
                page.value = maxPage;
                await load();
            }
        } catch (cause: unknown) {
            const message = describeError(cause);
            if (cause instanceof AnalyticsUnauthorizedError) {
                options.onUnauthorized?.();
            } else {
                error.value = message;
            }
            options.onError?.(message, cause);
        } finally {
            loading.value = false;
        }
    }

    function reloadFromFirstPage(): Promise<void> {
        page.value = 1;
        return load();
    }

    function goPage(next: number): Promise<void> {
        const maxPage = Math.max(1, Math.ceil((records.value?.meta.total ?? 0) / pageSize.value));
        page.value = Math.min(maxPage, Math.max(1, next));
        return load();
    }

    async function detectRemoteSource(): Promise<void> {
        if (!options.api.probeRemote || options.remoteEnabled === false) {
            remoteAvailable.value = false;
            return;
        }
        try {
            remoteAvailable.value = Boolean(await options.api.probeRemote());
        } catch {
            remoteAvailable.value = false;
        }
    }

    // 切换数据源：回到第一页重新拉取
    watch(dataSource, () => {
        void reloadFromFirstPage();
    });

    onMounted(() => {
        void detectRemoteSource();
        if (options.immediate !== false) void load();
    });

    return {
        filters,
        page,
        pageSize,
        summary,
        records,
        loading,
        error,
        dataSource,
        remoteAvailable,
        totalPages,
        isEmpty,
        load,
        reloadFromFirstPage,
        goPage,
        detectRemoteSource
    };
}