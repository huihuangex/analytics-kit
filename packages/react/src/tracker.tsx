'use client';

/**
 * 前台访问埋点组件（React / Next）
 *
 * Function: 首次进入与 SPA 路由变化记一次浏览（PV）、点击 a/button/[role=button] 记一次点击，
 *           发送到 endpoint（sendBeacon 优先、fetch keepalive 兜底）
 * Integration: Next App Router 里由客户端壳传入 usePathname()：
 *   'use client'
 *   import { usePathname } from 'next/navigation'
 *   import { VisitTracker } from '@huihuangex/analytics-react'
 *   export function AnalyticsProvider({ children }) {
 *     const pathname = usePathname()
 *     return <><VisitTracker endpoint="/api/stat/collect" pathname={pathname} visitorKey="xy_visitor" />{children}</>
 *   }
 * Tech: 埋点内核在 core/client（框架无关），本组件只做挂载/卸载与路径同步
 * Usage: <VisitTracker endpoint="/api/stat/collect" pathname={pathname} />
 */

import { useEffect, useRef } from 'react';
import { createAnalyticsTracker, type AnalyticsTracker } from '@huihuangex/analytics-core/client';
import type { AnalyticsCollectEvent } from './types';

export interface VisitTrackerProps {
  /** 采集端点（如 '/api/stat/collect'） */
  endpoint: string;
  /** 当前路径（Next：usePathname()；不传则只记首屏与浏览器前进/后退） */
  pathname?: string | null;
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
}

export function VisitTracker(props: VisitTrackerProps): null {
  const trackerRef = useRef<AnalyticsTracker | null>(null);
  const optionsRef = useRef(props);
  optionsRef.current = props;

  // 挂载一次：创建埋点内核（点击监听随内核生命周期自动绑定/解绑）
  useEffect(() => {
    const options = optionsRef.current;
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
    trackerRef.current = tracker;

    // 未传 pathname 时：监听浏览器前进/后退，补记浏览
    const onPopState = () => tracker.trackView(window.location.pathname);
    if (options.pathname === undefined && typeof window !== 'undefined') {
      window.addEventListener('popstate', onPopState);
    }

    return () => {
      window.removeEventListener('popstate', onPopState);
      tracker.destroy();
      trackerRef.current = null;
    };
  }, []);

  // 首屏与路由变化：同一路径去重由内核负责
  useEffect(() => {
    const tracker = trackerRef.current;
    if (!tracker) return;
    if (typeof window === 'undefined') return;
    tracker.trackView(props.pathname ?? window.location.pathname);
  }, [props.pathname]);

  return null;
}