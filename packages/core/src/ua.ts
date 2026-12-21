/**
 * UA 归类（纯函数）
 *
 * Function: 从 User-Agent 派生设备类别与浏览器类别（只保留类别，不保存完整 UA 之外的信息）
 * Integration: 采集路由；device/browser 维度筛选
 * Tech: 纯正则；口径取三站并集（含微信内置浏览器、常见脚本/无头客户端、空 UA → unknown）
 * Usage: const { device, browser } = classifyUa(ua)
 */

import type { AnalyticsBrowser, AnalyticsDevice } from './types.js';

/** 常见爬虫 / 脚本 / 无头客户端特征 */
export const BOT_PATTERN =
  /bot|crawler|spider|crawling|slurp|bingpreview|facebookexternalhit|headlesschrome|curl|wget|python-requests|python-urllib|axios|httpclient|monitor|node-fetch/i;

/**
 * 设备归类：空 UA → unknown；bot 优先，其次平板（Android 无 Mobile 视为平板），再手机，其余桌面。
 */
export function classifyDevice(ua: string | null | undefined): AnalyticsDevice {
  const value = (ua ?? '').trim();
  if (!value) return 'unknown';
  if (BOT_PATTERN.test(value)) return 'bot';
  if (/ipad|tablet|playbook|silk|kindle/i.test(value) || (/android/i.test(value) && !/mobile/i.test(value))) {
    return 'tablet';
  }
  if (/mobile|iphone|ipod|android|windows phone/i.test(value)) return 'mobile';
  return 'desktop';
}

/**
 * 浏览器归类：顺序敏感 —— Edge/Opera 的 UA 同时包含 Chrome 与 Safari，
 * Chrome 的 UA 也包含 Safari，必须先判更具体的标识。
 */
export function classifyBrowser(ua: string | null | undefined): AnalyticsBrowser {
  const value = (ua ?? '').trim();
  if (!value) return 'unknown';
  if (/micromessenger/i.test(value)) return 'wechat';
  if (/edg\/|edga\/|edgios|edg\//i.test(value)) return 'edge';
  if (/opr\/|opera|opios/i.test(value)) return 'opera';
  if (/firefox\/|fxios/i.test(value)) return 'firefox';
  if (/chrome\/|crios/i.test(value)) return 'chrome';
  if (/msie |trident\//i.test(value)) return 'ie';
  if (/safari\//i.test(value)) return 'safari';
  return 'other';
}

/** 一次调用同时得到设备与浏览器类别 */
export function classifyUa(ua: string | null | undefined): { device: AnalyticsDevice; browser: AnalyticsBrowser } {
  return { device: classifyDevice(ua), browser: classifyBrowser(ua) };
}