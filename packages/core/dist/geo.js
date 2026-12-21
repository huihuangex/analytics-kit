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
let cachedModule;
/** 懒加载 ip2region-ts；未安装或加载失败返回 null（不抛错） */
function loadModule() {
    if (cachedModule !== undefined)
        return cachedModule;
    try {
        const require = createRequire(import.meta.url);
        cachedModule = require('ip2region-ts');
    }
    catch {
        cachedModule = null;
    }
    return cachedModule;
}
/** 创建地区解析器（每个进程建议复用一个实例，xdb 约 11MB 常驻内存） */
export function createGeoResolver(options = {}) {
    let searcher;
    let warned = false;
    const warn = (message) => {
        if (warned)
            return;
        warned = true;
        options.onWarn?.(message);
    };
    function getSearcher() {
        if (searcher !== undefined)
            return searcher;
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
        }
        catch (error) {
            warn(`IP 地区库加载失败，地区字段将留空：${error instanceof Error ? error.message : String(error)}`);
            searcher = null;
            return searcher;
        }
    }
    return {
        async resolve(ip, edge = {}) {
            const normalized = normalizeIp(ip);
            const ipMasked = maskIp(normalized);
            const mergeEdge = (primary) => ({
                ...mergeRegion(primary, {
                    country: decodeGeoHeader(edge.country),
                    region: decodeGeoHeader(edge.region),
                    city: decodeGeoHeader(edge.city)
                }),
                ipMasked
            });
            if (!isIpv4(normalized) || isPrivateIpv4(normalized))
                return mergeEdge({ country: '', region: '', city: '' });
            const instance = getSearcher();
            if (!instance)
                return mergeEdge({ country: '', region: '', city: '' });
            try {
                const result = await instance.search(normalized);
                return mergeEdge(parseRegionText(result.region));
            }
            catch {
                return mergeEdge({ country: '', region: '', city: '' });
            }
        }
    };
}
//# sourceMappingURL=geo.js.map