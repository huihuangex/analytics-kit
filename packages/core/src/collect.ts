/**
 * 采集参数解析与校验（纯函数）
 *
 * Function: 请求体白名单校验、长度截断、批量上限；兼容 event / event_type 与 target_text / targetText
 * Integration: src/app/api/stat/collect/route.ts、backend/routes/analytics.ts、tests
 * Tech: 不读数据库、不依赖请求上下文，便于单测
 * Usage: const parsed = parseCollectBody(body)；normalizeCollectEvent(item)
 *
 * 安全边界：所有字段先转字符串再截断，未知字段直接丢弃；visitor 非法只降级为空（由服务端按 IP+UA 兜底），
 * 不返回错误 —— 隐私模式下 localStorage 不可用时不能让全部事件丢失。
 */

import type { AnalyticsEventInput, AnalyticsEventType } from './types.js';

/** 单次批量最大事件数（超出默认整批拒绝 400） */
export const MAX_BATCH_EVENTS = 10;

/** 字段长度上限（与库表约定一致） */
export const LIMITS = {
  path: 300,
  target: 200,
  targetText: 60,
  referrer: 300,
  visitor: 64,
  ua: 120
} as const;

/** visitor 只接受 URL 安全字符，长度 8-64 */
export const VISITOR_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

export interface ParseCollectOptions {
  /** strict（默认）：任一事件非法整批拒绝；filter：丢弃非法条目，只保留合法条目 */
  mode?: 'strict' | 'filter';
  /** reject（默认）：超过上限整批拒绝；truncate：截断到上限（黑火口径） */
  maxBatch?: 'reject' | 'truncate';
}

export type ParsedCollectBody =
  | { ok: true; events: AnalyticsEventInput[] }
  | { ok: false; error: string };

/** 去掉控制字符（不用正则：no-control-regex 规则禁止在正则里写控制字符集） */
function stripControl(value: string): string {
  let out = '';
  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x20 && code !== 0x7f) out += ch;
  }
  return out;
}

/** 文本归一化：去掉控制字符、压缩首尾空白、按上限截断；不抛错 */
export function clampText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return stripControl(value).trim().slice(0, max);
}

/** 事件类型白名单：只允许 view / click */
export function normalizeEventType(raw: unknown): AnalyticsEventType | null {
  return raw === 'view' || raw === 'click' ? raw : null;
}

/**
 * 路径归一化：必须以 / 开头且不超过上限。
 * 只接受 pathname（前端已裁掉 query/hash；这里再裁一次，防止绕过）。
 */
export function normalizePath(raw: unknown): string | null {
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (!text.startsWith('/')) return null;
  const cut = text.search(/[?#]/);
  const pathname = stripControl(cut >= 0 ? text.slice(0, cut) : text);
  if (pathname.length > LIMITS.path) return null;
  return pathname || '/';
}

/** 访客 ID 白名单校验：不合法返回空串（不报错，交给 IP+UA 兜底） */
export function normalizeVisitor(raw: unknown): string {
  const value = typeof raw === 'string' ? raw.trim() : '';
  return VISITOR_PATTERN.test(value) ? value : '';
}

/** UA 摘要：只留前 120 字符，够归类也够排障 */
export function summarizeUa(ua: string | null | undefined): string {
  return clampText(ua ?? '', LIMITS.ua);
}

/**
 * 单条采集载荷归一化：event/path 非法返回 null（调用方回 400），其余字段截断容忍。
 * 兼容 event_type 字段与 targetText 驼峰写法。
 */
export function normalizeCollectEvent(raw: unknown): AnalyticsEventInput | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const source = raw as Record<string, unknown>;
  const event = normalizeEventType(source.event ?? source.event_type);
  if (!event) return null;
  const path = normalizePath(source.path);
  if (!path) return null;
  return {
    event_type: event,
    path,
    target: clampText(source.target, LIMITS.target),
    target_text: clampText(source.target_text ?? source.targetText, LIMITS.targetText),
    referrer: clampText(source.referrer, LIMITS.referrer),
    visitor: normalizeVisitor(source.visitor)
  };
}

/**
 * 解析采集请求体：支持单条对象与 { events: [...] } 批量。
 * 只接受受控字段；strict 模式任一事件非法则整批拒绝（返回 400），避免半写导致口径混乱。
 */
export function parseCollectBody(body: unknown, options: ParseCollectOptions = {}): ParsedCollectBody {
  if (!body || typeof body !== 'object') return { ok: false, error: '请求体格式无效' };

  const mode = options.mode ?? 'strict';
  const maxBatch = options.maxBatch ?? 'reject';
  const container = body as Record<string, unknown>;
  const isBatch = Array.isArray(container.events);
  let rawList = isBatch ? (container.events as unknown[]) : [container];

  if (rawList.length === 0) return { ok: false, error: '事件列表为空' };
  if (rawList.length > MAX_BATCH_EVENTS) {
    if (maxBatch === 'reject') return { ok: false, error: `单批最多 ${MAX_BATCH_EVENTS} 条事件` };
    rawList = rawList.slice(0, MAX_BATCH_EVENTS);
  }

  const events: AnalyticsEventInput[] = [];
  for (const raw of rawList) {
    const parsed = normalizeCollectEvent(raw);
    if (!parsed) {
      if (mode === 'filter') continue;
      return { ok: false, error: '事件字段无效：event 只允许 view/click，path 必须以 / 开头' };
    }
    events.push(parsed);
  }
  if (events.length === 0) return { ok: false, error: '事件字段无效' };
  return { ok: true, events };
}

/** 共享密钥的常量时间比较（Vercel → ECS 转发鉴权等场景） */
export function safeEqualToken(expected: string | null | undefined, received: string | null | undefined): boolean {
  const left = clampText(expected ?? '', 512);
  const right = clampText(received ?? '', 512);
  if (!left || left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}