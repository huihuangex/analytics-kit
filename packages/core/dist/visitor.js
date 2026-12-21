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
export function hashVisitor(secret, seed, fallbackSecret = 'analytics-kit-fallback') {
    const key = secret && secret.length > 0 ? secret : fallbackSecret;
    return createHmac('sha256', key).update(seed).digest('hex').slice(0, VISITOR_HASH_LENGTH);
}
/**
 * 创建访客哈希器。
 * 种子格式统一为 `visitor:<id>` / `fallback:<ip>|<ua>`，与三站历史实现保持结构一致；
 * 若某站历史格式不同（如 `id:<id>` / `fallback:<ip>\0<ua>`），调用方可直接用 hashVisitor 自行拼种子。
 */
export function createVisitorHasher(options) {
    const namespace = options.namespace ?? 'visitor';
    const fallbackNamespace = options.fallbackNamespace ?? 'fallback';
    const secret = options.secret;
    const fallbackSecret = options.fallbackSecret ?? 'analytics-kit-fallback';
    const pattern = /^[A-Za-z0-9_-]{8,64}$/;
    const forVisitor = (rawVisitor) => {
        const id = typeof rawVisitor === 'string' ? rawVisitor.trim() : '';
        if (!pattern.test(id))
            return '';
        return hashVisitor(secret, `${namespace}:${id}`, fallbackSecret);
    };
    const forFallback = (ip, ua) => hashVisitor(secret, `${fallbackNamespace}:${ip}|${ua}`, fallbackSecret);
    return {
        forVisitor,
        forFallback,
        forEvent: (rawVisitor, ip, ua) => forVisitor(rawVisitor) || forFallback(ip, ua)
    };
}
//# sourceMappingURL=visitor.js.map