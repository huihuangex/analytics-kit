/**
 * IP 归一化、掩码与地区文本解析（纯函数）
 *
 * Function: 规范化 IP、IPv4 /24 与 IPv6 /48 掩码、内网判断、ip2region region 文本解析、
 *           边缘地区头解码、ISO 国家码转中文名
 * Integration: 采集路由、geo.ts、store.ts
 * Tech: 纯字符串/数值处理；原始 IP 绝不落库（隐私要求）
 */

import type { AnalyticsRegion } from './types.js';

/** 地区字段长度上限（与库表约定一致） */
export const REGION_FIELD_MAX = 40;

/**
 * 规范化 IP：去逗号链（取首项）、去端口 / 方括号 / zone、小写、IPv4-mapped IPv6 还原为 IPv4。
 */
export function normalizeIp(raw: unknown): string {
  let value =
    typeof raw === 'string' ? raw : Array.isArray(raw) && typeof raw[0] === 'string' ? raw[0] : '';
  value = value.split(',')[0]?.trim() ?? '';
  if (!value) return '';

  const bracketed = value.match(/^\[([^\]]+)\](?::\d+)?$/);
  if (bracketed?.[1]) {
    value = bracketed[1];
  } else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(value)) {
    value = value.slice(0, value.lastIndexOf(':'));
  }
  value = value.replace(/%.+$/, '').toLowerCase();
  if (value.startsWith('::ffff:')) {
    const mapped = value.slice(7);
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(mapped)) value = mapped;
  }
  return value;
}

/** 展开 IPv6 为 8 组（不合法返回 null） */
export function expandIpv6(raw: string): string[] | null {
  const parts = raw.split('::');
  if (parts.length > 2) return null;
  const left = parts[0] ? parts[0].split(':') : [];
  const right = parts.length === 2 && parts[1] ? parts[1].split(':') : [];
  const missing = 8 - left.length - right.length;
  if (missing < 0 || (parts.length === 1 && missing !== 0)) return null;
  const groups = [...left, ...Array.from({ length: missing }, () => '0'), ...right];
  if (groups.length !== 8) return null;
  for (const group of groups) {
    if (!/^[0-9a-f]{1,4}$/i.test(group)) return null;
  }
  return groups;
}

/** IPv4 掩码到 /24；非法返回空串 */
function maskIpv4(ip: string): string {
  const parts = ip.split('.');
  if (parts.length !== 4) return '';
  const octets = parts.map((part) => Number(part));
  if (octets.some((value) => !Number.isInteger(value) || value < 0 || value > 255)) return '';
  return `${octets[0]}.${octets[1]}.${octets[2]}.0/24`;
}

/** IPv6 掩码到 /48（前 3 组，去前导零） */
function maskIpv6(ip: string): string {
  const groups = expandIpv6(ip);
  if (!groups) return '';
  const prefix = groups.slice(0, 3).map((group) => group.replace(/^0+(?=.)/, '').toLowerCase());
  return `${prefix.join(':')}::/48`;
}

/**
 * IP 掩码：IPv4 → /24，IPv6 → /48；非法输入返回空串。
 * 原始 IP 绝不落库（隐私要求），只有这个掩码与地区入库。
 */
export function maskIp(raw: unknown): string {
  const value = normalizeIp(raw);
  if (!value) return '';
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(value)) return maskIpv4(value);
  if (value.includes(':')) return maskIpv6(value);
  return '';
}

/** 内网 / 保留 IPv4 判断（不做地区解析，避免把 0|0|0|内网IP 当有效地区） */
export function isPrivateIpv4(ip: string): boolean {
  const octets = ip.split('.').map((part) => Number(part));
  if (octets.length !== 4 || octets.some((value) => !Number.isInteger(value) || value < 0 || value > 255)) return true;
  const [a, b] = octets;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 169 && b === 254) return true;
  return false;
}

/** 是否为合法 IPv4 字面量 */
export function isIpv4(value: string): boolean {
  if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(value)) return false;
  return value.split('.').every((part) => Number(part) <= 255);
}

/** 空地区 */
export const EMPTY_REGION: AnalyticsRegion = { country: '', region: '', city: '' };

function cleanRegionField(value: string | undefined): string {
  const text = (value ?? '').trim();
  return text === '0' || text === '内网IP' ? '' : text.slice(0, REGION_FIELD_MAX);
}

/**
 * ip2region xdb 的 region 文本是五段：国家|区域|省|市|ISP，未知段是 0。
 * 例：`中国|0|江苏省|南京市|0`。只取国家/省/市：区域（大区）与运营商没有展示价值。
 */
export function parseRegionText(raw: string | null | undefined): AnalyticsRegion {
  const parts = (raw ?? '').split('|');
  return {
    country: cleanRegionField(parts[0]),
    region: cleanRegionField(parts[2]),
    city: cleanRegionField(parts[3])
  };
}

/** 解析 Vercel 等边缘注入的地区头（城市可能是 URL 编码；HTTP 头只能承载 latin1） */
export function decodeGeoHeader(value: unknown): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== 'string' || !raw.trim()) return '';
  try {
    return decodeURIComponent(raw.trim()).slice(0, REGION_FIELD_MAX);
  } catch {
    return raw.trim().slice(0, REGION_FIELD_MAX);
  }
}

/** 合并地区：本地库优先，边缘头只补缺失字段 */
export function mergeRegion(primary: AnalyticsRegion, fallback: Partial<AnalyticsRegion> | undefined): AnalyticsRegion {
  const country = primary.country || decodeGeoHeader(fallback?.country);
  const region = primary.region || decodeGeoHeader(fallback?.region);
  const city = primary.city || decodeGeoHeader(fallback?.city);
  return { country, region, city };
}

/** 常见国家/地区代码 → 中文名（Vercel 边缘头只给 ISO 代码时用它补齐） */
export const COUNTRY_NAMES: Record<string, string> = {
  CN: '中国',
  HK: '中国香港',
  MO: '中国澳门',
  TW: '中国台湾',
  US: '美国',
  JP: '日本',
  KR: '韩国',
  SG: '新加坡',
  GB: '英国',
  DE: '德国',
  FR: '法国',
  CA: '加拿大',
  AU: '澳大利亚',
  NL: '荷兰',
  RU: '俄罗斯'
};

/** ISO 国家代码转中文名；未知代码原样返回（至少不丢信息） */
export function countryNameOf(code: unknown): string {
  const key = String(code ?? '').trim().toUpperCase();
  if (!key) return '';
  return COUNTRY_NAMES[key] ?? key;
}