/**
 * 管理接口查询参数解析与前端查询串构造（纯函数）
 *
 * Function: URLSearchParams → summary / records 筛选条件；筛选状态 → 查询串
 * Integration: 管理路由、packages/vue、packages/react 的查询逻辑
 * Tech: 白名单枚举 + 长度截断；站点/设备只接受受控取值，防注入与脏维度；非法值一律降级而不是报错
 */

import { normalizeSiteKey } from './site.js';
import { resolveAnalyticsRange, type ResolveRangeOptions } from './range.js';
import type {
  AnalyticsEventType,
  AnalyticsFilters,
  AnalyticsRangeKey,
  AnalyticsRecordFilters,
  AnalyticsSummaryFilters
} from './types.js';

const RANGE_KEYS = new Set<AnalyticsRangeKey>(['today', '7d', '30d', 'custom']);
const EVENT_KEYS = new Set(['view', 'click']);
const DEVICE_KEYS = new Set(['desktop', 'mobile', 'tablet', 'bot', 'unknown']);

/** 「全部」哨兵值（下拉 value 不能是空串） */
export const ALL_FILTER = 'all';

/** 维度文本（国家/省/市）最长 64，超长截断；空串与 all 视为不筛选 */
function dimension(params: URLSearchParams, name: string): string | undefined {
  const value = (params.get(name) ?? '').trim().slice(0, 64);
  return value && value !== ALL_FILTER ? value : undefined;
}

/** 站点只接受受控格式；all 为看板哨兵值，等同不筛选 */
function site(params: URLSearchParams): string | undefined {
  const value = normalizeSiteKey(params.get('site'));
  return value && value !== ALL_FILTER ? value : undefined;
}

function rangeKey(params: URLSearchParams): AnalyticsRangeKey {
  const value = (params.get('range') ?? '').trim() as AnalyticsRangeKey;
  return RANGE_KEYS.has(value) ? value : '7d';
}

/** 正整数解析：非法返回兜底值，并夹在 [1, max] 内 */
export function positiveInt(raw: string | null | undefined, fallback: number, max: number): number {
  const value = Number(raw ?? '');
  if (!Number.isInteger(value) || value < 1) return fallback;
  return Math.min(value, max);
}

export function parseSummaryFilters(
  params: URLSearchParams,
  nowMs: number = Date.now(),
  rangeOptions: ResolveRangeOptions = {}
): AnalyticsSummaryFilters {
  const range = rangeKey(params);
  const resolved = resolveAnalyticsRange(range, params.get('from'), params.get('to'), nowMs, rangeOptions);
  return {
    range,
    fromIso: resolved.fromIso,
    toIso: resolved.toIso,
    days: resolved.days,
    site: site(params),
    country: dimension(params, 'country'),
    region: dimension(params, 'region'),
    city: dimension(params, 'city')
  };
}

export function parseRecordsFilters(
  params: URLSearchParams,
  nowMs: number = Date.now(),
  rangeOptions: ResolveRangeOptions = {}
): AnalyticsRecordFilters {
  const base = parseSummaryFilters(params, nowMs, rangeOptions);
  const event = (params.get('event') ?? '').trim();
  const device = (params.get('device') ?? '').trim();
  const path = (params.get('path') ?? '').trim().slice(0, 300);
  const target = (params.get('target') ?? '').trim().slice(0, 200);

  return {
    ...base,
    event: EVENT_KEYS.has(event) ? (event as AnalyticsEventType) : undefined,
    device: DEVICE_KEYS.has(device) ? device : undefined,
    path: path && path !== ALL_FILTER ? path : undefined,
    target: target && target !== ALL_FILTER ? target : undefined,
    page: positiveInt(params.get('page'), 1, 10_000),
    pageSize: positiveInt(params.get('pageSize'), 20, 100)
  };
}

/** 看板默认筛选：近 7 天、全部站点、全部地区、全部事件/设备 */
export function defaultAnalyticsFilters(): AnalyticsFilters {
  return {
    range: '7d',
    from: '',
    to: '',
    site: ALL_FILTER,
    country: ALL_FILTER,
    region: ALL_FILTER,
    city: ALL_FILTER,
    event: ALL_FILTER,
    device: ALL_FILTER,
    path: '',
    target: ''
  };
}

/** 筛选状态 → 查询串；summary 不需要分页参数，由调用方不传 page/pageSize 即可 */
export function buildAnalyticsQuery(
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

/** 站点选项固定展示（数据里出现额外站点时由调用处追加） */
export const SITE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: ALL_FILTER, label: '全部站点' },
  { value: 'ecs', label: 'ECS 官网' },
  { value: 'vercel-cn', label: 'Vercel 国内' },
  { value: 'vercel-global', label: 'Vercel 国际' },
  { value: 'local', label: '本地开发' },
  { value: 'unknown', label: '未标记' }
];

export const EVENT_OPTIONS: Array<{ value: string; label: string }> = [
  { value: ALL_FILTER, label: '全部事件' },
  { value: 'view', label: '浏览' },
  { value: 'click', label: '点击' }
];

export const DEVICE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: ALL_FILTER, label: '全部设备' },
  { value: 'desktop', label: '桌面' },
  { value: 'mobile', label: '手机' },
  { value: 'tablet', label: '平板' },
  { value: 'bot', label: '爬虫' },
  { value: 'unknown', label: '未知' }
];

/** 站点标识 → 中文标签，未知值原样展示 */
export function siteLabelOf(site: string): string {
  const hit = SITE_OPTIONS.find((item) => item.value === site && item.value !== ALL_FILTER);
  return hit ? hit.label : site;
}

/** 设备/浏览器展示文案 */
export const DEVICE_LABELS: Record<string, string> = {
  bot: '机器人',
  desktop: '桌面',
  mobile: '手机',
  tablet: '平板',
  unknown: '未知'
};

export const BROWSER_LABELS: Record<string, string> = {
  chrome: 'Chrome',
  edge: 'Edge',
  firefox: 'Firefox',
  ie: 'IE',
  opera: 'Opera',
  other: '其他',
  safari: 'Safari',
  unknown: '未知',
  wechat: '微信'
};

export const EVENT_LABELS: Record<string, string> = { view: '浏览', click: '点击' };