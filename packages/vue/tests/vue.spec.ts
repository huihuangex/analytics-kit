// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import AnalyticsDashboard from '../src/components/AnalyticsDashboard.vue';
import AnalyticsTrend from '../src/components/AnalyticsTrend.vue';
import { normalizeRecordsPayload, normalizeSummaryPayload } from '../src/api';
import { buildAnalyticsQueryString } from '../src/useAnalyticsQuery';
import { defaultAnalyticsFilters, formatLocation, formatTimestamp, siteLabel } from '../src/options';
import type { AnalyticsApi, AnalyticsRecordsPage, AnalyticsSummary } from '../src/types';

const SUMMARY: AnalyticsSummary = {
    range: { from: '2026-12-16T00:00:00.000Z', to: '2026-12-22T16:00:00.000Z' },
    cards: {
        today: { views: 3, clicks: 2, visitors: 1 },
        week: { views: 10, clicks: 4, visitors: 5 },
        month: { views: 100, clicks: 20, visitors: 30 }
    },
    series: [
        { date: '2026-12-21', views: 4, clicks: 1, visitors: 2 },
        { date: '2026-12-22', views: 3, clicks: 2, visitors: 1 }
    ],
    sites: ['ecs', 'vercel-cn', 'custom-site'],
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

describe('vue 包公共工具', () => {
    it('回包归一化兼容 {ok,data}、{data,meta}、{items,total}', () => {
        expect(normalizeSummaryPayload({ ok: true, data: SUMMARY }).cards.today.views).toBe(3);
        expect(normalizeSummaryPayload(SUMMARY).series.length).toBe(2);
        expect(normalizeRecordsPayload({ data: RECORDS.data, meta: RECORDS.meta }).meta.total).toBe(1);
        expect(
            normalizeRecordsPayload({ ok: true, data: { items: RECORDS.data, total: 1, page: 1, pageSize: 20 } }).data[0].target_text
        ).toBe('开始项目');
        expect(() => normalizeSummaryPayload({ nope: true })).toThrow();
    });

    it('查询串构造与格式化', () => {
        const qs = buildAnalyticsQueryString({ ...defaultAnalyticsFilters(), site: 'ecs', range: 'custom', from: '2026-12-01', to: '2026-12-02' }, 2, 20);
        expect(qs.get('range')).toBe('custom');
        expect(qs.get('from')).toBe('2026-12-01');
        expect(qs.get('site')).toBe('ecs');
        expect(qs.get('country')).toBeNull();
        expect(qs.get('page')).toBe('2');
        expect(siteLabel('ecs')).toBe('ECS 官网');
        expect(siteLabel('x')).toBe('x');
        expect(formatTimestamp('2026-12-21T16:30:00.000Z')).toBe('2026-12-22 00:30');
        expect(formatLocation(['中国', '', '南京市'])).toBe('中国 / 南京市');
        expect(formatLocation([])).toBe('—');
    });
});

describe('AnalyticsTrend', () => {
    it('渲染分组柱与标题', () => {
        const wrapper = mount(AnalyticsTrend, { props: { series: SUMMARY.series } });
        expect(wrapper.find('svg').exists()).toBe(true);
        expect(wrapper.findAll('rect.an-trend-bar').length).toBe(SUMMARY.series.length * 3);
        expect(wrapper.text()).toContain('浏览');
        expect(wrapper.text()).toContain('访客');
        expect(wrapper.find('title').text()).toContain('2026-12-21');
    });
});

describe('AnalyticsDashboard', () => {
    it('加载、渲染卡片/Top/明细并带站点扩展项', async () => {
        const api = createApi();
        const wrapper = mount(AnalyticsDashboard, { props: { api } });
        await flushPromises();
        expect(api.fetchSummary).toHaveBeenCalledTimes(1);
        const html = wrapper.text();
        expect(html).toContain('浏览 PV（今日）');
        expect(html).toContain('100');
        expect(html).toContain('开始项目');
        expect(html).toContain('共 1 条');
        expect(html).toContain('第 1 / 1 页');
        const siteSelect = wrapper.findAll('select').find((select) => select.text().includes('全部站点'));
        expect(siteSelect?.findAll('option').map((option) => option.text())).toContain('custom-site');
    });

    it('筛选变化会带站点参数重新请求并回到第一页', async () => {
        const api = createApi();
        const wrapper = mount(AnalyticsDashboard, { props: { api } });
        await flushPromises();
        const selects = wrapper.findAll('select');
        // 第 0 个是时间（无 remote 时）；站点为第 1 个
        await selects[1].setValue('ecs');
        await flushPromises();
        expect(api.fetchSummary).toHaveBeenCalledTimes(2);
        const params = (api.fetchSummary as ReturnType<typeof vi.fn>).mock.calls[1][0] as URLSearchParams;
        expect(params.get('site')).toBe('ecs');
        expect(params.get('page')).toBeNull();
    });

    it('接口失败展示错误态与重试按钮', async () => {
        const api: AnalyticsApi = {
            fetchSummary: vi.fn(async () => {
                throw new Error('接口炸了');
            }),
            fetchRecords: vi.fn(async () => RECORDS)
        };
        const wrapper = mount(AnalyticsDashboard, { props: { api } });
        await flushPromises();
        expect(wrapper.text()).toContain('接口炸了');
        expect(wrapper.text()).toContain('重新加载');
    });
});