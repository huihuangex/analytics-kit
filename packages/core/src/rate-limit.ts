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

interface Hit {
  count: number;
  resetAt: number;
}

export class FixedWindowLimiter {
  private readonly hits = new Map<string, Hit>();
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly maxKeys: number;

  constructor(options: FixedWindowLimiterOptions) {
    this.limit = options.limit;
    this.windowMs = options.windowMs;
    this.maxKeys = options.maxKeys ?? 5000;
  }

  /** 计数一次：未超限返回 true；超限返回 false（不增加计数） */
  hit(key: string, now: number = Date.now()): boolean {
    const current = this.hits.get(key);
    if (!current || current.resetAt <= now) {
      this.hits.set(key, { count: 1, resetAt: now + this.windowMs });
      this.evict(now);
      return true;
    }
    if (current.count >= this.limit) return false;
    current.count += 1;
    return true;
  }

  /** 当前 key 在窗口内的计数（不修改状态，排查/测试用） */
  count(key: string, now: number = Date.now()): number {
    const current = this.hits.get(key);
    if (!current || current.resetAt <= now) return 0;
    return current.count;
  }

  /** 当前 key 是否已超限（不修改状态） */
  isBlocked(key: string, now: number = Date.now()): boolean {
    const current = this.hits.get(key);
    if (!current || current.resetAt <= now) return false;
    return current.count >= this.limit;
  }

  /** 清空全部窗口 */
  reset(): void {
    this.hits.clear();
  }

  get size(): number {
    return this.hits.size;
  }

  private evict(now: number): void {
    if (this.hits.size <= this.maxKeys) return;
    for (const [key, hit] of this.hits) {
      if (hit.resetAt <= now) this.hits.delete(key);
    }
    while (this.hits.size > this.maxKeys) {
      const oldest = this.hits.keys().next().value;
      if (oldest === undefined) break;
      this.hits.delete(oldest);
    }
  }
}

/** 默认限额：同一访客 60 条/分钟（一个访客每次进入/点击都算一条） */
export const ANALYTICS_VISITOR_LIMIT = { limit: 60, windowMs: 60_000 } as const;

/** 默认限额：同一 IP 600 条/分钟（防换 visitor 刷新绕限流） */
export const ANALYTICS_IP_LIMIT = { limit: 600, windowMs: 60_000 } as const;

export interface AnalyticsLimiters {
  visitor: FixedWindowLimiter;
  ip: FixedWindowLimiter;
  /** 同时消耗访客与 IP 两个桶：任一超限返回 false */
  hit(visitor: string, ip: string, now?: number): boolean;
}

/** 创建采集默认双桶限流器（参数可覆盖，便于测试或按站调整） */
export function createAnalyticsLimiters(options: {
  visitor?: FixedWindowLimiterOptions;
  ip?: FixedWindowLimiterOptions;
  maxKeys?: number;
} = {}): AnalyticsLimiters {
  const visitor = new FixedWindowLimiter({ ...ANALYTICS_VISITOR_LIMIT, maxKeys: options.maxKeys, ...options.visitor });
  const ip = new FixedWindowLimiter({ ...ANALYTICS_IP_LIMIT, maxKeys: options.maxKeys, ...options.ip });
  return {
    visitor,
    ip,
    hit(visitorKey, ipKey, now = Date.now()) {
      // 先判两个桶是否已超限：任一超限直接拒绝，不消耗另一个桶（任一超限整批拒绝）
      if (visitor.isBlocked(visitorKey, now) || ip.isBlocked(ipKey, now)) return false;
      visitor.hit(visitorKey, now);
      ip.hit(ipKey, now);
      return true;
    }
  };
}