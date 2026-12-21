/**
 * 请求头读取工具（纯函数，框架无关）
 *
 * Function: 单值头读取、转发链首项、Host / 访客 IP 提取、Vercel 边缘地区头映射
 * Integration: Nitro 代理注入（ahagil）、Vercel → ECS 转发（星语）、Express / Next 采集路由
 * Tech: 只接收普通 Record<string, unknown>，不依赖 h3 / express / next 类型
 * Usage: pickRequestHost(req.headers)；pickClientIp(req.headers, socketAddress)
 */

export type HeaderBag = Record<string, unknown>;

/** 读取单值请求头（同名多值时取首个；数组取第一个） */
export function headerValue(headers: HeaderBag | undefined, name: string): string {
  if (!headers) return '';
  let raw = headers[name.toLowerCase()] ?? headers[name];
  if (raw === undefined) {
    const target = name.toLowerCase();
    const key = Object.keys(headers).find((item) => item.toLowerCase() === target);
    if (key) raw = headers[key];
  }
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value.trim() : '';
}

/** 取转发链首项（XFF / X-Forwarded-Host 都是逗号分隔，首项才是原始来源） */
export function firstForwarded(value: string): string {
  return value.split(',')[0]?.trim() ?? '';
}

/** 请求 Host：优先 x-forwarded-host（反代/平台改写），回落 host 头 */
export function pickRequestHost(headers: HeaderBag | undefined): string {
  return firstForwarded(headerValue(headers, 'x-forwarded-host')) || headerValue(headers, 'host');
}

/**
 * 访客 IP：XFF 首项 → x-real-ip → 直连地址（仅用于地区解析与限流，不落库明文）。
 * fallback 一般是 req.socket.remoteAddress / req.ip。
 */
export function pickClientIp(headers: HeaderBag | undefined, fallback = ''): string {
  const forwarded = firstForwarded(headerValue(headers, 'x-forwarded-for'));
  if (forwarded) return forwarded;
  const real = headerValue(headers, 'x-real-ip');
  if (real) return real;
  return fallback || '';
}

/**
 * 就绪的 Vercel 边缘地区头 → 统一 x-analytics-* 头。
 * onlyOnVercel=true 时仅在 VERCEL=1 环境采信（防自托管被伪造）。
 * 返回值可直接并入转发请求头。
 */
export function vercelGeoHeaders(
  headers: HeaderBag | undefined,
  env: Record<string, string | undefined> = process.env,
  onlyOnVercel = true
): Record<string, string> {
  if (onlyOnVercel && env.VERCEL !== '1') return {};
  const country = headerValue(headers, 'x-vercel-ip-country');
  const region = headerValue(headers, 'x-vercel-ip-country-region');
  const city = headerValue(headers, 'x-vercel-ip-city');
  const out: Record<string, string> = {};
  if (country) out['x-analytics-country'] = country;
  if (region) out['x-analytics-region'] = region;
  if (city) out['x-analytics-city'] = city;
  return out;
}