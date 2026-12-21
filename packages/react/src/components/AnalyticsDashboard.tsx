'use client';

/**
 * 访问统计看板（一体化组件）
 *
 * Function: 筛选 → 三张卡片 → 趋势 → Top 六组 → 明细分页；三态（加载 / 空 / 失败）
 * Integration: 站点传自己的 api（createAnalyticsApi）与回调；样式见 @huihuangex/analytics-react/style.css
 * Tech: React 18/19；所有请求在 effect/事件里发起，不在渲染期请求
 * Usage:
 *   import '@huihuangex/analytics-react/style.css'
 *   <AnalyticsDashboard api={api} onUnauthorized={() => router.push('/admin/login')} />
 */

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ALL_FILTER, BROWSER_LABELS, DEVICE_LABELS, DEVICE_OPTIONS, EVENT_LABELS, EVENT_OPTIONS, RANGE_OPTIONS, SITE_OPTIONS } from '../options';
import type { AnalyticsApi, AnalyticsOption } from '../types';
import { useAnalyticsDashboard } from '../useAnalyticsDashboard';
import { RecordsTable } from './RecordsTable';
import { TopList } from './TopList';
import { TrendBars } from './TrendBars';

export interface AnalyticsDashboardProps {
  api: AnalyticsApi;
  title?: string;
  description?: string;
  pageSize?: number;
  showDataSource?: boolean;
  showHeader?: boolean;
  siteOptions?: AnalyticsOption[];
  onUnauthorized?: () => void;
  onError?: (message: string, error: unknown) => void;
}

const DEFAULT_DESCRIPTION = '统计前台访问与点击（后台自身不计入）；按北京时间分日，事件保留 180 天。';

