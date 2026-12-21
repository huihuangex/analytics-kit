<script setup lang="ts">
/**
 * 访问趋势图：纯 SVG 分组柱（浏览 / 点击 / 访客），不引图表库
 *
 * 设计：按日期分组，每组最多三根柱；Y 轴 4 等分网格线；日期标签按密度抽稀；
 * 窄屏横向滚动（图不压缩、不重叠）。数据缺口由服务端补齐（series 已连续）。
 * 颜色通过 CSS 变量覆盖：--an-trend-views / --an-trend-clicks / --an-trend-visitors
 */
import { computed } from 'vue';
import type { AnalyticsSeriesPoint } from '../types';

const props = withDefaults(
    defineProps<{
        series: AnalyticsSeriesPoint[];
        /** 绘图区高度（不含上下留白） */
        height?: number;
        /** 是否展示访客（UV）柱 */
        showVisitors?: boolean;
        ariaLabel?: string;
    }>(),
    { height: 150, showVisitors: true, ariaLabel: '访问趋势图' }
);

const TOP_PAD = 14;
const LEFT_PAD = 34;
const BOTTOM_PAD = 22;
const GROUP_W = 30;
const GROUP_GAP = 18;
const BAR_W = 8;
const plotHeight = computed(() => props.height);

const svgWidth = computed(() => Math.max(320, LEFT_PAD + props.series.length * (GROUP_W + GROUP_GAP) + 8));
const svgHeight = computed(() => plotHeight.value + TOP_PAD + BOTTOM_PAD);
const maxValue = computed(() => {
    let max = 1;
    for (const point of props.series) {
        max = Math.max(max, point.views, point.clicks, props.showVisitors ? point.visitors : 0);
    }
    return max;
});
/** 网格线对应的数值（4 等分，向上取整便于读数） */
const ticks = computed(() => {
    const step = Math.max(1, Math.ceil(maxValue.value / 4));
    return [0, 1, 2, 3, 4].map((i) => ({
        value: i * step,
        y: TOP_PAD + plotHeight.value - (i * plotHeight.value) / 4
    }));
});

function barHeight(value: number): number {
    return Math.round((value / maxValue.value) * (plotHeight.value - 4));
}

function groupX(index: number): number {
    return LEFT_PAD + index * (GROUP_W + GROUP_GAP);
}

/** 日期标签抽稀：最多约 10 个，避免重叠 */
const labelStep = computed(() => Math.max(1, Math.ceil(props.series.length / 10)));

function shortDate(date: string): string {
    return date.slice(5);
}
</script>

<template>
    <div class="an-trend">
        <div class="an-trend-legend">
            <span class="an-trend-dot an-trend-dot--views" />浏览
            <span class="an-trend-dot an-trend-dot--clicks" />点击
            <span v-if="showVisitors" class="an-trend-dot an-trend-dot--visitors" />访客
        </div>
        <div class="an-trend-scroll">
            <svg :width="svgWidth" :height="svgHeight" role="img" :aria-label="ariaLabel">
                <line
                    v-for="tick in ticks"
                    :key="`grid-${tick.value}`"
                    :x1="LEFT_PAD"
                    :x2="svgWidth - 4"
                    :y1="tick.y"
                    :y2="tick.y"
                    class="an-trend-grid"
                />
                <text
                    v-for="tick in ticks"
                    :key="`label-${tick.value}`"
                    :x="LEFT_PAD - 6"
                    :y="tick.y + 3"
                    class="an-trend-axis"
                    text-anchor="end"
                >{{ tick.value }}</text>

                <g v-for="(point, i) in series" :key="point.date">
                    <title>{{ point.date }}：浏览 {{ point.views }} / 点击 {{ point.clicks }} / 访客 {{ point.visitors }}</title>
                    <rect
                        :x="groupX(i)"
                        :y="TOP_PAD + plotHeight - barHeight(point.views)"
                        :width="BAR_W"
                        :height="barHeight(point.views)"
                        class="an-trend-bar an-trend-bar--views"
                        rx="2"
                    />
                    <rect
                        :x="groupX(i) + BAR_W + 3"
                        :y="TOP_PAD + plotHeight - barHeight(point.clicks)"
                        :width="BAR_W"
                        :height="barHeight(point.clicks)"
                        class="an-trend-bar an-trend-bar--clicks"
                        rx="2"
                    />
                    <rect
                        v-if="showVisitors"
                        :x="groupX(i) + (BAR_W + 3) * 2"
                        :y="TOP_PAD + plotHeight - barHeight(point.visitors)"
                        :width="BAR_W"
                        :height="barHeight(point.visitors)"
                        class="an-trend-bar an-trend-bar--visitors"
                        rx="2"
                    />
                    <text
                        v-if="i % labelStep === 0 || i === series.length - 1"
                        :x="groupX(i) + GROUP_W / 2 - 3"
                        :y="svgHeight - 6"
                        class="an-trend-axis"
                        text-anchor="middle"
                    >{{ shortDate(point.date) }}</text>
                </g>

                <line :x1="LEFT_PAD" :x2="svgWidth - 4" :y1="TOP_PAD + plotHeight" :y2="TOP_PAD + plotHeight" class="an-trend-baseline" />
            </svg>
        </div>
    </div>
</template>

<style scoped>
.an-trend {
    width: 100%;
}
.an-trend-legend {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    color: var(--an-muted, #64748b);
    font-size: 0.8rem;
    margin-bottom: 0.4rem;
}
.an-trend-dot {
    width: 0.55rem;
    height: 0.55rem;
    border-radius: 2px;
    display: inline-block;
    margin-left: 0.6rem;
}
.an-trend-legend .an-trend-dot:first-child {
    margin-left: 0;
}
.an-trend-dot--views {
    background: var(--an-trend-views, #2563eb);
}
.an-trend-dot--clicks {
    background: var(--an-trend-clicks, #16a34a);
}
.an-trend-dot--visitors {
    background: var(--an-trend-visitors, #f59e0b);
}
.an-trend-scroll {
    overflow-x: auto;
}
.an-trend-grid {
    stroke: var(--an-border, #e2e8f0);
    stroke-width: 1;
    stroke-dasharray: 3 4;
}
.an-trend-baseline {
    stroke: var(--an-border, #e2e8f0);
    stroke-width: 1;
}
.an-trend-axis {
    fill: var(--an-muted, #64748b);
    font-size: 9px;
}
.an-trend-bar--views {
    fill: var(--an-trend-views, #2563eb);
}
.an-trend-bar--clicks {
    fill: var(--an-trend-clicks, #16a34a);
}
.an-trend-bar--visitors {
    fill: var(--an-trend-visitors, #f59e0b);
}
</style>


