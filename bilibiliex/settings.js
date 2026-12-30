// Surge jsc polyfill: URL / TextDecoder / TextEncoder (bilibiliEx fix)
if (typeof URL === "undefined") {
  globalThis.URL = class URL {
    constructor(raw) {
      const m = String(raw).match(/^([a-zA-Z][a-zA-Z0-9+.-]*:)\/\/([^/?#]*)([^?#]*)(\?[^#]*)?(#.*)?$/);
      if (!m) throw new TypeError("Invalid URL: " + raw);
      this.protocol = m[1].toLowerCase();
      let host = m[2];
      const at = host.lastIndexOf("@");
      if (at >= 0) host = host.slice(at + 1);
      const colon = host.lastIndexOf(":");
      if (colon > 0 && /^\d+$/.test(host.slice(colon + 1))) {
        this.hostname = host.slice(0, colon);
        this.port = host.slice(colon + 1);
      } else { this.hostname = host; this.port = ""; }
      this.pathname = m[3] || "/";
      this.hash = m[5] || "";
      const params = new Map();
      const qs = (m[4] || "").slice(1);
      if (qs) for (const pair of qs.split("&")) {
        if (!pair) continue;
        const i = pair.indexOf("=");
        const k = i < 0 ? pair : pair.slice(0, i);
        const v = i < 0 ? "" : pair.slice(i + 1);
        try { params.set(decodeURIComponent(k.replace(/\+/g, " ")), decodeURIComponent(v.replace(/\+/g, " "))); }
        catch (e) { params.set(k, v); }
      }
      this._params = params;
      const self = this;
      this.searchParams = {
        get(k) { return params.has(k) ? params.get(k) : null; },
        set(k, v) { params.set(k, String(v)); },
        has(k) { return params.has(k); },
        delete(k) { params.delete(k); },
        append(k, v) { params.set(k, String(v)); },
        getAll(k) { return params.has(k) ? [params.get(k)] : []; },
        entries() { return params.entries(); },
        keys() { return params.keys(); },
        values() { return params.values(); },
        forEach(cb) { params.forEach((v, k) => cb(v, k)); },
        [Symbol.iterator]() { return params.entries(); },
        toString() { return [...params].map(([k, v]) => encodeURIComponent(k) + "=" + encodeURIComponent(v)).join("&"); }
      };
      void self;
    }
    get host() { return this.port ? this.hostname + ":" + this.port : this.hostname; }
    get search() { const s = this.searchParams.toString(); return s ? "?" + s : ""; }
    get href() { return this.protocol + "//" + this.host + this.pathname + this.search + this.hash; }
    toString() { return this.href; }
  };
}
if (typeof TextDecoder === "undefined") {
  globalThis.TextDecoder = class TextDecoder {
    decode(bytes) {
      if (!bytes) return "";
      const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes.buffer || bytes);
      let out = "", i = 0;
      while (i < u8.length) {
        const b = u8[i];
        if (b < 0x80) { out += String.fromCharCode(b); i++; }
        else if (b >= 0xc2 && b < 0xe0 && i + 1 < u8.length) { out += String.fromCharCode(((b & 0x1f) << 6) | (u8[i+1] & 0x3f)); i += 2; }
        else if (b >= 0xe0 && b < 0xf0 && i + 2 < u8.length) { out += String.fromCharCode(((b & 0x0f) << 12) | ((u8[i+1] & 0x3f) << 6) | (u8[i+2] & 0x3f)); i += 3; }
        else if (b >= 0xf0 && i + 3 < u8.length) {
          let cp = ((b & 0x07) << 18) | ((u8[i+1] & 0x3f) << 12) | ((u8[i+2] & 0x3f) << 6) | (u8[i+3] & 0x3f);
          cp -= 0x10000; out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff)); i += 4;
        } else { out += "\ufffd"; i++; }
      }
      return out;
    }
  };
}
if (typeof TextEncoder === "undefined") {
  globalThis.TextEncoder = class TextEncoder {
    encode(str) {
      const s = String(str), bytes = [];
      for (let i = 0; i < s.length; i++) {
        let cp = s.charCodeAt(i);
        if (cp >= 0xd800 && cp < 0xdc00 && i + 1 < s.length) {
          const lo = s.charCodeAt(i + 1);
          if (lo >= 0xdc00 && lo < 0xe000) { cp = 0x10000 + ((cp - 0xd800) << 10) + (lo - 0xdc00); i++; }
        }
        if (cp < 0x80) bytes.push(cp);
        else if (cp < 0x800) bytes.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
        else if (cp < 0x10000) bytes.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
        else bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
      }
      return new Uint8Array(bytes);
    }
  };
}
const SETTINGS_KEY = "BiliBiliEx.Settings";
const SKIN_KEY = "BiliBiliEx.Skin";
const CATALOG_KEY = "BiliBiliEx.MineCatalog";
const TAB_CATALOG_KEY = "BiliBiliEx.TabCatalog";
const HOME_TAB_DEFAULT = ["直播tab", "推荐tab", "hottopic", "bangumi", "bilibili://pgc/cinema-tab"];
const MORE_ITEMS = [
	["bilibili://user_center/feedback", "联系客服"],
	["https://www.bilibili.com/h5/teenagers/home?navhide=1", "未成年人守护"],
];

const GROUPS = [
	{
		title: "首页",
		items: [
			["feedVideoOnly", "过滤推荐页视频流", 1],
			["hideFeedVertical", "过滤推荐页竖屏视频", 1],
			["hideLiveBanner", "隐藏直播页顶部轮播图", 1],
			["liveHighestQuality", "直播强制最高画质", 1],
		],
	},
	{
		title: "搜索",
		items: [
			["hideSearchTrending", "隐藏搜索页热搜", 1],
			["hideSearchDefaultWords", "隐藏搜索框热词", 1],
			["hideSearchDiscover", "隐藏搜索页搜索发现", 1],
			["hideSearchGamePromo", "隐藏搜索结果页游戏推广", 1],
			["hideSearchRelated", "隐藏搜索结果页相关搜索", 1],
		],
	},
	{
		title: "播放",
		items: [
			["hideViewEndPage", "隐藏播放结束页广告", 1],
			["dmCommand", "隐藏交互式弹幕", 1],
		],
	},
	{
		title: "关注",
		items: [
			["followingHotTopics", "隐藏关注页热门话题", 1],
			["followingMostVisited", "隐藏关注页最常访问", 1],
			["followingMostVisitedLiveOnly", "关注页最常访问仅显示直播", 0],
		],
	},
	{
		title: "我的",
		items: [
			["hideCreatorCenter", "隐藏我的页创作中心", 1],
			["hideMineVip", "隐藏我的页开通会员", 1],
			["unlockPaidGarment", "解锁付费个性装扮", 1],
		],
	},
	{
		title: "CDN",
		items: [
			["cdnOptimize", "CDN 优化", 1],
		],
	},
];
const BOOL_ITEMS = GROUPS.flatMap(group => group.items);
const BOTTOM_DEFAULT = ["home", "dynamic", "消息Bottom", "我的Bottom"];
const PCDN_OPTIONS = ["阿里云 mirrorali", "阿里云 mirroralib", "阿里云 mirroralio1", "阿里云 mirroraliov（海外）", "腾讯云 mirrorcos", "腾讯云 mirrorcosb", "腾讯云 mirrorcoso1", "腾讯云 mirrorcosov（海外）"];

function defaults() {
	const values = {};
	for (const [key, , fallback] of BOOL_ITEMS) values[key] = fallback;
	values.mineServices = [];
	values.moreServices = null;
	values.pcdnHost = 0;
	values.bottomTabs = [...BOTTOM_DEFAULT];
	values.homeTabs = [...HOME_TAB_DEFAULT];
	values.topMore = ["bilibili://main/top_category", "bilibili://search"];
	return values;
}

function applyValues(values, source) {
	if (!source || typeof source !== "object") return;
	for (const [key] of BOOL_ITEMS) {
		if (!(key in source)) continue;
		const value = source[key];
		values[key] = value === true || value === 1 ? 1 : 0;
	}
	if (Array.isArray(source.bottomTabs)) {
		const picked = [...new Set(source.bottomTabs.filter(id => typeof id === "string" && id !== "我的Bottom"))].slice(0, 4);
		values.bottomTabs = [...picked, "我的Bottom"];
	}
	for (const key of ["mineServices", "moreServices", "homeTabs", "topMore"]) {
		if (Array.isArray(source[key])) values[key] = source[key].filter(value => typeof value === "string");
	}
	if (Number.isInteger(source.pcdnHost) && source.pcdnHost >= 0 && source.pcdnHost < PCDN_OPTIONS.length) values.pcdnHost = source.pcdnHost;
}

function currentValues() {
	const values = defaults();
	if (typeof $argument === "string" && $argument) applyValues(values, JSON.parse($argument));
	const stored = $persistentStore.read(SETTINGS_KEY);
	if (stored) applyValues(values, JSON.parse(stored));
	if (values.followingMostVisited && values.followingMostVisitedLiveOnly) values.followingMostVisitedLiveOnly = 0;
	return values;
}

function reply(status, type, body) {
	$done({ response: { status, headers: { "Content-Type": type, "Cache-Control": "no-store" }, body } });
}

