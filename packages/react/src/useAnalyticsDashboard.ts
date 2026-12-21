'use client';

/**
 * 访问统计查询状态（React hook，看板专用）
 *
 * Function: 筛选条件 → 查询串 → summary + records 并行拉取 → 三态（loading/error/data）+ 分页 + 数据源切换
 * Integration: AnalyticsDashboard 内部使用；也可单独用于站点自定义看板
 * Tech: React 18/19 hooks；请求全部在 effect/事件里发起（后台 SSR 拿不到 cookie）；401 走 onUnauthorized
 * Usage: const state = useAnalyticsDashboard({ api, pageSize: 20 })
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnalyticsUnauthorizedError } from './api';
import { ALL_FILTER, defaultAnalyticsFilters } from './options';
import type {
  AnalyticsApi,
  AnalyticsDataSource,
  AnalyticsFilters,
  AnalyticsRecordsPage,
  AnalyticsSummary
} from './types';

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

export function useAnalyticsDashboard(options: UseAnalyticsDashboardOptions): AnalyticsDashboardState {
  const { api } = options;
  const pageSize = options.pageSize ?? 20;
  const callbacksRef = useRef({ onError: options.onError, onUnauthorized: options.onUnauthorized });
  callbacksRef.current = { onError: options.onError, onUnauthorized: options.onUnauthorized };

  const [filters, setFilters] = useState<AnalyticsFilters>(() => ({
    ...defaultAnalyticsFilters(),
    ...options.initialFilters
  }));
  const [page, setPageState] = useState(1);
  const [reloadToken, setReloadToken] = useState(0);
  const [dataSource, setDataSourceState] = useState<AnalyticsDataSource>('local');
  const [remoteAvailable, setRemoteAvailable] = useState(false);
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [records, setRecords] = useState<AnalyticsRecordsPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // 探测线上只读数据源（失败静默隐藏下拉）
  useEffect(() => {
    let cancelled = false;
    if (!api.probeRemote || options.remoteEnabled === false) {
      setRemoteAvailable(false);
      return;
    }
    const probe = async () => {
      try {
        const available = await api.probeRemote!();
        if (!cancelled) setRemoteAvailable(Boolean(available));
      } catch {
        if (!cancelled) setRemoteAvailable(false);
      }
    };
    void probe();
    return () => {
      cancelled = true;
    };
  }, [api, options.remoteEnabled]);

  // 拉取概览 + 明细（并行）
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError('');
      const summaryParams = buildAnalyticsQueryString(filters);
      const recordsParams = buildAnalyticsQueryString(filters, page, pageSize);
      try {
        const [nextSummary, nextRecords] = await Promise.all([
          api.fetchSummary(summaryParams, dataSource),
          api.fetchRecords(recordsParams, dataSource)
        ]);
        if (cancelled) return;
        setSummary(nextSummary);
        setRecords(nextRecords);
        // 筛选后页数变少时回到最后一页，避免停在空白页
        const maxPage = Math.max(1, Math.ceil(nextRecords.meta.total / (nextRecords.meta.pageSize || pageSize)));
        if (page > maxPage) setPageState(maxPage);
      } catch (cause: unknown) {
        if (cancelled) return;
        const message = describeError(cause);
        if (cause instanceof AnalyticsUnauthorizedError) {
          callbacksRef.current.onUnauthorized?.();
        } else {
          setError(message);
        }
        callbacksRef.current.onError?.(message, cause);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [api, filters, page, pageSize, dataSource, reloadToken]);

  const updateFilter = useCallback(<K extends keyof AnalyticsFilters>(key: K, value: AnalyticsFilters[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPageState(1);
  }, []);

  const applyKeywordFilters = useCallback((path: string, target: string) => {
    setFilters((prev) => ({ ...prev, path, target }));
    setPageState(1);
  }, []);

  const setDataSource = useCallback((source: AnalyticsDataSource) => {
    setDataSourceState(source);
    setPageState(1);
  }, []);

  const setPage = useCallback((next: number) => {
    setPageState(Math.max(1, Math.floor(next) || 1));
  }, []);

  const reload = useCallback(() => {
    setReloadToken((value) => value + 1);
  }, []);

  const reloadFromFirstPage = useCallback(() => {
    setPageState(1);
    setReloadToken((value) => value + 1);
  }, []);

  const totalPages = Math.max(1, Math.ceil((records?.meta.total ?? 0) / (records?.meta.pageSize || pageSize)));
  const isEmpty = useMemo(() => {
    const points = summary?.series ?? [];
    const traffic = points.reduce((sum, point) => sum + point.views + point.clicks, 0);
    return traffic === 0 && (records?.meta.total ?? 0) === 0;
  }, [summary, records]);

  const goPage = useCallback(
    (next: number) => {
      const maxPage = Math.max(1, Math.ceil((records?.meta.total ?? 0) / (records?.meta.pageSize || pageSize)));
      setPageState(Math.min(maxPage, Math.max(1, next)));
    },
    [records, pageSize]
  );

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
    updateFilter,
    applyKeywordFilters,
    setDataSource,
    setPage,
    goPage,
    reload,
    reloadFromFirstPage
  };
}