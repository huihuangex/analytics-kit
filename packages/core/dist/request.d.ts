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
export declare function headerValue(headers: HeaderBag | undefined, name: string): string;
/** 取转发链首项（XFF / X-Forwarded-Host 都是逗号分隔，首项才是原始来源） */
export declare function firstForwarded(value: string): string;
/** 请求 Host：优先 x-forwarded-host（反代/平台改写），回落 host 头 */
export declare function pickRequestHost(headers: HeaderBag | undefined): string;
/**
 * 访客 IP：XFF 首项 → x-real-ip → 直连地址（仅用于地区解析与限流，不落库明文）。
 * fallback 一般是 req.socket.remoteAddress / req.ip。
 */
export declare function pickClientIp(headers: HeaderBag | undefined, fallback?: string): string;
/**
 * 就绪的 Vercel 边缘地区头 → 统一 x-analytics-* 头。
 * onlyOnVercel=true 时仅在 VERCEL=1 环境采信（防自托管被伪造）。
 * 返回值可直接并入转发请求头。
 */
export declare function vercelGeoHeaders(headers: HeaderBag | undefined, env?: Record<string, string | undefined>, onlyOnVercel?: boolean): Record<string, string>;
//# sourceMappingURL=request.d.ts.map