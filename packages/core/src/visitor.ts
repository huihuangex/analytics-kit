/**
 * 匿名访客哈希（仅服务端）
 *
 * Function: visitor ID / IP+UA 兜底 → HMAC-SHA256 前 32 位 hex（不可逆）
 * Integration: 采集路由；同一个站点内采集与聚合共用同一 secret，换密钥会导致 UV 口径漂移
 * Tech: node:crypto；盐与命名空间由调用方传入，公共包不内置任何项目密钥
 * Usage: const hasher = createVisitorHasher({ secret: process.env.ANALYTICS_SECRET })；hasher.forEvent(id, ip, ua)
 */

import { createHmac } from 'node:crypto';

export const VISITOR_HASH_LENGTH = 32;

/** 访客匿名哈希：HMAC-SHA256(secret, seed) 取前 32 位 hex；secret 缺失时使用兜底串（仅保证不崩） */
export function hashVisitor(secret: string | null | undefined, seed: string, fallbackSecret = 'analytics-kit-fallback'): string {
  const key = secret && secret.length > 0 ? secret : fallbackSecret;
  return createHmac('sha256', key).update(seed).digest('hex').slice(0, VISITOR_HASH_LENGTH);
}

export interface VisitorHasherOptions {
  /** 站点自己的密钥（ahagil 用独立 analytics salt，黑火用 authSecret，星语用 PAYLOAD_SECRET） */
  secret: string | null | undefined;
  /** visitor 命名空间前缀（默认 visitor，写入种子为 `${namespace}:${id}`） */
  namespace?: string;
  /** IP+UA 兜底命名空间前缀（默认 fallback，写入种子为 `${fallbackNamespace}:${ip}|${ua}`） */
  fallbackNamespace?: string;
  /** secret 缺失时的兜底串（保持各站历史哈希稳定的兼容口） */
  fallbackSecret?: string;
}

export interface VisitorHasher {
  /** 仅对合法 visitor ID 计算哈希；非法返回空串 */
  forVisitor(rawVisitor: string): string;
  /** 用 IP+UA 计算兜底哈希（原始 IP 不落库，只参与哈希） */
  forFallback(ip: string, ua: string): string;
  /** 优先 visitor ID，缺失/非法时回落到 IP+UA */
  forEvent(rawVisitor: string, ip: string, ua: string): string;
}

/**
 * 创建访客哈希器。
 * 种子格式统一为 `visitor:<id>` / `fallback:<ip>|<ua>`，与三站历史实现保持结构一致；
 * 若某站历史格式不同（如 `id:<id>` / `fallback:<ip>\0<ua>`），调用方可直接用 hashVisitor 自行拼种子。
 */
export function createVisitorHasher(options: VisitorHasherOptions): VisitorHasher {
  const namespace = options.namespace ?? 'visitor';
  const fallbackNamespace = options.fallbackNamespace ?? 'fallback';
  const secret = options.secret;
  const fallbackSecret = options.fallbackSecret ?? 'analytics-kit-fallback';
  const pattern = /^[A-Za-z0-9_-]{8,64}$/;

  const forVisitor = (rawVisitor: string): string => {
    const id = typeof rawVisitor === 'string' ? rawVisitor.trim() : '';
    if (!pattern.test(id)) return '';
    return hashVisitor(secret, `${namespace}:${id}`, fallbackSecret);
  };
  const forFallback = (ip: string, ua: string): string =>
    hashVisitor(secret, `${fallbackNamespace}:${ip}|${ua}`, fallbackSecret);

  return {
    forVisitor,
    forFallback,
    forEvent: (rawVisitor, ip, ua) => forVisitor(rawVisitor) || forFallback(ip, ua)
  };
}