import { describe, expect, it } from 'vitest';
import {
    addDaysToKey,
    buildDateSeries,
    buildDateKeys,
    listUtc8Days,
    parseUtc8Day,
    resolveAnalyticsRange,
    startOfUtc8Day,
    utc8DayOf
} from '../src/range.js';

const NOW = Date.parse('2026-12-22T04:00:00.000Z'); // 北京时间 2026-12-22 12:00

describe('UTC+8 分日工具', () => {
    it('utc8DayOf 跨零点按北京时间归日', () => {
        expect(utc8DayOf(Date.parse('2026-12-21T15:59:59.000Z'))).toBe('2026-12-21');
        expect(utc8DayOf(Date.parse('2026-12-21T16:00:00.000Z'))).toBe('2026-12-22');
    });

    it('parseUtc8Day 校验真实日期并返回当日零点毫秒', () => {
        expect(parseUtc8Day('2026-12-22')).toBe(Date.parse('2026-12-21T16:00:00.000Z'));
        expect(parseUtc8Day('2026-02-31')).toBeNull();
        expect(parseUtc8Day('2026/12/22')).toBeNull();
        expect(startOfUtc8Day(NOW)).toBe(Date.parse('2026-12-21T16:00:00.000Z'));
    });

    it('日期键加减与序列', () => {
        expect(addDaysToKey('2026-12-31', 1)).toBe('2027-01-01');
        expect(buildDateKeys('2026-12-20', '2026-12-22')).toEqual(['2026-12-20', '2026-12-21', '2026-12-22']);
        expect(listUtc8Days(Date.parse('2026-12-21T16:00:00.000Z'), Date.parse('2026-12-23T16:00:00.000Z')).length).toBe(2);
    });
});

describe('resolveAnalyticsRange', () => {
    it('预设区间 today / 7d / 30d 含今天，终点为次日零点', () => {
        const today = resolveAnalyticsRange('today', undefined, undefined, NOW);
        expect(today.days).toEqual(['2026-12-22']);
        expect(today.fromIso).toBe('2026-12-21T16:00:00.000Z');
        expect(today.toIso).toBe('2026-12-22T16:00:00.000Z');

        const week = resolveAnalyticsRange('7d', undefined, undefined, NOW);
        expect(week.days[0]).toBe('2026-12-16');
        expect(week.days[week.days.length - 1]).toBe('2026-12-22');
        expect(week.days.length).toBe(7);

        const month = resolveAnalyticsRange('30d', undefined, undefined, NOW);
        expect(month.days.length).toBe(30);
    });

    it('未知区间回落到 7d', () => {
        const range = resolveAnalyticsRange('oops' as never, undefined, undefined, NOW);
        expect(range.days.length).toBe(7);
    });

    it('宽松模式：非法自定义区间安静回落 7d；from>to 自动交换', () => {
        expect(resolveAnalyticsRange('custom', 'bad', '2026-12-22', NOW).days.length).toBe(7);
        expect(resolveAnalyticsRange('custom', '', '', NOW).days.length).toBe(7);
        const swapped = resolveAnalyticsRange('custom', '2026-12-22', '2026-12-20', NOW);
        expect(swapped.days).toEqual(['2026-12-20', '2026-12-21', '2026-12-22']);
    });

    it('严格模式：非法/反向/超长抛 RangeError', () => {
        expect(() => resolveAnalyticsRange('custom', 'nope', '2026-12-22', NOW, { strict: true })).toThrow(RangeError);
        expect(() => resolveAnalyticsRange('custom', '2026-12-22', '2026-12-20', NOW, { strict: true })).toThrow(RangeError);
        expect(() =>
            resolveAnalyticsRange('custom', '2025-01-01', '2026-12-22', NOW, { strict: true })
        ).toThrow(RangeError);
    });

    it('宽松模式超长区间截断到最近 366 天', () => {
        const range = resolveAnalyticsRange('custom', '2020-01-01', '2026-12-22', NOW);
        expect(range.days.length).toBe(366);
        expect(range.days[range.days.length - 1]).toBe('2026-12-22');
    });

    it('buildDateSeries 补齐缺失日期为 0', () => {
        const series = buildDateSeries(['2026-12-20', '2026-12-21'], new Map([
            ['2026-12-21', { views: 3, clicks: 1, visitors: 2 }]
        ]));
        expect(series).toEqual([
            { date: '2026-12-20', views: 0, clicks: 0, visitors: 0 },
            { date: '2026-12-21', views: 3, clicks: 1, visitors: 2 }
        ]);
    });
});