/**
 * 站点标识解析（纯函数）
 *
 * Function: 校验站点标识；按请求 Host 判定事件来自哪个入口（ECS / Vercel 国际 / Vercel 国内 / 本地）
 * Integration: 采集路由、Nitro 代理注入、Vercel 转发
 * Tech: 纯字符串处理；域名表由各站点配置传入（公共包不写死任何项目域名）
 * Usage: const resolveSite = createSiteResolver({ rules: [...] })；resolveSite(host)
 */
/** 站点标识只允许小写字母/数字/下划线/连字符，长度 1-32 */
export declare const SITE_PATTERN: RegExp;
/** 归一化站点标识：合法返回小写值，非法/空/超长返回空串（不截断：超长视为非法，避免静默改写标识） */
export declare function normalizeSiteKey(value: unknown): string;
/** 归一化站点标识：非法或空归 unknown（后端只接受这个函数的输出） */
export declare function normalizeAnalyticsSite(value: unknown): string;
/**
 * 归一化 Host：小写、去端口、去 IPv6 方括号、去末尾点。
 * 兼容带端口的 host（ahagil.fun:8080）、逗号分隔的转发链（取首项）、IPv6 字面量（[::1]:5185）。
 */
export declare function normalizeHost(host: string | null | undefined): string;
export interface SiteRule {
    /** 命中的站点标识（必须通过 SITE_PATTERN，否则忽略） */
    site: string;
    /** 精确匹配的主机名（不含端口，如 'ahagil.fun'、'www.ahagil.fun'） */
    hosts?: string[];
    /** 后缀匹配（如 '.vercel.app' 会匹配任意子域；也接受不带点的域名并同时匹配其子域） */
    suffixes?: string[];
}
export interface SiteResolverConfig {
    /** 本地开发主机名，默认 ['localhost','127.0.0.1','::1','0.0.0.0','[::1]']，命中返回 local */
    localHosts?: string[];
    /** 按顺序匹配的规则表 */
    rules?: SiteRule[];
    /** 其他包含 vercel 的域名兜底站点（默认 'vercel'，设为 '' 关闭） */
    vercelFallbackSite?: string;
    /** 无法识别时的返回值（默认 'unknown'） */
    defaultSite?: string;
    /** 运维显式指定的站点（ANALYTICS_SITE 等环境变量覆盖；优先级最高） */
    forcedSite?: string;
}
/** 创建 Host → 站点标识解析器（闭包绑定站点自己的域名规则） */
export declare function createSiteResolver(config?: SiteResolverConfig): (host: string | null | undefined) => string;
//# sourceMappingURL=site.d.ts.map