/**
 * 访问统计存储与聚合（方言无关 SQL 适配：SQLite / PostgreSQL 通用）
 *
 * Function: 建表 DDL、事件写入、概览聚合（卡片/趋势/Top/候选）、明细分页、过期清理
 * Integration: 各站后端把 node:sqlite / better-sqlite3 / drizzle / payload 的查询封装成 AnalyticsSqlClient 传入
 * Tech: 统一使用冗余列 day（写入时按 UTC+8 计算）分日，避免依赖 SQLite 的 date(..., '+8 hours') 或 PG 的时区函数；
 *       占位符按方言生成（SQLite ?, PostgreSQL $n）；created_at 存 UTC ISO 文本，范围过滤用字符串比较。
 * Usage: const store = createAnalyticsStore({ dialect: 'sqlite', client })；await store.querySummary(filters)
 */
import { startOfUtc8Day } from './range.js';
import type { AnalyticsCounts, AnalyticsEventRecord, AnalyticsRecordFilters, AnalyticsRecordsPage, AnalyticsRegion, AnalyticsSummary, AnalyticsSummaryFilters } from './types.js';
export type SqlDialect = 'sqlite' | 'postgres';
/** 最小 SQL 客户端接口：调用方自行适配（同步驱动包成 async 即可） */
export interface AnalyticsSqlClient {
    /** 查询多行，返回普通对象数组（列名即 key） */
    query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
    /** 执行写语句，返回受影响行数（INSERT 可返回 0） */
    execute(sql: string, params?: unknown[]): Promise<number>;
}
export interface AnalyticsStoreOptions {
    dialect: SqlDialect;
    client: AnalyticsSqlClient;
    /** 表名，可带 schema 限定（默认 analytics_events；PostgreSQL 如 cms.analytics_events） */
    schemaTable?: string;
    /** 卡片是否跟随站点/地区筛选（默认 true，对应黑火/星语；false 为 ahagil 的全局口径） */
    scopeCards?: boolean;
    /** Top 榜单条数（默认 10） */
    topLimit?: number;
}
/** 事件保留天数（180 天足够看同比/季度趋势） */
export declare const ANALYTICS_RETENTION_DAYS = 180;
/** 默认表名 */
export declare const ANALYTICS_TABLE = "analytics_events";
/** 写入列顺序（与 ANALYTICS_COLUMNS 一致） */
export declare const ANALYTICS_EVENT_COLUMNS: readonly ["event_type", "created_at", "day", "site", "country", "region", "city", "ip_masked", "path", "target", "target_text", "referrer", "visitor", "device", "browser", "ua"];
/**
 * 生成建表语句（按方言）。DDL 幂等（IF NOT EXISTS），供迁移与 onInit 共用，避免两处漂移。
 * PostgreSQL 的 bigserial / SQLite 的 INTEGER PRIMARY KEY AUTOINCREMENT 单独拼。
 */
export declare function buildAnalyticsDdl(dialect: SqlDialect, schemaTable?: string): string[];
/** 把一条事件转成列顺序的绑定参数 */
export declare function eventToParams(event: AnalyticsEventRecord): unknown[];
/** 文本模糊匹配：转义 LIKE 通配符后转小写比较（两库行为一致） */
export declare function buildLikePattern(raw: string): string;
export interface AnalyticsStore {
    dialect: SqlDialect;
    table: string;
    /** 建表 + 索引（幂等） */
    ensureSchema(): Promise<void>;
    /** 批量写入事件（单条多值 INSERT；空数组直接返回 0） */
    insertEvents(events: AnalyticsEventRecord[]): Promise<number>;
    /** 删除保留期之前的事件，返回实际删除行数（幂等） */
    purge(days?: number, nowMs?: number): Promise<number>;
    /** 概览：卡片 + 趋势（补齐日期）+ Top 六项 + 候选维度 */
    querySummary(filters: AnalyticsSummaryFilters, nowMs?: number): Promise<AnalyticsSummary>;
    /** 明细分页（不返回 visitor 哈希） */
    queryRecords(filters: AnalyticsRecordFilters): Promise<AnalyticsRecordsPage>;
    /** 单区间计数（可按条件过滤） */
    countRange(range: ResolvedRangeLike, scope?: AnalyticsScope): Promise<AnalyticsCounts>;
}
/** countRange 用的最小条件结构（与 resolveAnalyticsRange 的返回值兼容） */
export interface ResolvedRangeLike {
    fromIso: string;
    toIso: string;
}
/** 维度筛选范围（空串表示不过滤） */
export interface AnalyticsScope {
    site?: string;
    country?: string;
    region?: string;
    city?: string;
}
export declare function createAnalyticsStore(options: AnalyticsStoreOptions): AnalyticsStore;
/** 采集行构造辅助：由归一化事件 + 服务端派生字段拼出待写入行（day 自动按 UTC+8 计算） */
export declare function buildEventRecord(input: Pick<AnalyticsEventRecord, 'event_type' | 'path' | 'target' | 'target_text' | 'referrer' | 'visitor'>, derived: {
    created_at: string;
    site: string;
    region?: AnalyticsRegion;
    ip_masked: string;
    device: string;
    browser: string;
    ua: string;
}): AnalyticsEventRecord;
export { startOfUtc8Day };
//# sourceMappingURL=store.d.ts.map