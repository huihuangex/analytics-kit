import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
    buildAnalyticsDdl,
    buildEventRecord,
    createAnalyticsStore,
    type AnalyticsSqlClient
} from '../src/store.js';
import { resolveAnalyticsRange } from '../src/range.js';
import type { AnalyticsSummaryFilters } from '../src/types.js';

const NOW = Date.parse('2026-12-22T04:00:00.000Z'); // 北京时间 2026-12-22 12:00

function createSqlite(): { db: DatabaseSync; client: AnalyticsSqlClient } {
    const db = new DatabaseSync(':memory:');
    return {
        db,
        client: {
            async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
                return db.prepare(sql).all(...(params as Array<string | number | null>)) as T[];
            },
            async execute(sql: string, params: unknown[] = []): Promise<number> {
                const result = db.prepare(sql).run(...(params as Array<string | number | null>));
                return Number(result.changes ?? 0);
            }
        }
    };
}

function record(overrides: Partial<Parameters<typeof buildEventRecord>[0]> & {
    created_at: string;
    site?: string;
    region?: { country: string; region: string; city: string };
    visitor: string;
    device?: string;
    browser?: string;
}) {
    return buildEventRecord(
        {
            event_type: overrides.event_type ?? 'view',
            path: overrides.path ?? '/',
            target: overrides.target ?? '',
            target_text: overrides.target_text ?? '',
            referrer: overrides.referrer ?? '',
            visitor: overrides.visitor
        },
        {
            created_at: overrides.created_at,
            site: overrides.site ?? 'ecs',
            region: overrides.region ?? { country: '中国', region: '江苏省', city: '南京市' },
            ip_masked: '203.0.113.0/24',
            device: overrides.device ?? 'desktop',
            browser: overrides.browser ?? 'chrome',
            ua: 'test-ua'
        }
    );
}

async function seed() {
    const { db, client } = createSqlite();
    const store = createAnalyticsStore({ dialect: 'sqlite', client });
    await store.ensureSchema();
    await store.insertEvents([
        record({ created_at: '2026-12-22T02:00:00.000Z', visitor: 'visitor-test-0001', path: '/works' }),
        record({ created_at: '2026-12-22T03:00:00.000Z', visitor: 'visitor-test-0001', path: '/works' }),
        record({
            created_at: '2026-12-22T03:30:00.000Z',
            visitor: 'visitor-test-0001',
            event_type: 'click',
            path: '/works',
            target: '#start',
            target_text: '开始项目'
        }),
        record({
            created_at: '2026-12-21T03:00:00.000Z',
            visitor: 'visitor-test-0002',
            path: '/blog',
            referrer: 'https://example.com/',
            device: 'mobile',
            browser: 'safari',
            region: { country: '美国', region: 'California', city: 'San Jose' }
        }),
        record({
            created_at: '2026-10-01T03:00:00.000Z',
            visitor: 'visitor-test-0003',
            path: '/old',
            site: 'vercel-cn'
        })
    ]);
    return { db, client, store };
}

function filters(overrides: Partial<AnalyticsSummaryFilters> = {}): AnalyticsSummaryFilters {
    const range = resolveAnalyticsRange('7d', undefined, undefined, NOW);
    return {
        range: '7d',
        fromIso: range.fromIso,
        toIso: range.toIso,
        days: range.days,
        ...overrides
    };
}