function escapeHtml(text) {
	return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function readCatalog() {
	const stored = $persistentStore.read(CATALOG_KEY);
	if (stored) {
		const catalog = JSON.parse(stored);
		if (Array.isArray(catalog.mine)) return { mine: catalog.mine.filter(item => item && typeof item.id === "string") };
	}
	return { mine: [] };
}

function readTabCatalog() {
	const stored = $persistentStore.read(TAB_CATALOG_KEY);
	if (stored) {
		const catalog = JSON.parse(stored);
		if (catalog && typeof catalog === "object") {
			const keep = list => Array.isArray(list) ? list.filter(item => item && typeof item.id === "string" && item.title) : [];
			return { tab: keep(catalog.tab), topMore: keep(catalog.topMore), bottom: keep(catalog.bottom) };
		}
	}
	return { tab: [], topMore: [], bottom: [] };
}

function bottomCatalogItems() {
	const items = readTabCatalog().bottom.filter(item => item.id !== "消息Bottom");
	if (!items.some(item => item.id === "我的Bottom")) items.push({ id: "我的Bottom", title: "我的" });
	const mineIndex = items.findIndex(item => item.id === "我的Bottom");
	items.splice(mineIndex, 0, { id: "消息Bottom", title: "消息" });
	return items;
}

function readSkin() {
	const stored = $persistentStore.read(SKIN_KEY);
	if (!stored) return null;
	const skin = JSON.parse(stored);
	return skin && typeof skin.name === "string" ? skin : null;
}

// 限定套（如「神明的双生诗」）官方搜索接口查不到、goods/list 也不收录，
// 但哔哩主题模块之前捕获缓存过一套在 $persistentStore["BiliTheme"]，
// 同一 Surge 存储可直接读回，搜索命中时置顶展示、按 benefit ids 组装。
function readCachedTheme() {
	try {
		const stored = $persistentStore.read("BiliTheme");
		if (!stored) return null;
		const theme = typeof stored === "string" ? JSON.parse(stored) : stored;
		const t = theme && theme.item_id ? theme : theme && theme.config && theme.config.skin;
		if (!t || !t.name) return null;
		const ids = (Array.isArray(t.ids) ? t.ids : String(t.ids || "").split("&")).map(String).filter(Boolean);
		const actId = Number(t.act_id) || 0;
		const suitId = Number(t.suit_id) || 0;
		return {
			item_id: actId || suitId || Number(ids[0]) || Number(t.item_id) || 0,
			kind: actId ? "dlc" : suitId ? "suit" : "cached",
			name: String(t.name),
			cover: typeof t.cover === "string" ? t.cover : "",
			benefit_ids: ids,
			splashes: Array.isArray(t.splashes) ? t.splashes.filter(s => s && s.url).map(s => ({ url: s.url, hash: s.hash || "", size: Number(s.size) || 0, name: s.name || String(t.name) })) : null,
		};
	} catch {
		return null;
	}
}

function renderPage(values) {
	const optionsHtml = PCDN_OPTIONS.map(
		(label, index) => `            <option value="${index}"${values.pcdnHost === index ? " selected" : ""}>${index} ${escapeHtml(label)}</option>`,
	).join("\n");
	const pcdnRow = `        <div class="row"><span>CDN 主机名</span><select class="select" id="pcdnHost" aria-label="CDN 主机名">\n${optionsHtml}\n        </select></div>`;
	const bottomHtml = bottomCatalogItems().map(
		item => `        <label class="check"><input type="checkbox" data-bottom="${escapeHtml(item.id)}"${values.bottomTabs.includes(item.id) ? " checked" : ""}${item.id === "我的Bottom" ? " disabled" : ""}><span>${escapeHtml(item.title)}</span></label>`,
	).join("\n");
	const bottomSection = `    <section>\n      <h2>底栏</h2>\n      <div class="card">\n        <div class="grid">\n${bottomHtml}\n        </div>\n      </div>\n    </section>`;
	const renderGroup = group => {
		const rows = group.items
			.map(
				([key, name]) => `        <div class="row"><span>${escapeHtml(name)}</span><label class="sw"><input type="checkbox" role="switch" data-key="${key}"${values[key] ? " checked" : ""}><span class="track" aria-hidden="true"></span></label></div>`,
			)
			.join("\n");
		const extra = group.title === "CDN" ? `\n${pcdnRow}` : group.title === "我的" ? `\n${mineSection}\n${moreSection}` : group.title === "首页" ? `\n${homeTabSection}` : "";
		return `    <section>\n      <h2>${escapeHtml(group.title)}</h2>\n      <div class="card">\n${rows}${extra}\n      </div>\n    </section>`;
	};
	const catalog = readCatalog();
	const renderChecks = (title, items, selected, attr, fixed = [], fixedIds = [], gridClass = "grid grid-2") => {
		const boxes = items.map(item => `        <label class="check"><input type="checkbox" data-${item.attr || attr}="${escapeHtml(item.id)}"${selected.includes(item.id) || fixedIds.includes(item.id) ? " checked" : ""}${fixedIds.includes(item.id) ? " disabled" : ""}><span>${escapeHtml(item.title)}</span></label>`);
		for (const name of fixed) boxes.push(`        <label class="check"><input type="checkbox" checked disabled><span>${escapeHtml(name)}</span></label>`);
		return `        <div class="subhead">${title}</div>\n        <div class="${gridClass}">\n${boxes.join("\n")}\n        </div>`;
	};
	const tabCatalog = readTabCatalog();
	const homeTabItems = [
		...tabCatalog.tab.map(item => ({ ...item, selected: values.homeTabs.includes(item.id) })),
		...tabCatalog.topMore.map(item => ({ ...item, attr: "top-more", selected: values.topMore.includes(item.id) })),
	];
	const homeTabSection = renderChecks("首页标签栏", homeTabItems, homeTabItems.filter(item => item.selected).map(item => item.id), "home-tab", [], ["推荐tab"], "grid");
	const mineSection = renderChecks("我的服务", catalog.mine, values.mineServices, "mine-service");
	const moreItems = MORE_ITEMS.map(([id, title]) => ({ id, title }));
	const moreSelected = values.moreServices === null ? [] : values.moreServices;
	const moreSection = renderChecks("更多服务", moreItems, moreSelected, "more-service", ["设置", "bilibiliEx"]);
	const groupsHtml = [...GROUPS.slice(0, 5).map(renderGroup), bottomSection, ...GROUPS.slice(5).map(renderGroup)].join("\n");
	return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <title>bilibiliEx</title>
  <style>
    :root {
      color-scheme: light;
      --ice: #82C4EF;
      --bg: #f5f6f8;
      --card: #fff;
      --text: #1c232b;
      --muted: #586472;
      --line: #e6e9ed;
      --off: #d6dce2;
      --blue: #235e85;
      --gutter: 16px;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        color-scheme: dark;
        --bg: #101215;
        --card: #1c2025;
        --text: #eef1f5;
        --muted: #acb6c1;
        --line: #32383f;
        --off: #525c68;
        --blue: var(--ice);
      }
    }
    *, *::after { box-sizing: border-box; }
    html { scroll-padding-bottom: calc(84px + env(safe-area-inset-bottom)); }
    * { -webkit-tap-highlight-color: transparent; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--text);
      font: 15px/1.5 -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans CJK SC", sans-serif;
      -webkit-text-size-adjust: 100%;
    }
    button, select { border: 0; font: inherit; cursor: pointer; }
    button:active { opacity: .7; }
    :focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
    .page, .bar-inner {
      max-width: 672px;
      margin: auto;
      padding-left: calc(var(--gutter) + env(safe-area-inset-left));
      padding-right: calc(var(--gutter) + env(safe-area-inset-right));
    }
    .page {
      padding-top: calc(24px + env(safe-area-inset-top));
      padding-bottom: calc(96px + env(safe-area-inset-bottom));
    }
    .title-row { display: flex; align-items: center; gap: 14px; }
    .icon-link { display: inline-flex; color: #5b7a90; -webkit-tap-highlight-color: transparent; }
    .icon-link svg { width: 24px; height: 24px; display: block; }
    h1 { margin: 0; font-size: 24px; font-weight: 600; }
    h2 { margin: 22px 0 8px; color: var(--muted); font-size: 14px; font-weight: 600; }
    .card { padding: 0 var(--gutter); background: var(--card); border-radius: 12px; }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      min-height: 50px;
    }
    .row > span:first-child { min-width: 0; overflow-wrap: anywhere; }
    .row + .row { border-top: 1px solid var(--line); }
    .sw { position: relative; flex: none; width: 44px; height: 26px; cursor: pointer; }
    .sw input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
    .track {
      position: absolute;
      inset: 0;
      border-radius: 13px;
      background: var(--off);
      pointer-events: none;
    }
    .track::after {
      content: "";
      display: block;
      margin: 2px;
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: #fff;
      box-shadow: 0 1px 3px rgba(0,0,0,.15);
    }
    .sw input:checked + .track { background: var(--ice); }
    .sw input:checked + .track::after { transform: translateX(18px); }
    .sw input:focus-visible + .track { outline: 2px solid var(--blue); outline-offset: 3px; }
    @media (prefers-reduced-motion: no-preference) {
      .track { transition: background-color .15s; }
      .track::after { transition: transform .15s; }
    }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px 8px; padding: 14px 0; }
    .grid-2 { grid-template-columns: repeat(2, 1fr); padding: 10px 0 14px; }
    .subhead { padding-top: 14px; border-top: 1px solid var(--line); color: var(--muted); font-size: 14px; font-weight: 600; }
    .check { display: flex; align-items: center; gap: 6px; cursor: pointer; }
    .check span { white-space: nowrap; }
    .check input {
      width: 20px;
      height: 20px;
      flex: none;
      accent-color: var(--ice);
      margin: 0;
      cursor: pointer;
    }
    .check input:disabled { cursor: default; }
    .check:has(input:disabled:not(:checked)) { opacity: .45; cursor: default; }
    .select {
      flex: none;
      max-width: 55%;
      min-height: 36px;
      padding: 4px 8px;
      border-radius: 8px;
      background: var(--bg);
      color: var(--text);
    }
    .bar {
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      padding: 10px 0 calc(4px + env(safe-area-inset-bottom) * 0.55);
      border-top: 1px solid var(--line);
      background: var(--card);
    }
    .bar-inner { display: grid; grid-template-columns: 1fr 1.3fr; gap: 12px; }
    .bar button { height: 46px; padding: 0 6px; border-radius: 9px; font-weight: 600; white-space: nowrap; }
    .reset { background: var(--bg); color: var(--text); }
    .save { background: var(--ice); color: #142e42; }
    #toast {
      display: none;
      position: fixed;
      top: 40%;
      left: 50%;
      transform: translateX(-50%);
      padding: 10px 18px;
      border-radius: 9px;
      background: #252c34;
      color: #fff;
      font-size: 14px;
      white-space: nowrap;
    }
    @media (max-width: 359px) {
      :root { --gutter: 12px; }
      body { font-size: 14px; }
    }
  </style>
