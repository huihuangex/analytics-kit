/**
 * 浏览器埋点内核（子路径 @huihuangex/analytics-core/client，无框架依赖）
 *
 * Function: 匿名 visitor 读写、页面浏览（view）与点击（click）采集、1.5s 去重、点击对象解析、beacon/fetch 发送
 * Integration: packages/vue 的 installAnalyticsTracker、packages/react 的 VisitTracker；也可直接用于任意前端
 * Tech: 仅用 DOM / localStorage / navigator.sendBeacon；采集全链路失败静默，绝不影响页面渲染与交互
 * Usage: const tracker = createAnalyticsTracker({ endpoint: '/v/note' })；tracker.trackView('/')；tracker.destroy()
 *
 * 口径（与三站既有约定一致）：
 * - view：首次进入 + SPA 路由真正变化各记 1 次；只记 pathname（不含 query/hash）；同一路径连续进入不重复；
 *   /admin 与采集/接口路径一律跳过。
 * - click：a / button / [role=button]；忽略 disabled、aria-disabled=true、[data-analytics-ignore]；
 *   同一「事件 + 路径 + 对象」1.5 秒内只记一次（规避连点/冒泡重复）。
 * - 对象标识优先级：data-analytics → #id → aria-label/title → 标签:文案，文案截断 60。
 */

import type { AnalyticsCollectEvent } from './types.js';

/** visitor 存储键与本地上限（与 collect.ts 的白名单一致） */
export const VISITOR_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

export const TRACKER_LIMITS = {
  path: 300,
  target: 200,
  targetText: 60,
  referrer: 300
} as const;

const DEFAULT_DEDUPE_MS = 1500;
const DEFAULT_EXCLUDED_PREFIXES = ['/admin', '/v/', '/api/', '/stat/'];

/** 元素可见文案：优先 aria-label，其次文本内容，压平空白并截断 */
export function visibleText(element: Element, maxText: number = TRACKER_LIMITS.targetText): string {
  const raw = element.getAttribute('aria-label') || element.textContent || '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, maxText);
}

export interface ClickTargetInfo {
  target: string;
  targetText: string;
}

/** 点击对象标识：data-analytics → #id → aria-label/title → 标签:文案 */
export function resolveClickTarget(
  element: Element,
  limits: { target?: number; targetText?: number } = {}
): ClickTargetInfo {
  const maxTarget = limits.target ?? TRACKER_LIMITS.target;
  const maxText = limits.targetText ?? TRACKER_LIMITS.targetText;
  const targetText = visibleText(element, maxText);

  const explicit = element.getAttribute('data-analytics')?.trim();
  if (explicit) return { target: explicit.replace(/\s+/g, ' ').slice(0, maxTarget), targetText };

  const id = element.id?.trim();
  if (id) return { target: `#${id}`.slice(0, maxTarget), targetText };

  const aria = element.getAttribute('aria-label')?.trim() || element.getAttribute('title')?.trim();
  if (aria) return { target: `aria:${aria}`.slice(0, maxTarget), targetText };

  const tag = element.tagName.toLowerCase();
  return { target: `${tag}:${targetText || '(无文案)'}`.slice(0, maxTarget), targetText };
}

/** 读取或创建匿名 visitor；localStorage 不可用（隐私模式/被禁用）时返回空串，由服务端按 IP+UA 兜底 */
export function readVisitorId(storageKey = 'analytics-visitor'): string {
  try {
    const existing = window.localStorage.getItem(storageKey);
    if (existing && VISITOR_PATTERN.test(existing)) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    const normalized = generated.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
    if (normalized.length < 8) return '';
    window.localStorage.setItem(storageKey, normalized);
    return normalized;
  } catch {
    return '';
  }
}

/** 发送一条事件：sendBeacon 优先（关闭页也能送达），fetch keepalive 兜底；任何异常都吞掉 */
export function sendAnalyticsEvent(endpoint: string, payload: AnalyticsCollectEvent): void {
  try {
    const body = JSON.stringify(payload);
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      // Blob 指定 application/json，服务端才能按 JSON 解析（同源请求不触发预检）
      const blob = new Blob([body], { type: 'application/json' });
      if (navigator.sendBeacon(endpoint, blob)) return;
    }
    void fetch(endpoint, {
      method: 'POST',
      keepalive: true,
      headers: { 'content-type': 'application/json' },
      body
    }).catch(() => {
      // 静默：统计失败不影响页面
    });
  } catch {
    // 静默
  }
}

