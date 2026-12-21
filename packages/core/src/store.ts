/**
 * 访问统计存储与聚合（方言无关 SQL 适配：SQLite / PostgreSQL 通用）
 *
 * Function: 建表 DDL、事件写入、概览聚合（卡片/趋势/Top/候选）、明细分页、过期清理
 * Integration: 各站后端把 node:sqlite / better-sqlite3 / drizzle / payload 的查询封装成 AnalyticsSqlClient 传入
 * Tech: 统一使用冗余列 day（写入时按 UTC+8 计算）分日，避免依赖 SQLite 的 date(..., '+8 hours') 或 PG 的时区函数；
 *       占位符按方言生成（SQLite ?, PostgreSQL $n）；created_at 存 UTC ISO 文本，范围过滤用字符串比较。
 * Usage: const store = createAnalyticsStore({ dialect: 'sqlite', client })；await store.querySummary(filters)
 */

import { buildDateSeries, utc8DayOf, resolveAnalyticsRange, startOfUtc8Day, DAY_MS } from './range.js';
import type {
  AnalyticsCounts,
  AnalyticsEventRecord,
  AnalyticsLocations,
  AnalyticsRecordFilters,
  AnalyticsRecordItem,
  AnalyticsRecordsPage,
  AnalyticsRegion,
  AnalyticsSummary,
  AnalyticsSummaryFilters,
  AnalyticsTop,
  AnalyticsTopItem
} from './types.js';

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
export const ANALYTICS_RETENTION_DAYS = 180;

/** 默认表名 */
export const ANALYTICS_TABLE = 'analytics_events';

const TABLE_PATTERN = /^[a-zA-Z_][a-zA-Z0-9_]*(\.[a-zA-Z_][a-zA-Z0-9_]*)?$/;

function safeTableName(name: string): string {
  if (!TABLE_PATTERN.test(name)) throw new Error(`非法表名: ${name}`);
  return name;
}

/** 数字归一：PG 的 SUM 返回 numeric 字符串，SQLite 返回 number */
function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** 写入列顺序（与 ANALYTICS_COLUMNS 一致） */
export const ANALYTICS_EVENT_COLUMNS = [
  'event_type',
  'created_at',
  'day',
  'site',
  'country',
  'region',
  'city',
  'ip_masked',
  'path',
  'target',
  'target_text',
  'referrer',
  'visitor',
  'device',
  'browser',
  'ua'
] as const;

/**
 * 生成建表语句（按方言）。DDL 幂等（IF NOT EXISTS），供迁移与 onInit 共用，避免两处漂移。
 * PostgreSQL 的 bigserial / SQLite 的 INTEGER PRIMARY KEY AUTOINCREMENT 单独拼。
 */
export function buildAnalyticsDdl(dialect: SqlDialect, schemaTable: string = ANALYTICS_TABLE): string[] {
  const table = safeTableName(schemaTable);
  const postgres = dialect === 'postgres';
  const quotedTable = postgres
    ? table
        .split('.')
        .map((part) => `"${part}"`)
        .join('.')
    : `"${table}"`;
  const idColumn = postgres ? '"id" bigserial PRIMARY KEY' : '"id" INTEGER PRIMARY KEY AUTOINCREMENT';

  const columns = [
    idColumn,
    `"event_type" text NOT NULL DEFAULT 'click'`,
    `"created_at" text NOT NULL`,
    `"day" text NOT NULL DEFAULT ''`,
    `"site" text NOT NULL DEFAULT 'unknown'`,
    `"country" text NOT NULL DEFAULT ''`,
    `"region" text NOT NULL DEFAULT ''`,
    `"city" text NOT NULL DEFAULT ''`,
    `"ip_masked" text NOT NULL DEFAULT ''`,
    `"path" text NOT NULL DEFAULT '/'`,
    `"target" text NOT NULL DEFAULT ''`,
    `"target_text" text NOT NULL DEFAULT ''`,
    `"referrer" text NOT NULL DEFAULT ''`,
    `"visitor" text NOT NULL DEFAULT ''`,
    `"device" text NOT NULL DEFAULT 'unknown'`,
    `"browser" text NOT NULL DEFAULT 'unknown'`,
    `"ua" text NOT NULL DEFAULT ''`
  ];

  const indexStatements = [
    `CREATE INDEX IF NOT EXISTS "analytics_created_idx" ON ${quotedTable} ("created_at" DESC)`,
    `CREATE INDEX IF NOT EXISTS "analytics_type_created_idx" ON ${quotedTable} ("event_type", "created_at")`,
    `CREATE INDEX IF NOT EXISTS "analytics_site_created_idx" ON ${quotedTable} ("site", "created_at")`,
    `CREATE INDEX IF NOT EXISTS "analytics_region_created_idx" ON ${quotedTable} ("region", "created_at")`,
    `CREATE INDEX IF NOT EXISTS "analytics_city_created_idx" ON ${quotedTable} ("city", "created_at")`,
    `CREATE INDEX IF NOT EXISTS "analytics_day_idx" ON ${quotedTable} ("day")`,
    `CREATE INDEX IF NOT EXISTS "analytics_path_idx" ON ${quotedTable} ("path")`
  ];
  return [`CREATE TABLE IF NOT EXISTS ${quotedTable} (${columns.join(', ')})`, ...indexStatements];
}

