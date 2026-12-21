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
export declare function VisitTracker(props: VisitTrackerProps): null;
//# sourceMappingURL=tracker.d.ts.map