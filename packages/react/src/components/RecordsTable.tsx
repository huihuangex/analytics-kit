'use client';

/**
 * 访问明细表
 *
 * Function: 分页渲染事件明细（时间/事件/站点/页面·对象/地区/IP 掩码/设备·浏览器），不渲染 visitor 哈希
 * Integration: AnalyticsDashboard
 * Tech: 原生 table + 横向滚动容器
 */

import { BROWSER_LABELS, DEVICE_LABELS, EVENT_LABELS, formatLocation, formatTimestamp, siteLabel } from '../options';
import type { AnalyticsOption, AnalyticsRecordItem, AnalyticsRecordsMeta } from '../types';

export interface RecordsTableProps {
  records: AnalyticsRecordItem[];
  meta: AnalyticsRecordsMeta | null;
  loading: boolean;
  onPageChange: (page: number) => void;
  siteOptions?: AnalyticsOption[];
}

export function RecordsTable({ records, meta, loading, onPageChange, siteOptions }: RecordsTableProps) {
  const page = meta?.page ?? 1;
  const pageSize = meta?.pageSize ?? 20;
  const total = meta?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <section className="an-card an-block">
      <div className="an-block-head">
        <strong>访问明细</strong>
        <span className="an-muted">共 {total} 条</span>
      </div>
      <div className="an-table-wrap">
        <table className="an-table">
          <thead>
            <tr>
              <th scope="col">时间（UTC+8）</th>
              <th scope="col">事件</th>
              <th scope="col">站点</th>
              <th scope="col">页面 / 对象</th>
              <th scope="col">地区</th>
              <th scope="col">IP 掩码</th>
              <th scope="col">设备</th>
            </tr>
          </thead>
          <tbody>
            {records.length === 0 ? (
              <tr>
                <td className="an-none" colSpan={7}>
                  {loading ? '正在加载…' : '当前筛选下暂无记录。'}
                </td>
              </tr>
            ) : (
              records.map((row) => (
                <tr key={row.id}>
                  <td className="an-nowrap">{formatTimestamp(row.created_at)}</td>
                  <td>
                    <span className={row.event_type === 'view' ? 'an-badge an-badge--on' : 'an-badge'}>
                      {EVENT_LABELS[row.event_type] ?? row.event_type}
                    </span>
                  </td>
                  <td>{siteLabel(row.site, siteOptions)}</td>
                  <td>
                    <div className="an-path">
                      {row.event_type === 'click' ? row.target_text || row.target || '—' : row.path}
                    </div>
                    {row.event_type === 'click' && row.target ? (
                      <div className="an-muted an-sub">
                        {row.path} · {row.target}
                      </div>
                    ) : row.referrer ? (
                      <div className="an-muted an-sub">来源 {row.referrer}</div>
                    ) : null}
                  </td>
                  <td>{formatLocation([row.country, row.region, row.city])}</td>
                  <td className="an-nowrap an-muted">{row.ip_masked || '—'}</td>
                  <td>
                    {DEVICE_LABELS[row.device] ?? row.device} / {BROWSER_LABELS[row.browser] ?? row.browser}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <footer className="an-pager">
        <button className="an-btn an-btn--sm" disabled={loading || page <= 1} onClick={() => onPageChange(page - 1)} type="button">
          上一页
        </button>
        <span className="an-muted">
          第 {page} / {totalPages} 页
        </span>
        <button
          className="an-btn an-btn--sm"
          disabled={loading || page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          type="button"
        >
          下一页
        </button>
      </footer>
    </section>
  );
}