</head>
<body>
  <main class="page">
    <div class="title-row">
      <h1>bilibiliEx</h1>
      <a class="icon-link" href="https://t.me/nekosayaxChannel" aria-label="Telegram"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.9 4.4 19 19.1c-.2 1-.8 1.2-1.6.8l-4.5-3.3-2.2 2.1c-.2.2-.4.4-.9.4l.3-4.6 8.4-7.6c.4-.3-.1-.5-.6-.2L7.6 13.2 3.1 11.8c-1-.3-1-1 .2-1.4l17.5-6.7c.8-.3 1.5.2 1.1.7Z"/></svg></a>
      <a class="icon-link" href="https://github.com/nekosayax/bilibiliEx" aria-label="GitHub"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5A11.5 11.5 0 0 0 .5 12c0 5.1 3.3 9.4 7.9 10.9.6.1.8-.2.8-.6v-2c-3.2.7-3.9-1.4-3.9-1.4-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.4 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.4-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.2c0 .4.2.7.8.6A11.5 11.5 0 0 0 23.5 12 11.5 11.5 0 0 0 12 .5Z"/></svg></a>
    </div>
${groupsHtml}
  </main>
  <footer class="bar">
    <div class="bar-inner">
      <button type="button" class="reset" id="reset">恢复默认</button>
      <button type="button" class="save" id="save">保存</button>
    </div>
  </footer>
  <div id="toast" role="status"></div>
  <script>
    function toast(m){var t=document.getElementById("toast");t.textContent=m;t.style.display="block";setTimeout(function(){t.style.display="none"},1600)}
    function limitBottom(){
      var boxes=document.querySelectorAll("input[data-bottom]");
      var count=0;
      boxes.forEach(function(cb){if(cb.checked)count++});
      boxes.forEach(function(cb){cb.disabled=cb.getAttribute("data-bottom")==="我的Bottom"||(!cb.checked&&count>=5)});
    }
    document.querySelectorAll("input[data-bottom]").forEach(function(cb){cb.onchange=limitBottom});
    limitBottom();
    var mostVisited=document.querySelector('input[data-key="followingMostVisited"]');
    var mostVisitedLiveOnly=document.querySelector('input[data-key="followingMostVisitedLiveOnly"]');
    mostVisited.onchange=function(){if(mostVisited.checked)mostVisitedLiveOnly.checked=false};
    mostVisitedLiveOnly.onchange=function(){if(mostVisitedLiveOnly.checked)mostVisited.checked=false};
    document.getElementById("save").onclick=function(){
      var parts=[];
      document.querySelectorAll("input[data-key]").forEach(function(cb){parts.push(encodeURIComponent(cb.getAttribute("data-key"))+"="+(cb.checked?1:0))});
      var bottom=[];
      document.querySelectorAll("input[data-bottom]").forEach(function(cb){if(cb.checked)bottom.push(cb.getAttribute("data-bottom"))});
      parts.push("bottomTabs="+encodeURIComponent(JSON.stringify(bottom)));
      var homeTabs=[];document.querySelectorAll("input[data-home-tab]").forEach(function(cb){if(cb.checked)homeTabs.push(cb.getAttribute("data-home-tab"))});
      parts.push("homeTabs="+encodeURIComponent(JSON.stringify(homeTabs)));
      var topMore=[];document.querySelectorAll("input[data-top-more]").forEach(function(cb){if(cb.checked)topMore.push(cb.getAttribute("data-top-more"))});
      parts.push("topMore="+encodeURIComponent(JSON.stringify(topMore)));
      var mineServices=[];document.querySelectorAll("input[data-mine-service]").forEach(function(cb){if(cb.checked)mineServices.push(cb.getAttribute("data-mine-service"))});
      parts.push("mineServices="+encodeURIComponent(JSON.stringify(mineServices)));
      var moreServices=[];document.querySelectorAll("input[data-more-service]").forEach(function(cb){if(cb.checked)moreServices.push(cb.getAttribute("data-more-service"))});
      parts.push("moreServices="+encodeURIComponent(JSON.stringify(moreServices)));
      parts.push("pcdnHost="+encodeURIComponent(document.getElementById("pcdnHost").value));
      fetch("/bilibiliEx/save?"+parts.join("&")+"&_t="+Date.now(),{method:"POST"}).then(function(r){return r.json()}).then(function(j){toast(j&&j.ok?"已保存":"保存失败")}).catch(function(){toast("保存失败")});
    };
    var armed=0;
    document.getElementById("reset").onclick=function(){
      var b=this;
      if(!armed){armed=1;b.textContent="再点一次确认";setTimeout(function(){armed=0;b.textContent="恢复默认"},2500);return}
      fetch("/bilibiliEx/reset?_t="+Date.now(),{method:"POST"}).then(function(r){return r.json()}).then(function(j){
        if(j&&j.ok){toast("已恢复默认");setTimeout(function(){location.replace("/bilibiliEx/?_t="+Date.now())},700)}
        else toast("恢复默认失败");
      }).catch(function(){toast("恢复默认失败")});
    };
  </script>
