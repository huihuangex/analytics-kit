/**
 * 访问统计模块共享类型与常量（单一契约来源）
 *
 * Function: 事件、站点、设备、查询条件、接口回包的类型与枚举；采集/存储/看板三处共用
 * Integration: core 各模块、packages/vue、packages/react、三站后端适配层
 * Tech: 纯类型与常量，无运行期依赖（可被客户端安全引用）
 */
/** 事件类型：浏览与点击共用一张表，避免两套索引与 UV 口径 */
export const ANALYTICS_EVENT_TYPES = ['view', 'click'];
/** 站点标识：一律由服务端按 Host 解析，浏览器传值不采信 */
export const ANALYTICS_SITES = ['ecs', 'vercel-cn', 'vercel-global', 'vercel', 'local', 'unknown'];
/** 设备归类：由服务端从 UA 派生 */
export const ANALYTICS_DEVICES = ['desktop', 'mobile', 'tablet', 'bot', 'unknown'];
/** 浏览器归类：由服务端从 UA 派生 */
export const ANALYTICS_BROWSERS = ['wechat', 'edge', 'opera', 'chrome', 'firefox', 'safari', 'ie', 'other', 'unknown'];
/** 时间范围口径 */
export const ANALYTICS_RANGE_KEYS = ['today', '7d', '30d', 'custom'];
//# sourceMappingURL=types.js.map