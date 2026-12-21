/**
 * 看板请求适配器（默认实现 + 站点自定义入口）
 *
 * Function: 统一生成 summary / records 请求、401 识别、回包归一化（兼容 data/meta 与 items/total 两种旧结构）
 * Integration: useAnalyticsQuery / AnalyticsDashboard；站点可传自己的 fetcher 或完整自定义 api
 * Tech: 只用 fetch，不依赖 Nuxt / axios；remote 数据源前缀可选
 * Usage: const api = createAnalyticsApi({ localPrefix: '/api/admin/analytics', remotePrefix: '/api/admin/sync/analytics' })
 */

import type {
    AnalyticsApi,
    AnalyticsDataSource,
    AnalyticsRecordsPage,
    AnalyticsSummary
} from './types';

/** 登录过期：由组件/composable 层提示重新登录或跳登录页 */
export class AnalyticsUnauthorizedError extends Error {
    readonly status = 401;
    constructor(message = '登录已过期，请重新登录。') {
        super(message);
        this.name = 'AnalyticsUnauthorizedError';
    }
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

type AnyRecord = Record<string, unknown>;

function asRecord(value: unknown): AnyRecord | null {
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as AnyRecord) : null;
}

/** 把 summary 回包归一化成 { range, cards, series, sites, locations, top } */
export function normalizeSummaryPayload(payload: unknown): AnalyticsSummary {
    const root = asRecord(payload) ?? {};
    const candidate = root.ok === true && root.data ? root.data : root.data && asRecord(root.data) ? root.data : root;
    const summary = asRecord(candidate) as unknown as AnalyticsSummary | null;
    if (!summary || !summary.cards || !Array.isArray(summary.series)) {
        throw new Error('概览数据格式无效');
    }
    return {
        range: summary.range ?? { from: '', to: '' },
        cards: summary.cards,
        series: summary.series,
        sites: Array.isArray(summary.sites) ? summary.sites : [],
        locations: {
            countries: summary.locations?.countries ?? [],
            regions: summary.locations?.regions ?? [],
            cities: summary.locations?.cities ?? []
        },
        // 兼容旧字段名 name/count
        top: {
            pages: normalizeTopItems(summary.top?.pages),
            targets: normalizeTopItems(summary.top?.targets),
            referrers: normalizeTopItems(summary.top?.referrers),
            devices: normalizeTopItems(summary.top?.devices),
            browsers: normalizeTopItems(summary.top?.browsers),
            regions: normalizeTopItems(summary.top?.regions)
        }
    };
}

function normalizeTopItems(items: unknown): Array<{ value: string; count: number; visitors?: number }> {
    if (!Array.isArray(items)) return [];
    return items.map((raw) => {
        const item = asRecord(raw) ?? {};
        const value = String(item.value ?? item.name ?? '');
        const count = Number(item.count ?? 0);
        const visitors = item.visitors === undefined ? undefined : Number(item.visitors);
        return visitors === undefined ? { value, count } : { value, count, visitors };
    });
}

/** 把明细回包归一化成 { data, meta }（兼容 ahagil 的 { items, total, page, pageSize }） */
export function normalizeRecordsPayload(payload: unknown, fallbackPage = 1, fallbackPageSize = 20): AnalyticsRecordsPage {
    const root = asRecord(payload) ?? {};
    const inner = asRecord(root.data);
    const container = inner ?? root;
    const items = Array.isArray(container.data)
        ? container.data
        : Array.isArray(container.items)
          ? container.items
          : null;
    if (!items) throw new Error('明细数据格式无效');
    const metaSource = asRecord(root.meta) ?? asRecord(container.meta) ?? container;
    const total = Number(metaSource.total ?? items.length);
    const page = Number(metaSource.page ?? fallbackPage);
    const pageSize = Number(metaSource.pageSize ?? fallbackPageSize);
    return {
        data: items as AnalyticsRecordsPage['data'],
        meta: {
            total: Number.isFinite(total) ? total : items.length,
            page: Number.isFinite(page) ? page : fallbackPage,
            pageSize: Number.isFinite(pageSize) ? pageSize : fallbackPageSize
        }
    };
}

/** 创建默认看板 API（基于 fetch） */
export function createAnalyticsApi(options: CreateAnalyticsApiOptions = {}): AnalyticsApi {
    const localPrefix = (options.localPrefix ?? '/api/admin/analytics').replace(/\/+$/, '');
    const remotePrefix = options.remotePrefix ? options.remotePrefix.replace(/\/+$/, '') : '';
    const fetcher = options.fetcher ?? ((url: string, init?: RequestInit) => fetch(url, init));

    async function requestJson(url: string): Promise<unknown> {
        const response = await fetcher(url, { cache: 'no-store', credentials: 'same-origin' });
        if (response.status === 401) throw new AnalyticsUnauthorizedError();
        const body = (await response.json().catch(() => null)) as AnyRecord | null;
        if (!response.ok || body?.ok === false) {
            throw new Error(String(body?.error ?? `请求失败（HTTP ${response.status}）`));
        }
        return body;
    }

    function prefixOf(source: AnalyticsDataSource): string {
        return source === 'remote' && remotePrefix ? remotePrefix : localPrefix;
    }

    const api: AnalyticsApi = {
        async fetchSummary(params, source = 'local') {
            const body = await requestJson(`${prefixOf(source)}/summary?${params.toString()}`);
            return normalizeSummaryPayload(body);
        },
        async fetchRecords(params, source = 'local') {
            const page = Number(params.get('page') ?? 1) || 1;
            const pageSize = Number(params.get('pageSize') ?? 20) || 20;
            const body = await requestJson(`${prefixOf(source)}/records?${params.toString()}`);
            return normalizeRecordsPayload(body, page, pageSize);
        }
    };

    if (options.probeRemote) {
        api.probeRemote = options.probeRemote;
    } else if (remotePrefix && options.probePath) {
        api.probeRemote = async () => {
            try {
                const status = (await requestJson(options.probePath!)) as AnyRecord;
                const data = asRecord(status.data) ?? status;
                const remoteHealth = asRecord(data.remoteHealth);
                return Boolean(data.canInitiate && (remoteHealth === null || remoteHealth?.ok === true));
            } catch {
                return false;
            }
        };
    }

    return api;
}