describe('createAnalyticsStore（SQLite 内存库端到端）', () => {
    it('DDL 幂等且包含 day 列与索引', async () => {
        const { db, store } = await seed();
        await store.ensureSchema();
        const columns = db.prepare('PRAGMA table_info(analytics_events)').all() as Array<{ name: string }>;
        expect(columns.map((column) => column.name)).toContain('day');
        const indexes = db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'analytics_events'").all() as Array<{ name: string }>;
        expect(indexes.length).toBeGreaterThanOrEqual(7);
    });

    it('概览：卡片固定口径、趋势补齐、Top 六项、候选维度', async () => {
        const { store } = await seed();
        const summary = await store.querySummary(filters(), NOW);

        expect(summary.cards.today).toEqual({ views: 2, clicks: 1, visitors: 1 });
        expect(summary.cards.week).toEqual({ views: 3, clicks: 1, visitors: 2 });
        expect(summary.cards.month).toEqual({ views: 3, clicks: 1, visitors: 2 });

        expect(summary.series.length).toBe(7);
        const last = summary.series[summary.series.length - 1];
        expect(last).toEqual({ date: '2026-12-22', views: 2, clicks: 1, visitors: 1 });
        expect(summary.series.filter((point) => point.views === 0).length).toBe(5);

        expect(summary.top.pages[0]).toMatchObject({ value: '/works', count: 2, visitors: 1 });
        expect(summary.top.targets[0]).toMatchObject({ value: '#start', count: 1 });
        expect(summary.top.referrers[0]).toMatchObject({ value: 'https://example.com/', count: 1 });
        expect(summary.top.devices.map((item) => item.value).sort()).toEqual(['desktop', 'mobile']);
        expect(summary.top.browsers.map((item) => item.value).sort()).toEqual(['chrome', 'safari']);
        expect(summary.top.regions.map((item) => item.value).sort()).toEqual(['California', '江苏省']);

        expect(summary.sites).toEqual(['ecs', 'vercel-cn']);
        expect(summary.locations.regions).toEqual(expect.arrayContaining(['江苏省', 'California']));
        expect(summary.locations.cities).toEqual(expect.arrayContaining(['南京市', 'San Jose']));
    });

    it('筛选：维度过滤会作用于趋势与 Top；默认卡片跟随筛选（黑火/星语口径）', async () => {
        const { store } = await seed();
        const scoped = await store.querySummary(filters({ country: '美国' }), NOW);
        expect(scoped.cards.week).toEqual({ views: 1, clicks: 0, visitors: 1 });
        expect(scoped.top.pages.map((item) => item.value)).toEqual(['/blog']);

        const bySite = await store.querySummary(filters({ site: 'vercel-cn' }), NOW);
        expect(bySite.cards.week).toEqual({ views: 0, clicks: 0, visitors: 0 });
        expect(bySite.top.pages).toEqual([]);
    });

    it('scopeCards=false 时卡片是全局口径', async () => {
        const { client } = createSqlite();
        const store = createAnalyticsStore({ dialect: 'sqlite', client, scopeCards: false });
        await store.ensureSchema();
        await store.insertEvents([
            record({ created_at: '2026-12-22T02:00:00.000Z', visitor: 'visitor-test-0001', site: 'ecs' }),
            record({ created_at: '2026-12-22T02:10:00.000Z', visitor: 'visitor-test-0002', site: 'vercel-cn' })
        ]);
        const summary = await store.querySummary(filters({ site: 'ecs' }), NOW);
        expect(summary.cards.today).toEqual({ views: 2, clicks: 0, visitors: 2 });
        expect(summary.series[summary.series.length - 1].views).toBe(1);
    });

    it('明细：分页、事件/设备/路径/对象筛选（含 target_text 匹配）', async () => {
        const { store } = await seed();
        const range = resolveAnalyticsRange('7d', undefined, undefined, NOW);
        const all = await store.queryRecords({ range: '7d', fromIso: range.fromIso, toIso: range.toIso, days: range.days, page: 1, pageSize: 2 });
        expect(all.meta).toEqual({ total: 4, page: 1, pageSize: 2 });
        expect(all.data.length).toBe(2);
        expect(all.data[0].created_at >= all.data[1].created_at).toBe(true);

        const clicks = await store.queryRecords({
            range: '7d',
            fromIso: range.fromIso,
            toIso: range.toIso,
            days: range.days,
            event: 'click',
            page: 1,
            pageSize: 20
        });
        expect(clicks.meta.total).toBe(1);
        expect(clicks.data[0].target).toBe('#start');

        const byTargetText = await store.queryRecords({
            range: '7d',
            fromIso: range.fromIso,
            toIso: range.toIso,
            days: range.days,
            target: '开始',
            page: 1,
            pageSize: 20
        });
        expect(byTargetText.meta.total).toBe(1);

        const byPath = await store.queryRecords({
            range: '7d',
            fromIso: range.fromIso,
            toIso: range.toIso,
            days: range.days,
            path: 'BLOG',
            page: 1,
            pageSize: 20
        });
        expect(byPath.meta.total).toBe(1);
        expect(byPath.data[0].path).toBe('/blog');

        const likeWildcard = await store.queryRecords({
            range: '7d',
            fromIso: range.fromIso,
            toIso: range.toIso,
            days: range.days,
            path: '%',
            page: 1,
            pageSize: 20
        });
        expect(likeWildcard.meta.total).toBe(0); // % 被转义，不会被当通配符
    });

    it('保留期清理按 created_at 删除', async () => {
        const { store, client } = await seed();
        const removed = await store.purge(60, NOW);
        expect(removed).toBe(1);
        const rows = await client.query<{ c: number }>('SELECT COUNT(*) AS c FROM analytics_events');
        expect(Number(rows[0].c)).toBe(4);
        expect(await store.insertEvents([])).toBe(0);
    });

    it('空库概览结构完整（卡片全 0、趋势全 0）', async () => {
        const { client } = createSqlite();
        const store = createAnalyticsStore({ dialect: 'sqlite', client });
        await store.ensureSchema();
        const summary = await store.querySummary(filters(), NOW);
        expect(summary.cards.today).toEqual({ views: 0, clicks: 0, visitors: 0 });
        expect(summary.series.every((point) => point.views === 0 && point.clicks === 0 && point.visitors === 0)).toBe(true);
        expect(summary.top.pages).toEqual([]);
        expect(summary.range.from).toBe(filters().fromIso);
    });
});

