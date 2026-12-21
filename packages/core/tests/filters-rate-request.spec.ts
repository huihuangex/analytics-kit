import { describe, expect, it } from 'vitest';
import { buildAnalyticsQuery, defaultAnalyticsFilters, parseRecordsFilters, parseSummaryFilters, positiveInt } from '../src/filters.js';
import { FixedWindowLimiter, createAnalyticsLimiters } from '../src/rate-limit.js';
import { pickClientIp, pickRequestHost, vercelGeoHeaders, headerValue } from '../src/request.js';

const NOW = Date.parse('2026-12-22T04:00:00.000Z');

describe('查询参数解析', () => {
    it('parseSummaryFilters 解析区间与维度，all 视为不筛选', () => {
        const filters = parseSummaryFilters(
            new URLSearchParams('range=custom&from=2026-12-20&to=2026-12-22&site=ecs&country=中国&region=all&city=南京市'),
            NOW
        );
        expect(filters.days).toEqual(['2026-12-20', '2026-12-21', '2026-12-22']);
        expect(filters.site).toBe('ecs');
        expect(filters.country).toBe('中国');
        expect(filters.region).toBeUndefined();
        expect(filters.city).toBe('南京市');
    });

    it('非法参数降级：区间回 7d、站点/设备/事件白名单', () => {
        const filters = parseRecordsFilters(
            new URLSearchParams('range=custom&from=bad&site=BAD SITE&event=hack&device=toaster&page=-1&pageSize=999'),
            NOW
        );
        expect(filters.days.length).toBe(7);
        expect(filters.site).toBeUndefined();
        expect(filters.event).toBeUndefined();
        expect(filters.device).toBeUndefined();
        expect(filters.page).toBe(1);
        expect(filters.pageSize).toBe(100);
    });

    it('严格模式解析透传', () => {
        expect(() => parseSummaryFilters(new URLSearchParams('range=custom&from=2026-12-22&to=2026-12-20'), NOW, { strict: true })).toThrow();
    });

    it('positiveInt 夹边界', () => {
        expect(positiveInt('5', 1, 10)).toBe(5);
        expect(positiveInt('50', 1, 10)).toBe(10);
        expect(positiveInt('abc', 3, 10)).toBe(3);
    });

    it('buildAnalyticsQuery 哨兵 all 不下发，custom 带 from/to，分页可选', () => {
        const defaults = defaultAnalyticsFilters();
        expect(buildAnalyticsQuery(defaults).toString()).toBe('range=7d');
        const filters = {
            ...defaults,
            range: 'custom' as const,
            from: '2026-12-01',
            to: '2026-12-02',
            site: 'ecs',
            event: 'click',
            path: ' /works ',
            target: 'button'
        };
        const qs = buildAnalyticsQuery(filters, 2, 20);
        expect(qs.get('range')).toBe('custom');
        expect(qs.get('from')).toBe('2026-12-01');
        expect(qs.get('site')).toBe('ecs');
        expect(qs.get('event')).toBe('click');
        expect(qs.get('path')).toBe('/works');
        expect(qs.get('page')).toBe('2');
        expect(qs.get('country')).toBeNull();
    });
});

describe('固定窗口限流', () => {
    it('窗口内超限返回 false，过期后重置', () => {
        const limiter = new FixedWindowLimiter({ limit: 2, windowMs: 1000 });
        expect(limiter.hit('k', 0)).toBe(true);
        expect(limiter.hit('k', 100)).toBe(true);
        expect(limiter.hit('k', 200)).toBe(false);
        expect(limiter.isBlocked('k', 200)).toBe(true);
        expect(limiter.hit('k', 1000)).toBe(true);
        expect(limiter.count('k', 1000)).toBe(1);
    });

    it('默认双桶：任一超限整批拒绝且不消耗另一个桶', () => {
        const limiters = createAnalyticsLimiters({ visitor: { limit: 2, windowMs: 60_000 }, ip: { limit: 100, windowMs: 60_000 } });
        expect(limiters.hit('v1', 'ip1', 0)).toBe(true);
        expect(limiters.hit('v1', 'ip1', 1)).toBe(true);
        expect(limiters.hit('v1', 'ip1', 2)).toBe(false);
        expect(limiters.ip.count('ip1', 2)).toBe(2); // 被 visitor 拒绝时 IP 桶没被扣
        expect(limiters.hit('v2', 'ip1', 3)).toBe(true);
    });

    it('maxKeys 淘汰过期项并封顶', () => {
        const limiter = new FixedWindowLimiter({ limit: 5, windowMs: 100, maxKeys: 3 });
        limiter.hit('a', 0);
        limiter.hit('b', 0);
        limiter.hit('c', 0);
        limiter.hit('d', 0);
        expect(limiter.size).toBeLessThanOrEqual(3);
    });
});

describe('请求头工具', () => {
    it('headerValue / pickRequestHost / pickClientIp', () => {
        const headers = { 'x-forwarded-host': 'a.com, b.com', host: 'b.com', 'x-forwarded-for': '203.0.113.9, 10.0.0.1' };
        expect(headerValue({ 'X-Test': ['v1', 'v2'] }, 'x-test')).toBe('v1');
        expect(pickRequestHost(headers)).toBe('a.com');
        expect(pickClientIp(headers, '127.0.0.1')).toBe('203.0.113.9');
        expect(pickClientIp({ 'x-real-ip': '198.51.100.7' }, '127.0.0.1')).toBe('198.51.100.7');
        expect(pickClientIp({}, '127.0.0.1')).toBe('127.0.0.1');
    });

    it('vercelGeoHeaders 仅在 Vercel 环境采信', () => {
        const headers = {
            'x-vercel-ip-country': 'CN',
            'x-vercel-ip-country-region': 'JS',
            'x-vercel-ip-city': 'Nanjing'
        };
        expect(vercelGeoHeaders(headers, { VERCEL: '1' })).toEqual({
            'x-analytics-country': 'CN',
            'x-analytics-region': 'JS',
            'x-analytics-city': 'Nanjing'
        });
        expect(vercelGeoHeaders(headers, {})).toEqual({});
    });
});