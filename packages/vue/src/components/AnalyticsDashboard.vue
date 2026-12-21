<script setup lang="ts">
/**
 * 访问统计看板（一体化组件）
 *
 * 结构：筛选 → 三张卡片（今日口径 + 近 7/30 天副值）→ 趋势 → Top 六组 → 明细分页。
 * 功能覆盖三站看板并集：时间预设/自定义、数据源（本地/线上只读）、站点/国家/省/市、事件、设备、路径/对象关键词、
 * 刷新、三态（加载 / 空数据 / 失败重试）、明细分页、站点标签扩展。
 * 用法：
 *   <AnalyticsDashboard :api="api" title="访问统计" @unauthorized="router.push('/admin/login')" />
 * 主题：所有颜色走 CSS 变量（--an-accent 等，均有默认值），可用外部样式覆盖。
 */
import { computed, ref } from 'vue';
import AnalyticsTrend from './AnalyticsTrend.vue';
import {
    ALL_FILTER,
    BROWSER_LABELS,
    DEVICE_LABELS,
    DEVICE_OPTIONS,
    EVENT_LABELS,
    EVENT_OPTIONS,
    RANGE_OPTIONS,
    SITE_OPTIONS,
    formatLocation,
    formatTimestamp,
    siteLabel
} from '../options';
import type { AnalyticsApi, AnalyticsOption, AnalyticsRecordItem } from '../types';
import { useAnalyticsQuery } from '../useAnalyticsQuery';

const props = withDefaults(
    defineProps<{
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
    }>(),
    {
        title: '访问统计',
        description: '统计前台访问与点击（后台自身不计入）；按北京时间分日，事件保留 180 天。',
        pageSize: 20,
        showDataSource: true,
        showHeader: true,
        siteOptions: () => SITE_OPTIONS
    }
);

const emit = defineEmits<{
    (event: 'unauthorized'): void;
    (event: 'error', message: string, error: unknown): void;
}>();

const { filters, page, records, summary, loading, error, dataSource, remoteAvailable, totalPages, isEmpty, load, reloadFromFirstPage, goPage } =
    useAnalyticsQuery({
        api: props.api,
        pageSize: props.pageSize,
        onError: (message, cause) => emit('error', message, cause),
        onUnauthorized: () => emit('unauthorized')
    });

/** 站点下拉：固定项 + 数据里出现的额外站点 */
const siteFilterOptions = computed(() => {
    const known = new Set(props.siteOptions.map((item) => item.value));
    const extra = (summary.value?.sites ?? [])
        .filter((site) => !known.has(site))
        .map((site) => ({ value: site, label: site }));
    return [...props.siteOptions, ...extra];
});

/** 三张卡片：今日主数 + 近 7 天 / 近 30 天副值 */
const cardList = computed(() => {
    const cards = summary.value?.cards;
    if (!cards) return [];
    return [
        { label: '浏览 PV（今日）', num: cards.today.views, week: cards.week.views, month: cards.month.views },
        { label: '点击（今日）', num: cards.today.clicks, week: cards.week.clicks, month: cards.month.clicks },
        { label: '访客 UV（今日）', num: cards.today.visitors, week: cards.week.visitors, month: cards.month.visitors }
    ];
});

/** Top 六组 */
const topGroups = computed(() => {
    const top = summary.value?.top;
    if (!top) return [];
    return [
        { title: '热门页面', items: top.pages, labelMap: undefined as Record<string, string> | undefined },
        { title: '点击对象', items: top.targets, labelMap: undefined as Record<string, string> | undefined },
        { title: '来源页', items: top.referrers, labelMap: undefined as Record<string, string> | undefined },
        { title: '设备', items: top.devices, labelMap: DEVICE_LABELS },
        { title: '浏览器', items: top.browsers, labelMap: BROWSER_LABELS },
        { title: '地区（省）', items: top.regions, labelMap: undefined as Record<string, string> | undefined }
    ];
});

const locations = computed(() => summary.value?.locations ?? { countries: [], regions: [], cities: [] });
const rangeText = computed(() => {
    const first = summary.value?.series[0]?.date;
    const last = summary.value?.series[summary.value.series.length - 1]?.date;
    return first && last ? `${first} ~ ${last}` : '';
});

/** 站点 / 地区切换：回到第一页重新拉 */
function onFilterChange(): void {
    void reloadFromFirstPage();
}

/** 自定义日期：两端都填了才查询 */
function onCustomDateChange(): void {
    if (filters.from && filters.to) void reloadFromFirstPage();
}

