# analytics-kit

跨项目访问统计公共层：三站（ahagil / 黑火智能官网 / 星语科技站）数据分析功能的能力并集。

底层能力全部收敛在本仓库：纯逻辑与 SQL 存储适配（SQLite / PostgreSQL）、浏览器埋点内核、Vue 3 看板壳、React 看板壳。

## 使用方项目

当前共有三个站点接入本仓库（均锁定 `v0.1.1` 标签）：

| 项目 | 仓库 | 技术栈 | 依赖包 | 接入位置（主要） |
| --- | --- | --- | --- | --- |
| ahagil | `git@github.com:huihuangex/ahagil.git` | Nuxt 3 + Express + SQLite(better-sqlite3) | `@huihuangex/analytics-core`、`@huihuangex/analytics-vue` | 服务端：`backend/lib/analytics-utils.ts`、`backend/modules/analytics-store.ts`、`backend/routes/analytics.ts`、`backend/routes/admin.ts`、`backend/lib/geo.ts`、`backend/lib/rate-limit.ts`、`shared/analytics-site.ts`；前端：`frontend/plugins/analytics.client.ts`、`frontend/pages/admin/analytics.vue` |
| 黑火智能官网 | `git@github.com:huihuangex/blackfirenuxt.git` | Nuxt 3 + Express + SQLite(better-sqlite3) + Drizzle | `@huihuangex/analytics-core`、`@huihuangex/analytics-vue` | 服务端：`backend/db/analytics.ts`、`backend/routes/analytics.ts`、`backend/routes/admin/analytics.ts`、`backend/lib/geo.ts`、`backend/index.ts`；前端：`frontend/server/utils/analytics-site.ts`、`frontend/plugins/analytics.client.ts`、`frontend/pages/admin/analytics/index.vue` |
| 星语科技站 | `git@github.com:huihuangex/starwhisper.git` | Next.js(Payload CMS) + Drizzle + PostgreSQL（测试用 SQLite） | `@huihuangex/analytics-core`、`@huihuangex/analytics-react` | 服务端：`src/lib/analytics/{db,store,schema,range,filters,parseEvent,region,resolveSite}.ts`（薄适配，经 `db.ts` 的 `createAnalyticsSqlClient` 接 drizzle）；前端：`src/components/admin/analytics/AnalyticsDashboard.tsx`、`src/components/frontend/VisitTracker.tsx` |

> 新增接入项目时，请在此表补充一行（项目名、仓库、依赖包、接入位置），并保持依赖声明为 GitHub tag + 子目录路径。

## 包结构

```text
packages/
  core/    # @huihuangex/analytics-core   纯 TS、零框架依赖
           #   .            服务端安全：采集校验 / 时间口径 / UA·IP·站点派生 / 筛选解析 / 限流 / SQL 存储适配(建表/写入/概览/明细/清理)
           #   ./client     浏览器埋点内核（无 node 内置依赖）
           #   ./geo        ip2region 离线地区解析（可选依赖 ip2region-ts）
  vue/     # @huihuangex/analytics-vue    Vue 3 / Nuxt：埋点安装、useAnalyticsQuery、AnalyticsTrend、AnalyticsDashboard
  react/   # @huihuangex/analytics-react  React / Next：VisitTracker、useAnalyticsDashboard、TrendBars / TopList / RecordsTable / AnalyticsDashboard
```

设计约定见 `docs/architecture.md`。

## 功能覆盖（三站并集）

| 能力 | core | vue | react |
| --- | --- | --- | --- |
| view / click 采集、批量上限、白名单校验、截断 | ✅ | — | — |
| 事件类型兼容 `event` / `event_type`，`target_text` / `targetText` | ✅ | — | — |
| 严格整批拒绝 / 过滤非法条目、超限拒绝 / 截断（开关） | ✅ | — | — |
| UTC+8 分日、today/7d/30d/custom、严格/宽松区间、日期补齐 | ✅ | — | — |
| UA 归类（含微信、脚本/无头、空 UA→unknown） | ✅ | — | — |
| IP 归一化、IPv4 /24 / IPv6 /48 掩码、内网判断、地区文本/边缘头/国家码 | ✅ | — | — |
| 访客 HMAC（visitor / IP+UA 兜底，盐与命名空间可配） | ✅ | — | — |
| Host→站点标识（域名规则表配置化，forcedSite 覆盖） | ✅ | — | — |
| 采集请求头工具（Host / XFF / Vercel 边缘地区头） | ✅ | — | — |
| 管理端筛选解析、查询串构造、站点/设备/浏览器枚举与文案 | ✅ | ✅ | ✅ |
| 固定窗口限流（访客 60/分、IP 600/分、双桶原子判定） | ✅ | — | — |
| SQL 存储（DDL / 写入 / 概览卡片+趋势+Top6+候选 / 明细分页与文本筛选 / 保留期清理），SQLite 与 PostgreSQL 双 dialect | ✅ | — | — |
| 地区解析（ip2region 懒加载、失败降级、边缘头兜底、掩码 IP） | ✅ (./geo) | — | — |
| 浏览器埋点（localStorage visitor、1.5s 点击去重、对象解析优先级、禁用/忽略、beacon→fetch、路径排除） | ✅ (./client) | ✅ | ✅ |
| 数据源 local / remote（只读代理）切换 + 远程可用性探测 | — | ✅ | ✅ |
| 回包归一化（兼容 `{ok,data}`、`{items,total}`、`{data,meta}`、`name`/`value`） | — | ✅ | ✅ |
| 看板：筛选栏 / 三卡片 / 趋势图 / Top6 / 明细表 / 分页 / 三态 / 刷新 | — | ✅ | ✅ |

