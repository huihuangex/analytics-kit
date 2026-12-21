import type { AnalyticsOption, AnalyticsRecordItem, AnalyticsRecordsMeta } from '../types';
export interface RecordsTableProps {
    records: AnalyticsRecordItem[];
    meta: AnalyticsRecordsMeta | null;
    loading: boolean;
    onPageChange: (page: number) => void;
    siteOptions?: AnalyticsOption[];
}
export declare function RecordsTable({ records, meta, loading, onPageChange, siteOptions }: RecordsTableProps): import("react").JSX.Element;
//# sourceMappingURL=RecordsTable.d.ts.map