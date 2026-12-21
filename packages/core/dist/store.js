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
/** 事件保留天数（180 天足够看同比/季度趋势） */
export const ANALYTICS_RETENTION_DAYS = 180;
/** 默认表名 */
export const ANALYTICS_TABLE = 'analytics_events';
const TABLE_PATTERN = /^[a-zA-Z_][a-zA-Z0-9_]*(\.[a-zA-Z_][a-zA-Z0-9_]*)?$/;
function safeTableName(name) {
    if (!TABLE_PATTERN.test(name))
        throw new Error(`非法表名: ${name}`);
    return name;
}
/** 数字归一：PG 的 SUM 返回 numeric 字符串，SQLite 返回 number */
function toNumber(value) {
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
];
/**
 * 生成建表语句（按方言）。DDL 幂等（IF NOT EXISTS），供迁移与 onInit 共用，避免两处漂移。
 * PostgreSQL 的 bigserial / SQLite 的 INTEGER PRIMARY KEY AUTOINCREMENT 单独拼。
 */
export function buildAnalyticsDdl(dialect, schemaTable = ANALYTICS_TABLE) {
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
export function eventToParams(event) {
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
export function buildLikePattern(raw) {
    const escaped = raw.toLowerCase().replace(/[\\%_]/g, (char) => `\\${char}`);
    return `%${escaped}%`;
}
export function createAnalyticsStore(options) {
    const { dialect, client } = options;
    const table = safeTableName(options.schemaTable ?? ANALYTICS_TABLE);
    const scopeCards = options.scopeCards ?? true;
    const topLimit = options.topLimit ?? 10;
    const postgres = dialect === 'postgres';
    /** 生成占位符；params 数组只负责收集绑定值 */
    function paramsBuilder() {
        const values = [];
        return {
            add(value) {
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
    function scopeClauses(scope, pb, allowSite = true) {
        const clauses = [];
        const dims = [
            ['site', allowSite ? scope.site : undefined],
            ['country', scope.country],
            ['region', scope.region],
            ['city', scope.city]
        ];
        for (const [column, value] of dims) {
            const text = typeof value === 'string' ? value.trim() : '';
            if (text)
                clauses.push(`${column} = ${pb.add(text)}`);
        }
        return clauses;
    }
    function whereSql(clauses) {
        return clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '';
    }
    async function countBetween(range, scope) {
        const pb = paramsBuilder();
        const clauses = [`created_at >= ${pb.add(range.fromIso)}`, `created_at < ${pb.add(range.toIso)}`, ...scopeClauses(scope, pb)];
        const rows = await client.query(`SELECT
         COALESCE(SUM(CASE WHEN event_type = 'view' THEN 1 ELSE 0 END), 0) AS views,
         COALESCE(SUM(CASE WHEN event_type = 'click' THEN 1 ELSE 0 END), 0) AS clicks,
         COUNT(DISTINCT visitor) AS visitors
       FROM ${table}${whereSql(clauses)}`, pb.values);
        const row = rows[0] ?? {};
        return { views: toNumber(row.views), clicks: toNumber(row.clicks), visitors: toNumber(row.visitors) };
    }
    /** Top 维度：按列分组计数（跳过空值，固定 LIMIT）；列名只来自内部枚举 */
    async function topValues(column, clauses, values, extraClauses = [], withVisitors = false) {
        const all = [...clauses, ...extraClauses, `${column} <> ''`];
        const visitorSql = withVisitors ? ', COUNT(DISTINCT visitor) AS visitors' : '';
        const rows = await client.query(`SELECT ${column} AS value, COUNT(*) AS count${visitorSql}
       FROM ${table}${whereSql(all)}
       GROUP BY ${column}
       ORDER BY count DESC, value ASC
       LIMIT ${topLimit}`, values);
        return rows.map((row) => ({
            value: String(row.value ?? ''),
            count: toNumber(row.count),
            ...(withVisitors ? { visitors: toNumber(row.visitors) } : {})
        }));
    }
    async function distinctValues(column, limit = 100) {
        const rows = await client.query(`SELECT ${column} AS value, COUNT(*) AS count
       FROM ${table}
       WHERE ${column} <> ''
       GROUP BY ${column}
       ORDER BY count DESC, value ASC
       LIMIT ${limit}`);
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
            if (!events.length)
                return 0;
            const pb = paramsBuilder();
            const rowPlaceholders = events.map((event) => {
                const cells = eventToParams(event).map((value) => pb.add(value));
                return `(${cells.join(', ')})`;
            });
            const columnsSql = ANALYTICS_EVENT_COLUMNS.map((column) => `"${column}"`).join(', ');
            await client.execute(`INSERT INTO ${table} (${columnsSql}) VALUES ${rowPlaceholders.join(', ')}`, pb.values);
            return events.length;
        },
        async purge(days = ANALYTICS_RETENTION_DAYS, nowMs = Date.now()) {
            const cutoff = new Date(nowMs - days * DAY_MS).toISOString();
            const pb = paramsBuilder();
            return client.execute(`DELETE FROM ${table} WHERE created_at < ${pb.add(cutoff)}`, pb.values);
        },
        async querySummary(filters, nowMs = Date.now()) {
            const scope = {
                site: filters.site,
                country: filters.country,
                region: filters.region,
                city: filters.city
            };
            const cardScope = scopeCards ? scope : {};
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
            const seriesRows = await client.query(`SELECT day AS date,
                COALESCE(SUM(CASE WHEN event_type = 'view' THEN 1 ELSE 0 END), 0) AS views,
                COALESCE(SUM(CASE WHEN event_type = 'click' THEN 1 ELSE 0 END), 0) AS clicks,
                COUNT(DISTINCT visitor) AS visitors
         FROM ${table}${whereSql(rangeClauses)}
         GROUP BY day
         ORDER BY day ASC`, seriesPb.values);
            const byDay = new Map();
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
            const top = { pages, targets, referrers, devices, browsers, regions };
            const locations = { countries, regions: regionList, cities };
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
            if (filters.event)
                clauses.push(`event_type = ${pb.add(filters.event)}`);
            if (filters.device)
                clauses.push(`device = ${pb.add(filters.device)}`);
            if (filters.path)
                clauses.push(`LOWER(path) LIKE ${pb.add(buildLikePattern(filters.path))} ESCAPE '\\'`);
            if (filters.target) {
                const targetPattern = buildLikePattern(filters.target);
                const targetPh = pb.add(targetPattern);
                // SQLite 的 ? 每个出现都要绑定一次；PostgreSQL 的 $n 可以复用同一个占位符
                const textPh = postgres ? targetPh : pb.add(targetPattern);
                clauses.push(`(LOWER(target) LIKE ${targetPh} ESCAPE '\\' OR LOWER(target_text) LIKE ${textPh} ESCAPE '\\')`);
            }
            const totalRows = await client.query(`SELECT COUNT(*) AS total FROM ${table}${whereSql(clauses)}`, pb.values);
            const total = toNumber(totalRows[0]?.total);
            const page = Math.max(1, Math.floor(Number(filters.page) || 1));
            const pageSize = Math.min(100, Math.max(1, Math.floor(Number(filters.pageSize) || 20)));
            const offset = (page - 1) * pageSize;
            // 继续用同一个绑定器追加 LIMIT / OFFSET，保证 PostgreSQL 的 $n 编号与参数顺序一致
            const limitPh = pb.add(pageSize);
            const offsetPh = pb.add(offset);
            const rows = await client.query(`SELECT id, event_type, created_at, site, country, region, city, ip_masked, path, target, target_text, referrer, device, browser
         FROM ${table}${whereSql(clauses)}
         ORDER BY created_at DESC, id DESC
         LIMIT ${limitPh} OFFSET ${offsetPh}`, pb.values);
            const data = rows.map((row) => ({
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
export function buildEventRecord(input, derived) {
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
//# sourceMappingURL=store.js.map