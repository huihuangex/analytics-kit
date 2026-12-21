// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    TRACKER_LIMITS,
    createAnalyticsTracker,
    readVisitorId,
    resolveClickTarget,
    visibleText
} from '../src/client.js';
import type { AnalyticsCollectEvent } from '../src/types.js';

describe('浏览器埋点内核', () => {
    let sent: AnalyticsCollectEvent[] = [];

    beforeEach(() => {
        sent = [];
        window.localStorage.clear();
        document.body.innerHTML = '';
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('visitor 读写：生成后持久化，非法值重新生成', () => {
        const first = readVisitorId('test-visitor');
        expect(first).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
        expect(readVisitorId('test-visitor')).toBe(first);
        window.localStorage.setItem('test-visitor', 'bad value');
        const regenerated = readVisitorId('test-visitor');
        expect(regenerated).not.toBe('bad value');
    });

    it('点击对象解析优先级：data-analytics → #id → aria-label → 标签:文案', () => {
        const a = document.createElement('button');
        a.setAttribute('data-analytics', 'hero-cta');
        a.textContent = '立即开始';
        expect(resolveClickTarget(a)).toEqual({ target: 'hero-cta', targetText: '立即开始' });

        const b = document.createElement('a');
        b.id = 'contact';
        b.textContent = '联系我们';
        expect(resolveClickTarget(b)).toEqual({ target: '#contact', targetText: '联系我们' });

        const c = document.createElement('button');
        c.setAttribute('aria-label', '关闭弹窗');
        c.textContent = '×';
        expect(resolveClickTarget(c)).toEqual({ target: 'aria:关闭弹窗', targetText: '关闭弹窗' });

        const d = document.createElement('button');
        d.textContent = '  提交   表单  ';
        expect(resolveClickTarget(d)).toEqual({ target: 'button:提交 表单', targetText: '提交 表单' });
        expect(visibleText(d)).toBe('提交 表单');
        expect(visibleText(d, 2)).toBe('提交');
    });

    it('view：同一路径连续不重复；/admin 等前缀跳过；query/hash 被裁掉', () => {
        const tracker = createAnalyticsTracker({ endpoint: '/v/note', send: (event) => sent.push(event) });
        tracker.trackView('/');
        tracker.trackView('/');
        tracker.trackView('/works?x=1#top');
        tracker.trackView('/admin/analytics');
        tracker.trackView('/v/note');
        tracker.trackView('/api/whatever');
        expect(sent.map((event) => `${event.event}:${event.path}`)).toEqual(['view:/', 'view:/works']);
        expect(sent[0].visitor).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
        tracker.destroy();
    });

    it('click：捕获阶段委托、忽略禁用与 data-analytics-ignore、1.5 秒去重', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-22T04:00:00.000Z'));
        document.body.innerHTML = `
            <button id="go" data-analytics="go">开始</button>
            <button id="off" disabled data-analytics="off">禁用</button>
            <div data-analytics-ignore><button id="ignored">忽略</button></div>
        `;
        const tracker = createAnalyticsTracker({ endpoint: '/v/note', send: (event) => sent.push(event) });
        document.getElementById('go')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        document.getElementById('go')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        document.getElementById('off')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        document.getElementById('ignored')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        expect(sent.length).toBe(1);
        expect(sent[0]).toMatchObject({ event: 'click', path: '/', target: 'go', target_text: '开始' });

        vi.advanceTimersByTime(1500);
        document.getElementById('go')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        expect(sent.length).toBe(2);
        tracker.destroy();
        document.getElementById('go')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        expect(sent.length).toBe(2);
        vi.useRealTimers();
    });

    it('自定义排除规则与 trackable 同时生效', () => {
        const tracker = createAnalyticsTracker({
            endpoint: '/api/stat/collect',
            send: (event) => sent.push(event),
            excludedPrefixes: ['/admin'],
            trackable: (path) => !path.startsWith('/private')
        });
        tracker.trackView('/admin');
        tracker.trackView('/private/page');
        tracker.trackView('/public');
        expect(sent.map((event) => event.path)).toEqual(['/public']);
        tracker.destroy();
    });

    it('目标文案截断到 60、target 截断到 200', () => {
        const el = document.createElement('button');
        el.textContent = '长'.repeat(100);
        const info = resolveClickTarget(el);
        expect(info.targetText.length).toBe(TRACKER_LIMITS.targetText);
        expect(info.target.length).toBeLessThanOrEqual(TRACKER_LIMITS.target);
    });
});