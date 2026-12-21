/**
 * Nuxt / Vue 埋点安装函数
 *
 * Function: 挂载 core/client 的埋点内核，接管首次进入与 SPA 路由变化（router.afterEach）
 * Integration: Nuxt 插件文件里一行接入：
 *   export default defineNuxtPlugin((nuxtApp) => { installAnalyticsTracker(nuxtApp, { endpoint: '/v/note' }) })
 * Tech: 仅客户端执行（SSR 直接返回 null）；不依赖 nuxt 包类型，参数按结构接收
 * Usage: installAnalyticsTracker(nuxtApp, { endpoint, visitorKey, excludedPrefixes })
 */

import { createAnalyticsTracker } from '@huihuangex/analytics-core/client';
import type { AnalyticsCollectEvent } from './types';

/** 埋点内核对外句柄（本地结构类型：让产物 d.ts 不依赖 core 包） */
export interface AnalyticsTrackerHandle {
    readonly visitor: string;
    trackView(path?: string): void;
    trackClick(element: Element, path?: string): void;
    destroy(): void;
}

export interface AnalyticsRouterLike {
    afterEach?: (hook: (to: { path: string }) => void) => void;
}

export interface AnalyticsNuxtAppLike {
    $router?: AnalyticsRouterLike;
}

export interface InstallAnalyticsTrackerOptions {
    /** 采集端点（如 '/v/note'、'/api/analytics/collect'、'/api/stat/collect'） */
    endpoint: string;
    /** visitor 的 localStorage 键名（默认 'analytics-visitor'） */
    visitorKey?: string;
    /** 点击去重窗口（毫秒，默认 1500） */
    dedupeMs?: number;
    /** 不采集的路径前缀（默认 ['/admin', '/v/', '/api/', '/stat/']） */
    excludedPrefixes?: string[];
    /** 追加的路径过滤（返回 false 不采集） */
    trackable?: (path: string) => boolean;
    /** 是否自动监听点击（默认 true） */
    captureClicks?: boolean;
    /** 自定义发送实现（测试/自定义传输用） */
    send?: (payload: AnalyticsCollectEvent) => void;
    /** 覆盖路由对象（默认取 nuxtApp.$router） */
    router?: AnalyticsRouterLike;
}

/**
 * 安装埋点：记录首屏浏览并监听后续路由变化。
 * 浏览器外（SSR / 测试 node 环境）返回 null，调用方无需判环境。
 */
export function installAnalyticsTracker(
    nuxtApp: AnalyticsNuxtAppLike | null | undefined,
    options: InstallAnalyticsTrackerOptions
): AnalyticsTrackerHandle | null {
    if (typeof window === 'undefined' || typeof document === 'undefined') return null;

    const tracker = createAnalyticsTracker({
        endpoint: options.endpoint,
        visitorKey: options.visitorKey,
        dedupeMs: options.dedupeMs,
        excludedPrefixes: options.excludedPrefixes,
        trackable: options.trackable,
        captureClicks: options.captureClicks,
        send: options.send,
        getPath: () => window.location.pathname
    });

    tracker.trackView(window.location.pathname);

    const router = options.router ?? nuxtApp?.$router;
    router?.afterEach?.((to) => {
        tracker.trackView(to.path);
    });

    return tracker;
}