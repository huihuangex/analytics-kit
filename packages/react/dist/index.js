import { useCallback as e, useEffect as t, useMemo as n, useRef as r, useState as i } from "react";
import { Fragment as a, jsx as o, jsxs as s } from "react/jsx-runtime";
// ../core/src/client.ts
var c = /^[A-Za-z0-9_-]{8,64}$/, l = {
	path: 300,
	target: 200,
	targetText: 60,
	referrer: 300
}, u = 1500, d = [
	"/admin",
	"/v/",
	"/api/",
	"/stat/"
];
function f(e, t = l.targetText) {
	return (e.getAttribute("aria-label") || e.textContent || "").replace(/\s+/g, " ").trim().slice(0, t);
}
function p(e, t = {}) {
	let n = t.target ?? l.target, r = f(e, t.targetText ?? l.targetText), i = e.getAttribute("data-analytics")?.trim();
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
function m(e = "analytics-visitor") {
	try {
		let t = window.localStorage.getItem(e);
		if (t && c.test(t)) return t;
		let n = (typeof crypto < "u" && typeof crypto.randomUUID == "function" ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);
		return n.length < 8 ? "" : (window.localStorage.setItem(e, n), n);
	} catch {
		return "";
	}
}
function h(e, t) {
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
function g(e) {
	let t = m(e.visitorStorageKey ?? e.visitorKey ?? "analytics-visitor"), n = e.dedupeMs ?? u, r = e.excludedPrefixes ?? d, i = l.path, a = e.send ?? ((t) => h(e.endpoint, t)), o = e.resolveTarget ?? ((e) => p(e)), s = e.getPath ?? (() => typeof window < "u" ? window.location.pathname : "/"), c = (e.referrer ?? (typeof document < "u" ? document.referrer : "") ?? "").slice(0, l.referrer), f = "", g = /* @__PURE__ */ new Map();
	function _(t) {
		return !t || !t.startsWith("/") || r.some((e) => t === e || t.startsWith(e)) ? !1 : !e.trackable || e.trackable(t);
	}
	function v(e, r) {
		let l = (r || s() || "/").split(/[?#]/)[0]?.slice(0, i) ?? "/";
		if (!_(l) || e.closest("[data-analytics-ignore]") || e.closest("[disabled], [aria-disabled=\"true\"]") || e.hasAttribute("disabled") || e.getAttribute("aria-disabled") === "true") return;
		let { target: u, targetText: d } = o(e), f = `click|${l}|${u}`, p = Date.now(), m = g.get(f);
		if (!(m !== void 0 && p - m < n)) {
			if (g.set(f, p), g.size > 200) for (let [e, t] of g) p - t >= n && g.delete(e);
			a({
				event: "click",
				path: l,
				target: u,
				target_text: d,
				referrer: c,
				visitor: t
			});
		}
	}
	let y = null;
	return e.captureClicks !== !1 && typeof document < "u" && (y = (e) => {
		let t = e.target;
		if (!(t instanceof Element)) return;
		let n = t.closest("a, button, [role=\"button\"]");
		n && v(n);
	}, document.addEventListener("click", y, !0)), {
		visitor: t,
		trackView: function(e) {
			let n = (e || s() || "/").split(/[?#]/)[0]?.slice(0, i) ?? "/";
			_(n) && n !== f && (f = n, a({
				event: "view",
				path: n,
				referrer: c,
				visitor: t
			}));
		},
		trackClick: v,
		destroy() {
			y &&= (document.removeEventListener("click", y, !0), null);
		}
	};
}
// src/tracker.tsx
function _(e) {
	let n = r(null), i = r(e);
	return i.current = e, t(() => {
		let e = i.current, t = g({
			endpoint: e.endpoint,
			visitorKey: e.visitorKey,
			dedupeMs: e.dedupeMs,
			excludedPrefixes: e.excludedPrefixes,
			trackable: e.trackable,
			captureClicks: e.captureClicks,
			send: e.send,
			getPath: () => window.location.pathname
		});
		n.current = t;
		let r = () => t.trackView(window.location.pathname);
		return e.pathname === void 0 && typeof window < "u" && window.addEventListener("popstate", r), () => {
			window.removeEventListener("popstate", r), t.destroy(), n.current = null;
		};
	}, []), t(() => {
		let t = n.current;
		t && typeof window < "u" && t.trackView(e.pathname ?? window.location.pathname);
	}, [e.pathname]), null;
}
// src/options.ts
var v = "all", y = [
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
], b = [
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
], x = [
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
], S = [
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
], C = {
	bot: "机器人",
	desktop: "桌面",
	mobile: "手机",
	tablet: "平板",
	unknown: "未知"
}, w = {
	chrome: "Chrome",
	edge: "Edge",
	firefox: "Firefox",
	ie: "IE",
	opera: "Opera",
	other: "其他",
	safari: "Safari",
	unknown: "未知",
	wechat: "微信"
}, T = {
	view: "浏览",
	click: "点击"
};
function E() {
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
function D(e, t = y) {
	let n = t.find((t) => t.value === e && t.value !== "all");
	return n ? n.label : e;
}
function O(e) {
	let t = Date.parse(e);
	if (!Number.isFinite(t)) return e || "—";
	let n = new Date(t + 288e5), r = (e) => String(e).padStart(2, "0");
	return `${n.getUTCFullYear()}-${r(n.getUTCMonth() + 1)}-${r(n.getUTCDate())} ${r(n.getUTCHours())}:${r(n.getUTCMinutes())}`;
}
function k(e) {
	return e.filter((e) => !!(e && e.trim())).join(" / ") || "—";
}
// src/api.ts
var A = class extends Error {
	status = 401;
	constructor(e = "登录已过期，请重新登录。") {
		super(e), this.name = "AnalyticsUnauthorizedError";
	}
};
function j(e) {
	return e && typeof e == "object" && !Array.isArray(e) ? e : null;
}
function M(e) {
	let t = j(e) ?? {}, n = j(t.ok === !0 && t.data || t.data && j(t.data) ? t.data : t);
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
			pages: N(n.top?.pages),
			targets: N(n.top?.targets),
			referrers: N(n.top?.referrers),
			devices: N(n.top?.devices),
			browsers: N(n.top?.browsers),
			regions: N(n.top?.regions)
		}
	};
}
function N(e) {
	return Array.isArray(e) ? e.map((e) => {
		let t = j(e) ?? {}, n = String(t.value ?? t.name ?? ""), r = Number(t.count ?? 0), i = t.visitors === void 0 ? void 0 : Number(t.visitors);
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
function P(e, t = 1, n = 20) {
	let r = j(e) ?? {}, i = j(r.data) ?? r, a = Array.isArray(i.data) ? i.data : Array.isArray(i.items) ? i.items : null;
	if (!a) throw Error("明细数据格式无效");
	let o = j(r.meta) ?? j(i.meta) ?? i, s = Number(o.total ?? a.length), c = Number(o.page ?? t), l = Number(o.pageSize ?? n);
	return {
		data: a,
		meta: {
			total: Number.isFinite(s) ? s : a.length,
			page: Number.isFinite(c) ? c : t,
			pageSize: Number.isFinite(l) ? l : n
		}
	};
}
function F(e = {}) {
	let t = (e.localPrefix ?? "/api/admin/analytics").replace(/\/+$/, ""), n = e.remotePrefix ? e.remotePrefix.replace(/\/+$/, "") : "", r = e.fetcher ?? ((e, t) => fetch(e, t));
	async function i(e) {
		let t = await r(e, {
			cache: "no-store",
			credentials: "same-origin"
		});
		if (t.status === 401) throw new A();
		let n = await t.json().catch(() => null);
		if (!t.ok || n?.ok === !1) throw Error(String(n?.error ?? `请求失败（HTTP ${t.status}）`));
		return n;
	}
	function a(e) {
		return e === "remote" && n ? n : t;
	}
	let o = {
		async fetchSummary(e, t = "local") {
			return M(await i(`${a(t)}/summary?${e.toString()}`));
		},
		async fetchRecords(e, t = "local") {
			let n = Number(e.get("page") ?? 1) || 1, r = Number(e.get("pageSize") ?? 20) || 20;
			return P(await i(`${a(t)}/records?${e.toString()}`), n, r);
		}
	};
	return e.probeRemote ? o.probeRemote = e.probeRemote : n && e.probePath && (o.probeRemote = async () => {
		try {
			let t = await i(e.probePath), n = j(t.data) ?? t, r = j(n.remoteHealth);
			return !(!n.canInitiate || r !== null && r?.ok !== !0);
		} catch {
			return !1;
		}
	}), o;
}
// src/useAnalyticsDashboard.ts
function I(e, t, n) {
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
function L(e) {
	if (e instanceof A) return "登录已过期，请重新登录后再试";
	let t = e instanceof Error ? e.message : String(e ?? "加载失败");
	return /Failed to fetch|NetworkError|Load failed|fetch failed/i.test(t) ? `${t}（无法连接服务，可能服务正在重启或端口不通，请刷新页面后重试）` : t || "加载失败";
}
function R(a) {
	let { api: o } = a, s = a.pageSize ?? 20, c = r({
		onError: a.onError,
		onUnauthorized: a.onUnauthorized
	});
	c.current = {
		onError: a.onError,
		onUnauthorized: a.onUnauthorized
	};
	let [l, u] = i(() => ({
		...E(),
		...a.initialFilters
	})), [d, f] = i(1), [p, m] = i(0), [h, g] = i("local"), [_, v] = i(!1), [y, b] = i(null), [x, S] = i(null), [C, w] = i(!0), [T, D] = i("");
	t(() => {
		let e = !1;
		if (!o.probeRemote || a.remoteEnabled === !1) v(!1);
		else return (async () => {
			try {
				let t = await o.probeRemote();
				e || v(!!t);
			} catch {
				e || v(!1);
			}
		})(), () => {
			e = !0;
		};
	}, [o, a.remoteEnabled]), t(() => {
		let e = !1;
		return (async () => {
			w(!0), D("");
			let t = I(l), n = I(l, d, s);
			try {
				let [r, i] = await Promise.all([o.fetchSummary(t, h), o.fetchRecords(n, h)]);
				if (e) return;
				b(r), S(i);
				let a = Math.max(1, Math.ceil(i.meta.total / (i.meta.pageSize || s)));
				d > a && f(a);
			} catch (t) {
				if (e) return;
				let n = L(t);
				t instanceof A ? c.current.onUnauthorized?.() : D(n), c.current.onError?.(n, t);
			} finally {
				e || w(!1);
			}
		})(), () => {
			e = !0;
		};
	}, [
		o,
		l,
		d,
		s,
		h,
		p
	]);
	let O = e((e, t) => {
		u((n) => ({
			...n,
			[e]: t
		})), f(1);
	}, []), k = e((e, t) => {
		u((n) => ({
			...n,
			path: e,
			target: t
		})), f(1);
	}, []), j = e((e) => {
		g(e), f(1);
	}, []), M = e((e) => {
		f(Math.max(1, Math.floor(e) || 1));
	}, []), N = e(() => {
		m((e) => e + 1);
	}, []), P = e(() => {
		f(1), m((e) => e + 1);
	}, []);
	return {
		filters: l,
		page: d,
		pageSize: s,
		summary: y,
		records: x,
		loading: C,
		error: T,
		dataSource: h,
		remoteAvailable: _,
		totalPages: Math.max(1, Math.ceil((x?.meta.total ?? 0) / (x?.meta.pageSize || s))),
		isEmpty: n(() => (y?.series ?? []).reduce((e, t) => e + t.views + t.clicks, 0) === 0 && (x?.meta.total ?? 0) === 0, [y, x]),
		updateFilter: O,
		applyKeywordFilters: k,
		setDataSource: j,
		setPage: M,
		goPage: e((e) => {
			let t = Math.max(1, Math.ceil((x?.meta.total ?? 0) / (x?.meta.pageSize || s)));
			f(Math.min(t, Math.max(1, e)));
		}, [x, s]),
		reload: N,
		reloadFromFirstPage: P
	};
}
// src/components/RecordsTable.tsx
function z({ records: e, meta: t, loading: n, onPageChange: r, siteOptions: i }) {
	let a = t?.page ?? 1, c = t?.pageSize ?? 20, l = t?.total ?? 0, u = Math.max(1, Math.ceil(l / c));
	return /* @__PURE__ */ s("section", {
		className: "an-card an-block",
		children: [
			/* @__PURE__ */ s("div", {
				className: "an-block-head",
				children: [/* @__PURE__ */ o("strong", { children: "访问明细" }), /* @__PURE__ */ s("span", {
					className: "an-muted",
					children: [
						"共 ",
						l,
						" 条"
					]
				})]
			}),
			/* @__PURE__ */ o("div", {
				className: "an-table-wrap",
				children: /* @__PURE__ */ s("table", {
					className: "an-table",
					children: [/* @__PURE__ */ o("thead", { children: /* @__PURE__ */ s("tr", { children: [
						/* @__PURE__ */ o("th", {
							scope: "col",
							children: "时间（UTC+8）"
						}),
						/* @__PURE__ */ o("th", {
							scope: "col",
							children: "事件"
						}),
						/* @__PURE__ */ o("th", {
							scope: "col",
							children: "站点"
						}),
						/* @__PURE__ */ o("th", {
							scope: "col",
							children: "页面 / 对象"
						}),
						/* @__PURE__ */ o("th", {
							scope: "col",
							children: "地区"
						}),
						/* @__PURE__ */ o("th", {
							scope: "col",
							children: "IP 掩码"
						}),
						/* @__PURE__ */ o("th", {
							scope: "col",
							children: "设备"
						})
					] }) }), /* @__PURE__ */ o("tbody", { children: e.length === 0 ? /* @__PURE__ */ o("tr", { children: /* @__PURE__ */ o("td", {
						className: "an-none",
						colSpan: 7,
						children: n ? "正在加载…" : "当前筛选下暂无记录。"
					}) }) : e.map((e) => /* @__PURE__ */ s("tr", { children: [
						/* @__PURE__ */ o("td", {
							className: "an-nowrap",
							children: O(e.created_at)
						}),
						/* @__PURE__ */ o("td", { children: /* @__PURE__ */ o("span", {
							className: e.event_type === "view" ? "an-badge an-badge--on" : "an-badge",
							children: T[e.event_type] ?? e.event_type
						}) }),
						/* @__PURE__ */ o("td", { children: D(e.site, i) }),
						/* @__PURE__ */ s("td", { children: [/* @__PURE__ */ o("div", {
							className: "an-path",
							children: e.event_type === "click" ? e.target_text || e.target || "—" : e.path
						}), e.event_type === "click" && e.target ? /* @__PURE__ */ s("div", {
							className: "an-muted an-sub",
							children: [
								e.path,
								" · ",
								e.target
							]
						}) : e.referrer ? /* @__PURE__ */ s("div", {
							className: "an-muted an-sub",
							children: ["来源 ", e.referrer]
						}) : null] }),
						/* @__PURE__ */ o("td", { children: k([
							e.country,
							e.region,
							e.city
						]) }),
						/* @__PURE__ */ o("td", {
							className: "an-nowrap an-muted",
							children: e.ip_masked || "—"
						}),
						/* @__PURE__ */ s("td", { children: [
							C[e.device] ?? e.device,
							" / ",
							w[e.browser] ?? e.browser
						] })
					] }, e.id)) })]
				})
			}),
			/* @__PURE__ */ s("footer", {
				className: "an-pager",
				children: [
					/* @__PURE__ */ o("button", {
						className: "an-btn an-btn--sm",
						disabled: n || a <= 1,
						onClick: () => r(a - 1),
						type: "button",
						children: "上一页"
					}),
					/* @__PURE__ */ s("span", {
						className: "an-muted",
						children: [
							"第 ",
							a,
							" / ",
							u,
							" 页"
						]
					}),
					/* @__PURE__ */ o("button", {
						className: "an-btn an-btn--sm",
						disabled: n || a >= u,
						onClick: () => r(a + 1),
						type: "button",
						children: "下一页"
					})
				]
			})
		]
	});
}
// src/components/TopList.tsx
function B({ title: e, items: t, emptyText: n = "暂无数据", labelMap: r }) {
	return /* @__PURE__ */ s("section", {
		className: "an-card an-block an-top-card",
		children: [/* @__PURE__ */ s("div", {
			className: "an-block-head",
			children: [/* @__PURE__ */ o("strong", { children: e }), /* @__PURE__ */ o("span", {
				className: "an-muted",
				children: "Top 10"
			})]
		}), t.length === 0 ? /* @__PURE__ */ o("p", {
			className: "an-muted an-none",
			children: n
		}) : /* @__PURE__ */ o("ol", {
			className: "an-top-list",
			children: t.map((t) => /* @__PURE__ */ s("li", { children: [/* @__PURE__ */ o("span", {
				className: "an-top-name",
				title: t.value,
				children: r?.[t.value] ?? t.value
			}), /* @__PURE__ */ o("span", {
				className: "an-top-count",
				children: t.count
			})] }, `${e}-${t.value}`))
		})]
	});
}
// src/components/TrendBars.tsx
var V = 720, H = 220, U = {
	top: 16,
	right: 12,
	bottom: 32,
	left: 44
}, W = H - U.top - U.bottom;
function G({ series: e, showVisitors: t = !0, emptyText: n = "当前筛选下暂无趋势数据。" }) {
	if (e.length === 0) return /* @__PURE__ */ o("p", {
		className: "an-empty",
		children: n
	});
	let r = V - U.left - U.right, i = Math.max(1, ...e.map((e) => Math.max(e.views, e.clicks, t ? e.visitors : 0))), c = r / e.length, l = Math.max(3, Math.min(11, c * (t ? .2 : .28))), u = Math.max(1, Math.ceil(e.length / 8)), d = [
		0,
		.25,
		.5,
		.75,
		1
	], f = (e) => e / i * W;
	return /* @__PURE__ */ s("div", {
		className: "an-trend",
		children: [/* @__PURE__ */ s("div", {
			className: "an-trend-legend",
			"aria-hidden": "true",
			children: [
				/* @__PURE__ */ o("span", { className: "an-trend-dot an-trend-dot--views" }),
				"浏览",
				/* @__PURE__ */ o("span", { className: "an-trend-dot an-trend-dot--clicks" }),
				"点击",
				t ? /* @__PURE__ */ s(a, { children: [/* @__PURE__ */ o("span", { className: "an-trend-dot an-trend-dot--visitors" }), "访客"] }) : null
			]
		}), /* @__PURE__ */ s("svg", {
			"aria-label": "按日访问趋势",
			className: "an-trend-svg",
			preserveAspectRatio: "xMidYMid meet",
			role: "img",
			viewBox: `0 0 ${V} ${H}`,
			children: [d.map((e) => {
				let t = U.top + W * (1 - e);
				return /* @__PURE__ */ s("g", { children: [/* @__PURE__ */ o("line", {
					className: e === 0 ? "an-trend-baseline" : "an-trend-grid",
					x1: U.left,
					x2: V - U.right,
					y1: t,
					y2: t
				}), /* @__PURE__ */ o("text", {
					className: "an-trend-axis",
					textAnchor: "end",
					x: U.left - 6,
					y: t + 3,
					children: Math.round(i * e)
				})] }, e);
			}), e.map((n, r) => {
				let i = U.left + c * r + c / 2, a = U.top + W, d = `${n.date} 浏览 ${n.views} / 点击 ${n.clicks} / 访客 ${n.visitors}`, p = f(n.views), m = f(n.clicks), h = f(n.visitors);
				return /* @__PURE__ */ s("g", { children: [
					/* @__PURE__ */ o("rect", {
						className: "an-trend-bar an-trend-bar--views",
						height: p,
						rx: "2",
						width: l,
						x: i - l - 1,
						y: a - p,
						children: /* @__PURE__ */ o("title", { children: d })
					}),
					/* @__PURE__ */ o("rect", {
						className: "an-trend-bar an-trend-bar--clicks",
						height: m,
						rx: "2",
						width: l,
						x: i + 1,
						y: a - m,
						children: /* @__PURE__ */ o("title", { children: d })
					}),
					t ? /* @__PURE__ */ o("rect", {
						className: "an-trend-bar an-trend-bar--visitors",
						height: h,
						rx: "2",
						width: l,
						x: i + l + 3,
						y: a - h,
						children: /* @__PURE__ */ o("title", { children: d })
					}) : null,
					r % u === 0 || r === e.length - 1 ? /* @__PURE__ */ o("text", {
						className: "an-trend-axis",
						textAnchor: "middle",
						x: i,
						y: H - U.bottom + 14,
						children: n.date.slice(5)
					}) : null
				] }, n.date);
			})]
		})]
	});
}
// src/components/AnalyticsDashboard.tsx
var K = "统计前台访问与点击（后台自身不计入）；按北京时间分日，事件保留 180 天。";
function q({ api: e, title: r = "访问统计", description: c = K, pageSize: l = 20, showDataSource: u = !0, showHeader: d = !0, siteOptions: f = y, onUnauthorized: p, onError: m }) {
	let { filters: h, summary: g, records: _, loading: v, error: T, dataSource: E, remoteAvailable: D, isEmpty: O, updateFilter: k, applyKeywordFilters: A, setDataSource: j, goPage: M, reload: N } = R({
		api: e,
		pageSize: l,
		onUnauthorized: p,
		onError: m
	}), [P, F] = i(h.path), [I, L] = i(h.target);
	t(() => {
		F(h.path), L(h.target);
	}, [h.path, h.target]);
	let V = n(() => {
		let e = new Set(f.map((e) => e.value)), t = (g?.sites ?? []).filter((t) => !e.has(t)).map((e) => ({
			value: e,
			label: e
		}));
		return [...f, ...t];
	}, [g?.sites, f]), H = n(() => {
		let e = g?.cards;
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
	}, [g?.cards]), U = g?.locations ?? {
		countries: [],
		regions: [],
		cities: []
	}, W = g?.series[0]?.date, q = g?.series[g.series.length - 1]?.date, J = W && q ? `${W} ~ ${q}` : "";
	return /* @__PURE__ */ s("div", {
		className: "an-dashboard",
		children: [
			d ? /* @__PURE__ */ s("div", {
				className: "an-head",
				children: [/* @__PURE__ */ s("div", { children: [/* @__PURE__ */ o("h2", {
					className: "an-title",
					children: r
				}), c ? /* @__PURE__ */ o("p", {
					className: "an-muted an-desc",
					children: c
				}) : null] }), /* @__PURE__ */ s("div", {
					className: "an-chip-row",
					children: [E === "remote" ? /* @__PURE__ */ o("span", {
						className: "an-chip",
						children: "线上只读"
					}) : null, /* @__PURE__ */ o("button", {
						className: "an-btn an-btn--sm",
						disabled: v,
						onClick: N,
						type: "button",
						children: v ? "刷新中…" : "刷新"
					})]
				})]
			}) : null,
			/* @__PURE__ */ s("section", {
				"aria-label": "筛选条件",
				className: "an-card an-filters",
				children: [
					u && D ? /* @__PURE__ */ s("label", {
						className: "an-field",
						children: [/* @__PURE__ */ o("span", { children: "数据源" }), /* @__PURE__ */ s("select", {
							className: "an-select",
							onChange: (e) => j(e.target.value),
							value: E,
							children: [/* @__PURE__ */ o("option", {
								value: "local",
								children: "本地库"
							}), /* @__PURE__ */ o("option", {
								value: "remote",
								children: "线上（只读）"
							})]
						})]
					}) : null,
					/* @__PURE__ */ s("label", {
						className: "an-field",
						children: [/* @__PURE__ */ o("span", { children: "时间" }), /* @__PURE__ */ o("select", {
							className: "an-select",
							onChange: (e) => k("range", e.target.value),
							value: h.range,
							children: S.map((e) => /* @__PURE__ */ o("option", {
								value: e.value,
								children: e.label
							}, e.value))
						})]
					}),
					h.range === "custom" ? /* @__PURE__ */ s(a, { children: [/* @__PURE__ */ s("label", {
						className: "an-field",
						children: [/* @__PURE__ */ o("span", { children: "起始" }), /* @__PURE__ */ o("input", {
							className: "an-input",
							onChange: (e) => k("from", e.target.value),
							type: "date",
							value: h.from
						})]
					}), /* @__PURE__ */ s("label", {
						className: "an-field",
						children: [/* @__PURE__ */ o("span", { children: "结束" }), /* @__PURE__ */ o("input", {
							className: "an-input",
							onChange: (e) => k("to", e.target.value),
							type: "date",
							value: h.to
						})]
					})] }) : null,
					/* @__PURE__ */ s("label", {
						className: "an-field",
						children: [/* @__PURE__ */ o("span", { children: "站点" }), /* @__PURE__ */ o("select", {
							className: "an-select",
							onChange: (e) => k("site", e.target.value),
							value: h.site,
							children: V.map((e) => /* @__PURE__ */ o("option", {
								value: e.value,
								children: e.label
							}, e.value))
						})]
					}),
					/* @__PURE__ */ s("label", {
						className: "an-field",
						children: [/* @__PURE__ */ o("span", { children: "国家 / 地区" }), /* @__PURE__ */ s("select", {
							className: "an-select",
							onChange: (e) => k("country", e.target.value),
							value: h.country,
							children: [/* @__PURE__ */ o("option", {
								value: "all",
								children: "全部"
							}), U.countries.map((e) => /* @__PURE__ */ o("option", {
								value: e,
								children: e
							}, e))]
						})]
					}),
					/* @__PURE__ */ s("label", {
						className: "an-field",
						children: [/* @__PURE__ */ o("span", { children: "省 / 州" }), /* @__PURE__ */ s("select", {
							className: "an-select",
							onChange: (e) => k("region", e.target.value),
							value: h.region,
							children: [/* @__PURE__ */ o("option", {
								value: "all",
								children: "全部"
							}), U.regions.map((e) => /* @__PURE__ */ o("option", {
								value: e,
								children: e
							}, e))]
						})]
					}),
					/* @__PURE__ */ s("label", {
						className: "an-field",
						children: [/* @__PURE__ */ o("span", { children: "城市" }), /* @__PURE__ */ s("select", {
							className: "an-select",
							onChange: (e) => k("city", e.target.value),
							value: h.city,
							children: [/* @__PURE__ */ o("option", {
								value: "all",
								children: "全部"
							}), U.cities.map((e) => /* @__PURE__ */ o("option", {
								value: e,
								children: e
							}, e))]
						})]
					}),
					/* @__PURE__ */ s("label", {
						className: "an-field",
						children: [/* @__PURE__ */ o("span", { children: "事件" }), /* @__PURE__ */ o("select", {
							className: "an-select",
							onChange: (e) => k("event", e.target.value),
							value: h.event,
							children: b.map((e) => /* @__PURE__ */ o("option", {
								value: e.value,
								children: e.label
							}, e.value))
						})]
					}),
					/* @__PURE__ */ s("label", {
						className: "an-field",
						children: [/* @__PURE__ */ o("span", { children: "设备" }), /* @__PURE__ */ o("select", {
							className: "an-select",
							onChange: (e) => k("device", e.target.value),
							value: h.device,
							children: x.map((e) => /* @__PURE__ */ o("option", {
								value: e.value,
								children: e.label
							}, e.value))
						})]
					}),
					/* @__PURE__ */ s("form", {
						className: "an-field an-field--text an-keyword-form",
						onSubmit: function(e) {
							e.preventDefault(), A(P, I);
						},
						children: [/* @__PURE__ */ o("span", { children: "关键词（路径 / 对象）" }), /* @__PURE__ */ s("div", {
							className: "an-keyword-row",
							children: [
								/* @__PURE__ */ o("input", {
									className: "an-input",
									onChange: (e) => F(e.target.value),
									placeholder: "路径包含…",
									value: P
								}),
								/* @__PURE__ */ o("input", {
									className: "an-input",
									onChange: (e) => L(e.target.value),
									placeholder: "对象/文案包含…",
									value: I
								}),
								/* @__PURE__ */ o("button", {
									className: "an-btn an-btn--primary an-btn--sm",
									disabled: v,
									type: "submit",
									children: "查询"
								})
							]
						})]
					})
				]
			}),
			T ? /* @__PURE__ */ s("div", {
				className: "an-empty an-state",
				children: [/* @__PURE__ */ o("p", { children: T }), /* @__PURE__ */ s("div", {
					className: "an-chip-row",
					style: { justifyContent: "center" },
					children: [/* @__PURE__ */ o("button", {
						className: "an-btn an-btn--primary",
						onClick: N,
						type: "button",
						children: "重新加载"
					}), /* @__PURE__ */ o("button", {
						className: "an-btn",
						onClick: () => window.location.reload(),
						type: "button",
						children: "刷新页面"
					})]
				})]
			}) : null,
			!T && v && !g ? /* @__PURE__ */ o("p", {
				className: "an-empty",
				children: "加载中…"
			}) : null,
			!T && g ? /* @__PURE__ */ s(a, { children: [
				/* @__PURE__ */ o("div", {
					className: "an-stat-grid",
					children: H.map((e) => /* @__PURE__ */ s("div", {
						className: "an-stat-card",
						children: [
							/* @__PURE__ */ o("div", {
								className: "an-stat-num",
								children: e.num
							}),
							/* @__PURE__ */ o("div", {
								className: "an-stat-label",
								children: e.label
							}),
							/* @__PURE__ */ s("div", {
								className: "an-stat-sub",
								children: [
									"近 7 天 ",
									e.week,
									" · 近 30 天 ",
									e.month
								]
							})
						]
					}, e.label))
				}),
				/* @__PURE__ */ s("section", {
					className: "an-card an-block",
					children: [/* @__PURE__ */ s("div", {
						className: "an-block-head",
						children: [/* @__PURE__ */ o("strong", { children: "访问趋势" }), /* @__PURE__ */ s("span", {
							className: "an-muted",
							children: [J, "（UTC+8）"]
						})]
					}), /* @__PURE__ */ o(G, { series: g.series })]
				}),
				O ? /* @__PURE__ */ o("p", {
					className: "an-empty",
					children: "该筛选条件下暂无数据。可以换个时间范围或清空筛选再看。"
				}) : null,
				/* @__PURE__ */ s("div", {
					className: "an-top-grid",
					children: [
						/* @__PURE__ */ o(B, {
							items: g.top.pages,
							title: "热门页面"
						}),
						/* @__PURE__ */ o(B, {
							items: g.top.targets,
							title: "点击对象"
						}),
						/* @__PURE__ */ o(B, {
							items: g.top.referrers,
							title: "来源页"
						}),
						/* @__PURE__ */ o(B, {
							items: g.top.devices,
							labelMap: C,
							title: "设备"
						}),
						/* @__PURE__ */ o(B, {
							items: g.top.browsers,
							labelMap: w,
							title: "浏览器"
						}),
						/* @__PURE__ */ o(B, {
							items: g.top.regions,
							title: "地区（省）"
						})
					]
				}),
				/* @__PURE__ */ o(z, {
					loading: v,
					meta: _?.meta ?? null,
					onPageChange: (e) => {
						M(e);
					},
					records: _?.data ?? [],
					siteOptions: V
				})
			] }) : null
		]
	});
}
export { v as ALL_FILTER, q as AnalyticsDashboard, A as AnalyticsUnauthorizedError, w as BROWSER_LABELS, C as DEVICE_LABELS, x as DEVICE_OPTIONS, T as EVENT_LABELS, b as EVENT_OPTIONS, S as RANGE_OPTIONS, z as RecordsTable, y as SITE_OPTIONS, B as TopList, G as TrendBars, _ as VisitTracker, I as buildAnalyticsQueryString, F as createAnalyticsApi, E as defaultAnalyticsFilters, k as formatLocation, O as formatTimestamp, P as normalizeRecordsPayload, M as normalizeSummaryPayload, D as siteLabel, R as useAnalyticsDashboard };
