import { Fragment as e, computed as t, createCommentVNode as n, createElementBlock as r, createElementVNode as i, createTextVNode as a, createVNode as o, defineComponent as s, isRef as c, normalizeClass as l, onMounted as u, openBlock as d, reactive as f, ref as p, renderList as m, toDisplayString as h, unref as g, vModelSelect as _, vModelText as v, watch as y, withDirectives as b, withKeys as x } from "vue";
// src/components/AnalyticsTrend.vue?vue&type=script&setup=true&lang.ts
var S = { class: "an-trend" }, C = { class: "an-trend-legend" }, w = {
	key: 0,
	class: "an-trend-dot an-trend-dot--visitors"
}, T = { class: "an-trend-scroll" }, E = [
	"width",
	"height",
	"aria-label"
], D = [
	"x2",
	"y1",
	"y2"
], O = ["x", "y"], k = [
	"x",
	"y",
	"height"
], A = [
	"x",
	"y",
	"height"
], j = [
	"x",
	"y",
	"height"
], M = ["x", "y"], N = [
	"x2",
	"y1",
	"y2"
], P = 14, F = 34, I = 22, ee = 30, L = 8, R = /*@__PURE__*/ s({
	__name: "AnalyticsTrend",
	props: {
		series: {},
		height: { default: 150 },
		showVisitors: {
			type: Boolean,
			default: !0
		},
		ariaLabel: { default: "访问趋势图" }
	},
	setup(o) {
		let s = o, c = t(() => s.height), l = t(() => Math.max(320, F + s.series.length * 48 + 8)), u = t(() => c.value + P + I), f = t(() => {
			let e = 1;
			for (let t of s.series) e = Math.max(e, t.views, t.clicks, s.showVisitors ? t.visitors : 0);
			return e;
		}), p = t(() => {
			let e = Math.max(1, Math.ceil(f.value / 4));
			return [
				0,
				1,
				2,
				3,
				4
			].map((t) => ({
				value: t * e,
				y: P + c.value - t * c.value / 4
			}));
		});
		function g(e) {
			return Math.round(e / f.value * (c.value - 4));
		}
		function _(e) {
			return F + e * 48;
		}
		let v = t(() => Math.max(1, Math.ceil(s.series.length / 10)));
		return (t, s) => (d(), r("div", S, [i("div", C, [
			s[0] ||= i("span", { class: "an-trend-dot an-trend-dot--views" }, null, -1),
			s[1] ||= a("浏览 ", -1),
			s[2] ||= i("span", { class: "an-trend-dot an-trend-dot--clicks" }, null, -1),
			s[3] ||= a("点击 ", -1),
			o.showVisitors ? (d(), r("span", w)) : n("", !0),
			s[4] ||= a("访客 ", -1)
		]), i("div", T, [(d(), r("svg", {
			width: l.value,
			height: u.value,
			role: "img",
			"aria-label": o.ariaLabel
		}, [
			(d(!0), r(e, null, m(p.value, (e) => (d(), r("line", {
				key: `grid-${e.value}`,
				x1: F,
				x2: l.value - 4,
				y1: e.y,
				y2: e.y,
				class: "an-trend-grid"
			}, null, 8, D))), 128)),
			(d(!0), r(e, null, m(p.value, (e) => (d(), r("text", {
				key: `label-${e.value}`,
				x: 28,
				y: e.y + 3,
				class: "an-trend-axis",
				"text-anchor": "end"
			}, h(e.value), 9, O))), 128)),
			(d(!0), r(e, null, m(o.series, (e, t) => (d(), r("g", { key: e.date }, [
				i("title", null, h(e.date) + "：浏览 " + h(e.views) + " / 点击 " + h(e.clicks) + " / 访客 " + h(e.visitors), 1),
				i("rect", {
					x: _(t),
					y: P + c.value - g(e.views),
					width: L,
					height: g(e.views),
					class: "an-trend-bar an-trend-bar--views",
					rx: "2"
				}, null, 8, k),
				i("rect", {
					x: _(t) + L + 3,
					y: P + c.value - g(e.clicks),
					width: L,
					height: g(e.clicks),
					class: "an-trend-bar an-trend-bar--clicks",
					rx: "2"
				}, null, 8, A),
				o.showVisitors ? (d(), r("rect", {
					key: 0,
					x: _(t) + 22,
					y: P + c.value - g(e.visitors),
					width: L,
					height: g(e.visitors),
					class: "an-trend-bar an-trend-bar--visitors",
					rx: "2"
				}, null, 8, j)) : n("", !0),
				t % v.value === 0 || t === o.series.length - 1 ? (d(), r("text", {
					key: 1,
					x: _(t) + ee / 2 - 3,
					y: u.value - 6,
					class: "an-trend-axis",
					"text-anchor": "middle"
				}, h(e.date.slice(5)), 9, M)) : n("", !0)
			]))), 128)),
			i("line", {
				x1: F,
				x2: l.value - 4,
				y1: P + c.value,
				y2: P + c.value,
				class: "an-trend-baseline"
			}, null, 8, N)
		], 8, E))])]));
	}
}), z = (e, t) => {
	let n = e.__vccOpts || e;
	for (let [e, r] of t) n[e] = r;
	return n;
}, B = /*#__PURE__*/ z(R, [["__scopeId", "data-v-7c9556fe"]]), te = "all", V = [
	{
		value: "all",
		label: "全部站点"
	},
	{
		value: "ecs",
		label: "ECS 官网"
	},
	{
		value: "vercel-cn",
		label: "Vercel 国内"
	},
	{
		value: "vercel-global",
		label: "Vercel 国际"
	},
	{
		value: "local",
		label: "本地开发"
	},
	{
		value: "unknown",
		label: "未标记"
	}
], ne = [
	{
		value: "all",
		label: "全部事件"
	},
	{
		value: "view",
		label: "浏览"
	},
	{
		value: "click",
		label: "点击"
	}
], re = [
	{
		value: "all",
		label: "全部设备"
	},
	{
		value: "desktop",
		label: "桌面"
	},
	{
		value: "mobile",
		label: "手机"
	},
	{
		value: "tablet",
		label: "平板"
	},
	{
		value: "bot",
		label: "爬虫"
	},
	{
		value: "unknown",
		label: "未知"
	}
], ie = [
	{
		value: "today",
		label: "今日"
	},
	{
		value: "7d",
		label: "近 7 天"
	},
	{
		value: "30d",
		label: "近 30 天"
	},
	{
		value: "custom",
		label: "自定义"
	}
], H = {
	bot: "机器人",
	desktop: "桌面",
	mobile: "手机",
	tablet: "平板",
	unknown: "未知"
}, U = {
	chrome: "Chrome",
	edge: "Edge",
	firefox: "Firefox",
	ie: "IE",
	opera: "Opera",
	other: "其他",
	safari: "Safari",
	unknown: "未知",
	wechat: "微信"
}, W = {
	view: "浏览",
	click: "点击"
};
function G() {
	return {
		range: "7d",
		from: "",
		to: "",
		site: "all",
		country: "all",
		region: "all",
		city: "all",
		event: "all",
		device: "all",
		path: "",
		target: ""
	};
}
function K(e, t = V) {
	let n = t.find((t) => t.value === e && t.value !== "all");
	return n ? n.label : e;
}
function q(e) {
	let t = Date.parse(e);
	if (!Number.isFinite(t)) return e || "—";
	let n = new Date(t + 288e5), r = (e) => String(e).padStart(2, "0");
	return `${n.getUTCFullYear()}-${r(n.getUTCMonth() + 1)}-${r(n.getUTCDate())} ${r(n.getUTCHours())}:${r(n.getUTCMinutes())}`;
}
function J(e) {
	return e.filter((e) => !!(e && e.trim())).join(" / ") || "—";
}
// src/api.ts
var Y = class extends Error {
	status = 401;
	constructor(e = "登录已过期，请重新登录。") {
		super(e), this.name = "AnalyticsUnauthorizedError";
	}
};
function X(e) {
	return e && typeof e == "object" && !Array.isArray(e) ? e : null;
}
function ae(e) {
	let t = X(e) ?? {}, n = X(t.ok === !0 && t.data || t.data && X(t.data) ? t.data : t);
	if (!n || !n.cards || !Array.isArray(n.series)) throw Error("概览数据格式无效");
	return {
		range: n.range ?? {
			from: "",
			to: ""
		},
		cards: n.cards,
		series: n.series,
		sites: Array.isArray(n.sites) ? n.sites : [],
		locations: {
			countries: n.locations?.countries ?? [],
			regions: n.locations?.regions ?? [],
			cities: n.locations?.cities ?? []
		},
		top: {
			pages: Z(n.top?.pages),
			targets: Z(n.top?.targets),
			referrers: Z(n.top?.referrers),
			devices: Z(n.top?.devices),
			browsers: Z(n.top?.browsers),
			regions: Z(n.top?.regions)
		}
	};
}
function Z(e) {
	return Array.isArray(e) ? e.map((e) => {
		let t = X(e) ?? {}, n = String(t.value ?? t.name ?? ""), r = Number(t.count ?? 0), i = t.visitors === void 0 ? void 0 : Number(t.visitors);
		return i === void 0 ? {
			value: n,
			count: r
		} : {
			value: n,
			count: r,
			visitors: i
		};
	}) : [];
}
function oe(e, t = 1, n = 20) {
	let r = X(e) ?? {}, i = X(r.data) ?? r, a = Array.isArray(i.data) ? i.data : Array.isArray(i.items) ? i.items : null;
	if (!a) throw Error("明细数据格式无效");
	let o = X(r.meta) ?? X(i.meta) ?? i, s = Number(o.total ?? a.length), c = Number(o.page ?? t), l = Number(o.pageSize ?? n);
	return {
		data: a,
		meta: {
			total: Number.isFinite(s) ? s : a.length,
			page: Number.isFinite(c) ? c : t,
			pageSize: Number.isFinite(l) ? l : n
		}
	};
}
function se(e = {}) {
	let t = (e.localPrefix ?? "/api/admin/analytics").replace(/\/+$/, ""), n = e.remotePrefix ? e.remotePrefix.replace(/\/+$/, "") : "", r = e.fetcher ?? ((e, t) => fetch(e, t));
	async function i(e) {
		let t = await r(e, {
			cache: "no-store",
			credentials: "same-origin"
		});
		if (t.status === 401) throw new Y();
		let n = await t.json().catch(() => null);
		if (!t.ok || n?.ok === !1) throw Error(String(n?.error ?? `请求失败（HTTP ${t.status}）`));
		return n;
	}
	function a(e) {
		return e === "remote" && n ? n : t;
	}
	let o = {
		async fetchSummary(e, t = "local") {
			return ae(await i(`${a(t)}/summary?${e.toString()}`));
		},
		async fetchRecords(e, t = "local") {
			let n = Number(e.get("page") ?? 1) || 1, r = Number(e.get("pageSize") ?? 20) || 20;
			return oe(await i(`${a(t)}/records?${e.toString()}`), n, r);
		}
	};
	return e.probeRemote ? o.probeRemote = e.probeRemote : n && e.probePath && (o.probeRemote = async () => {
		try {
			let t = await i(e.probePath), n = X(t.data) ?? t, r = X(n.remoteHealth);
			return !(!n.canInitiate || r !== null && r?.ok !== !0);
		} catch {
			return !1;
		}
	}), o;
}
// src/useAnalyticsQuery.ts
function Q(e, t, n) {
	let r = new URLSearchParams({ range: e.range });
	e.range === "custom" && (e.from && r.set("from", e.from), e.to && r.set("to", e.to));
	for (let t of [
		"site",
		"country",
		"region",
		"city",
		"event",
		"device"
	]) {
		let n = e[t];
		n && n !== "all" && r.set(t, n);
	}
	return e.path.trim() && r.set("path", e.path.trim()), e.target.trim() && r.set("target", e.target.trim()), t && r.set("page", String(t)), n && r.set("pageSize", String(n)), r;
}
function ce(e) {
	if (e instanceof Y) return "登录已过期，请重新登录后再试";
	let t = e instanceof Error ? e.message : String(e ?? "加载失败");
	return /Failed to fetch|NetworkError|Load failed|fetch failed/i.test(t) ? `${t}（无法连接服务，可能服务正在重启或端口不通，请刷新页面后重试）` : t || "加载失败";
}
function le(e) {
	let n = f({
		...G(),
		...e.initialFilters
	}), r = p(1), i = p(e.pageSize ?? 20), a = p(null), o = p(null), s = p(!0), c = p(""), l = p("local"), d = p(!1), m = t(() => Math.max(1, Math.ceil((o.value?.meta.total ?? 0) / (o.value?.meta.pageSize || i.value)))), h = t(() => (a.value?.series ?? []).reduce((e, t) => e + t.views + t.clicks, 0) === 0 && (o.value?.meta.total ?? 0) === 0);
	async function g() {
		s.value = !0, c.value = "";
		let t = Q(n), u = Q(n, r.value, i.value);
		try {
			let [n, s] = await Promise.all([e.api.fetchSummary(t, l.value), e.api.fetchRecords(u, l.value)]);
			a.value = n, o.value = s;
			let c = Math.max(1, Math.ceil(s.meta.total / (s.meta.pageSize || i.value)));
			r.value > c && (r.value = c, await g());
		} catch (t) {
			let n = ce(t);
			t instanceof Y ? e.onUnauthorized?.() : c.value = n, e.onError?.(n, t);
		} finally {
			s.value = !1;
		}
	}
	function _() {
		return r.value = 1, g();
	}
	async function v() {
		if (!e.api.probeRemote || e.remoteEnabled === !1) d.value = !1;
		else try {
			d.value = !!await e.api.probeRemote();
		} catch {
			d.value = !1;
		}
	}
	return y(l, () => {
		_();
	}), u(() => {
		v(), e.immediate !== !1 && g();
	}), {
		filters: n,
		page: r,
		pageSize: i,
		summary: a,
		records: o,
		loading: s,
		error: c,
		dataSource: l,
		remoteAvailable: d,
		totalPages: m,
		isEmpty: h,
		load: g,
		reloadFromFirstPage: _,
		goPage: function(e) {
			let t = Math.max(1, Math.ceil((o.value?.meta.total ?? 0) / i.value));
			return r.value = Math.min(t, Math.max(1, e)), g();
		},
		detectRemoteSource: v
	};
}
// src/components/AnalyticsDashboard.vue?vue&type=script&setup=true&lang.ts
var ue = { class: "an-dashboard" }, de = {
	key: 0,
	class: "an-head"
}, et = { class: "an-title" }, tt = {
	key: 0,
	class: "an-muted an-desc"
}, nt = { class: "an-chip-row" }, rt = {
	key: 0,
	class: "an-chip"
}, it = ["disabled"], at = { class: "an-card an-filters" }, ot = {
	key: 0,
	class: "an-field"
}, st = { class: "an-field" }, ct = ["value"], lt = {
	key: 1,
	class: "an-field"
}, ut = {
	key: 2,
	class: "an-field"
}, dt = { class: "an-field" }, en = ["value"], tn = { class: "an-field" }, nn = ["value"], rn = ["value"], an = { class: "an-field" }, on = ["value"], sn = ["value"], cn = { class: "an-field" }, ln = ["value"], un = ["value"], dn = { class: "an-field" }, er = ["value"], tr = { class: "an-field" }, nr = ["value"], rr = { class: "an-field an-field--text" }, ir = { class: "an-field an-field--text" }, ar = { class: "an-field an-field--actions" }, or = ["disabled"], sr = {
	key: 1,
	class: "an-empty an-state"
}, cr = {
	class: "an-chip-row",
	style: { "justify-content": "center" }
}, lr = {
	key: 0,
	class: "an-empty"
}, ur = { class: "an-stat-grid" }, dr = { class: "an-stat-num" }, ei = { class: "an-stat-label" }, ti = { class: "an-stat-sub" }, ni = { class: "an-card an-block" }, ri = { class: "an-block-head" }, ii = { class: "an-muted" }, ai = {
	key: 0,
	class: "an-empty"
}, oi = { class: "an-top-grid" }, si = { class: "an-block-head" }, ci = {
	key: 0,
	class: "an-top-list"
}, li = ["title"], ui = { class: "an-top-count" }, di = {
	key: 1,
	class: "an-muted"
}, ea = { class: "an-card an-block" }, ta = { class: "an-block-head" }, na = { class: "an-muted" }, ra = {
	key: 0,
	class: "an-table-wrap"
}, ia = { class: "an-table" }, aa = {
	"data-label": "时间",
	class: "an-nowrap"
}, oa = { "data-label": "事件" }, sa = { "data-label": "站点" }, ca = { "data-label": "页面 / 对象" }, la = { class: "an-path" }, ua = {
	key: 0,
	class: "an-muted an-sub"
}, da = {
	key: 1,
	class: "an-muted an-sub"
}, eo = { "data-label": "地区" }, to = {
	"data-label": "IP 掩码",
	class: "an-nowrap an-muted"
}, no = { "data-label": "设备" }, ro = {
	key: 1,
	class: "an-muted an-none"
}, io = { class: "an-pager" }, ao = ["disabled"], oo = { class: "an-muted" }, so = ["disabled"], co = /*#__PURE__*/ z(/* @__PURE__ */ s({
	__name: "AnalyticsDashboard",
	props: {
		api: {},
		title: { default: "访问统计" },
		description: { default: "统计前台访问与点击（后台自身不计入）；按北京时间分日，事件保留 180 天。" },
		pageSize: { default: 20 },
		showDataSource: {
			type: Boolean,
			default: !0
		},
		showHeader: {
			type: Boolean,
			default: !0
		},
		siteOptions: { default: () => V }
	},
	emits: ["unauthorized", "error"],
	setup(a, { emit: s }) {
		let u = a, f = s, { filters: p, page: y, records: S, summary: C, loading: w, error: T, dataSource: E, remoteAvailable: D, totalPages: O, isEmpty: k, load: A, reloadFromFirstPage: j, goPage: M } = le({
			api: u.api,
			pageSize: u.pageSize,
			onError: (e, t) => f("error", e, t),
			onUnauthorized: () => f("unauthorized")
		}), N = t(() => {
			let e = new Set(u.siteOptions.map((e) => e.value)), t = (C.value?.sites ?? []).filter((t) => !e.has(t)).map((e) => ({
				value: e,
				label: e
			}));
			return [...u.siteOptions, ...t];
		}), P = t(() => {
			let e = C.value?.cards;
			return e ? [
				{
					label: "浏览 PV（今日）",
					num: e.today.views,
					week: e.week.views,
					month: e.month.views
				},
				{
					label: "点击（今日）",
					num: e.today.clicks,
					week: e.week.clicks,
					month: e.month.clicks
				},
				{
					label: "访客 UV（今日）",
					num: e.today.visitors,
					week: e.week.visitors,
					month: e.month.visitors
				}
			] : [];
		}), F = t(() => {
			let e = C.value?.top;
			return e ? [
				{
					title: "热门页面",
					items: e.pages,
					labelMap: void 0
				},
				{
					title: "点击对象",
					items: e.targets,
					labelMap: void 0
				},
				{
					title: "来源页",
					items: e.referrers,
					labelMap: void 0
				},
				{
					title: "设备",
					items: e.devices,
					labelMap: H
				},
				{
					title: "浏览器",
					items: e.browsers,
					labelMap: U
				},
				{
					title: "地区（省）",
					items: e.regions,
					labelMap: void 0
				}
			] : [];
		}), I = t(() => C.value?.locations ?? {
			countries: [],
			regions: [],
			cities: []
		}), ee = t(() => {
			let e = C.value?.series[0]?.date, t = C.value?.series[C.value.series.length - 1]?.date;
			return e && t ? `${e} ~ ${t}` : "";
		});
		function L() {
			j();
		}
		function R() {
			p.from && p.to && j();
		}
		function z() {
			j();
		}
		function te() {
			window.location.reload();
		}
		return (t, s) => (d(), r("div", ue, [
			a.showHeader ? (d(), r("div", de, [i("div", null, [i("h2", et, h(a.title), 1), a.description ? (d(), r("p", tt, h(a.description), 1)) : n("", !0)]), i("div", nt, [g(E) === "remote" ? (d(), r("span", rt, "线上只读")) : n("", !0), i("button", {
				type: "button",
				class: "an-btn an-btn--sm",
				disabled: g(w),
				onClick: s[0] ||= (...e) => g(A) && g(A)(...e)
			}, h(g(w) ? "刷新中…" : "刷新"), 9, it)])])) : n("", !0),
			i("div", at, [
				a.showDataSource && g(D) ? (d(), r("label", ot, [s[17] ||= i("span", null, "数据源", -1), b(i("select", {
					"onUpdate:modelValue": s[1] ||= (e) => c(E) ? E.value = e : null,
					class: "an-select"
				}, [...s[16] ||= [i("option", { value: "local" }, "本地库", -1), i("option", { value: "remote" }, "线上（只读）", -1)]], 512), [[_, g(E)]])])) : n("", !0),
				i("label", st, [s[18] ||= i("span", null, "时间", -1), b(i("select", {
					"onUpdate:modelValue": s[2] ||= (e) => g(p).range = e,
					class: "an-select",
					onChange: L
				}, [(d(!0), r(e, null, m(g(ie), (e) => (d(), r("option", {
					key: e.value,
					value: e.value
				}, h(e.label), 9, ct))), 128))], 544), [[_, g(p).range]])]),
				g(p).range === "custom" ? (d(), r("label", lt, [s[19] ||= i("span", null, "起始", -1), b(i("input", {
					"onUpdate:modelValue": s[3] ||= (e) => g(p).from = e,
					type: "date",
					class: "an-input",
					onChange: R
				}, null, 544), [[v, g(p).from]])])) : n("", !0),
				g(p).range === "custom" ? (d(), r("label", ut, [s[20] ||= i("span", null, "结束", -1), b(i("input", {
					"onUpdate:modelValue": s[4] ||= (e) => g(p).to = e,
					type: "date",
					class: "an-input",
					onChange: R
				}, null, 544), [[v, g(p).to]])])) : n("", !0),
				i("label", dt, [s[21] ||= i("span", null, "站点", -1), b(i("select", {
					"onUpdate:modelValue": s[5] ||= (e) => g(p).site = e,
					class: "an-select",
					onChange: L
				}, [(d(!0), r(e, null, m(N.value, (e) => (d(), r("option", {
					key: e.value,
					value: e.value
				}, h(e.label), 9, en))), 128))], 544), [[_, g(p).site]])]),
				i("label", tn, [s[22] ||= i("span", null, "国家 / 地区", -1), b(i("select", {
					"onUpdate:modelValue": s[6] ||= (e) => g(p).country = e,
					class: "an-select",
					onChange: L
				}, [i("option", { value: g("all") }, "全部", 8, nn), (d(!0), r(e, null, m(I.value.countries, (e) => (d(), r("option", {
					key: e,
					value: e
				}, h(e), 9, rn))), 128))], 544), [[_, g(p).country]])]),
				i("label", an, [s[23] ||= i("span", null, "省 / 州", -1), b(i("select", {
					"onUpdate:modelValue": s[7] ||= (e) => g(p).region = e,
					class: "an-select",
					onChange: L
				}, [i("option", { value: g("all") }, "全部", 8, on), (d(!0), r(e, null, m(I.value.regions, (e) => (d(), r("option", {
					key: e,
					value: e
				}, h(e), 9, sn))), 128))], 544), [[_, g(p).region]])]),
				i("label", cn, [s[24] ||= i("span", null, "城市", -1), b(i("select", {
					"onUpdate:modelValue": s[8] ||= (e) => g(p).city = e,
					class: "an-select",
					onChange: L
				}, [i("option", { value: g("all") }, "全部", 8, ln), (d(!0), r(e, null, m(I.value.cities, (e) => (d(), r("option", {
					key: e,
					value: e
				}, h(e), 9, un))), 128))], 544), [[_, g(p).city]])]),
				i("label", dn, [s[25] ||= i("span", null, "事件", -1), b(i("select", {
					"onUpdate:modelValue": s[9] ||= (e) => g(p).event = e,
					class: "an-select",
					onChange: L
				}, [(d(!0), r(e, null, m(g(ne), (e) => (d(), r("option", {
					key: e.value,
					value: e.value
				}, h(e.label), 9, er))), 128))], 544), [[_, g(p).event]])]),
				i("label", tr, [s[26] ||= i("span", null, "设备", -1), b(i("select", {
					"onUpdate:modelValue": s[10] ||= (e) => g(p).device = e,
					class: "an-select",
					onChange: L
				}, [(d(!0), r(e, null, m(g(re), (e) => (d(), r("option", {
					key: e.value,
					value: e.value
				}, h(e.label), 9, nr))), 128))], 544), [[_, g(p).device]])]),
				i("label", rr, [s[27] ||= i("span", null, "路径包含", -1), b(i("input", {
					"onUpdate:modelValue": s[11] ||= (e) => g(p).path = e,
					class: "an-input",
					type: "text",
					placeholder: "如 /works",
					onKeyup: x(z, ["enter"])
				}, null, 544), [[v, g(p).path]])]),
				i("label", ir, [s[28] ||= i("span", null, "对象包含", -1), b(i("input", {
					"onUpdate:modelValue": s[12] ||= (e) => g(p).target = e,
					class: "an-input",
					type: "text",
					placeholder: "如 button:开始",
					onKeyup: x(z, ["enter"])
				}, null, 544), [[v, g(p).target]])]),
				i("div", ar, [s[29] ||= i("span", null, "\xA0", -1), i("button", {
					type: "button",
					class: "an-btn an-btn--primary an-btn--sm",
					disabled: g(w),
					onClick: z
				}, "查询", 8, or)])
			]),
			g(T) ? (d(), r("div", sr, [i("p", null, h(g(T)), 1), i("div", cr, [i("button", {
				type: "button",
				class: "an-btn an-btn--primary",
				onClick: s[13] ||= (...e) => g(A) && g(A)(...e)
			}, "重新加载"), i("button", {
				type: "button",
				class: "an-btn",
				onClick: te
			}, "刷新页面")])])) : (d(), r(e, { key: 2 }, [g(w) && !g(C) ? (d(), r("div", lr, "加载中…")) : g(C) ? (d(), r(e, { key: 1 }, [
				i("div", ur, [(d(!0), r(e, null, m(P.value, (e) => (d(), r("div", {
					key: e.label,
					class: "an-stat-card"
				}, [
					i("div", dr, h(e.num), 1),
					i("div", ei, h(e.label), 1),
					i("div", ti, "近 7 天 " + h(e.week) + " · 近 30 天 " + h(e.month), 1)
				]))), 128))]),
				i("div", ni, [i("div", ri, [s[30] ||= i("strong", null, "访问趋势", -1), i("span", ii, h(ee.value) + "（UTC+8）", 1)]), o(B, { series: g(C).series }, null, 8, ["series"])]),
				g(k) ? (d(), r("div", ai, "该筛选条件下暂无数据。可以换个时间范围或清空筛选再看。")) : n("", !0),
				i("div", oi, [(d(!0), r(e, null, m(F.value, (t) => (d(), r("div", {
					key: t.title,
					class: "an-card an-block"
				}, [i("div", si, [i("strong", null, h(t.title), 1), s[31] ||= i("span", { class: "an-muted" }, "Top 10", -1)]), t.items.length ? (d(), r("ol", ci, [(d(!0), r(e, null, m(t.items, (e) => (d(), r("li", { key: `${t.title}-${e.value}` }, [i("span", {
					class: "an-top-name",
					title: e.value
				}, h(t.labelMap?.[e.value] ?? e.value), 9, li), i("span", ui, h(e.count), 1)]))), 128))])) : (d(), r("p", di, "暂无"))]))), 128))]),
				i("div", ea, [
					i("div", ta, [s[32] ||= i("strong", null, "访问明细", -1), i("span", na, "共 " + h(g(S)?.meta.total ?? 0) + " 条", 1)]),
					g(S) && g(S).data.length ? (d(), r("div", ra, [i("table", ia, [s[33] ||= i("thead", null, [i("tr", null, [
						i("th", null, "时间（UTC+8）"),
						i("th", null, "事件"),
						i("th", null, "站点"),
						i("th", null, "页面 / 对象"),
						i("th", null, "地区"),
						i("th", null, "IP 掩码"),
						i("th", null, "设备")
					])], -1), i("tbody", null, [(d(!0), r(e, null, m(g(S).data, (e) => (d(), r("tr", { key: e.id }, [
						i("td", aa, h(g(q)(e.created_at)), 1),
						i("td", oa, [i("span", { class: l(["an-badge", { "an-badge--on": e.event_type === "view" }]) }, h(g(W)[e.event_type] ?? e.event_type), 3)]),
						i("td", sa, h(g(K)(e.site, N.value)), 1),
						i("td", ca, [i("div", la, h(e.event_type === "click" ? e.target_text || e.target || "—" : e.path), 1), e.event_type === "click" && e.target ? (d(), r("div", ua, h(e.path) + " · " + h(e.target), 1)) : e.referrer ? (d(), r("div", da, "来源 " + h(e.referrer), 1)) : n("", !0)]),
						i("td", eo, h(g(J)([
							e.country,
							e.region,
							e.city
						])), 1),
						i("td", to, h(e.ip_masked || "—"), 1),
						i("td", no, h(g(H)[e.device] ?? e.device) + " / " + h(g(U)[e.browser] ?? e.browser), 1)
					]))), 128))])])])) : (d(), r("p", ro, "暂无明细。")),
					i("div", io, [
						i("button", {
							type: "button",
							class: "an-btn an-btn--sm",
							disabled: g(y) <= 1 || g(w),
							onClick: s[14] ||= (e) => g(M)(g(y) - 1)
						}, "上一页", 8, ao),
						i("span", oo, "第 " + h(g(y)) + " / " + h(g(O)) + " 页", 1),
						i("button", {
							type: "button",
							class: "an-btn an-btn--sm",
							disabled: g(y) >= g(O) || g(w),
							onClick: s[15] ||= (e) => g(M)(g(y) + 1)
						}, "下一页", 8, so)
					])
				])
			], 64)) : n("", !0)], 64))
		]));
	}
}), [["__scopeId", "data-v-803f6de6"]]), lo = /^[A-Za-z0-9_-]{8,64}$/, $ = {
	path: 300,
	target: 200,
	targetText: 60,
	referrer: 300
}, uo = 1500, es = [
	"/admin",
	"/v/",
	"/api/",
	"/stat/"
];
function ts(e, t = $.targetText) {
	return (e.getAttribute("aria-label") || e.textContent || "").replace(/\s+/g, " ").trim().slice(0, t);
}
function ns(e, t = {}) {
	let n = t.target ?? $.target, r = ts(e, t.targetText ?? $.targetText), i = e.getAttribute("data-analytics")?.trim();
	if (i) return {
		target: i.replace(/\s+/g, " ").slice(0, n),
		targetText: r
	};
	let a = e.id?.trim();
	if (a) return {
		target: `#${a}`.slice(0, n),
		targetText: r
	};
	let o = e.getAttribute("aria-label")?.trim() || e.getAttribute("title")?.trim();
	return o ? {
		target: `aria:${o}`.slice(0, n),
		targetText: r
	} : {
		target: `${e.tagName.toLowerCase()}:${r || "(无文案)"}`.slice(0, n),
		targetText: r
	};
}
function rs(e = "analytics-visitor") {
	try {
		let t = window.localStorage.getItem(e);
		if (t && lo.test(t)) return t;
		let n = (typeof crypto < "u" && typeof crypto.randomUUID == "function" ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);
		return n.length < 8 ? "" : (window.localStorage.setItem(e, n), n);
	} catch {
		return "";
	}
}
function is(e, t) {
	try {
		let n = JSON.stringify(t);
		if (typeof navigator < "u" && typeof navigator.sendBeacon == "function") {
			let t = new Blob([n], { type: "application/json" });
			if (navigator.sendBeacon(e, t)) return;
		}
		fetch(e, {
			method: "POST",
			keepalive: !0,
			headers: { "content-type": "application/json" },
			body: n
		}).catch(() => {});
	} catch {}
}
function as(e) {
	let t = rs(e.visitorStorageKey ?? e.visitorKey ?? "analytics-visitor"), n = e.dedupeMs ?? uo, r = e.excludedPrefixes ?? es, i = $.path, a = e.send ?? ((t) => is(e.endpoint, t)), o = e.resolveTarget ?? ((e) => ns(e)), s = e.getPath ?? (() => typeof window < "u" ? window.location.pathname : "/"), c = (e.referrer ?? (typeof document < "u" ? document.referrer : "") ?? "").slice(0, $.referrer), l = "", u = /* @__PURE__ */ new Map();
	function d(t) {
		return !t || !t.startsWith("/") || r.some((e) => t === e || t.startsWith(e)) ? !1 : !e.trackable || e.trackable(t);
	}
	function f(e, r) {
		let l = (r || s() || "/").split(/[?#]/)[0]?.slice(0, i) ?? "/";
		if (!d(l) || e.closest("[data-analytics-ignore]") || e.closest("[disabled], [aria-disabled=\"true\"]") || e.hasAttribute("disabled") || e.getAttribute("aria-disabled") === "true") return;
		let { target: f, targetText: p } = o(e), m = `click|${l}|${f}`, h = Date.now(), g = u.get(m);
		if (!(g !== void 0 && h - g < n)) {
			if (u.set(m, h), u.size > 200) for (let [e, t] of u) h - t >= n && u.delete(e);
			a({
				event: "click",
				path: l,
				target: f,
				target_text: p,
				referrer: c,
				visitor: t
			});
		}
	}
	let p = null;
	return e.captureClicks !== !1 && typeof document < "u" && (p = (e) => {
		let t = e.target;
		if (!(t instanceof Element)) return;
		let n = t.closest("a, button, [role=\"button\"]");
		n && f(n);
	}, document.addEventListener("click", p, !0)), {
		visitor: t,
		trackView: function(e) {
			let n = (e || s() || "/").split(/[?#]/)[0]?.slice(0, i) ?? "/";
			d(n) && n !== l && (l = n, a({
				event: "view",
				path: n,
				referrer: c,
				visitor: t
			}));
		},
		trackClick: f,
		destroy() {
			p &&= (document.removeEventListener("click", p, !0), null);
		}
	};
}
// src/tracker.ts
function os(e, t) {
	if (typeof window > "u" || typeof document > "u") return null;
	let n = as({
		endpoint: t.endpoint,
		visitorKey: t.visitorKey,
		dedupeMs: t.dedupeMs,
		excludedPrefixes: t.excludedPrefixes,
		trackable: t.trackable,
		captureClicks: t.captureClicks,
		send: t.send,
		getPath: () => window.location.pathname
	});
	return n.trackView(window.location.pathname), (t.router ?? e?.$router)?.afterEach?.((e) => {
		n.trackView(e.path);
	}), n;
}
export { te as ALL_FILTER, co as AnalyticsDashboard, B as AnalyticsTrend, Y as AnalyticsUnauthorizedError, U as BROWSER_LABELS, H as DEVICE_LABELS, re as DEVICE_OPTIONS, W as EVENT_LABELS, ne as EVENT_OPTIONS, ie as RANGE_OPTIONS, V as SITE_OPTIONS, Q as buildAnalyticsQueryString, se as createAnalyticsApi, G as defaultAnalyticsFilters, J as formatLocation, q as formatTimestamp, os as installAnalyticsTracker, oe as normalizeRecordsPayload, ae as normalizeSummaryPayload, K as siteLabel, le as useAnalyticsQuery };
