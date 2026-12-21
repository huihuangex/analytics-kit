// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AnalyticsDashboard, VisitTracker } from '../src/index';
import { normalizeRecordsPayload, normalizeSummaryPayload } from '../src/api';
import { buildAnalyticsQueryString } from '../src/useAnalyticsDashboard';
import { defaultAnalyticsFilters, formatLocation, formatTimestamp, siteLabel } from '../src/options';
import type { AnalyticsApi, AnalyticsRecordsPage, AnalyticsSummary } from '../src/types';

const SUMMARY: AnalyticsSummary = {
    range: { from: '2026-12-16T00:00:00.000Z', to: '2026-12-22T16:00:00.000Z' },
    cards: {
        today: { views: 3, clicks: 2, visitors: 1 },
        week: { views: 10, clicks: 4, visitors: 5 },
        month: { views: 100, clicks: 20, visitors: 30 }
    },
    series: [{ date: '2026-12-22', views: 3, clicks: 2, visitors: 1 }],
    sites: ['ecs'],
    locations: { countries: ['中国'], regions: ['江苏省'], cities: ['南京市'] },
    top: {
        pages: [{ value: '/works', count: 3, visitors: 1 }],
        targets: [{ value: '#start', count: 2 }],
        referrers: [{ value: 'https://example.com/', count: 1 }],
        devices: [{ value: 'desktop', count: 3 }],
        browsers: [{ value: 'chrome', count: 3 }],
        regions: [{ value: '江苏省', count: 3 }]
    }
};

const RECORDS: AnalyticsRecordsPage = {
    data: [
        {
            id: 1,
            event_type: 'click',
            created_at: '2026-12-22T04:00:00.000Z',
            site: 'ecs',
            country: '中国',
            region: '江苏省',
            city: '南京市',
            ip_masked: '203.0.113.0/24',
            path: '/works',
            target: '#start',
            target_text: '开始项目',
            referrer: '',
            device: 'desktop',
            browser: 'chrome'
        }
    ],
    meta: { total: 1, page: 1, pageSize: 20 }
};

function createApi(): AnalyticsApi {
    return {
        fetchSummary: vi.fn(async () => SUMMARY),
        fetchRecords: vi.fn(async () => RECORDS),
        probeRemote: vi.fn(async () => false)
    };
}

afterEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.useRealTimers();
});

describe('react 包公共工具', () => {
    it('回包归一化与查询串', () => {
        expect(normalizeSummaryPayload({ ok: true, data: SUMMARY }).cards.today.clicks).toBe(2);
        expect(normalizeRecordsPayload({ ok: true, data: { data: RECORDS.data, meta: RECORDS.meta } }).data[0].path).toBe('/works');
        const qs = buildAnalyticsQueryString({ ...defaultAnalyticsFilters(), device: 'mobile', path: ' /a ' }, 1, 20);
        expect(qs.get('device')).toBe('mobile');
        expect(qs.get('path')).toBe('/a');
        expect(qs.get('site')).toBeNull();
        expect(siteLabel('ecs')).toBe('ECS 官网');
        expect(formatTimestamp('2026-12-21T16:30:00.000Z')).toBe('2026-12-22 00:30');
        expect(formatLocation(['中国', '江苏省'])).toBe('中国 / 江苏省');
    });
});

describe('VisitTracker', () => {
    it('首屏与路径变化各记一次浏览，路径不变不重复', () => {
        const send = vi.fn();
        const { rerender } = render(<VisitTracker endpoint="/api/stat/collect" pathname="/" send={send} />);
        expect(send).toHaveBeenCalledTimes(1);
        expect(send.mock.calls[0][0]).toMatchObject({ event: 'view', path: '/' });

        rerender(<VisitTracker endpoint="/api/stat/collect" pathname="/" send={send} />);
        expect(send).toHaveBeenCalledTimes(1);

        rerender(<VisitTracker endpoint="/api/stat/collect" pathname="/works" send={send} />);
        expect(send).toHaveBeenCalledTimes(2);
        expect(send.mock.calls[1][0]).toMatchObject({ event: 'view', path: '/works' });

        rerender(<VisitTracker endpoint="/api/stat/collect" pathname="/admin/analytics" send={send} />);
        expect(send).toHaveBeenCalledTimes(2);
    });

    it('点击采集：去重、忽略禁用，卸载后不再监听', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-22T04:00:00.000Z'));
        const send = vi.fn();
        const { unmount } = render(
            <>
                <VisitTracker endpoint="/api/stat/collect" pathname="/" send={send} />
                <button data-analytics="go">开始</button>
                <button disabled data-analytics="off">
                    禁用
                </button>
            </>
        );
        const go = screen.getByText('开始');
        act(() => {
            go.dispatchEvent(new MouseEvent('click', { bubbles: true }));
            go.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        });
        act(() => {
            screen.getByText('禁用').dispatchEvent(new MouseEvent('click', { bubbles: true }));
        });
        const clicks = send.mock.calls.map((call) => call[0]).filter((event) => event.event === 'click');
        expect(clicks.length).toBe(1);
        expect(clicks[0]).toMatchObject({ path: '/', target: 'go', target_text: '开始' });

        vi.advanceTimersByTime(1500);
        act(() => {
            go.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        });
        expect(send.mock.calls.filter((call) => call[0].event === 'click').length).toBe(2);
        unmount();
        act(() => {
            go.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        });
        expect(send.mock.calls.filter((call) => call[0].event === 'click').length).toBe(2);
    });
});

describe('AnalyticsDashboard', () => {
    it('加载并渲染卡片、Top、明细', async () => {
        const api = createApi();
        render(<AnalyticsDashboard api={api} />);
        await waitFor(() => expect(screen.getByText('浏览 PV（今日）')).toBeTruthy());
        expect(document.querySelector('.an-dashboard')?.textContent).toContain('近 30 天 100');
        expect(screen.getByText('开始项目')).toBeTruthy();
        expect(screen.getByText('共 1 条')).toBeTruthy();
        expect(api.fetchSummary).toHaveBeenCalledTimes(1);
    });

    it('失败态可重试', async () => {
        const fetchSummary = vi.fn(async () => {
            throw new Error('接口炸了');
        });
        const api: AnalyticsApi = { fetchSummary, fetchRecords: vi.fn(async () => RECORDS) };
        render(<AnalyticsDashboard api={api} />);
        await waitFor(() => expect(screen.getByText('接口炸了')).toBeTruthy());
        act(() => {
            screen.getByText('重新加载').click();
        });
        await waitFor(() => expect(fetchSummary).toHaveBeenCalledTimes(2));
    });
});