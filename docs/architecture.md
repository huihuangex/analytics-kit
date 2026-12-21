# analytics-kit 架构约定

## 目标

- 三个网站（ahagil / 黑火智能官网 / 星语科技站）的访问统计只保留一套公共实现，能力取三站并集。
- 跨项目共用底层逻辑与看板壳；站点差异（域名表、密钥、API 前缀、鉴权、写入驱动、样式主题）通过配置和适配器接入。
- 与统计无关的业务（同步中心、内容管理、登录鉴权）不并入本仓库。

## 分层

```text
业务页面 / 后台页面
  ↓
@huihuangex/analytics-vue | @huihuangex/analytics-react（看板壳、埋点挂载、查询状态）
  ↓
@huihuangex/analytics-core（纯逻辑 / 存储适配 / 请求头工具）
  ↓
站点后端适配层（Express / Next Route Handler / Payload endpoint + 数据库驱动封装）
```

## 边界

- `core` 只放与 DOM、框架、具体数据库驱动无关的纯函数/类型，以及一个只依赖 `AnalyticsSqlClient` 接口的方言无关 SQL 存储层。
- `core/client` 是浏览器埋点内核，禁止引入任何 `node:*` 模块；`core/geo` 是唯一允许触碰可选依赖 `ip2region-ts` 的子路径。
- `vue` / `react` 只做框架适配与 UI 壳：埋点挂载、查询状态、看板组件、回包归一化；不包含站点域名、密钥、接口绝对地址。
- 禁止在公共包内写项目判断（例如 `if (site === 'ahagil')`）；站点专属需求做成配置项或留在项目适配层。
- `vue` / `react` 产物自包含（core 运行时打进各自 dist），公共声明不依赖 `@huihuangex/analytics-core`，业务项目只装框架包即可使用。

## 口径统一（三站差异的处理）

抽包前记录的 8 处口径漂移在公共层统一为以下规则，并以开关保留历史行为：

| 分歧 | 公共层统一规则 | 兼容开关 |
| --- | --- | --- |
| 卡片是否受站点/地区筛选影响 | 默认跟随筛选（黑火 / 星语 / ahagil 三站现已统一） | `createAnalyticsStore({ scopeCards: false })` 可配置为全局卡片（当前无站点使用） |
| 非法 custom 区间 | 默认宽松：回落近 7 天，`from>to` 自动交换，超长截到 366 天 | `resolveAnalyticsRange(..., { strict: true })` 抛 `RangeError`（黑火转 400） |
| 单批事件含非法条目 | 默认整批拒绝 400 | `parseCollectBody(body, { mode: 'filter' })` 丢弃非法条目 |
| 单批超 10 条 | 默认整批拒绝 400 | `parseCollectBody(body, { maxBatch: 'truncate' })` 截断 |
| Top 项字段名 / 明细回包 | `value` / `count`，明细统一 `{ data, meta }` | 前端 `normalizeSummaryPayload` / `normalizeRecordsPayload` 兼容 `name` 与 `{items,total}` |
| 设备 / 浏览器枚举 | `unknown` + 宽 bot 正则 + `wechat` | 由 `classifyUa` 统一输出 |
| 文本搜索 | 统一 `LOWER(...) LIKE ... ESCAPE '\'`，对象同时匹配 `target` 与 `target_text`，通配符转义 | — |
| 明细排序 | `created_at DESC, id DESC` | — |

## 数据模型

- 单表 `analytics_events`：`id, event_type, created_at, day, site, country, region, city, ip_masked, path, target, target_text, referrer, visitor, device, browser, ua`。
- `day` 是写入时按 UTC+8 计算的日期键，概览趋势直接按 `day` 分组，SQLite 与 PostgreSQL 行为一致，不依赖 `date(...,'+8 hours')` 或 `AT TIME ZONE`。
- `created_at` 存 UTC ISO 文本，范围过滤用字符串比较（字典序等价时间序）。
- 原始 IP 永不落库，只有 `/24`（IPv4）或 `/48`（IPv6）掩码与地区入库；`visitor` 是 HMAC-SHA256 前 32 位 hex。
- 保留期默认 180 天（`ANALYTICS_RETENTION_DAYS`），`purge()` 幂等。

## 版本与发布

- 三个包版本号保持同步（当前 `0.1.1`），每次发布打 `vX.Y.Z` tag。
- `dist` 随仓库提交（见 `.gitignore` 的 `!packages/*/dist/` 例外），Git 子目录依赖直接解析，无需在消费端二次构建。
- 改源码后本地执行 `pnpm build && pnpm test`，再提交并打 tag。