function onTextSearch(): void {
    void reloadFromFirstPage();
}

function refreshPage(): void {
    window.location.reload();
}

/** 明细行主文案：点击显示对象文案，浏览显示路径 */
function rowSummary(row: AnalyticsRecordItem): string {
    if (row.event_type === 'click') return row.target_text || row.target || '—';
    return row.path;
}
</script>

<template>
    <div class="an-dashboard">
        <div v-if="showHeader" class="an-head">
            <div>
                <h2 class="an-title">{{ title }}</h2>
                <p v-if="description" class="an-muted an-desc">{{ description }}</p>
            </div>
            <div class="an-chip-row">
                <span v-if="dataSource === 'remote'" class="an-chip">线上只读</span>
                <button type="button" class="an-btn an-btn--sm" :disabled="loading" @click="load">
                    {{ loading ? '刷新中…' : '刷新' }}
                </button>
            </div>
        </div>

        <!-- 筛选 -->
        <div class="an-card an-filters">
            <label v-if="showDataSource && remoteAvailable" class="an-field">
                <span>数据源</span>
                <select v-model="dataSource" class="an-select">
                    <option value="local">本地库</option>
                    <option value="remote">线上（只读）</option>
                </select>
            </label>
            <label class="an-field">
                <span>时间</span>
                <select v-model="filters.range" class="an-select" @change="onFilterChange">
                    <option v-for="option in RANGE_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
                </select>
            </label>
            <label v-if="filters.range === 'custom'" class="an-field">
                <span>起始</span>
                <input v-model="filters.from" type="date" class="an-input" @change="onCustomDateChange" />
            </label>
            <label v-if="filters.range === 'custom'" class="an-field">
                <span>结束</span>
                <input v-model="filters.to" type="date" class="an-input" @change="onCustomDateChange" />
            </label>
            <label class="an-field">
                <span>站点</span>
                <select v-model="filters.site" class="an-select" @change="onFilterChange">
                    <option v-for="option in siteFilterOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
                </select>
            </label>
            <label class="an-field">
                <span>国家 / 地区</span>
                <select v-model="filters.country" class="an-select" @change="onFilterChange">
                    <option :value="ALL_FILTER">全部</option>
                    <option v-for="item in locations.countries" :key="item" :value="item">{{ item }}</option>
                </select>
            </label>
            <label class="an-field">
                <span>省 / 州</span>
                <select v-model="filters.region" class="an-select" @change="onFilterChange">
                    <option :value="ALL_FILTER">全部</option>
                    <option v-for="item in locations.regions" :key="item" :value="item">{{ item }}</option>
                </select>
            </label>
            <label class="an-field">
                <span>城市</span>
                <select v-model="filters.city" class="an-select" @change="onFilterChange">
                    <option :value="ALL_FILTER">全部</option>
                    <option v-for="item in locations.cities" :key="item" :value="item">{{ item }}</option>
                </select>
            </label>
            <label class="an-field">
                <span>事件</span>
                <select v-model="filters.event" class="an-select" @change="onFilterChange">
                    <option v-for="option in EVENT_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
                </select>
            </label>
            <label class="an-field">
                <span>设备</span>
                <select v-model="filters.device" class="an-select" @change="onFilterChange">
                    <option v-for="option in DEVICE_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
                </select>
            </label>
            <label class="an-field an-field--text">
                <span>路径包含</span>
                <input v-model="filters.path" class="an-input" type="text" placeholder="如 /works" @keyup.enter="onTextSearch" />
            </label>
            <label class="an-field an-field--text">
                <span>对象包含</span>
                <input v-model="filters.target" class="an-input" type="text" placeholder="如 button:开始" @keyup.enter="onTextSearch" />
            </label>
            <div class="an-field an-field--actions">
                <span>&nbsp;</span>
                <button type="button" class="an-btn an-btn--primary an-btn--sm" :disabled="loading" @click="onTextSearch">查询</button>
            </div>
        </div>

        <!-- 失败态 -->
        <div v-if="error" class="an-empty an-state">
            <p>{{ error }}</p>
            <div class="an-chip-row" style="justify-content: center">
                <button type="button" class="an-btn an-btn--primary" @click="load">重新加载</button>
                <button type="button" class="an-btn" @click="refreshPage">刷新页面</button>
            </div>
        </div>

        <template v-else>
            <!-- 加载中（仅首次） -->
            <div v-if="loading && !summary" class="an-empty">加载中…</div>

            <template v-else-if="summary">
                <!-- 卡片 -->
                <div class="an-stat-grid">
                    <div v-for="card in cardList" :key="card.label" class="an-stat-card">
                        <div class="an-stat-num">{{ card.num }}</div>
                        <div class="an-stat-label">{{ card.label }}</div>
                        <div class="an-stat-sub">近 7 天 {{ card.week }} · 近 30 天 {{ card.month }}</div>
                    </div>
                </div>

                <!-- 趋势 -->
                <div class="an-card an-block">
                    <div class="an-block-head">
                        <strong>访问趋势</strong>
                        <span class="an-muted">{{ rangeText }}（UTC+8）</span>
                    </div>
                    <AnalyticsTrend :series="summary.series" />
                </div>

                <div v-if="isEmpty" class="an-empty">该筛选条件下暂无数据。可以换个时间范围或清空筛选再看。</div>

                <!-- Top 六组 -->
                <div class="an-top-grid">
                    <div v-for="group in topGroups" :key="group.title" class="an-card an-block">
                        <div class="an-block-head">
                            <strong>{{ group.title }}</strong>
                            <span class="an-muted">Top 10</span>
                        </div>
                        <ol v-if="group.items.length" class="an-top-list">
                            <li v-for="item in group.items" :key="`${group.title}-${item.value}`">
                                <span class="an-top-name" :title="item.value">{{ group.labelMap?.[item.value] ?? item.value }}</span>
                                <span class="an-top-count">{{ item.count }}</span>
                            </li>
                        </ol>
                        <p v-else class="an-muted">暂无</p>
                    </div>
                </div>

                <!-- 明细 -->
                <div class="an-card an-block">
                    <div class="an-block-head">
                        <strong>访问明细</strong>
                        <span class="an-muted">共 {{ records?.meta.total ?? 0 }} 条</span>
                    </div>
                    <div v-if="records && records.data.length" class="an-table-wrap">
                        <table class="an-table">
                            <thead>
                                <tr>
                                    <th>时间（UTC+8）</th>
                                    <th>事件</th>
                                    <th>站点</th>
                                    <th>页面 / 对象</th>
                                    <th>地区</th>
                                    <th>IP 掩码</th>
                                    <th>设备</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="row in records.data" :key="row.id">
                                    <td data-label="时间" class="an-nowrap">{{ formatTimestamp(row.created_at) }}</td>
                                    <td data-label="事件">
                                        <span class="an-badge" :class="{ 'an-badge--on': row.event_type === 'view' }">
                                            {{ EVENT_LABELS[row.event_type] ?? row.event_type }}
                                        </span>
                                    </td>
                                    <td data-label="站点">{{ siteLabel(row.site, siteFilterOptions) }}</td>
                                    <td data-label="页面 / 对象">
                                        <div class="an-path">{{ rowSummary(row) }}</div>
                                        <div v-if="row.event_type === 'click' && row.target" class="an-muted an-sub">
                                            {{ row.path }} · {{ row.target }}
                                        </div>
                                        <div v-else-if="row.referrer" class="an-muted an-sub">来源 {{ row.referrer }}</div>
                                    </td>
                                    <td data-label="地区">{{ formatLocation([row.country, row.region, row.city]) }}</td>
                                    <td data-label="IP 掩码" class="an-nowrap an-muted">{{ row.ip_masked || '—' }}</td>
                                    <td data-label="设备">
                                        {{ DEVICE_LABELS[row.device] ?? row.device }} / {{ BROWSER_LABELS[row.browser] ?? row.browser }}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <p v-else class="an-muted an-none">暂无明细。</p>

                    <div class="an-pager">
                        <button type="button" class="an-btn an-btn--sm" :disabled="page <= 1 || loading" @click="goPage(page - 1)">上一页</button>
                        <span class="an-muted">第 {{ page }} / {{ totalPages }} 页</span>
                        <button type="button" class="an-btn an-btn--sm" :disabled="page >= totalPages || loading" @click="goPage(page + 1)">下一页</button>
                    </div>
                </div>
            </template>
        </template>
    </div>
