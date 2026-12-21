'use client';

/**
 * Top 榜单卡片
 *
 * Function: 渲染 Top N 维度列表（页面/点击对象/来源/设备/浏览器/地区），值可映射成中文标签
 * Integration: AnalyticsDashboard
 * Tech: 纯展示，无请求；空列表给统一空态
 */

import type { AnalyticsTopItem } from '../types';

export interface TopListProps {
  title: string;
  items: AnalyticsTopItem[];
  emptyText?: string;
  /** 值 → 展示文案（设备/浏览器等英文标识在这里翻译） */
  labelMap?: Record<string, string>;
}

export function TopList({ title, items, emptyText = '暂无数据', labelMap }: TopListProps) {
  return (
    <section className="an-card an-block an-top-card">
      <div className="an-block-head">
        <strong>{title}</strong>
        <span className="an-muted">Top 10</span>
      </div>
      {items.length === 0 ? (
        <p className="an-muted an-none">{emptyText}</p>
      ) : (
        <ol className="an-top-list">
          {items.map((item) => (
            <li key={`${title}-${item.value}`}>
              <span className="an-top-name" title={item.value}>
                {labelMap?.[item.value] ?? item.value}
              </span>
              <span className="an-top-count">{item.count}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}