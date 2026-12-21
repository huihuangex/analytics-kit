import type { AnalyticsApi, AnalyticsOption } from '../types';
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
export declare function AnalyticsDashboard({ api, title, description, pageSize, showDataSource, showHeader, siteOptions, onUnauthorized, onError }: AnalyticsDashboardProps): import("react").JSX.Element;
//# sourceMappingURL=AnalyticsDashboard.d.ts.map