export function AnalyticsDashboard({
  api,
  title = '访问统计',
  description = DEFAULT_DESCRIPTION,
  pageSize = 20,
  showDataSource = true,
  showHeader = true,
  siteOptions = SITE_OPTIONS,
  onUnauthorized,
  onError
}: AnalyticsDashboardProps) {
  const state = useAnalyticsDashboard({ api, pageSize, onUnauthorized, onError });
  const {
    filters,
    summary,
    records,
    loading,
    error,
    dataSource,
    remoteAvailable,
    isEmpty,
    updateFilter,
    applyKeywordFilters,
    setDataSource,
    goPage,
    reload
  } = state;

  const [pathDraft, setPathDraft] = useState(filters.path);
  const [targetDraft, setTargetDraft] = useState(filters.target);

  // 外部重置筛选时同步草稿
  useEffect(() => {
    setPathDraft(filters.path);
    setTargetDraft(filters.target);
  }, [filters.path, filters.target]);

  /** 站点下拉：固定项 + 数据里出现的额外站点 */
  const siteFilterOptions = useMemo(() => {
    const known = new Set(siteOptions.map((item) => item.value));
    const extra = (summary?.sites ?? [])
      .filter((site) => !known.has(site))
      .map((site) => ({ value: site, label: site }));
    return [...siteOptions, ...extra];
  }, [summary?.sites, siteOptions]);

  const cards = useMemo(() => {
    const data = summary?.cards;
    if (!data) return [];
    return [
      { label: '浏览 PV（今日）', num: data.today.views, week: data.week.views, month: data.month.views },
      { label: '点击（今日）', num: data.today.clicks, week: data.week.clicks, month: data.month.clicks },
      { label: '访客 UV（今日）', num: data.today.visitors, week: data.week.visitors, month: data.month.visitors }
    ];
  }, [summary?.cards]);

  const locations = summary?.locations ?? { countries: [], regions: [], cities: [] };
  const firstDay = summary?.series[0]?.date;
  const lastDay = summary?.series[summary.series.length - 1]?.date;
  const rangeText = firstDay && lastDay ? `${firstDay} ~ ${lastDay}` : '';

  const siteLabelOf = (site: string) => {
    const hit = siteFilterOptions.find((item) => item.value === site && item.value !== ALL_FILTER);
    return hit ? hit.label : site;
  };

  function applyKeywords(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    applyKeywordFilters(pathDraft, targetDraft);
  }

  return (
    <div className="an-dashboard">
      {showHeader ? (
        <div className="an-head">
          <div>
            <h2 className="an-title">{title}</h2>
            {description ? <p className="an-muted an-desc">{description}</p> : null}
          </div>
          <div className="an-chip-row">
            {dataSource === 'remote' ? <span className="an-chip">线上只读</span> : null}
            <button className="an-btn an-btn--sm" disabled={loading} onClick={reload} type="button">
              {loading ? '刷新中…' : '刷新'}
            </button>
          </div>
        </div>
      ) : null}

      {/* 筛选 */}
      <section aria-label="筛选条件" className="an-card an-filters">
        {showDataSource && remoteAvailable ? (
          <label className="an-field">
            <span>数据源</span>
            <select
              className="an-select"
              onChange={(event) => setDataSource(event.target.value as 'local' | 'remote')}
              value={dataSource}
            >
              <option value="local">本地库</option>
              <option value="remote">线上（只读）</option>
            </select>
          </label>
        ) : null}

        <label className="an-field">
          <span>时间</span>
          <select
            className="an-select"
            onChange={(event) => updateFilter('range', event.target.value as typeof filters.range)}
            value={filters.range}
          >
            {RANGE_OPTIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        {filters.range === 'custom' ? (
          <>
            <label className="an-field">
              <span>起始</span>
              <input
                className="an-input"
                onChange={(event) => updateFilter('from', event.target.value)}
                type="date"
                value={filters.from}
              />
            </label>
            <label className="an-field">
              <span>结束</span>
              <input
                className="an-input"
                onChange={(event) => updateFilter('to', event.target.value)}
                type="date"
                value={filters.to}
              />
            </label>
          </>
        ) : null}

        <label className="an-field">
          <span>站点</span>
          <select className="an-select" onChange={(event) => updateFilter('site', event.target.value)} value={filters.site}>
            {siteFilterOptions.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <label className="an-field">
          <span>国家 / 地区</span>
          <select className="an-select" onChange={(event) => updateFilter('country', event.target.value)} value={filters.country}>
            <option value={ALL_FILTER}>全部</option>
            {locations.countries.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label className="an-field">
          <span>省 / 州</span>
          <select className="an-select" onChange={(event) => updateFilter('region', event.target.value)} value={filters.region}>
            <option value={ALL_FILTER}>全部</option>
            {locations.regions.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label className="an-field">
          <span>城市</span>
          <select className="an-select" onChange={(event) => updateFilter('city', event.target.value)} value={filters.city}>
            <option value={ALL_FILTER}>全部</option>
            {locations.cities.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label className="an-field">
          <span>事件</span>
          <select className="an-select" onChange={(event) => updateFilter('event', event.target.value)} value={filters.event}>
            {EVENT_OPTIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <label className="an-field">
          <span>设备</span>
          <select className="an-select" onChange={(event) => updateFilter('device', event.target.value)} value={filters.device}>
            {DEVICE_OPTIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <form className="an-field an-field--text an-keyword-form" onSubmit={applyKeywords}>
          <span>关键词（路径 / 对象）</span>
          <div className="an-keyword-row">
            <input
              className="an-input"
              onChange={(event) => setPathDraft(event.target.value)}
              placeholder="路径包含…"
              value={pathDraft}
            />
            <input
              className="an-input"
              onChange={(event) => setTargetDraft(event.target.value)}
              placeholder="对象/文案包含…"
              value={targetDraft}
            />
            <button className="an-btn an-btn--primary an-btn--sm" disabled={loading} type="submit">
              查询
            </button>
          </div>
        </form>
      </section>

      {/* 失败态 */}
      {error ? (
        <div className="an-empty an-state">
          <p>{error}</p>
          <div className="an-chip-row" style={{ justifyContent: 'center' }}>
            <button className="an-btn an-btn--primary" onClick={reload} type="button">
              重新加载
            </button>
            <button className="an-btn" onClick={() => window.location.reload()} type="button">
              刷新页面
            </button>
          </div>
        </div>
      ) : null}

      {!error && loading && !summary ? <p className="an-empty">加载中…</p> : null}

      {!error && summary ? (
        <>
          {/* 卡片 */}
          <div className="an-stat-grid">
            {cards.map((card) => (
              <div className="an-stat-card" key={card.label}>
                <div className="an-stat-num">{card.num}</div>
                <div className="an-stat-label">{card.label}</div>
                <div className="an-stat-sub">
                  近 7 天 {card.week} · 近 30 天 {card.month}
                </div>
              </div>
            ))}
          </div>

          {/* 趋势 */}
          <section className="an-card an-block">
            <div className="an-block-head">
              <strong>访问趋势</strong>
              <span className="an-muted">{rangeText}（UTC+8）</span>
            </div>
            <TrendBars series={summary.series} />
          </section>

          {isEmpty ? <p className="an-empty">该筛选条件下暂无数据。可以换个时间范围或清空筛选再看。</p> : null}

          {/* Top 六组 */}
          <div className="an-top-grid">
            <TopList items={summary.top.pages} title="热门页面" />
            <TopList items={summary.top.targets} title="点击对象" />
            <TopList items={summary.top.referrers} title="来源页" />
            <TopList items={summary.top.devices} labelMap={DEVICE_LABELS} title="设备" />
            <TopList items={summary.top.browsers} labelMap={BROWSER_LABELS} title="浏览器" />
            <TopList items={summary.top.regions} title="地区（省）" />
          </div>

          {/* 明细 */}
          <RecordsTable
            loading={loading}
            meta={records?.meta ?? null}
            onPageChange={(next) => {
              goPage(next);
            }}
            records={records?.data ?? []}
            siteOptions={siteFilterOptions}
          />
        </>
      ) : null}
    </div>
  );
}
