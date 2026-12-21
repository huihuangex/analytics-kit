/**
 * 访问趋势分组柱（纯 SVG，无图表依赖）
 *
 * Function: 按 UTC+8 日期画浏览 / 点击 / 访客柱，含 Y 轴刻度与悬停 title
 * Integration: AnalyticsDashboard；颜色走 CSS 变量 --an-trend-views / --an-trend-clicks / --an-trend-visitors
 * Tech: 固定 viewBox + 百分比宽度，无第三方图表库
 * Usage: <TrendBars series={summary.series} />
 */
import type { AnalyticsSeriesPoint } from '../types';
export interface TrendBarsProps {
    series: AnalyticsSeriesPoint[];
    showVisitors?: boolean;
    emptyText?: string;
}
export declare function TrendBars({ series, showVisitors, emptyText }: TrendBarsProps): import("react").JSX.Element;
//# sourceMappingURL=TrendBars.d.ts.map