</template>

<style scoped>
.an-dashboard {
    --an-bg: transparent;
    --an-card-bg: var(--an-bg, #ffffff);
    --an-border: #e2e8f0;
    --an-text: #0f172a;
    --an-muted: #64748b;
    --an-accent: #2563eb;
    --an-danger: #dc2626;
    --an-radius: 10px;
    color: var(--an-text);
    font-size: 0.92rem;
    line-height: 1.5;
}
.an-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.8rem;
    margin-bottom: 0.9rem;
}
.an-title {
    margin: 0;
    font-size: 1.2rem;
    font-weight: 650;
}
.an-desc {
    margin: 0.25rem 0 0;
    max-width: 50rem;
}
.an-chip-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
}
.an-chip {
    display: inline-block;
    padding: 0.15rem 0.5rem;
    border-radius: 999px;
    border: 1px solid var(--an-border);
    color: var(--an-muted);
    font-size: 0.78rem;
}
.an-card {
    background: var(--an-card-bg);
    border: 1px solid var(--an-border);
    border-radius: var(--an-radius);
}
.an-filters {
    display: flex;
    flex-wrap: wrap;
    gap: 0.7rem 0.9rem;
    padding: 0.9rem 1rem;
    margin-bottom: 1rem;
}
.an-field {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    min-width: 8.5rem;
    flex: 0 0 auto;
    font-size: 0.78rem;
    color: var(--an-muted);
    margin: 0;
}
.an-field--text {
    flex: 1 1 12rem;
}
.an-field--text .an-input {
    width: 100%;
    min-width: 0;
}
.an-field--actions {
    justify-content: flex-end;
}
.an-select,
.an-input {
    min-width: 8.5rem;
    padding: 0.38rem 0.5rem;
    border: 1px solid var(--an-border);
    border-radius: 6px;
    background: var(--an-card-bg);
    color: inherit;
    font: inherit;
    font-size: 0.86rem;
}
.an-btn {
    padding: 0.42rem 0.8rem;
    border: 1px solid var(--an-border);
    border-radius: 6px;
    background: var(--an-card-bg);
    color: inherit;
    font: inherit;
    font-size: 0.86rem;
    cursor: pointer;
}
.an-btn--sm {
    padding: 0.28rem 0.6rem;
    font-size: 0.8rem;
}
.an-btn--primary {
    background: var(--an-accent);
    border-color: var(--an-accent);
    color: #fff;
}
.an-btn:disabled {
    opacity: 0.55;
    cursor: default;
}
.an-empty {
    padding: 1.4rem 1rem;
    text-align: center;
    color: var(--an-muted);
    border: 1px dashed var(--an-border);
    border-radius: var(--an-radius);
    margin-bottom: 1rem;
}
.an-state {
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
}
.an-state p {
    margin: 0;
    color: var(--an-danger);
}
.an-stat-grid {
    display: grid;
    gap: 1rem;
    grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
    margin-bottom: 1rem;
}
.an-stat-card {
    background: var(--an-card-bg);
    border: 1px solid var(--an-border);
    border-radius: var(--an-radius);
    padding: 0.9rem 1.05rem;
}
.an-stat-num {
    font-size: 1.7rem;
    font-weight: 650;
    line-height: 1.2;
}
.an-stat-label {
    color: var(--an-muted);
    font-size: 0.82rem;
    margin-top: 0.2rem;
}
.an-stat-sub {
    color: var(--an-muted);
    font-size: 0.76rem;
    margin-top: 0.35rem;
}
.an-block {
    padding: 0.9rem 1.1rem;
    margin-bottom: 1rem;
}
.an-block-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.8rem;
    margin-bottom: 0.6rem;
}
.an-muted {
    color: var(--an-muted);
    font-size: 0.82rem;
}
.an-top-grid {
    display: grid;
    gap: 1rem;
    grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
    margin-bottom: 1rem;
}
.an-top-grid .an-block {
    margin-bottom: 0;
}
.an-top-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
}
.an-top-list li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6rem;
    font-size: 0.88rem;
}
.an-top-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.an-top-count {
    color: var(--an-muted);
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 0.82rem;
}
.an-table-wrap {
    overflow-x: auto;
}
.an-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.84rem;
}
.an-table th,
.an-table td {
    padding: 0.5rem 0.55rem;
    border-bottom: 1px solid var(--an-border);
    text-align: left;
    vertical-align: top;
}
.an-table th {
    color: var(--an-muted);
    font-weight: 500;
    white-space: nowrap;
}
.an-badge {
    display: inline-block;
    padding: 0.05rem 0.45rem;
    border-radius: 4px;
    border: 1px solid var(--an-border);
    font-size: 0.76rem;
    white-space: nowrap;
}
.an-badge--on {
    border-color: var(--an-accent);
    color: var(--an-accent);
}
.an-path {
    word-break: break-all;
}
.an-sub {
    margin-top: 0.15rem;
    word-break: break-all;
}
.an-nowrap {
    white-space: nowrap;
}
.an-none {
    padding: 0.6rem 0;
    margin: 0;
}
.an-pager {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.6rem;
    padding-top: 0.7rem;
}
</style>