export interface AnalyticsTrackerOptions {
  /** 采集端点（如 '/v/note'、'/api/stat/collect'、'/api/analytics/collect'） */
  endpoint: string;
  /** visitor 的 localStorage 键名（站点可自定义，默认 'analytics-visitor'） */
  visitorKey?: string;
  /** visitor 的 localStorage 键名（兼容旧字段名） */
  visitorStorageKey?: string;
  /** 点击去重窗口（毫秒，默认 1500） */
  dedupeMs?: number;
  /** 不采集的路径前缀（默认 ['/admin', '/v/', '/api/', '/stat/']） */
  excludedPrefixes?: string[];
  /** 自定义路径过滤（返回 false 不采集），与 excludedPrefixes 同时生效 */
  trackable?: (path: string) => boolean;
  /** 自定义发送实现（测试/自定义传输用）；默认 sendAnalyticsEvent */
  send?: (payload: AnalyticsCollectEvent) => void;
  /** 是否自动监听 document 点击（默认 true） */
  captureClicks?: boolean;
  /** 来源页（默认 document.referrer，截断 300） */
  referrer?: string;
  /** 自定义点击对象解析 */
  resolveTarget?: (element: Element) => ClickTargetInfo;
  /** 当前路径读取（默认 window.location.pathname） */
  getPath?: () => string;
}

export interface AnalyticsTracker {
  /** 当前 visitor ID（读取失败为空串） */
  readonly visitor: string;
  /** 记一次页面浏览（同一路径连续进入不重复） */
  trackView(path?: string): void;
  /** 记一次点击（去重后发送）；元素被禁用/忽略时直接返回 */
  trackClick(element: Element, path?: string): void;
  /** 移除 document 点击监听（SPA 卸载/测试清理用） */
  destroy(): void;
}

/** 创建浏览器埋点内核（框架无关） */
export function createAnalyticsTracker(options: AnalyticsTrackerOptions): AnalyticsTracker {
  const visitor = readVisitorId(options.visitorStorageKey ?? options.visitorKey ?? 'analytics-visitor');
  const dedupeMs = options.dedupeMs ?? DEFAULT_DEDUPE_MS;
  const excludedPrefixes = options.excludedPrefixes ?? DEFAULT_EXCLUDED_PREFIXES;
  const maxPath = TRACKER_LIMITS.path;
  const send = options.send ?? ((payload: AnalyticsCollectEvent) => sendAnalyticsEvent(options.endpoint, payload));
  const resolveTarget = options.resolveTarget ?? ((element: Element) => resolveClickTarget(element));
  const getPath = options.getPath ?? (() => (typeof window !== 'undefined' ? window.location.pathname : '/'));
  const referrer = (
    options.referrer ?? (typeof document !== 'undefined' ? document.referrer : '') ?? ''
  ).slice(0, TRACKER_LIMITS.referrer);

  let lastViewPath = '';
  const recentClicks = new Map<string, number>();

  function isTrackable(path: string): boolean {
    if (!path || !path.startsWith('/')) return false;
    if (excludedPrefixes.some((prefix) => path === prefix || path.startsWith(prefix))) return false;
    return options.trackable ? options.trackable(path) : true;
  }

  function trackView(rawPath?: string): void {
    const path = (rawPath || getPath() || '/').split(/[?#]/)[0]?.slice(0, maxPath) ?? '/';
    if (!isTrackable(path) || path === lastViewPath) return;
    lastViewPath = path;
    send({ event: 'view', path, referrer, visitor });
  }

  function trackClick(element: Element, pathArg?: string): void {
    const path = (pathArg || getPath() || '/').split(/[?#]/)[0]?.slice(0, maxPath) ?? '/';
    if (!isTrackable(path)) return;
    if (element.closest('[data-analytics-ignore]')) return;
    if (element.closest('[disabled], [aria-disabled="true"]')) return;
    if (element.hasAttribute('disabled') || element.getAttribute('aria-disabled') === 'true') return;

    const { target, targetText } = resolveTarget(element);
    const key = `click|${path}|${target}`;
    const now = Date.now();
    const last = recentClicks.get(key);
    if (last !== undefined && now - last < dedupeMs) return;
    recentClicks.set(key, now);
    if (recentClicks.size > 200) {
      for (const [itemKey, at] of recentClicks) {
        if (now - at >= dedupeMs) recentClicks.delete(itemKey);
      }
    }
    send({ event: 'click', path, target, target_text: targetText, referrer, visitor });
  }

  let clickHandler: ((event: MouseEvent) => void) | null = null;
  if (options.captureClicks !== false && typeof document !== 'undefined') {
    clickHandler = (event: MouseEvent) => {
      const origin = event.target;
      if (!(origin instanceof Element)) return;
      const clickable = origin.closest('a, button, [role="button"]');
      if (!clickable) return;
      trackClick(clickable);
    };
    document.addEventListener('click', clickHandler, true);
  }

  return {
    visitor,
    trackView,
    trackClick,
    destroy() {
      if (clickHandler) {
        document.removeEventListener('click', clickHandler, true);
        clickHandler = null;
      }
    }
  };
}