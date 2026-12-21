import type { AnalyticsApi, AnalyticsOption } from '../types';
type __VLS_Props = {
    api: AnalyticsApi;
    title?: string;
    description?: string;
    pageSize?: number;
    /** 是否允许出现「数据源」下拉（仍需 api.probeRemote 探测通过） */
    showDataSource?: boolean;
    /** 是否显示顶部标题栏 */
    showHeader?: boolean;
    /** 站点下拉选项（可追加站点自己的标识） */
    siteOptions?: AnalyticsOption[];
};
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    error: (message: string, error: unknown) => any;
    unauthorized: () => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onError?: ((message: string, error: unknown) => any) | undefined;
    onUnauthorized?: (() => any) | undefined;
}>, {
    pageSize: number;
    description: string;
    title: string;
    showDataSource: boolean;
    showHeader: boolean;
    siteOptions: AnalyticsOption[];
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
//# sourceMappingURL=AnalyticsDashboard.vue.d.ts.map