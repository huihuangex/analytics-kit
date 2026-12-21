'use client';

/**
 * 访问趋势分组柱（纯 SVG，无图表依赖）
 *
 * Function: 按 UTC+8 日期画浏览 / 点击 / 访客柱，含 Y 轴刻度与悬停 title
 * Integration: AnalyticsDashboard；颜色走 CSS 变量 --an-trend-views / --an-trend-clicks / --an-trend-visitors
 * Tech: 固定 viewBox + 百分比宽度，无第三方图表库
 * Usage: <TrendBars series={summary.series} />
 */

import type { AnalyticsSeriesPoint } from '../types';

const WIDTH = 720;
const HEIGHT = 220;
const PADDING = { top: 16, right: 12, bottom: 32, left: 44 };
const PLOT_H = HEIGHT - PADDING.top - PADDING.bottom;

export interface TrendBarsProps {
  series: AnalyticsSeriesPoint[];
  showVisitors?: boolean;
  emptyText?: string;
}

export function TrendBars({ series, showVisitors = true, emptyText = '当前筛选下暂无趋势数据。' }: TrendBarsProps) {
  if (series.length === 0) {
    return <p className="an-empty">{emptyText}</p>;
  }

  const innerWidth = WIDTH - PADDING.left - PADDING.right;
  const max = Math.max(1, ...series.map((point) => Math.max(point.views, point.clicks, showVisitors ? point.visitors : 0)));
  const slot = innerWidth / series.length;
  const barWidth = Math.max(3, Math.min(11, slot * (showVisitors ? 0.2 : 0.28)));
  const labelStep = Math.max(1, Math.ceil(series.length / 8));
  const gridLines = [0, 0.25, 0.5, 0.75, 1];
  const barHeight = (value: number) => (value / max) * PLOT_H;

  return (
    <div className="an-trend">
      <div className="an-trend-legend" aria-hidden="true">
        <span className="an-trend-dot an-trend-dot--views" />浏览
        <span className="an-trend-dot an-trend-dot--clicks" />点击
        {showVisitors ? (
          <>
            <span className="an-trend-dot an-trend-dot--visitors" />访客
          </>
        ) : null}
      </div>
      <svg
        aria-label="按日访问趋势"
        className="an-trend-svg"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      >
        {gridLines.map((ratio) => {
          const y = PADDING.top + PLOT_H * (1 - ratio);
          return (
            <g key={ratio}>
              <line
                className={ratio === 0 ? 'an-trend-baseline' : 'an-trend-grid'}
                x1={PADDING.left}
                x2={WIDTH - PADDING.right}
                y1={y}
                y2={y}
              />
              <text className="an-trend-axis" textAnchor="end" x={PADDING.left - 6} y={y + 3}>
                {Math.round(max * ratio)}
              </text>
            </g>
          );
        })}

        {series.map((point, index) => {
          const center = PADDING.left + slot * index + slot / 2;
          const base = PADDING.top + PLOT_H;
          const title = `${point.date} 浏览 ${point.views} / 点击 ${point.clicks} / 访客 ${point.visitors}`;
          const viewsHeight = barHeight(point.views);
          const clicksHeight = barHeight(point.clicks);
          const visitorsHeight = barHeight(point.visitors);
          return (
            <g key={point.date}>
              <rect
                className="an-trend-bar an-trend-bar--views"
                height={viewsHeight}
                rx="2"
                width={barWidth}
                x={center - barWidth - 1}
                y={base - viewsHeight}
              >
                <title>{title}</title>
              </rect>
              <rect
                className="an-trend-bar an-trend-bar--clicks"
                height={clicksHeight}
                rx="2"
                width={barWidth}
                x={center + 1}
                y={base - clicksHeight}
              >
                <title>{title}</title>
              </rect>
              {showVisitors ? (
                <rect
                  className="an-trend-bar an-trend-bar--visitors"
                  height={visitorsHeight}
                  rx="2"
                  width={barWidth}
                  x={center + barWidth + 3}
                  y={base - visitorsHeight}
                >
                  <title>{title}</title>
                </rect>
              ) : null}
              {index % labelStep === 0 || index === series.length - 1 ? (
                <text className="an-trend-axis" textAnchor="middle" x={center} y={HEIGHT - PADDING.bottom + 14}>
                  {point.date.slice(5)}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}