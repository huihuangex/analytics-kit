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
export declare const REGION_FIELD_MAX = 40;
/**
 * 规范化 IP：去逗号链（取首项）、去端口 / 方括号 / zone、小写、IPv4-mapped IPv6 还原为 IPv4。
 */
export declare function normalizeIp(raw: unknown): string;
/** 展开 IPv6 为 8 组（不合法返回 null） */
export declare function expandIpv6(raw: string): string[] | null;
/**
 * IP 掩码：IPv4 → /24，IPv6 → /48；非法输入返回空串。
 * 原始 IP 绝不落库（隐私要求），只有这个掩码与地区入库。
 */
export declare function maskIp(raw: unknown): string;
/** 内网 / 保留 IPv4 判断（不做地区解析，避免把 0|0|0|内网IP 当有效地区） */
export declare function isPrivateIpv4(ip: string): boolean;
/** 是否为合法 IPv4 字面量 */
export declare function isIpv4(value: string): boolean;
/** 空地区 */
export declare const EMPTY_REGION: AnalyticsRegion;
/**
 * ip2region xdb 的 region 文本是五段：国家|区域|省|市|ISP，未知段是 0。
 * 例：`中国|0|江苏省|南京市|0`。只取国家/省/市：区域（大区）与运营商没有展示价值。
 */
export declare function parseRegionText(raw: string | null | undefined): AnalyticsRegion;
/** 解析 Vercel 等边缘注入的地区头（城市可能是 URL 编码；HTTP 头只能承载 latin1） */
export declare function decodeGeoHeader(value: unknown): string;
/** 合并地区：本地库优先，边缘头只补缺失字段 */
export declare function mergeRegion(primary: AnalyticsRegion, fallback: Partial<AnalyticsRegion> | undefined): AnalyticsRegion;
/** 常见国家/地区代码 → 中文名（Vercel 边缘头只给 ISO 代码时用它补齐） */
export declare const COUNTRY_NAMES: Record<string, string>;
/** ISO 国家代码转中文名；未知代码原样返回（至少不丢信息） */
export declare function countryNameOf(code: unknown): string;
//# sourceMappingURL=ip.d.ts.map