/** 把一条事件转成列顺序的绑定参数 */
export function eventToParams(event: AnalyticsEventRecord): unknown[] {
  return [
    event.event_type,
    event.created_at,
    event.day || utc8DayOf(Date.parse(event.created_at)),
    event.site,
    event.country,
    event.region,
    event.city,
    event.ip_masked,
    event.path,
    event.target,
    event.target_text,
    event.referrer,
    event.visitor,
    event.device,
    event.browser,
    event.ua
  ];
}

/** 文本模糊匹配：转义 LIKE 通配符后转小写比较（两库行为一致） */
export function buildLikePattern(raw: string): string {
  const escaped = raw.toLowerCase().replace(/[\\%_]/g, (char) => `\\${char}`);
  return `%${escaped}%`;
}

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

export function createAnalyticsStore(options: AnalyticsStoreOptions): AnalyticsStore {
  const { dialect, client } = options;
  const table = safeTableName(options.schemaTable ?? ANALYTICS_TABLE);
  const scopeCards = options.scopeCards ?? true;
  const topLimit = options.topLimit ?? 10;
  const postgres = dialect === 'postgres';

  /** 生成占位符；params 数组只负责收集绑定值 */
  function paramsBuilder(): { add: (value: unknown) => string; values: unknown[] } {
    const values: unknown[] = [];
    return {
      add(value: unknown) {
        if (postgres) {
          values.push(value);
          return `$${values.length}`;
        }
        if (value === undefined) {
          values.push(null);
          return '?';
        }
        values.push(value);
        return '?';
      },
      values
    };
  }

  /** 维度等值条件（site/country/region/city） */
  function scopeClauses(scope: AnalyticsScope, pb: ReturnType<typeof paramsBuilder>, allowSite = true): string[] {
    const clauses: string[] = [];
    const dims: Array<[string, string | undefined]> = [
      ['site', allowSite ? scope.site : undefined],
      ['country', scope.country],
      ['region', scope.region],
      ['city', scope.city]
    ];
    for (const [column, value] of dims) {
      const text = typeof value === 'string' ? value.trim() : '';
      if (text) clauses.push(`${column} = ${pb.add(text)}`);
    }
    return clauses;
  }

  function whereSql(clauses: string[]): string {
    return clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '';
  }

  async function countBetween(range: ResolvedRangeLike, scope: AnalyticsScope): Promise<AnalyticsCounts> {
    const pb = paramsBuilder();
    const clauses = [`created_at >= ${pb.add(range.fromIso)}`, `created_at < ${pb.add(range.toIso)}`, ...scopeClauses(scope, pb)];
    const rows = await client.query<Record<string, unknown>>(
      `SELECT
         COALESCE(SUM(CASE WHEN event_type = 'view' THEN 1 ELSE 0 END), 0) AS views,
         COALESCE(SUM(CASE WHEN event_type = 'click' THEN 1 ELSE 0 END), 0) AS clicks,
         COUNT(DISTINCT visitor) AS visitors
       FROM ${table}${whereSql(clauses)}`,
      pb.values
    );
    const row = rows[0] ?? {};
    return { views: toNumber(row.views), clicks: toNumber(row.clicks), visitors: toNumber(row.visitors) };
  }

  /** Top 维度：按列分组计数（跳过空值，固定 LIMIT）；列名只来自内部枚举 */
  async function topValues(
    column: 'path' | 'target' | 'referrer' | 'device' | 'browser' | 'region' | 'country' | 'city',
    clauses: string[],
    values: unknown[],
    extraClauses: string[] = [],
    withVisitors = false
  ): Promise<AnalyticsTopItem[]> {
    const all = [...clauses, ...extraClauses, `${column} <> ''`];
    const visitorSql = withVisitors ? ', COUNT(DISTINCT visitor) AS visitors' : '';
    const rows = await client.query<Record<string, unknown>>(
      `SELECT ${column} AS value, COUNT(*) AS count${visitorSql}
       FROM ${table}${whereSql(all)}
       GROUP BY ${column}
       ORDER BY count DESC, value ASC
       LIMIT ${topLimit}`,
      values
    );
    return rows.map((row) => ({
      value: String(row.value ?? ''),
      count: toNumber(row.count),
      ...(withVisitors ? { visitors: toNumber(row.visitors) } : {})
    }));
  }

  async function distinctValues(column: string, limit = 100): Promise<string[]> {
    const rows = await client.query<Record<string, unknown>>(
      `SELECT ${column} AS value, COUNT(*) AS count
       FROM ${table}
       WHERE ${column} <> ''
       GROUP BY ${column}
       ORDER BY count DESC, value ASC
       LIMIT ${limit}`
    );
    return rows.map((row) => String(row.value ?? '')).filter(Boolean);
  }

  return {
    dialect,
    table,

    async ensureSchema() {
      for (const statement of buildAnalyticsDdl(dialect, table)) {
        await client.execute(statement);
      }
    },

    async insertEvents(events) {
      if (!events.length) return 0;
      const pb = paramsBuilder();
      const rowPlaceholders = events.map((event) => {
        const cells = eventToParams(event).map((value) => pb.add(value));
        return `(${cells.join(', ')})`;
      });
      const columnsSql = ANALYTICS_EVENT_COLUMNS.map((column) => `"${column}"`).join(', ');
      await client.execute(
        `INSERT INTO ${table} (${columnsSql}) VALUES ${rowPlaceholders.join(', ')}`,
        pb.values
      );
      return events.length;
    },

    async purge(days = ANALYTICS_RETENTION_DAYS, nowMs = Date.now()) {
      const cutoff = new Date(nowMs - days * DAY_MS).toISOString();
      const pb = paramsBuilder();
      return client.execute(`DELETE FROM ${table} WHERE created_at < ${pb.add(cutoff)}`, pb.values);
    },

    async querySummary(filters, nowMs = Date.now()) {
      const scope: AnalyticsScope = {
        site: filters.site,
        country: filters.country,
        region: filters.region,
        city: filters.city
      };
      const cardScope: AnalyticsScope = scopeCards ? scope : {};

      const todayRange = resolveAnalyticsRange('today', undefined, undefined, nowMs);
      const weekRange = resolveAnalyticsRange('7d', undefined, undefined, nowMs);
      const monthRange = resolveAnalyticsRange('30d', undefined, undefined, nowMs);
      const [today, week, month] = await Promise.all([
        countBetween(todayRange, cardScope),
        countBetween(weekRange, cardScope),
        countBetween(monthRange, cardScope)
      ]);

      // 趋势：按 day 列（UTC+8）分日，服务端补齐空日期（图不断档）
      const seriesPb = paramsBuilder();
      const rangeClauses = [
        `created_at >= ${seriesPb.add(filters.fromIso)}`,
        `created_at < ${seriesPb.add(filters.toIso)}`,
        ...scopeClauses(scope, seriesPb)
      ];
      const seriesRows = await client.query<Record<string, unknown>>(
        `SELECT day AS date,
                COALESCE(SUM(CASE WHEN event_type = 'view' THEN 1 ELSE 0 END), 0) AS views,
                COALESCE(SUM(CASE WHEN event_type = 'click' THEN 1 ELSE 0 END), 0) AS clicks,
                COUNT(DISTINCT visitor) AS visitors
         FROM ${table}${whereSql(rangeClauses)}
         GROUP BY day
         ORDER BY day ASC`,
        seriesPb.values
      );
      const byDay = new Map<string, AnalyticsCounts>();
      for (const row of seriesRows) {
        byDay.set(String(row.date ?? ''), {
          views: toNumber(row.views),
          clicks: toNumber(row.clicks),
          visitors: toNumber(row.visitors)
        });
      }

      // Top 六项（同一组范围 + 维度条件）
      const filterParams = seriesPb.values;
      const [pages, targets, referrers, devices, browsers, regions] = await Promise.all([
        topValues('path', rangeClauses, filterParams, [`event_type = 'view'`], true),
        topValues('target', rangeClauses, filterParams, [`event_type = 'click'`]),
        topValues('referrer', rangeClauses, filterParams, [`event_type = 'view'`]),
        topValues('device', rangeClauses, filterParams, [`event_type = 'view'`]),
        topValues('browser', rangeClauses, filterParams, [`event_type = 'view'`]),
        topValues('region', rangeClauses, filterParams, [`event_type = 'view'`])
      ]);
      const [sites, countries, regionList, cities] = await Promise.all([
        distinctValues('site', 50),
        distinctValues('country'),
        distinctValues('region'),
        distinctValues('city')
      ]);

      const top: AnalyticsTop = { pages, targets, referrers, devices, browsers, regions };
      const locations: AnalyticsLocations = { countries, regions: regionList, cities };

      return {
        range: { from: filters.fromIso, to: filters.toIso },
        cards: { today, week, month },
        series: buildDateSeries(filters.days, byDay),
        sites,
        locations,
        top
      };
    },

    async queryRecords(filters) {
      const pb = paramsBuilder();
      const clauses = [
        `created_at >= ${pb.add(filters.fromIso)}`,
        `created_at < ${pb.add(filters.toIso)}`,
        ...scopeClauses(filters, pb)
      ];
      if (filters.event) clauses.push(`event_type = ${pb.add(filters.event)}`);
      if (filters.device) clauses.push(`device = ${pb.add(filters.device)}`);
      if (filters.path) clauses.push(`LOWER(path) LIKE ${pb.add(buildLikePattern(filters.path))} ESCAPE '\\'`);
      if (filters.target) {
        const targetPattern = buildLikePattern(filters.target);
        const targetPh = pb.add(targetPattern);
        // SQLite 的 ? 每个出现都要绑定一次；PostgreSQL 的 $n 可以复用同一个占位符
        const textPh = postgres ? targetPh : pb.add(targetPattern);
        clauses.push(`(LOWER(target) LIKE ${targetPh} ESCAPE '\\' OR LOWER(target_text) LIKE ${textPh} ESCAPE '\\')`);
      }

      const totalRows = await client.query<Record<string, unknown>>(
        `SELECT COUNT(*) AS total FROM ${table}${whereSql(clauses)}`,
        pb.values
      );
      const total = toNumber(totalRows[0]?.total);

      const page = Math.max(1, Math.floor(Number(filters.page) || 1));
      const pageSize = Math.min(100, Math.max(1, Math.floor(Number(filters.pageSize) || 20)));
      const offset = (page - 1) * pageSize;
      // 继续用同一个绑定器追加 LIMIT / OFFSET，保证 PostgreSQL 的 $n 编号与参数顺序一致
      const limitPh = pb.add(pageSize);
      const offsetPh = pb.add(offset);

      const rows = await client.query<Record<string, unknown>>(
        `SELECT id, event_type, created_at, site, country, region, city, ip_masked, path, target, target_text, referrer, device, browser
         FROM ${table}${whereSql(clauses)}
         ORDER BY created_at DESC, id DESC
         LIMIT ${limitPh} OFFSET ${offsetPh}`,
        pb.values
      );
      const data: AnalyticsRecordItem[] = rows.map((row) => ({
        id: toNumber(row.id),
        event_type: row.event_type === 'view' ? 'view' : 'click',
        created_at: String(row.created_at ?? ''),
        site: String(row.site ?? 'unknown'),
        country: String(row.country ?? ''),
        region: String(row.region ?? ''),
        city: String(row.city ?? ''),
        ip_masked: String(row.ip_masked ?? ''),
        path: String(row.path ?? '/'),
        target: String(row.target ?? ''),
        target_text: String(row.target_text ?? ''),
        referrer: String(row.referrer ?? ''),
        device: String(row.device ?? 'unknown'),
        browser: String(row.browser ?? 'unknown')
      }));
      return { data, meta: { total, page, pageSize } };
    },

    countRange(range, scope = {}) {
      return countBetween(range, scope);
    }
  };
}

/** 采集行构造辅助：由归一化事件 + 服务端派生字段拼出待写入行（day 自动按 UTC+8 计算） */
export function buildEventRecord(
  input: Pick<AnalyticsEventRecord, 'event_type' | 'path' | 'target' | 'target_text' | 'referrer' | 'visitor'>,
  derived: {
    created_at: string;
    site: string;
    region?: AnalyticsRegion;
    ip_masked: string;
    device: string;
    browser: string;
    ua: string;
  }
): AnalyticsEventRecord {
  const nowMs = Date.parse(derived.created_at);
  return {
    ...input,
    created_at: derived.created_at,
    day: Number.isFinite(nowMs) ? utc8DayOf(nowMs) : utc8DayOf(Date.now()),
    site: derived.site,
    country: derived.region?.country ?? '',
    region: derived.region?.region ?? '',
    city: derived.region?.city ?? '',
    ip_masked: derived.ip_masked,
    device: derived.device,
    browser: derived.browser,
    ua: derived.ua
  };
}

export { startOfUtc8Day };