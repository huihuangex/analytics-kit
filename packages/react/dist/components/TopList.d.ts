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
export declare function TopList({ title, items, emptyText, labelMap }: TopListProps): import("react").JSX.Element;
//# sourceMappingURL=TopList.d.ts.map