describe('PostgreSQL 方言 SQL 生成', () => {
    it('DDL 使用 bigserial，写入与查询使用递增 $n 占位符', async () => {
        const statements: string[] = [];
        const executed: Array<{ sql: string; params: unknown[] }> = [];
        const client: AnalyticsSqlClient = {
            async query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
                executed.push({ sql, params });
                if (sql.includes('COUNT(*) AS total')) return [{ total: 0 }] as T[];
                return [] as T[];
            },
            async execute(sql: string, params: unknown[] = []): Promise<number> {
                statements.push(sql);
                executed.push({ sql, params });
                return 1;
            }
        };
        const store = createAnalyticsStore({ dialect: 'postgres', client, schemaTable: 'cms.analytics_events' });
        const ddl = buildAnalyticsDdl('postgres', 'cms.analytics_events');
        expect(ddl[0]).toContain('"cms"."analytics_events"');
        expect(ddl[0]).toContain('bigserial');
        expect(ddl[1]).toContain('CREATE INDEX IF NOT EXISTS "analytics_created_idx" ON "cms"."analytics_events"');

        await store.ensureSchema();
        expect(statements.length).toBe(ddl.length);

        await store.insertEvents([
            record({ created_at: '2026-12-22T02:00:00.000Z', visitor: 'visitor-test-0001' })
        ]);
        const insert = executed.find((item) => item.sql.startsWith('INSERT INTO'));
        expect(insert?.sql).toContain('$1');
        expect(insert?.sql).toContain('$16');
        expect(insert?.params.length).toBe(16);

        const range = resolveAnalyticsRange('7d', undefined, undefined, NOW);
        await store.queryRecords({
            range: '7d',
            fromIso: range.fromIso,
            toIso: range.toIso,
            days: range.days,
            site: 'ecs',
            path: 'works',
            page: 2,
            pageSize: 10
        });
        const recordQuery = executed[executed.length - 1];
        const markers = [...recordQuery.sql.matchAll(/\$(\d+)/g)].map((match) => Number(match[1]));
        expect(markers.length).toBeGreaterThan(0);
        expect(Math.max(...markers)).toBe(recordQuery.params.length);
        expect(new Set(markers).size).toBe(markers.length); // 占位符编号唯一且连续
    });
});