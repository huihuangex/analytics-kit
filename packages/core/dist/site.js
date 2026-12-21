/**
 * 站点标识解析（纯函数）
 *
 * Function: 校验站点标识；按请求 Host 判定事件来自哪个入口（ECS / Vercel 国际 / Vercel 国内 / 本地）
 * Integration: 采集路由、Nitro 代理注入、Vercel 转发
 * Tech: 纯字符串处理；域名表由各站点配置传入（公共包不写死任何项目域名）
 * Usage: const resolveSite = createSiteResolver({ rules: [...] })；resolveSite(host)
 */
/** 站点标识只允许小写字母/数字/下划线/连字符，长度 1-32 */
export const SITE_PATTERN = /^[a-z0-9_-]{1,32}$/;
/** 归一化站点标识：合法返回小写值，非法/空/超长返回空串（不截断：超长视为非法，避免静默改写标识） */
export function normalizeSiteKey(value) {
    const candidate = typeof value === 'string' ? value.trim().toLowerCase() : '';
    return SITE_PATTERN.test(candidate) ? candidate : '';
}
/** 归一化站点标识：非法或空归 unknown（后端只接受这个函数的输出） */
export function normalizeAnalyticsSite(value) {
    return normalizeSiteKey(value) || 'unknown';
}
/**
 * 归一化 Host：小写、去端口、去 IPv6 方括号、去末尾点。
 * 兼容带端口的 host（ahagil.fun:8080）、逗号分隔的转发链（取首项）、IPv6 字面量（[::1]:5185）。
 */
export function normalizeHost(host) {
    const first = (host ?? '').split(',')[0]?.trim().toLowerCase() ?? '';
    if (!first)
        return '';
    let value = first;
    if (value.startsWith('[')) {
        const end = value.indexOf(']');
        value = end > 0 ? value.slice(0, end + 1) : value;
    }
    else {
        const colon = value.lastIndexOf(':');
        if (colon > 0)
            value = value.slice(0, colon);
    }
    return value.replace(/\.$/, '');
}
const DEFAULT_LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1', '0.0.0.0', '[::1]'];
/** 创建 Host → 站点标识解析器（闭包绑定站点自己的域名规则） */
export function createSiteResolver(config = {}) {
    const localHosts = new Set((config.localHosts ?? DEFAULT_LOCAL_HOSTS).map((item) => item.toLowerCase()));
    const rules = (config.rules ?? [])
        .map((rule) => ({
        site: normalizeSiteKey(rule.site),
        hosts: new Set((rule.hosts ?? []).map((item) => item.toLowerCase())),
        suffixes: (rule.suffixes ?? []).map((item) => item.toLowerCase())
    }))
        .filter((rule) => rule.site !== '');
    const vercelFallbackSite = config.vercelFallbackSite ?? 'vercel';
    const defaultSite = normalizeAnalyticsSite(config.defaultSite ?? 'unknown');
    const forced = normalizeSiteKey(config.forcedSite);
    return (rawHost) => {
        if (forced)
            return forced;
        const host = normalizeHost(rawHost);
        if (!host)
            return defaultSite;
        if (localHosts.has(host))
            return 'local';
        if (host === 'vercel.app' || host.endsWith('.vercel.app')) {
            const vercelRule = rules.find((rule) => rule.site === 'vercel-global');
            if (vercelRule)
                return 'vercel-global';
        }
        for (const rule of rules) {
            if (rule.hosts.has(host))
                return rule.site;
            for (const suffix of rule.suffixes) {
                const bare = suffix.replace(/^\./, '');
                if (host === bare || host.endsWith(`.${bare}`))
                    return rule.site;
            }
        }
        if (vercelFallbackSite && host.includes('vercel'))
            return vercelFallbackSite;
        return defaultSite;
    };
}
//# sourceMappingURL=site.js.map