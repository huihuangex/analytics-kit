/**
 * 看板枚举、标签与格式化辅助（纯函数）
 * 口径与 @huihuangex/analytics-core 保持一致（本包自包含分发，类型/常量做结构镜像）
 */

import type { AnalyticsFilters, AnalyticsOption } from './types';

export const ALL_FILTER = 'all';

export const SITE_OPTIONS: AnalyticsOption[] = [
    { value: ALL_FILTER, label: '全部站点' },
    { value: 'ecs', label: 'ECS 官网' },
    { value: 'vercel-cn', label: 'Vercel 国内' },
    { value: 'vercel-global', label: 'Vercel 国际' },
    { value: 'local', label: '本地开发' },
    { value: 'unknown', label: '未标记' }
];

export const EVENT_OPTIONS: AnalyticsOption[] = [
    { value: ALL_FILTER, label: '全部事件' },
    { value: 'view', label: '浏览' },
    { value: 'click', label: '点击' }
];

export const DEVICE_OPTIONS: AnalyticsOption[] = [
    { value: ALL_FILTER, label: '全部设备' },
    { value: 'desktop', label: '桌面' },
    { value: 'mobile', label: '手机' },
    { value: 'tablet', label: '平板' },
    { value: 'bot', label: '爬虫' },
    { value: 'unknown', label: '未知' }
];

export const RANGE_OPTIONS: Array<{ value: AnalyticsFilters['range']; label: string }> = [
    { value: 'today', label: '今日' },
    { value: '7d', label: '近 7 天' },
    { value: '30d', label: '近 30 天' },
    { value: 'custom', label: '自定义' }
];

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

export function siteLabel(site: string, options: AnalyticsOption[] = SITE_OPTIONS): string {
    const hit = options.find((item) => item.value === site && item.value !== ALL_FILTER);
    return hit ? hit.label : site;
}

/** 服务端存 UTC ISO，展示固定 UTC+8（YYYY-MM-DD HH:mm） */
export function formatTimestamp(iso: string): string {
    const time = Date.parse(iso);
    if (!Number.isFinite(time)) return iso || '—';
    const shifted = new Date(time + 8 * 60 * 60 * 1000);
    const pad = (value: number): string => String(value).padStart(2, '0');
    return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())} ${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`;
}

/** 地区展示：空字段不留下多余分隔符 */
export function formatLocation(parts: Array<string | undefined>): string {
    const value = parts.filter((item) => Boolean(item && item.trim())).join(' / ');
    return value || '—';
}