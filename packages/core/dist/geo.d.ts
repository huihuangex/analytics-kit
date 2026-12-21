/**
 * 访客 IP 地区解析（仅服务端，子路径 @huihuangex/analytics-core/geo）
 *
 * Function: 用 ip2region 离线 xdb 把 IPv4 解析成国家/省/市，缺失字段用边缘头（Vercel）补齐；输出掩码 IP
 * Integration: 各站采集路由
 * Tech: ip2region-ts（peerDependency，按需安装）；懒加载 + 失败一次性告警后降级为空，采集链路不因地区失败中断
 * Usage: const geo = createGeoResolver({ dbPath })；await geo.resolve(ip, { country, region, city })
 */
import type { AnalyticsRegion } from './types.js';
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
/** 创建地区解析器（每个进程建议复用一个实例，xdb 约 11MB 常驻内存） */
export declare function createGeoResolver(options?: GeoResolverOptions): GeoResolver;
//# sourceMappingURL=geo.d.ts.map