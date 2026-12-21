/**
 * 进程内固定窗口限流（纯内存、无依赖）
 *
 * Function: 同一访客 60 条/分钟、同一 IP 600 条/分钟；过期窗口顺手清理，Map 不随时间无限增长
 * Integration: 采集路由（visitorLimiter / ipLimiter）
 * Tech: 固定窗口计数；单进程部署即全局，多实例扩容后需换 Redis（注释与文档同口径）
 * Usage: const limiter = new FixedWindowLimiter({ limit: 60, windowMs: 60_000 })；if (!limiter.hit(key)) 429
 */
export interface FixedWindowLimiterOptions {
    /** 窗口内允许的最大次数 */
    limit: number;
    /** 窗口时长（毫秒） */
    windowMs: number;
    /** 最多保留多少个 key（超过时清理过期项，仍超则淘汰最早过期项） */
    maxKeys?: number;
}
export declare class FixedWindowLimiter {
    private readonly hits;
    private readonly limit;
    private readonly windowMs;
    private readonly maxKeys;
    constructor(options: FixedWindowLimiterOptions);
    /** 计数一次：未超限返回 true；超限返回 false（不增加计数） */
    hit(key: string, now?: number): boolean;
    /** 当前 key 在窗口内的计数（不修改状态，排查/测试用） */
    count(key: string, now?: number): number;
    /** 当前 key 是否已超限（不修改状态） */
    isBlocked(key: string, now?: number): boolean;
    /** 清空全部窗口 */
    reset(): void;
    get size(): number;
    private evict;
}
/** 默认限额：同一访客 60 条/分钟（一个访客每次进入/点击都算一条） */
export declare const ANALYTICS_VISITOR_LIMIT: {
    readonly limit: 60;
    readonly windowMs: 60000;
};
/** 默认限额：同一 IP 600 条/分钟（防换 visitor 刷新绕限流） */
export declare const ANALYTICS_IP_LIMIT: {
    readonly limit: 600;
    readonly windowMs: 60000;
};
export interface AnalyticsLimiters {
    visitor: FixedWindowLimiter;
    ip: FixedWindowLimiter;
    /** 同时消耗访客与 IP 两个桶：任一超限返回 false */
    hit(visitor: string, ip: string, now?: number): boolean;
}
/** 创建采集默认双桶限流器（参数可覆盖，便于测试或按站调整） */
export declare function createAnalyticsLimiters(options?: {
    visitor?: FixedWindowLimiterOptions;
    ip?: FixedWindowLimiterOptions;
    maxKeys?: number;
}): AnalyticsLimiters;
//# sourceMappingURL=rate-limit.d.ts.map