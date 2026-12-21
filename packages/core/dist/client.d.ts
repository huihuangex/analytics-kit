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
export declare const VISITOR_PATTERN: RegExp;
export declare const TRACKER_LIMITS: {
    readonly path: 300;
    readonly target: 200;
    readonly targetText: 60;
    readonly referrer: 300;
};
/** 元素可见文案：优先 aria-label，其次文本内容，压平空白并截断 */
export declare function visibleText(element: Element, maxText?: number): string;
export interface ClickTargetInfo {
    target: string;
    targetText: string;
}
/** 点击对象标识：data-analytics → #id → aria-label/title → 标签:文案 */
export declare function resolveClickTarget(element: Element, limits?: {
    target?: number;
    targetText?: number;
}): ClickTargetInfo;
/** 读取或创建匿名 visitor；localStorage 不可用（隐私模式/被禁用）时返回空串，由服务端按 IP+UA 兜底 */
export declare function readVisitorId(storageKey?: string): string;
/** 发送一条事件：sendBeacon 优先（关闭页也能送达），fetch keepalive 兜底；任何异常都吞掉 */
export declare function sendAnalyticsEvent(endpoint: string, payload: AnalyticsCollectEvent): void;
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
export declare function createAnalyticsTracker(options: AnalyticsTrackerOptions): AnalyticsTracker;
//# sourceMappingURL=client.d.ts.map