</body>
</html>`;
}

function garbGet(path, done) {
	$httpClient.get({ url: "https://api.bilibili.com" + path + (path.includes("?") ? "&" : "?") + "_ts=" + Date.now(), headers: { "User-Agent": "Mozilla/5.0" }, timeout: 10, policy: "DIRECT" }, (error, response, data) => {
		if (error || !response || response.status !== 200) {
			done(null);
			return;
		}
		let parsed = null;
		try {
			parsed = JSON.parse(data);
		} catch {}
		done(parsed);
	});
}

function skinItems(list) {
	return (Array.isArray(list) ? list : [])
		.filter(item => item && item.name && (item.part_id === 6 ? item.item_id : item.part_id === 0 && item.properties && item.properties.type === "dlc_act" && item.properties.dlc_act_id))
		.map(item => item.part_id === 6
			? { item_id: item.item_id, name: item.name, cover: (item.properties && item.properties.image_cover) || "" }
			: { item_id: Number(item.properties.dlc_act_id), kind: "dlc", name: item.name, cover: item.properties.image_cover || "" });
}

// 开屏立绘（对齐哔哩主题模块）：收藏集特典卡 full_size 由前端 probeDlc 采集放 detail.data.splashes；
// 普通套装取 suit_items.space_bg 的 imageN_portrait 竖屏大图。无全屏大图返回 null，宁缺毋滥。
function extractSplashes(detail) {
	const out = [];
	const push = (url, hash, size, name) => {
		if (typeof url !== "string" || !/^https?:\/\//.test(url) || out.some(item => item.url === url)) return;
		out.push({ url, hash: typeof hash === "string" && /^[a-f0-9]{32}$/i.test(hash) ? hash.toLowerCase() : "", size: Number(size) || 0, name: typeof name === "string" ? name : "" });
	};
	if (Array.isArray(detail.data.splashes)) {
		for (const item of detail.data.splashes) if (item) push(item.url, item.hash, item.size, item.name);
	}
	if (!out.length) {
		const items = detail.data.suit_items || {};
		const spaceBg = Array.isArray(items.space_bg) ? items.space_bg[0] : items.space_bg;
		const properties = spaceBg && spaceBg.properties ? spaceBg.properties : {};
		for (let i = 1; i <= 12; i++) push(properties[`image${i}_portrait`], "", 0, detail.data.name || "");
	}
	return out.length ? out.slice(0, 12) : null;
}

function assembleSkin(detail, mode) {
	const items = detail.data.suit_items;
	if (!items) return null;
	const pick = value => (Array.isArray(value) ? value[0] : value);
	const skins = Array.isArray(items.skin) ? items.skin : [items.skin];
	const skin = mode ? skins.find(item => item.properties.color_mode === mode) : skins[0];
	const loading = pick(items.loading);
	if (!skin) return null;
	const p = skin.properties;
	const ver = Number(p.ver);
	const userEquip = {
		id: skin.item_id,
		name: skin.name,
		preview: p.image_preview || "",
		ver,
		package_url: p.package_url,
		package_md5: p.package_md5 || "",
		data: {
			color_mode: p.color_mode || "light",
			color: p.color || "",
			color_second_page: p.color_second_page || "",
			side_bg_color: "",
			tail_color: p.tail_color || "",
			tail_color_selected: p.tail_color_selected || "",
			tail_icon_ani: false,
			tail_icon_ani_mode: "once",
			head_myself_mp4_play: p.head_myself_mp4_play || "",
			pub_btn_shade_color_top: "",
			pub_btn_shade_color_bottom: "",
			pub_btn_plus_color: "",
			tail_icon_mode: p.tail_icon_mode || "img",
		},
	};
	const loadEquip = loading && loading.properties && loading.properties.loading_url
		? { id: loading.item_id, name: loading.name, ver: loading.properties.ver, loading_url: loading.properties.loading_url }
		: null;
	const play = pick(items.play_icon);
	const playProperties = play && play.properties ? play.properties : {};
	const playerIcon = {
		url1: playProperties.icon || "",
		hash1: playProperties.icon_hash || "",
		url2: playProperties.drag_icon || "",
		hash2: playProperties.drag_icon_hash || "",
		drag_left_png: playProperties.drag_left_png || "",
		middle_png: playProperties.middle_png || "",
		drag_right_png: playProperties.drag_right_png || "",
	};
	return { item_id: detail.data.item_id, kind: detail.data.kind || "suit", name: detail.data.name || skin.name, user_equip: userEquip, load_equip: loadEquip, player_icon: Object.values(playerIcon).some(Boolean) ? playerIcon : null, splashes: extractSplashes(detail) };
}

function skinModes(detail) {
	const items = detail.data.suit_items;
	if (!items) return null;
	const skins = Array.isArray(items.skin) ? items.skin : [items.skin];
	const modes = [...new Set(skins.map(item => item.properties.color_mode).filter(mode => mode === "light" || mode === "dark"))];
	return modes.length === 2 ? modes : [];
}

function trimDetail(detail) {
	const items = detail.data.suit_items;
	const pick = value => (Array.isArray(value) ? value[0] : value);
	const pickProps = (item, keys) => {
		if (!item) return item;
		const properties = {};
		for (const key of keys) {
			if (key in item.properties) properties[key] = item.properties[key];
		}
		return { item_id: item.item_id, name: item.name, properties };
	};
	const skins = Array.isArray(items.skin) ? items.skin : [items.skin];
	return {
		code: detail.code,
		data: {
			item_id: detail.data.item_id,
			name: detail.data.name,
			suit_items: {
				skin: skins.map(item => pickProps(item, ["color_mode", "image_preview", "ver", "package_url", "package_md5", "color", "color_second_page", "tail_color", "tail_color_selected", "head_myself_mp4_play", "tail_icon_mode"])),
				loading: pickProps(pick(items.loading), ["ver", "loading_url"]),
				play_icon: pickProps(pick(items.play_icon), ["icon", "icon_hash", "drag_icon", "drag_icon_hash", "drag_left_png", "middle_png", "drag_right_png"]),
				space_bg: pickProps(pick(items.space_bg), Array.from({ length: 12 }, (_, i) => `image${i + 1}_portrait`)),
			},
		},
	};
}

// 装扮七周年「幻境回廊」活动限定套：官方搜索/goods/list 不收录，
// ID 从活动页 JS 包的 new_suits 视频映射解析（act_id 445970147442883），
// detail 接口免登录可拉，搜索命中时与缓存主题一样置顶。
const ACTIVITY_SUITS = [
	{ item_id: 435647801, name: "神明的双生诗", cover: "https://i0.hdslb.com/bfs/garb/c3f716f734085c8acdcac24c43731354a7ea0fb7.png" },
	{ item_id: 435648601, name: "蓝色冬令时", cover: "https://i0.hdslb.com/bfs/garb/62327ddc516022e2ed56e08e33219da66e17f8d3.png" },
	{ item_id: 435735302, name: "双月祭司", cover: "https://i0.hdslb.com/bfs/garb/8223e13eafcf27d6fe04273b008e9a932d40463e.png" },
	{ item_id: 435544501, name: "茧", cover: "https://i0.hdslb.com/bfs/garb/e925c1ed3c9544f2aea23ce68c91b4cbac281eb7.png" },
	{ item_id: 435735301, name: "鎏金之罪", cover: "https://i0.hdslb.com/bfs/garb/247ec19556e87099ba85e4f2e97298786eaa4f27.jpg" },
	{ item_id: 435535901, name: "末世之境", cover: "https://i0.hdslb.com/bfs/garb/ed7ea6e1df823c799d04210a580b3ec19f7919b8.png" },
];

function readThemeHistory() {
	// 主题模块缓存只有一份、会被后选的覆盖；每次打开皮肤页把当前缓存并入历史，活动限定套不再丢。
	let history = [];
	try { history = JSON.parse($persistentStore.read("BiliBiliEx.ThemeHistory") || "[]"); } catch {}
	if (!Array.isArray(history)) history = [];
	const cached = readCachedTheme();
	if (cached && cached.name && !history.some(item => item && item.name === cached.name && String(item.item_id) === String(cached.item_id))) {
		history.unshift(cached);
		history = history.slice(0, 50);
		try { $persistentStore.write(JSON.stringify(history), "BiliBiliEx.ThemeHistory"); } catch {}
	}
	return history;
}

const FAVORITES_KEY = "BiliBiliEx.Favorites";
function sanitizeFavorite(item) {
	if (!item || !Number(item.item_id) || !item.name) return null;
	const out = {
		item_id: Number(item.item_id),
		name: String(item.name).slice(0, 80),
		cover: typeof item.cover === "string" ? item.cover.slice(0, 500) : "",
	};
	if (item.kind === "dlc" || item.kind === "cached") out.kind = item.kind;
	if (Number(item.lottery_id)) out.lottery_id = Number(item.lottery_id);
	if (Array.isArray(item.benefit_ids)) out.benefit_ids = item.benefit_ids.map(String).filter(Boolean).slice(0, 20);
	if (Array.isArray(item.splashes)) out.splashes = item.splashes.filter(x => x && x.url).slice(0, 12).map(x => ({ url: String(x.url).slice(0, 500), hash: x.hash || "", size: Number(x.size) || 0, name: x.name || out.name }));
	return out;
}
function readFavorites() {
	try {
		const list = JSON.parse($persistentStore.read(FAVORITES_KEY) || "[]");
		return Array.isArray(list) ? list.map(sanitizeFavorite).filter(Boolean).slice(0, 200) : [];
	} catch { return []; }
}

function renderSkinPage() {
	const skin = readSkin();
	const favorites = readFavorites();
	const cachedThemes = [...ACTIVITY_SUITS, ...readThemeHistory().filter(item => !ACTIVITY_SUITS.some(suit => suit.item_id === Number(item.item_id)))];
	const filters = (labels, active = 0) => labels.map((label, index) => `        <button type="button" value="${index}" aria-pressed="${index === active}">${label}</button>`).join("\n");
	return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <title>bilibiliEx</title>
  <style>
    :root {
      color-scheme: light;
      --ice: #82C4EF;
      --bg: #f5f6f8;
      --card: #fff;
      --text: #1c232b;
      --muted: #586472;
      --line: #e6e9ed;
      --off: #d6dce2;
      --blue: #235e85;
      --gutter: 16px;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        color-scheme: dark;
        --bg: #101215;
        --card: #1c2025;
        --text: #eef1f5;
        --muted: #acb6c1;
        --line: #32383f;
        --off: #525c68;
        --blue: var(--ice);
      }
    }
    *, *::before, *::after { box-sizing: border-box; }
    * { -webkit-tap-highlight-color: transparent; }
    [hidden] { display: none !important; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--text);
      font: 15px/1.5 -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans CJK SC", sans-serif;
      -webkit-text-size-adjust: 100%;
    }
    button, input { padding: 0; border: 0; font: inherit; color: inherit; background: none; }
    button { flex: none; white-space: nowrap; cursor: pointer; touch-action: manipulation; }
    button:disabled { opacity: .45; cursor: default; }
    button:enabled:active { opacity: .7; }
    .clip { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
    .page, .bar-inner {
      max-width: 672px;
      margin: auto;
      padding-left: calc(var(--gutter) + env(safe-area-inset-left));
      padding-right: calc(var(--gutter) + env(safe-area-inset-right));
    }
    .page { padding-bottom: calc(16px + env(safe-area-inset-bottom)); }
    .page.choosing { padding-bottom: calc(152px + env(safe-area-inset-bottom)); }
    header {
      margin: 0 calc(-1 * var(--gutter));
      padding: calc(12px + env(safe-area-inset-top)) var(--gutter) 0;
      background: var(--card);
    }
    .title, .current { display: flex; align-items: center; gap: 10px; min-height: 44px; }
    h1 { margin: 0; font-size: 24px; font-weight: 600; }
    .icon-link { display: inline-flex; color: #5b7a90; -webkit-tap-highlight-color: transparent; }
    .icon-link svg { width: 24px; height: 24px; display: block; }
    #search { display: grid; place-items: center; width: 44px; height: 44px; margin: 0 -10px 0 auto; }
    #search[aria-expanded="true"] { color: var(--blue); }
    #searchForm { padding: 8px 0 4px; }
    #keyword {
      display: block;
      width: 100%;
      height: 40px;
      padding: 0 12px;
      border-radius: 9px;
      background: var(--bg);
      font-size: 16px;
      -webkit-appearance: none;
    }
    #keyword:focus { outline: none; }
    #keyword::placeholder { color: var(--muted); font-size: 14px; }
    .current { font-size: 14px; color: var(--muted); }
    .current > span:first-child { flex: none; white-space: nowrap; }
    #current { color: var(--text); }
    #reset { min-height: 44px; margin-left: auto; color: var(--blue); }
    .catbar { display: flex; gap: 8px; padding: 8px 0 12px; }
    .catbar button, .categories button {
      height: 34px;
      padding: 0 var(--gutter);
      border-radius: 8px;
      background: var(--bg);
      font-size: 14px;
    }
    .catbar [aria-pressed="true"], .catbar button.on, .categories [aria-pressed="true"], .primary { background: var(--ice); color: #142e42; font-weight: 600; }
    #catToggle .chev { display: inline-block; margin-left: 6px; transition: transform .18s ease; }
    #catToggle[aria-expanded="true"] .chev { transform: rotate(180deg); }
    .categories {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: -4px 0 0;
      padding: 0 0 12px;
    }
    .sort { display: flex; border-top: 1px solid var(--line); color: var(--muted); font-size: 14px; }
    .sort button { position: relative; flex: 1; height: 44px; }
    .sort [aria-pressed="true"] { color: var(--blue); font-weight: 600; }
    .sort [aria-pressed="true"]::after {
      content: "";
      position: absolute;
      inset: auto 0 0;
      margin: auto;
      width: 22px;
      height: 3px;
      border-radius: 2px;
      background: var(--ice);
    }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; padding-top: 12px; }
    .item {
      position: relative;
      isolation: isolate;
      min-width: 0;
      border-radius: 12px;
      overflow: hidden;
      background: var(--card);
      text-align: left;
      scroll-margin: 80px 0 96px;
    }
    .cover {
      display: grid;
      position: relative;
      place-items: center;
      aspect-ratio: 3 / 4;
      background: var(--line);
      color: var(--muted);
      font-size: 13px;
    }
    .cover img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    .caption { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 10px; font-weight: 500; }
    .item[aria-current="true"]::before {
      content: "使用中";
      position: absolute;
      z-index: 1;
      top: 8px;
      left: 8px;
      padding: 2px 7px;
      border-radius: 6px;
      background: var(--card);
      color: var(--text);
      font-size: 12px;
    }
    .item[aria-pressed="true"]::after { content: ""; position: absolute; inset: 0; border: 2px solid var(--ice); border-radius: inherit; }
    .item[aria-pressed="true"] .caption { background: var(--ice); color: #142e42; font-weight: 600; }
    .fav { position: absolute; z-index: 2; top: 8px; right: 8px; width: 36px; height: 36px; display: grid; place-items: center; border-radius: 50%; background: rgba(16,18,21,.45); color: #fff; font-size: 19px; line-height: 1; }
    .fav.on { color: #ffc93c; }
    .item[aria-pressed="true"] .caption::after {
      content: "";
      flex: none;
      width: 7px;
      height: 12px;
      margin: 0 5px 3px 3px;
      border: solid currentColor;
      border-width: 0 2px 2px 0;
      transform: rotate(45deg);
    }
    .tail { padding: 22px 0; color: var(--muted); text-align: center; font-size: 14px; }
    #retry { padding: 8px; color: var(--blue); font-weight: 600; }
    .bar {
      position: fixed;
      z-index: 2;
      bottom: 0;
      left: 0;
      right: 0;
      padding: 10px 0 calc(4px + env(safe-area-inset-bottom) * 0.55);
      border-top: 1px solid var(--line);
      background: var(--card);
    }
    .bar-inner { display: flex; flex-direction: column; gap: 8px; }
    .bar-row { display: flex; align-items: center; gap: 12px; width: 100%; }
    .bar button { height: 46px; padding: 0 14px; border-radius: 9px; font-weight: 600; }
    #modes {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-top: 7px;
      border-top: 1px solid var(--line);
      color: var(--muted);
      font-size: 13px;
    }
    .mode-options {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 2px;
      width: 152px;
      padding: 2px;
      border-radius: 9px;
      background: var(--bg);
    }
    #modes button { position: relative; height: 36px; padding: 0; border-radius: 7px; font-size: 14px; font-weight: 500; }
    #modes [aria-pressed="true"] {
      background: var(--card);
      color: var(--blue);
      box-shadow: inset 0 0 0 1px var(--ice);
      font-weight: 600;
    }
    #modes [aria-pressed="true"]::before {
      content: "";
      position: absolute;
      top: 50%;
      left: 14px;
      width: 6px;
      height: 10px;
      border: solid currentColor;
      border-width: 0 2px 2px 0;
      transform: translateY(-60%) rotate(45deg);
    }
    #preview { flex: none; width: 34px; border-radius: 6px; overflow: hidden; }
    #preview:empty { display: none; }
    .choice { flex: 1; min-width: 0; }
    .choice small { display: block; color: var(--muted); font-size: 13px; }
    #cancel { background: var(--bg); }
    #toast {
      position: fixed;
      z-index: 3;
      top: 40%;
      left: 50%;
      transform: translateX(-50%);
      padding: 10px 18px;
      border-radius: 9px;
      background: #252c34;
      color: #fff;
      font-size: 14px;
      white-space: nowrap;
      pointer-events: none;
    }
    #toast:empty { display: none; }
    @media (max-width: 380px) {
      .bar-row:has(+ #modes:not([hidden])) { gap: 8px; }
    }
    @media (max-width: 359px) {
      :root { --gutter: 12px; }
      body { font-size: 14px; }
      .bar-inner { gap: 8px; }
      .bar button { padding: 0 10px; }
    }
  </style>
</head>
<body>
  <main class="page">
    <header>
      <div class="title">
        <h1>bilibiliEx</h1>
        <a class="icon-link" href="https://t.me/nekosayaxChannel" aria-label="Telegram"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.9 4.4 19 19.1c-.2 1-.8 1.2-1.6.8l-4.5-3.3-2.2 2.1c-.2.2-.4.4-.9.4l.3-4.6 8.4-7.6c.4-.3-.1-.5-.6-.2L7.6 13.2 3.1 11.8c-1-.3-1-1 .2-1.4l17.5-6.7c.8-.3 1.5.2 1.1.7Z"/></svg></a>
        <a class="icon-link" href="https://github.com/nekosayax/bilibiliEx" aria-label="GitHub"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5A11.5 11.5 0 0 0 .5 12c0 5.1 3.3 9.4 7.9 10.9.6.1.8-.2.8-.6v-2c-3.2.7-3.9-1.4-3.9-1.4-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.4 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.4-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.2c0 .4.2.7.8.6A11.5 11.5 0 0 0 23.5 12 11.5 11.5 0 0 0 12 .5Z"/></svg></a>
        <button type="button" id="search" aria-label="搜索皮肤" aria-expanded="false" aria-controls="searchForm">
          <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/></svg>
        </button>
      </div>
      <form id="searchForm" role="search" hidden>
        <input id="keyword" type="search" placeholder="搜索皮肤名称" aria-label="皮肤名称" enterkeyhint="search" autocomplete="off">
      </form>
      <div class="current">
        <span>当前皮肤</span>
        <span class="clip" id="current">${skin ? escapeHtml(skin.name) : "默认皮肤"}</span>
        <button type="button" id="reset">恢复默认</button>
      </div>
      <div class="catbar">
        <button type="button" id="favCat" value="10" aria-pressed="false">★ 我的收藏</button>
        <button type="button" id="catToggle" class="on" aria-expanded="false" aria-controls="categories"><span id="catCurrent">全部</span><span class="chev" aria-hidden="true">▾</span></button>
      </div>
      <div class="categories" id="categories" role="group" aria-label="分类" hidden>
${filters(["全部", "游戏", "虚拟", "原创", "动画", "影视综", "自有IP", "赛事", "娱乐", "收藏集"])}
      </div>
      <div class="sort" id="sort" role="group" aria-label="排序">
${filters(["综合排序", "销量", "最新"], 2)}
      </div>
    </header>
    <div class="grid" id="grid" aria-label="皮肤套装"></div>
    <div class="tail" id="tail">
      <span role="status" id="status"></span>
      <button type="button" id="retry" hidden>重试</button>
    </div>
  </main>
  <footer class="bar" id="dock" hidden>
    <div class="bar-inner">
      <div class="bar-row">
        <div class="cover" id="preview"></div>
        <div class="choice" aria-live="polite"><small>已选择</small><div class="clip" id="chosen"></div></div>
        <button type="button" id="cancel">取消</button>
        <button type="button" class="primary" id="save">确认换肤</button>
      </div>
      <div id="modes" role="group" aria-labelledby="mode-label" hidden>
        <span id="mode-label">主题版本</span>
        <div class="mode-options">
          <button type="button" data-mode="light" aria-pressed="false">浅色</button>
          <button type="button" data-mode="dark" aria-pressed="false">深色</button>
        </div>
      </div>
    </div>
  </footer>
  <div id="toast" role="status"></div>
  <script>
    const byId = id => document.getElementById(id);
    const grid = byId("grid");
    const search = byId("search");
    const form = byId("searchForm");
    const keyword = byId("keyword");
    const categories = byId("categories");
    const favCat = byId("favCat");
    const catToggle = byId("catToggle");
    const catCurrent = byId("catCurrent");
    const sort = byId("sort");
    const reset = byId("reset");
    const save = byId("save");
    const cancel = byId("cancel");
    const retry = byId("retry");
    const statusText = byId("status");
    const cachedThemes = ${JSON.stringify(cachedThemes)};
    let favorites = ${JSON.stringify(favorites)};
    let currentId = ${skin ? Number(skin.item_id) || 0 : 0};
    let currentSplashes = ${JSON.stringify(skin && Array.isArray(skin.splashes) ? skin.splashes : [])};
    let currentMode = ${JSON.stringify(skin && skin.user_equip && skin.user_equip.data ? skin.user_equip.data.color_mode || "" : "")};
    let pending = null;
    let pendingMode = "";
    let saving = false;
    let chooseSeq = 0;
    const modeCache = new Map();
    const detailCache = new Map();
    let query;
    let lastGroup = "0"; // 进入收藏前的分类，再点收藏直接退回这里
    let toastTimer;

    function toast(message) {
      clearTimeout(toastTimer);
      byId("toast").textContent = message;
      toastTimer = setTimeout(() => byId("toast").textContent = "", 1800);
    }

    function cover(container, url) {
      const fallback = container.id === "preview" ? "" : "暂无封面";
      container.textContent = "";
      if (!url) {
        container.textContent = fallback;
        return;
      }
      const image = document.createElement("img");
      image.alt = "";
      image.loading = "lazy";
      image.onerror = () => image.replaceWith(fallback);
      image.src = url;
      container.appendChild(image);
    }

    function mark(button) {
      const id = Number(button.dataset.id);
      button.setAttribute("aria-current", id === currentId);
      button.setAttribute("aria-pressed", id === (pending ? pending.item_id : currentId));
    }

    function showModes(modes) {
      const box = byId("modes");
      box.hidden = !modes.length;
      box.querySelectorAll("button").forEach(button => button.setAttribute("aria-pressed", button.dataset.mode === pendingMode));
    }

    function cachePut(cache, key, value) {
      cache.delete(key);
      cache.set(key, value);
      while (cache.size > 20) cache.delete(cache.keys().next().value);
    }

    async function apiJson(url) {
      const response = await fetch(url + (url.includes("?") ? "&" : "?") + "_ts=" + Date.now(), { cache: "no-store" });
      const body = await response.json();
      return body && body.code === 0 ? body.data : null;
    }


    // 开屏图真实 size/hash：选肤时前端 HEAD 拿（hdslb CORS 暴露 Content-Length），
    // 存进 splashes。response 脚本只同步注入，不做 $httpClient 探测（回调不触发会挂死）。
    async function enrichSplashes(splashes) {
      if (!Array.isArray(splashes)) return splashes;
      await Promise.all(splashes.map(async splash => {
        // hdslb 原图常 0.6-2MB，1080w 保持比例约减半，冷启动少等下载/解码。
        if (/^https:\\/\\/[a-z0-9.-]*hdslb\\.com\\//i.test(splash.url) && !splash.url.includes("@")) {
          splash.url += "@1080w.jpg";
          splash.hash = "";
          splash.size = 0;
        }
        if (splash.size && splash.hash) return;
        try {
          const response = await fetch(splash.url, { method: "HEAD", cache: "no-store" });
          const length = Number(response.headers.get("content-length")) || 0;
          const etag = String(response.headers.get("etag") || "").replace(/["']/g, "").trim().toLowerCase();
          // hdslb CORS 不暴露 ETag（前端恒读不到，旧版 hash 全空、客户端校验丢弃），
          // 但暴露 Content-Md5（base64 的同一 MD5），解码成 hex 即 thumb_hash。
          let hash = /^[a-f0-9]{32}$/.test(etag) ? etag : "";
          if (!hash) {
            const contentMd5 = String(response.headers.get("content-md5") || "").trim();
            if (contentMd5) {
              const bin = atob(contentMd5);
              if (bin.length === 16) hash = Array.from(bin, c => c.charCodeAt(0).toString(16).padStart(2, "0")).join("");
            }
          }
          if (length) splash.size = length;
          if (hash) splash.hash = hash;
        } catch {}
      }));
      return splashes;
    }

    // 存量自愈：旧版选的装扮 splashes hash 全空，进皮肤页自动补齐并写回当前皮肤。
    async function healCurrentSplashes() {
      if (!currentId || !currentSplashes.length) return;
      if (!currentSplashes.some(splash => !splash.hash || !splash.size || (/hdslb\\.com\\//.test(splash.url) && !splash.url.includes("@")))) return;
      const splashes = await enrichSplashes(currentSplashes.map(splash => ({ ...splash })));
      if (!splashes.every(splash => splash.hash && splash.size)) return;
      try {
        const response = await fetch("/bilibiliEx/skin/splash-meta", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ item_id: currentId, splashes }) });
        const result = await response.json();
        if (result && result.ok) { currentSplashes = splashes; toast("开屏图已修复，重启哔哩哔哩两次生效"); }
      } catch {}
    }

    // 收藏集（数字藏品）没有 suit/detail：主题套装藏在集齐奖励 redeem 里，
    // 子项逐个走 benefit 接口（免登录，part 参数必填）组装成等价 detail。
    async function probeDlc(item) {
      let lotteries = item.lottery_id ? [item.lottery_id] : [];
      if (!lotteries.length) {
        const basic = await apiJson("https://api.bilibili.com/x/vas/dlc_act/act/basic?act_id=" + item.item_id);
        lotteries = ((basic && basic.lottery_list) || []).map(entry => entry.lottery_id).filter(Boolean);
      }
      const candidates = [];
      // 开屏立绘（对齐哔哩主题模块）：优先集齐奖励特典卡的 splash.full_size（自带 thumb_hash），
      // 没有则退到卡池高稀有卡面 card_img（竖屏全图）。
      let splashes = [];
      for (const lotteryId of lotteries) {
        const home = await apiJson("https://api.bilibili.com/x/vas/dlc_act/lottery_home_detail?act_id=" + item.item_id + "&lottery_id=" + lotteryId);
        const collect = (home && home.collect_list) || {};
        for (const entry of [...(collect.collect_chain || []), ...(collect.collect_infos || [])]) {
          const full = entry.card_item && entry.card_item.card_type_info && entry.card_item.card_type_info.splash && entry.card_item.card_type_info.splash.resource && entry.card_item.card_type_info.splash.resource.full_size;
          if (full && full.thumb && !splashes.some(splash => splash.url === full.thumb)) {
            splashes.push({ url: full.thumb, hash: full.thumb_hash || "", size: full.thumb_size || 0, name: entry.redeem_item_name || entry.name || item.name });
          }
          const ids = String(entry.redeem_item_id || "");
          if (!ids || !(ids.includes("&") || entry.redeem_item_type === 5 || /主题|装扮/.test(entry.redeem_item_name || "") || /主题/.test(entry.redeem_item_type_name || ""))) continue;
          candidates.push(entry);
        }
        if (!splashes.length && home && Array.isArray(home.item_list)) {
          const cards = home.item_list
            .map(entry => entry.card_info || entry.card_item || {})
            .filter(card => card.card_img && Number(card.height) > Number(card.width))
            .sort((a, b) => (Number(b.card_scarcity) || 0) - (Number(a.card_scarcity) || 0));
          const high = cards.filter(card => (Number(card.card_scarcity) || 0) >= 30);
          splashes = (high.length ? high : cards).slice(0, 3).map(card => ({ url: card.card_img, hash: "", size: 0, name: card.card_name || item.name }));
        }
        if (candidates.length) break;
      }
      splashes = splashes.slice(0, 12);
      candidates.sort((a, b) => (/动态/.test(b.redeem_item_type_name || b.redeem_item_name || "") ? 1 : 0) - (/动态/.test(a.redeem_item_type_name || a.redeem_item_name || "") ? 1 : 0));
      for (const candidate of candidates) {
        const suitItems = { skin: [], loading: [], play_icon: [] };
        for (const id of String(candidate.redeem_item_id).split("&").filter(Boolean)) {
          const data = await apiJson("https://api.bilibili.com/x/garb/v2/user/suit/benefit?item_id=" + id + "&part=space_bg");
          if (!data || !data.properties) continue;
          const entry = { item_id: data.item_id, name: data.name, properties: data.properties };
          if (!splashes.length) {
            for (let i = 1; i <= 12; i++) {
              const portrait = data.properties["image" + i + "_portrait"];
              if (portrait && !splashes.some(splash => splash.url === portrait)) splashes.push({ url: portrait, hash: "", size: 0, name: data.name || item.name });
            }
          }
          if (data.part_id === 9 && data.properties.package_url) suitItems.skin.push(entry);
          else if (data.part_id === 10 && data.properties.loading_url) suitItems.loading.push(entry);
          else if (data.part_id === 11) suitItems.play_icon.push({ item_id: data.item_id, name: data.name, properties: { icon: data.properties.static_icon_image || "", drag_icon: data.properties.squared_image || "", drag_left_png: data.properties.drag_left_png || "", middle_png: data.properties.middle_png || "", drag_right_png: data.properties.drag_right_png || "" } });
        }
        if (suitItems.skin.length) return { code: 0, data: { item_id: item.item_id, kind: "dlc", name: item.name, suit_items: suitItems, splashes: splashes.length ? await enrichSplashes(splashes) : null } };
      }
      return null;
    }

    async function probe(item, seq) {
      if (modeCache.has(item.item_id)) {
        applyModes(item, modeCache.get(item.item_id));
        return;
      }
      save.disabled = true;
      let modes = [];
      let ok = false;
      try {
        if (item.kind === "cached") {
          const suitItems = { skin: [], loading: [], play_icon: [] };
          for (const id of item.benefit_ids || []) {
            const data = await apiJson("https://api.bilibili.com/x/garb/v2/user/suit/benefit?item_id=" + id + "&part=space_bg");
            if (!data || !data.properties) continue;
            const entry = { item_id: data.item_id, name: data.name, properties: data.properties };
            if (data.part_id === 9 && data.properties.package_url) suitItems.skin.push(entry);
            else if (data.part_id === 10 && data.properties.loading_url) suitItems.loading.push(entry);
            else if (data.part_id === 11) suitItems.play_icon.push({ item_id: data.item_id, name: data.name, properties: { icon: data.properties.static_icon_image || "", drag_icon: data.properties.squared_image || "", drag_left_png: data.properties.drag_left_png || "", middle_png: data.properties.middle_png || "", drag_right_png: data.properties.drag_right_png || "" } });
          }
          if (suitItems.skin.length) {
            const detail = { code: 0, data: { item_id: item.item_id, kind: "cached", name: item.name, suit_items: suitItems, splashes: item.splashes && item.splashes.length ? await enrichSplashes(item.splashes) : null } };
            const found = [...new Set(suitItems.skin.map(entry => entry.properties && entry.properties.color_mode).filter(mode => mode === "light" || mode === "dark"))];
            modes = found.length === 2 ? found : [];
            ok = true;
            cachePut(detailCache, item.item_id, detail);
          } else if (seq === chooseSeq) toast("缓存套装素材已失效");
        } else if (item.kind === "dlc") {
          const detail = await probeDlc(item);
          if (detail) {
            const skins = detail.data.suit_items.skin;
            const found = [...new Set(skins.map(entry => entry.properties && entry.properties.color_mode).filter(mode => mode === "light" || mode === "dark"))];
            modes = found.length === 2 ? found : [];
            ok = true;
            cachePut(detailCache, item.item_id, detail);
          } else if (seq === chooseSeq) toast("该收藏集没有主题套装");
        } else {
        // 直连 api.bilibili.com（CORS 已允许 app.bilibili.com 源），
        // 绕开 Surge 脚本内 $httpClient 回调不触发导致皮肤页一直加载中。
        const response = await fetch("https://api.bilibili.com/x/garb/v2/mall/suit/detail?item_id=" + item.item_id + "&_ts=" + Date.now(), { cache: "no-store" });
        const detail = await response.json();
        const skins = detail && detail.code === 0 && detail.data && detail.data.suit_items ? (Array.isArray(detail.data.suit_items.skin) ? detail.data.suit_items.skin : [detail.data.suit_items.skin]) : null;
        if (skins) {
          const spaceBg = Array.isArray(detail.data.suit_items.space_bg) ? detail.data.suit_items.space_bg[0] : detail.data.suit_items.space_bg;
          const properties = spaceBg && spaceBg.properties ? spaceBg.properties : {};
          const splashes = [];
          for (let i = 1; i <= 12; i++) if (properties["image" + i + "_portrait"]) splashes.push({ url: properties["image" + i + "_portrait"], hash: "", size: 0, name: detail.data.name || item.name });
          if (splashes.length) detail.data.splashes = await enrichSplashes(splashes);
          const found = [...new Set(skins.map(entry => entry.properties && entry.properties.color_mode).filter(mode => mode === "light" || mode === "dark"))];
          modes = found.length === 2 ? found : [];
          ok = true;
          cachePut(detailCache, item.item_id, detail);
        }
        }
      } catch {}
      if (ok) cachePut(modeCache, item.item_id, modes);
      if (seq === chooseSeq) applyModes(item, modes);
    }

    function applyModes(item, modes) {
      if (!modes.length && item.item_id === currentId) {
        choose(null);
        return;
      }
      pendingMode = modes.length ? (item.item_id === currentId && modes.includes(currentMode) ? currentMode : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : "";
      showModes(modes);
      save.disabled = false;
    }

    function choose(item) {
      if (saving) return;
      chooseSeq++;
      pending = item && (!pending || item.item_id !== pending.item_id) ? item : null;
      pendingMode = "";
      showModes([]);
      save.disabled = false;
      byId("dock").hidden = !pending;
      document.querySelector("main").classList.toggle("choosing", !!pending);
      if (pending) {
        byId("chosen").textContent = pending.name;
        cover(byId("preview"), pending.cover);
        save.textContent = pending.item_id ? "确认换肤" : "确认恢复";
        if (pending.item_id) probe(pending, chooseSeq);
      }
      grid.querySelectorAll('[aria-pressed="true"], [aria-current="true"], [data-id="' + (pending ? pending.item_id : currentId) + '"]').forEach(mark);
    }

    byId("modes").querySelectorAll("button").forEach(button => {
      button.onclick = () => {
        if (saving) return;
        pendingMode = button.dataset.mode;
        showModes(["light", "dark"]);
      };
    });

    reset.disabled = !currentId;
    reset.onclick = () => choose({ item_id: 0, name: "默认皮肤" });
    cancel.onclick = () => choose(null);
    save.onclick = async () => {
      if (!pending || saving || save.disabled) return;
      saving = true;
      const item = pending;
      const mode = pendingMode;
      const action = item.item_id ? "select?item_id=" + item.item_id + (mode ? "&color_mode=" + mode : "") : "reset";
      save.disabled = cancel.disabled = reset.disabled = true;
      save.textContent = "保存中…";
      let saved = false;
      try {
        const response = await fetch("/bilibiliEx/skin/" + action, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(detailCache.has(item.item_id) ? { detail: detailCache.get(item.item_id) } : {}) });
        const result = await response.json();
        if (!result.ok) throw new Error();
        saved = true;
        currentId = item.item_id;
        currentMode = result.mode || mode;
        byId("current").textContent = result.name || item.name;
        toast(currentId ? "皮肤已保存" : "已恢复默认");
      } catch {
        toast("保存失败，请重试");
      } finally {
        saving = false;
        save.disabled = cancel.disabled = false;
        reset.disabled = !currentId;
        save.textContent = item.item_id ? "确认换肤" : "确认恢复";
        if (saved) choose(null);
      }
    };

    const favKey = item => (item.kind || "suit") + ":" + item.item_id;
    const isFav = item => favorites.some(fav => favKey(fav) === favKey(item));
    async function toggleFav(item, star) {
      const on = !isFav(item);
      favorites = on ? [{ item_id: item.item_id, kind: item.kind, lottery_id: item.lottery_id, name: item.name, cover: item.cover, benefit_ids: item.benefit_ids, splashes: item.splashes }, ...favorites] : favorites.filter(fav => favKey(fav) !== favKey(item));
      grid.querySelectorAll(".fav").forEach(el => { if (el.dataset.key === favKey(item)) { el.textContent = on ? "★" : "☆"; el.classList.toggle("on", on); } });
      if (!on && query && query.group === "10" && !query.keyword && star) star.closest(".item").remove();
      toast(on ? "已收藏" : "已取消收藏");
      try {
        const response = await fetch("/bilibiliEx/skin/favorite", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ item, favorite: on }) });
        const result = await response.json();
        if (!result.ok) throw new Error();
        if (Array.isArray(result.favorites)) favorites = result.favorites;
      } catch { toast("收藏保存失败"); }
    }
    function render(item) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "item";
      button.dataset.id = item.item_id;
      button.innerHTML = '<span class="cover"></span><span class="caption"><span class="clip"></span></span><span class="fav" role="button" aria-label="收藏"></span>';
      cover(button.firstElementChild, item.cover);
      button.querySelector(".clip").textContent = item.name;
      const star = button.querySelector(".fav");
      star.dataset.key = favKey(item);
      star.textContent = isFav(item) ? "★" : "☆";
      star.classList.toggle("on", isFav(item));
      star.onclick = event => { event.stopPropagation(); toggleFav(item, star); };
      button.onclick = () => choose(item);
      mark(button);
      grid.appendChild(button);
    }

    // 实时全量搜索：官方搜索接口不索引活动限定/部分收藏集，
    // 改为并行扫 goods/list 装扮(biz=1)+收藏集(biz=4) 全量索引(ps=100)本地过滤，
    // 最新上架/最新收藏集都在索引里；索引内存缓存 10 分钟。
    let indexCache = null;
    let indexAt = 0;
    async function fetchIndex() {
      if (indexCache && Date.now() - indexAt < 600000) return indexCache;
      const jobs = [];
      for (let anchor = 0; anchor <= 3400; anchor += 100) jobs.push({ biz: 1, anchor });
      for (let anchor = 0; anchor <= 1900; anchor += 100) jobs.push({ biz: 4, anchor });
      const items = [];
      for (let i = 0; i < jobs.length; i += 8) {
        const batch = await Promise.all(jobs.slice(i, i + 8).map(async job => {
          try {
            const response = await fetch("https://api.bilibili.com/x/garb/vas/goods/list?anchor_id=" + job.anchor + "&ps=100&biz_type=" + job.biz + "&group_id_v2=0&sort_type=2&_ts=" + Date.now(), { cache: "no-store" });
            const body = await response.json();
            return { biz: job.biz, list: body && body.code === 0 && body.data && Array.isArray(body.data.list) ? body.data.list : [] };
          } catch { return { biz: job.biz, list: [] }; }
        }));
        for (const entry of batch) for (const item of entry.list) {
          if (!item || !item.item_id || !item.name) continue;
          items.push(entry.biz === 4
            ? { item_id: Number(item.item_id), kind: "dlc", lottery_id: item.sub_item_id || 0, name: item.name, cover: item.cover || "" }
            : { item_id: Number(item.item_id), name: item.name, cover: item.cover || "" });
        }
        statusText.textContent = "实时索引中… " + Math.min(i + 8, jobs.length) + "/" + jobs.length;
      }
      indexCache = items;
      indexAt = Date.now();
      return items;
    }

    async function load() {
      const state = query;
      if (state.loading || state.done) return;
      state.loading = true;
      retry.hidden = true;
      statusText.textContent = "加载中…";
      try {
        if (!state.keyword && state.group === "10") {
          for (const item of favorites) {
            const dedupe = favKey(item);
            if (state.ids.has(dedupe)) continue;
            state.ids.add(dedupe);
            render(item);
          }
          state.done = true;
          statusText.textContent = favorites.length ? "已经到底了" : "还没有收藏，点卡片右上角 ☆ 收藏";
          return;
        }
        if (state.keyword) {
          const norm = text => String(text || "").toLowerCase().replace(/[\s・·\-—_]/g, "");
          const key = norm(state.keyword);
          const [official, index] = await Promise.all([
            (async () => {
              const out = [];
              for (let pn = 1; pn <= 5; pn++) {
                try {
                  const response = await fetch("https://api.bilibili.com/x/garb/v2/mall/home/search?key_word=" + encodeURIComponent(state.keyword) + "&ps=20&pn=" + pn + "&_ts=" + Date.now(), { cache: "no-store" });
                  const body = await response.json();
                  const list = body && body.code === 0 && body.data && Array.isArray(body.data.list) ? body.data.list : [];
                  for (const item of list) {
                    if (!item || !item.name) continue;
                    if (item.part_id === 6 && item.item_id) out.push({ item_id: Number(item.item_id), name: item.name, cover: (item.properties && item.properties.image_cover) || "" });
                    else if (item.part_id === 0 && item.properties && item.properties.type === "dlc_act" && item.properties.dlc_act_id) out.push({ item_id: Number(item.properties.dlc_act_id), kind: "dlc", name: item.name.replace(/-[^-]*$/, ""), cover: item.properties.image_cover || "" });
                  }
                  if (list.length < 20) break;
                } catch { break; }
              }
              return out;
            })(),
            fetchIndex(),
          ]);
          if (state !== query) return;
          const hits = [...official, ...index.filter(item => norm(item.name).includes(key))];
          for (const item of hits) {
            const dedupe = (item.kind || "suit") + ":" + item.item_id;
            if (!item.item_id || state.ids.has(dedupe)) continue;
            state.ids.add(dedupe);
            render(item);
          }
          state.done = true;
          statusText.textContent = state.ids.size ? "已经到底了" : "没有找到相关套装（活动限定需 ID 或先在活动页捕获）";
          return;
        }
        const url = "https://api.bilibili.com/x/garb/vas/goods/list?anchor_id=" + encodeURIComponent(state.anchor) + "&ps=20&biz_type=" + (state.group === "9" ? "4&group_id_v2=0" : "1&group_id_v2=" + state.group) + "&sort_type=" + state.sort + "&_ts=" + Date.now();
        const response = await fetch(url, { cache: "no-store" });
        const body = await response.json();
        const result = body && body.code === 0 && body.data && Array.isArray(body.data.list)
          ? { ok: true, items: body.data.list.filter(item => item && item.item_id && item.name).map(item => state.group === "9" ? { item_id: item.item_id, kind: "dlc", lottery_id: item.sub_item_id || 0, name: item.name, cover: item.cover || "" } : { item_id: item.item_id, name: item.name, cover: item.cover || "" }), anchor_id: body.data.anchor_id == null ? "" : String(body.data.anchor_id), has_more: body.data.has_more === true || Number(body.data.has_more) === 1 }
          : { ok: false };
        if (state !== query) return;
        if (!result.ok) throw new Error();
        for (const item of result.items) {
          item.item_id = Number(item.item_id);
          const dedupe = (item.kind || "suit") + ":" + item.item_id;
          if (!item.item_id || state.ids.has(dedupe)) continue;
          state.ids.add(dedupe);
          render(item);
        }
        state.anchors.add(state.anchor);
        state.anchor = result.anchor_id;
        state.done = !result.has_more || !state.anchor || state.anchors.has(state.anchor);
        statusText.textContent = state.done ? (state.ids.size ? "已经到底了" : "暂无套装") : "";
        requestAnimationFrame(checkBottom);
      } catch {
        if (state !== query) return;
        statusText.textContent = "加载失败";
        retry.hidden = false;
      } finally {
        state.loading = false;
      }
    }

    function checkBottom() {
      if (!query.loading && !query.done && retry.hidden && byId("tail").getBoundingClientRect().top < window.innerHeight + 200) load();
    }

    function restart(value, group, order) {
      query = { keyword: value, group, sort: order, page: 1, anchor: "", anchors: new Set(), ids: new Set(), loading: false, done: false };
      grid.textContent = "";
      // 限定套官方搜索缺失：活动6套/缓存/收藏命中关键词时置顶（归一化匹配）
      const normName = text => String(text || "").toLowerCase().replace(/[\s・·\-—_]/g, "");
      if (value) for (const cachedTheme of [...favorites, ...cachedThemes]) {
        if (!normName(cachedTheme.name).includes(normName(value)) && String(cachedTheme.item_id) !== value) continue;
        const key = (cachedTheme.kind || "suit") + ":" + cachedTheme.item_id;
        if (query.ids.has(key)) continue;
        query.ids.add(key);
        render(cachedTheme);
      }
      // 全部页置顶活动限定6套，免得搜不到又找不到入口
      if (!value && group === "0") for (const cachedTheme of cachedThemes.slice(0, 6)) {
        const key = (cachedTheme.kind || "suit") + ":" + cachedTheme.item_id;
        if (query.ids.has(key)) continue;
        query.ids.add(key);
        render(cachedTheme);
      }
      // 活动限定装扮搜索接口不索引，但有套装 ID 时 detail 接口免登录可拉
      if (/^\d{5,}$/.test(value)) {
        const byIdItem = { item_id: Number(value), name: "套装 ID " + value, cover: "" };
        query.ids.add("suit:" + byIdItem.item_id);
        render(byIdItem);
      }
      for (const button of categories.children) button.setAttribute("aria-pressed", !value && button.value === group);
      favCat.setAttribute("aria-pressed", !value && group === "10");
      catToggle.classList.toggle("on", !value && group !== "10");
      if (group !== "10") { const active = [...categories.children].find(button => button.value === group); if (active) catCurrent.textContent = active.textContent; }
      for (const button of sort.children) button.setAttribute("aria-pressed", !value && button.value === order);
      window.scrollTo(0, 0);
      load();
    }

    function closeSearch() {
      form.hidden = true;
      search.setAttribute("aria-expanded", "false");
      keyword.value = "";
    }

    search.onclick = () => {
      if (form.hidden) {
        form.hidden = false;
        search.setAttribute("aria-expanded", "true");
        keyword.focus();
      } else {
        closeSearch();
        if (query.keyword) restart("", query.group, query.sort);
      }
    };
    form.onsubmit = event => {
      event.preventDefault();
      keyword.blur();
      restart(keyword.value.trim(), query.group, query.sort);
    };
    keyword.oninput = () => {
      if (!keyword.value && query.keyword) restart("", query.group, query.sort);
    };
    function setDrawer(open) {
      categories.hidden = !open;
      catToggle.setAttribute("aria-expanded", open);
    }
    catToggle.onclick = () => setDrawer(categories.hidden);
    favCat.onclick = () => {
      closeSearch();
      setDrawer(false);
      // 切换式：已在收藏页再点一次，直接退回进入收藏前的分类，不用重开收纳栏选
      if (favCat.getAttribute("aria-pressed") === "true") restart("", lastGroup, query.sort);
      else {
        if (query.group !== "10") lastGroup = query.group;
        restart("", "10", query.sort);
      }
    };
    for (const row of [categories, sort]) {
      for (const button of row.children) {
        button.onclick = () => {
          closeSearch();
          if (row === categories) setDrawer(false);
          if (button.getAttribute("aria-pressed") === "true") return;
          if (row === categories) { lastGroup = button.value; restart("", button.value, query.sort); }
          else restart("", query.group, button.value);
        };
      }
    }
    retry.onclick = load;
    window.addEventListener("scroll", checkBottom, { passive: true });
    window.addEventListener("resize", checkBottom);
    healCurrentSplashes();
    restart("", "0", "2"); // 默认最新：官方接口实时拉，最新装扮排最前
  </script>
</body>
</html>`;
}

