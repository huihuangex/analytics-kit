/**
 * 访客 IP 地区解析（仅服务端，子路径 @huihuangex/analytics-core/geo）
 *
 * Function: 用 ip2region 离线 xdb 把 IPv4 解析成国家/省/市，缺失字段用边缘头（Vercel）补齐；输出掩码 IP
 * Integration: 各站采集路由
 * Tech: ip2region-ts（peerDependency，按需安装）；懒加载 + 失败一次性告警后降级为空，采集链路不因地区失败中断
 * Usage: const geo = createGeoResolver({ dbPath })；await geo.resolve(ip, { country, region, city })
 */

import { createRequire } from 'node:module';
import { decodeGeoHeader, isIpv4, isPrivateIpv4, maskIp, mergeRegion, normalizeIp, parseRegionText } from './ip.js';
import type { AnalyticsRegion } from './types.js';

/** ip2region-ts 的最小结构类型（可选依赖，不引它的包内类型，避免未安装时 tsc 报错） */
interface Ip2RegionSearcher {
  search(ip: string): Promise<{ region?: string }> | { region?: string };
}
interface Ip2RegionModule {
  defaultDbFile: string;
  loadContentFromFile(path: string): unknown;
  newWithBuffer(buffer: unknown): Ip2RegionSearcher;
}
type RegionSearcher = Ip2RegionSearcher;

export interface GeoEdge {
  country?: unknown;
  region?: unknown;
  city?: unknown;
}

export interface GeoResolveResult extends AnalyticsRegion {
  ipMasked: string;
}

export interface GeoResolverOptions {
  /** xdb 文件路径；默认取环境变量 IP2REGION_XDB，再回落到包内置 defaultDbFile */
  dbPath?: string;
  /** 加载失败/告警回调（默认静默，只告警一次） */
  onWarn?: (message: string) => void;
}

export interface GeoResolver {
  /** 解析访客地区：本地离线库优先，边缘头只补缺失字段；任何异常都回退空地区 */
  resolve(ip: string | null | undefined, edge?: GeoEdge): Promise<GeoResolveResult>;
}

let cachedModule: Ip2RegionModule | null | undefined;

/** 懒加载 ip2region-ts；未安装或加载失败返回 null（不抛错） */
function loadModule(): Ip2RegionModule | null {
  if (cachedModule !== undefined) return cachedModule;
  try {
    const require = createRequire(import.meta.url);
    cachedModule = require('ip2region-ts') as Ip2RegionModule;
  } catch {
    cachedModule = null;
  }
  return cachedModule;
}

/** 创建地区解析器（每个进程建议复用一个实例，xdb 约 11MB 常驻内存） */
export function createGeoResolver(options: GeoResolverOptions = {}): GeoResolver {
  let searcher: RegionSearcher | null | undefined;
  let warned = false;

  const warn = (message: string): void => {
    if (warned) return;
    warned = true;
    options.onWarn?.(message);
  };

  function getSearcher(): RegionSearcher | null {
    if (searcher !== undefined) return searcher;
    const mod = loadModule();
    if (!mod) {
      warn('ip2region-ts 未安装，地区字段将留空（需要地区统计请安装 ip2region-ts）');
      searcher = null;
      return searcher;
    }
    try {
      const dbPath = options.dbPath?.trim() || process.env.IP2REGION_XDB?.trim() || mod.defaultDbFile;
      searcher = mod.newWithBuffer(mod.loadContentFromFile(dbPath));
      return searcher;
    } catch (error) {
      warn(`IP 地区库加载失败，地区字段将留空：${error instanceof Error ? error.message : String(error)}`);
      searcher = null;
      return searcher;
    }
  }

  return {
    async resolve(ip, edge = {}) {
      const normalized = normalizeIp(ip);
      const ipMasked = maskIp(normalized);
      const mergeEdge = (primary: AnalyticsRegion): GeoResolveResult => ({
        ...mergeRegion(primary, {
          country: decodeGeoHeader(edge.country),
          region: decodeGeoHeader(edge.region),
          city: decodeGeoHeader(edge.city)
        }),
        ipMasked
      });

      if (!isIpv4(normalized) || isPrivateIpv4(normalized)) return mergeEdge({ country: '', region: '', city: '' });

      const instance = getSearcher();
      if (!instance) return mergeEdge({ country: '', region: '', city: '' });

      try {
        const result = await instance.search(normalized);
        return mergeEdge(parseRegionText(result.region));
      } catch {
        return mergeEdge({ country: '', region: '', city: '' });
      }
    }
  };
}