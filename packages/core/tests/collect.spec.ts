import { describe, expect, it } from 'vitest';
import {
    clampText,
    MAX_BATCH_EVENTS,
    normalizeCollectEvent,
    normalizePath,
    normalizeVisitor,
    parseCollectBody,
    safeEqualToken,
    summarizeUa
} from '../src/collect.js';
import { utc8DayOf } from '../src/range.js';

describe('采集字段归一化', () => {
    it('clampText 去控制字符并截断，非字符串返回空串', () => {
        expect(clampText('  hi\u0000there\n ', 10)).toBe('hithere');
        expect(clampText('abcdef', 3)).toBe('abc');
        expect(clampText(123, 10)).toBe('');
        expect(clampText(undefined, 10)).toBe('');
    });

    it('normalizePath 只接受 / 开头并裁掉 query/hash 与控制字符', () => {
        expect(normalizePath('/works?x=1#top')).toBe('/works');
        expect(normalizePath('/a\u0001b')).toBe('/ab');
        expect(normalizePath('no-slash')).toBeNull();
        expect(normalizePath(`/${'a'.repeat(400)}`)).toBeNull();
    });

    it('normalizeVisitor 白名单校验', () => {
        expect(normalizeVisitor('visitor-test-0001')).toBe('visitor-test-0001');
        expect(normalizeVisitor('short')).toBe('');
        expect(normalizeVisitor('bad space id')).toBe('');
        expect(normalizeVisitor(undefined)).toBe('');
    });

    it('normalizeCollectEvent 兼容 event_type 与 targetText 别名', () => {
        const byEvent = normalizeCollectEvent({ event: 'click', path: '/a', target: '#go', target_text: '开始', visitor: 'visitor-test-0001' });
        expect(byEvent).toEqual({ event_type: 'click', path: '/a', target: '#go', target_text: '开始', referrer: '', visitor: 'visitor-test-0001' });

        const aliased = normalizeCollectEvent({ event_type: 'view', path: '/b?x=1', targetText: '按钮' });
        expect(aliased?.event_type).toBe('view');
        expect(aliased?.path).toBe('/b');
        expect(aliased?.target_text).toBe('按钮');

        expect(normalizeCollectEvent({ event: 'bad', path: '/' })).toBeNull();
        expect(normalizeCollectEvent({ event: 'view', path: 'oops' })).toBeNull();
        expect(normalizeCollectEvent(null)).toBeNull();
    });
});

describe('parseCollectBody', () => {
    it('支持单条与批量，默认上限 10 条', () => {
        const single = parseCollectBody({ event: 'view', path: '/' });
        expect(single.ok).toBe(true);
        const batch = parseCollectBody({ events: Array.from({ length: MAX_BATCH_EVENTS }, () => ({ event: 'view', path: '/x' })) });
        expect(batch.ok).toBe(true);
        const tooMany = parseCollectBody({ events: Array.from({ length: MAX_BATCH_EVENTS + 1 }, () => ({ event: 'view', path: '/x' })) });
        expect(tooMany.ok).toBe(false);
        const empty = parseCollectBody({ events: [] });
        expect(empty.ok).toBe(false);
        expect(parseCollectBody('x').ok).toBe(false);
    });

    it('strict 模式任一非法整批拒绝；filter 模式丢弃非法条目（黑火口径）', () => {
        const body = { events: [{ event: 'view', path: '/' }, { event: 'bad', path: '/' }] };
        expect(parseCollectBody(body).ok).toBe(false);
        const filtered = parseCollectBody(body, { mode: 'filter' });
        expect(filtered.ok).toBe(true);
        if (filtered.ok) expect(filtered.events.length).toBe(1);
        const allInvalid = parseCollectBody({ events: [{ event: 'bad', path: '/' }] }, { mode: 'filter' });
        expect(allInvalid.ok).toBe(false);
    });

    it('maxBatch=truncate 截断超限批次（黑火口径）', () => {
        const body = { events: Array.from({ length: 15 }, () => ({ event: 'view', path: '/x' })) };
        const result = parseCollectBody(body, { maxBatch: 'truncate' });
        expect(result.ok).toBe(true);
        if (result.ok) expect(result.events.length).toBe(MAX_BATCH_EVENTS);
    });
});

describe('杂项纯函数', () => {
    it('summarizeUa 截断到 120', () => {
        expect(summarizeUa('x'.repeat(200)).length).toBe(120);
        expect(summarizeUa(null)).toBe('');
    });
    it('safeEqualToken 常量时间比较，空期望一律 false', () => {
        expect(safeEqualToken('abc', 'abc')).toBe(true);
        expect(safeEqualToken('abc', 'abd')).toBe(false);
        expect(safeEqualToken('', '')).toBe(false);
        expect(safeEqualToken(undefined, 'x')).toBe(false);
    });
    it('utc8DayOf 可用于写入时算 day 列', () => {
        expect(utc8DayOf(Date.parse('2026-12-21T16:30:00.000Z'))).toBe('2026-12-22');
    });
});