function main() {
	const url = new URL($request.url);
	const pathname = url.pathname;
	if (pathname === "/bilibiliEx/save") {
		const values = currentValues();
		const before = {
			mineServices: [...values.mineServices],
			homeTabs: [...values.homeTabs],
			topMore: [...values.topMore],
			bottomTabs: [...values.bottomTabs],
		};
		const incoming = {};
		for (const [key, value] of url.searchParams) {
			if (["mineServices", "moreServices", "homeTabs", "topMore", "bottomTabs"].includes(key)) incoming[key] = JSON.parse(value);
			else incoming[key] = Number(value);
		}
		applyValues(values, incoming);
		const tabCatalog = readTabCatalog();
		const catalogs = {
			mineServices: readCatalog().mine.map(item => item.id),
			homeTabs: tabCatalog.tab.map(item => item.id),
			topMore: tabCatalog.topMore.map(item => item.id),
			bottomTabs: bottomCatalogItems().map(item => item.id),
		};
		for (const key of Object.keys(catalogs)) {
			const rendered = catalogs[key];
			if (!rendered.length) {
				values[key] = before[key];
			} else if (key === "bottomTabs") {
				const preserved = before[key].filter(id => !rendered.includes(id));
				const picked = values[key].filter(id => id !== "我的Bottom" && !preserved.includes(id));
				values[key] = [...preserved, ...picked].slice(0, 4);
				values[key].push("我的Bottom");
			} else {
				values[key] = [...values[key], ...before[key].filter(id => !rendered.includes(id))];
			}
		}
		const ok = $persistentStore.write(JSON.stringify(values), SETTINGS_KEY) !== false;
		reply(ok ? 200 : 500, "application/json", JSON.stringify({ ok }));
		return;
	}
	if (pathname === "/bilibiliEx/reset") {
		const ok = $persistentStore.write(null, SETTINGS_KEY) !== false;
		reply(ok ? 200 : 500, "application/json", JSON.stringify({ ok }));
		return;
	}
	if (pathname.startsWith("/bilibiliEx/skin/") && !currentValues().unlockPaidGarment) {
		reply(404, "application/json", JSON.stringify({ ok: false }));
		return;
	}
	if (pathname === "/bilibiliEx/skin/") {
		reply(200, "text/html; charset=utf-8", renderSkinPage());
		return;
	}
	if (pathname === "/bilibiliEx/skin/list") {
		const anchor = url.searchParams.get("anchor_id") || "";
		const group = url.searchParams.get("group_id_v2") || "0";
		const sort = url.searchParams.get("sort_type") || "0";
		if (!/^[0-8]$/.test(group) || !/^[0-2]$/.test(sort)) {
			reply(400, "application/json", JSON.stringify({ ok: false }));
			return;
		}
		garbGet(`/x/garb/vas/goods/list?anchor_id=${encodeURIComponent(anchor)}&ps=20&biz_type=1&group_id_v2=${group}&sort_type=${sort}`, body => {
			if (!body || body.code !== 0 || !body.data || !Array.isArray(body.data.list)) {
				reply(500, "application/json", JSON.stringify({ ok: false }));
				return;
			}
			const { list, anchor_id, has_more } = body.data;
			const items = list.filter(item => item && item.item_id && item.name).map(({ item_id, name, cover }) => ({ item_id, name, cover: cover || "" }));
			reply(200, "application/json", JSON.stringify({ ok: true, items, anchor_id: anchor_id == null ? "" : String(anchor_id), has_more: has_more === true || Number(has_more) === 1 }));
		});
		return;
	}
	if (pathname === "/bilibiliEx/skin/search") {
		const pn = Number(url.searchParams.get("pn")) || 1;
		const keyWord = url.searchParams.get("key_word") || "";
		garbGet(`/x/garb/v2/mall/home/search?key_word=${encodeURIComponent(keyWord)}&ps=20&pn=${pn}`, body => {
			if (!body || body.code !== 0 || !body.data) {
				reply(500, "application/json", JSON.stringify({ ok: false }));
				return;
			}
			reply(200, "application/json", JSON.stringify({ ok: true, items: skinItems(body.data.list) }));
		});
		return;
	}
	if (pathname === "/bilibiliEx/skin/detail") {
		const itemId = Number(url.searchParams.get("item_id"));
		garbGet(`/x/garb/v2/mall/suit/detail?item_id=${itemId}`, body => {
			const modes = body && body.code === 0 ? skinModes(body) : null;
			if (!modes) {
				reply(500, "application/json", JSON.stringify({ ok: false }));
				return;
			}
			reply(200, "application/json", JSON.stringify({ ok: true, modes, detail: trimDetail(body) }));
		});
		return;
	}
	if (pathname === "/bilibiliEx/skin/select") {
		const itemId = Number(url.searchParams.get("item_id"));
		const mode = url.searchParams.get("color_mode") === "light" || url.searchParams.get("color_mode") === "dark" ? url.searchParams.get("color_mode") : "";
		let cached = null;
		try {
			const parsed = JSON.parse($request.body || "{}");
			if (parsed && parsed.detail && parsed.detail.data && parsed.detail.data.suit_items) cached = parsed.detail;
		} catch {}
		const saveSkin = skin => {
			const ok = $persistentStore.write(JSON.stringify(skin), SKIN_KEY) !== false;
			reply(ok ? 200 : 500, "application/json", JSON.stringify({ ok, name: skin.name, mode: skin.user_equip.data.color_mode }));
		};
		const finish = detail => {
			const skin = detail ? assembleSkin(detail, mode) : null;
			if (!skin) {
				reply(500, "application/json", JSON.stringify({ ok: false }));
				return;
			}
			saveSkin(skin);
		};
		if (cached) finish(cached);
		else garbGet(`/x/garb/v2/mall/suit/detail?item_id=${itemId}`, body => finish(body && body.code === 0 ? body : null));
		return;
	}
	if (pathname === "/bilibiliEx/skin/splash-meta") {
		let payload = null;
		try { payload = JSON.parse($request.body || "{}"); } catch {}
		const skin = readSkin();
		if (!skin || Number(payload && payload.item_id) !== Number(skin.item_id) || !Array.isArray(payload.splashes)) {
			reply(400, "application/json", JSON.stringify({ ok: false }));
			return;
		}
		const splashes = payload.splashes.filter(x => x && typeof x.url === "string" && /^https:\/\//.test(x.url) && /^[a-f0-9]{32}$/i.test(x.hash || "") && Number(x.size) > 0)
			.slice(0, 12).map(x => ({ url: String(x.url).slice(0, 500), hash: String(x.hash).toLowerCase(), size: Number(x.size), name: typeof x.name === "string" ? x.name.slice(0, 80) : skin.name }));
		if (!splashes.length) {
			reply(400, "application/json", JSON.stringify({ ok: false }));
			return;
		}
		skin.splashes = splashes;
		const ok = $persistentStore.write(JSON.stringify(skin), SKIN_KEY) !== false;
		reply(ok ? 200 : 500, "application/json", JSON.stringify({ ok }));
		return;
	}
	if (pathname === "/bilibiliEx/skin/favorite") {
		let payload = null;
		try { payload = JSON.parse($request.body || "{}"); } catch {}
		const item = sanitizeFavorite(payload && payload.item);
		if (!item) {
			reply(400, "application/json", JSON.stringify({ ok: false }));
			return;
		}
		const key = (item.kind || "suit") + ":" + item.item_id;
		let favorites = readFavorites().filter(fav => ((fav.kind || "suit") + ":" + fav.item_id) !== key);
		if (payload.favorite) favorites = [item, ...favorites].slice(0, 200);
		const ok = $persistentStore.write(JSON.stringify(favorites), FAVORITES_KEY) !== false;
		reply(ok ? 200 : 500, "application/json", JSON.stringify({ ok, favorites }));
		return;
	}
	if (pathname === "/bilibiliEx/skin/reset") {
		const ok = $persistentStore.write(null, SKIN_KEY) !== false;
		reply(ok ? 200 : 500, "application/json", JSON.stringify({ ok }));
		return;
	}
	if (pathname === "/bilibiliEx/") {
		reply(200, "text/html; charset=utf-8", renderPage(currentValues()));
		return;
	}
	$done({});
}

main();