## 命令

```powershell
pnpm install
pnpm test
pnpm typecheck
pnpm build
```

## 消费方式

业务项目通过 GitHub tag / commit 依赖本仓库，不使用本机绝对路径：

```json
"@huihuangex/analytics-core": "github:huihuangex/analytics-kit#v0.1.1&path:/packages/core",
"@huihuangex/analytics-vue": "github:huihuangex/analytics-kit#v0.1.1&path:/packages/vue",
"@huihuangex/analytics-react": "github:huihuangex/analytics-kit#v0.1.1&path:/packages/react"
```

- `vue` / `react` 包构建时已内含 core 运行时逻辑，业务项目只需安装对应框架包（宿主提供 Vue / React）。
- `react` 包需引入一次样式：`import '@huihuangex/analytics-react/style.css'`（Vue 包组件样式随 SFC 抽取为 `@huihuangex/analytics-vue/style.css`，需引入一次）。
- `packages/*/dist` 产物随仓库提交，供 Git 子目录依赖直接解析；改源码后先 `pnpm build` 再提交，三个包版本号统一升级并打 tag。

### 接入示例（Nuxt，以 ahagil 为例）

```ts
// plugins/analytics.client.ts
import { installAnalyticsTracker } from '@huihuangex/analytics-vue'

export default defineNuxtPlugin((nuxtApp) => {
  installAnalyticsTracker(nuxtApp, {
    endpoint: '/v/note',
    visitorKey: 'gil-analytics-visitor'
  })
})
```

```ts
// composables 或页面里
import { AnalyticsDashboard, createAnalyticsApi } from '@huihuangex/analytics-vue'

const api = createAnalyticsApi({
  localPrefix: '/api/admin/analytics',
  remotePrefix: '/api/admin/sync/analytics',
  probePath: '/api/admin/sync/status'
})
```

```vue
<AnalyticsDashboard :api="api" @unauthorized="navigateTo('/admin/login')" />
```

### 接入示例（React / Next，以星语科技站为例）

```tsx
'use client'
import { usePathname } from 'next/navigation'
import { VisitTracker } from '@huihuangex/analytics-react'
import '@huihuangex/analytics-react/style.css'

export function AnalyticsProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  return (
    <>
      <VisitTracker endpoint="/api/stat/collect" pathname={pathname} visitorKey="xy_visitor" />
      {children}
    </>
  )
}
```

```tsx
'use client'
import { AnalyticsDashboard, createAnalyticsApi } from '@huihuangex/analytics-react'

const api = createAnalyticsApi({
  localPrefix: '/api/admin/stat',
  remotePrefix: '/api/admin/sync/stat',
  probePath: '/api/admin/sync/status'
})

export function AnalyticsPage() {
  return <AnalyticsDashboard api={api} onUnauthorized={() => { location.href = '/admin/login' }} />
}
```

### 服务端接入（Express / Next Route Handler 通用）

```ts
import {
  parseCollectBody,
  resolveAnalyticsRange,
  parseSummaryFilters,
  parseRecordsFilters,
  createAnalyticsStore,
  createSiteResolver,
  createVisitorHasher,
  createAnalyticsLimiters,
  createGeoResolver
} from '@huihuangex/analytics-core'

const store = createAnalyticsStore({ dialect: 'sqlite', client: sqlClient /* 自行适配驱动 */ })
await store.ensureSchema()
const summary = await store.querySummary(parseSummaryFilters(new URL(req.url).searchParams))
```
