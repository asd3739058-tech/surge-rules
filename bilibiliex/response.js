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
const PCDN_HOSTS = [
	"upos-sz-mirrorali.bilivideo.com",
	"upos-sz-mirroralib.bilivideo.com",
	"upos-sz-mirroralio1.bilivideo.com",
	"upos-sz-mirroraliov.bilivideo.com",
	"upos-sz-mirrorcos.bilivideo.com",
	"upos-sz-mirrorcosb.bilivideo.com",
	"upos-sz-mirrorcoso1.bilivideo.com",
	"upos-sz-mirrorcosov.bilivideo.com",
];

function classifyCdn(url) {
	if (/^\/v\d\/resource\//.test(url.pathname) && (/^(\d{1,3}\.){3}\d{1,3}$/.test(url.hostname) || url.hostname.endsWith(".mcdn.bilivideo.cn") || url.hostname.endsWith(".mcdn.bilivideo.com") || url.hostname.endsWith(".mcdn.bilivideo.net"))) return 4;
	if (url.hostname.endsWith(".mountaintoys.cn") && url.pathname.startsWith("/v1/resource/")) return 5;
	if (url.pathname.startsWith("/upgcxcode/")) {
		const os = url.searchParams.get("os") || "";
		if (url.hostname === "upos-sz-mirror14b.bilivideo.com" || ["mcdn", "302ppio", "bcache"].includes(os)) return 2;
		if (/^(?:upos-\w+-(?!302)[^.]+|(?:upos|proxy)-tf-[^.]+)\.(?:bilivideo|akamaized)\.(?:com|net)$/.test(url.hostname)) return url.hostname.includes("mirror") ? 1 : 3;
		return 2;
	}
	return 6;
}

function rewriteCdn(raw, host) {
	let url;
	try {
		url = new URL(raw);
	} catch {
		return { url: raw, priority: 6, hostname: null };
	}
	const priority = classifyCdn(url);
	const hostname = url.hostname;
	if (priority === 2 || (priority === 1 && /^upos-\w+-mirror(?!cos|ali)/.test(url.hostname))) {
		url.protocol = "http:";
		url.port = "";
		url.hostname = host;
		return { url: url.href, priority, hostname };
	}
	if (priority === 4) {
		const next = new URL("http://proxy-tf-all-ws.bilivideo.com/");
		next.searchParams.set("url", url.href);
		return { url: next.href, priority, hostname };
	}
	return { url: raw, priority, hostname };
}

function optimizeUrlList(urls, host) {
	const items = urls.map((raw, index) => ({ ...rewriteCdn(raw, host), raw, index }));
	const existingHosts = new Set([host]);
	let mirrorLike = null;
	for (const item of items) {
		if (item.priority === 1 || item.priority === 2) {
			existingHosts.add(item.hostname);
			if (!mirrorLike) mirrorLike = item.raw;
		}
	}
	let availableHosts = null;
	for (const item of items) {
		if (item.priority !== 5) continue;
		if (!availableHosts) {
			availableHosts = [
				"upos-sz-mirrorcos.bilivideo.com",
				"upos-sz-mirrorcosb.bilivideo.com",
				"upos-sz-mirrorcoso1.bilivideo.com",
				"upos-sz-mirrorali.bilivideo.com",
				"upos-sz-mirroralib.bilivideo.com",
				"upos-sz-mirroralio1.bilivideo.com",
			].filter(candidate => !existingHosts.has(candidate));
		}
		const nextHost = availableHosts.pop();
		if (mirrorLike && nextHost) {
			const next = new URL(mirrorLike);
			next.protocol = "http:";
			next.port = "";
			next.hostname = nextHost;
			item.url = next.href;
		}
	}
	return items
		.sort((a, b) => a.priority - b.priority || a.index - b.index)
		.map(item => item.url);
}

function optimizePreloadUri(raw, host) {
	if (typeof raw !== "string" || !raw.startsWith("bilibili:") || !raw.includes("player_preload=")) return raw;
	let url;
	let preload;
	try {
		url = new URL(raw);
		preload = JSON.parse(url.searchParams.get("player_preload"));
	} catch {
		return raw;
	}
	const dash = preload && preload.dash;
	if (!dash || typeof dash !== "object") return raw;
	const resources = [];
	if (Array.isArray(dash.video)) resources.push(...dash.video);
	if (Array.isArray(dash.audio)) resources.push(...dash.audio);
	if (dash.dolby && Array.isArray(dash.dolby.audio)) resources.push(...dash.dolby.audio);
	if (dash.solution && typeof dash.solution === "object") {
		for (const value of Object.values(dash.solution)) {
			if (value && Array.isArray(value.video)) resources.push(...value.video);
		}
	}
	let changed = false;
	for (const resource of resources) {
		if (!resource || typeof resource.base_url !== "string") continue;
		const original = [resource.base_url, ...(Array.isArray(resource.backup_url) ? resource.backup_url.filter(item => typeof item === "string") : [])];
		const sorted = optimizeUrlList(original, host);
		if (sorted.every((item, index) => item === original[index])) continue;
		resource.base_url = sorted[0];
		resource.backup_url = sorted.slice(1);
		changed = true;
	}
	if (!changed) return raw;
	url.searchParams.set("player_preload", JSON.stringify(preload));
	return url.href;
}

function runAdblockResponse(url) {
	const textDecoder = new TextDecoder();
	const textEncoder = new TextEncoder();

	const DEFAULT_GRPC_SETTINGS = {
		dmCommand: true,
		followingHotTopics: true,
		followingMostVisited: true,
		followingMostVisitedLiveOnly: false,
		hideSearchGamePromo: true,
		hideSearchRelated: true,
		unlockPaidGarment: true,
		cdnOptimize: true,
		pcdnHost: 0,
	};

	function applyGrpcSettings(settings, values) {
		if (!values || typeof values !== "object") return;
		for (const key of Object.keys(DEFAULT_GRPC_SETTINGS)) {
			if (!(key in values)) continue;
			const value = values[key];
			if (key === "pcdnHost") {
				settings[key] = Number.isInteger(value) && value >= 0 && value < PCDN_HOSTS.length ? value : settings[key];
			} else {
				settings[key] = value === true || value === 1;
			}
		}
	}

	function fixHeaders(requestHeaders, responseHeaders) {
		const ua = String(requestHeaders["User-Agent"] ?? requestHeaders["user-agent"] ?? "");
		if (ua.includes("bili-universal/")) {
			if (requestHeaders["x-bili-moss-engine-type"] === "1" && responseHeaders["grpc-status"] === undefined) responseHeaders["grpc-status"] = "0";
			if (requestHeaders["X-Bili-Moss-Engine-Type"] === "1" && responseHeaders["Grpc-Status"] === undefined) responseHeaders["Grpc-Status"] = "0";
		}
		return responseHeaders;
	}

	function grpcDecode(bytes) {
		let body = bytes.subarray(5);
		if (bytes[0] === 1) body = $utils.ungzip(body);
		return body || null;
	}

	const parseCache = new WeakMap();

	function parseFields(bytes) {
		const hit = parseCache.get(bytes);
		if (hit) return hit;
		const fields = [];
		let pos = 0;
		while (pos < bytes.length) {
			const start = pos;
			let tag = 0;
			let shift = 0;
			for (;;) {
				const byte = bytes[pos++];
				tag |= (byte & 0x7f) << shift;
				if (!(byte & 0x80)) break;
				shift += 7;
			}
			const no = tag >>> 3;
			const wt = tag & 7;
			if (wt === 0) {
				let value = 0n;
				let valueShift = 0n;
				for (;;) {
					const byte = bytes[pos++];
					value |= BigInt(byte & 0x7f) << valueShift;
					if (!(byte & 0x80)) break;
					valueShift += 7n;
				}
				fields.push({ no, wt, value, raw: bytes.subarray(start, pos) });
			} else if (wt === 2) {
				let length = 0;
				shift = 0;
				for (;;) {
					const byte = bytes[pos++];
					length |= (byte & 0x7f) << shift;
					if (!(byte & 0x80)) break;
					shift += 7;
				}
				fields.push({ no, wt, value: bytes.subarray(pos, pos + length), raw: bytes.subarray(start, pos + length) });
				pos += length;
			} else if (wt === 1) {
				fields.push({ no, wt, value: bytes.subarray(pos, pos + 8), raw: bytes.subarray(start, pos + 8) });
				pos += 8;
			} else if (wt === 5) {
				fields.push({ no, wt, value: bytes.subarray(pos, pos + 4), raw: bytes.subarray(start, pos + 4) });
				pos += 4;
			} else {
				throw new Error(`Unsupported wire type ${wt}`);
			}
		}
		parseCache.set(bytes, fields);
		return fields;
	}

	function varintBytes(value) {
		const out = [];
		let remaining = BigInt(value);
		for (;;) {
			const byte = Number(remaining & 0x7fn);
			remaining >>= 7n;
			if (remaining === 0n) {
				out.push(byte);
				return Uint8Array.from(out);
			}
			out.push(byte | 0x80);
		}
	}

	function serializeFields(fields, offset = 0) {
		const parts = [];
		let total = offset;
		for (const field of fields) {
			if (field.raw) {
				parts.push(field.raw);
				total += field.raw.length;
				continue;
			}
			const tag = varintBytes((BigInt(field.no) << 3n) | BigInt(field.wt));
			parts.push(tag);
			total += tag.length;
			if (field.wt === 0) {
				const value = varintBytes(field.value);
				parts.push(value);
				total += value.length;
			} else {
				const length = varintBytes(field.value.length);
				parts.push(length, field.value);
				total += length.length + field.value.length;
			}
		}
		const out = new Uint8Array(total);
		let pos = offset;
		for (const part of parts) {
			out.set(part, pos);
			pos += part.length;
		}
		return out;
	}

	function getVarint(fields, no) {
		const field = fields.find(item => item.no === no && item.wt === 0);
		return field ? Number(field.value) : undefined;
	}

	function getString(fields, no) {
		const field = fields.find(item => item.no === no && item.wt === 2);
		return field ? textDecoder.decode(field.value) : undefined;
	}

	function hasField(fields, no) {
		return fields.some(item => item.no === no);
	}

	let changeCount = 0;

	function removeFields(fields, no) {
		if (!fields.some(item => item.no === no)) return fields;
		changeCount++;
		return fields.filter(item => item.no !== no);
	}

	function editMessage(fields, no, edit) {
		let changed = false;
		const out = [];
		for (const field of fields) {
			if (field.no !== no || field.wt !== 2) {
				out.push(field);
				continue;
			}
			const sub = parseFields(field.value);
			const before = changeCount;
			const edited = edit(sub);
			if (edited === null) {
				changed = true;
				continue;
			}
			if (edited === sub && changeCount === before) {
				out.push(field);
			} else {
				changed = true;
				out.push({ no: field.no, wt: 2, value: serializeFields(edited) });
			}
		}
		if (!changed) return fields;
		changeCount++;
		return out;
	}

	function filterRepeated(fields, no, keep) {
		const kept = fields.filter(field => field.no !== no || field.wt !== 2 || keep(parseFields(field.value)));
		if (kept.length === fields.length) return fields;
		changeCount++;
		return kept;
	}

	function editRepeated(fields, no, edit) {
		let changed = false;
		const out = fields.map(field => {
			if (field.no !== no || field.wt !== 2) return field;
			const sub = parseFields(field.value);
			const before = changeCount;
			const edited = edit(sub);
			if (edited === sub && changeCount === before) return field;
			changed = true;
			return { no: field.no, wt: 2, value: serializeFields(edited) };
		});
		if (!changed) return fields;
		changeCount++;
		return out;
	}

	const GRPC_HOSTS = ["grpc.bilibili.com", "grpc.biliapi.net", "app.biliapi.net", "app.bilibili.com", "app.biliapi.com"];
	const COMMERCIAL_URL = /https?:\/\/(?:b23\.tv\/(?:cm|mall)|cm\.bilibili\.com\/ad-showcase-h5\/?#\/goods-select)/i;

	// 强特征：播放页广告卡副标题固定格式“广告·57播放”，标题只有“红果”二字，
	// 旧正则“红果短剧|红果免费”漏网（2026-12-30 实机三例）。不用裸“广告/红果”，
	// 只认“广告·<数字>播放”或“红果+(广告|短剧|下载|免费)”组合，防误杀简介。
	const RELATE_AD_TEXT = /广告\s*[·・•]\s*[\d.]+\s*万?\s*播放|红果[^]{0,24}(?:广告|短剧|下载|免费)|创作推广|立即下载|cm\.bilibili\.com|b23\.tv\/cm/i;
	function deepTextHasAd(fields, depth) {
		if (depth > 6) return false;
		for (const field of fields) {
			if (field.wt !== 2 || !field.value || field.value.length > 20000) continue;
			let text = "";
			try { text = textDecoder.decode(field.value); } catch { continue; }
			if (RELATE_AD_TEXT.test(text)) return true;
			if (field.value.length > 2) {
				try { if (deepTextHasAd(parseFields(field.value), depth + 1)) return true; } catch {}
			}
		}
		return false;
	}
	function extractDeepText(fields, depth, out) {
		out = out || [];
		if (depth > 6 || out.join(" ").length > 4000) return out;
		for (const field of fields) {
			if (field.wt !== 2 || !field.value || field.value.length > 20000) continue;
			try {
				const text = textDecoder.decode(field.value);
				if (/[\u4e00-\u9fff]/.test(text) && text.length < 500) out.push(text);
			} catch {}
			if (field.value.length > 2) {
				try { extractDeepText(parseFields(field.value), depth + 1, out); } catch {}
			}
		}
		return out;
	}
	function recordViewDiag(tag, diag) {
		try { $persistentStore.write(JSON.stringify({ ts: Date.now(), ...diag }), "BiliBiliEx.ViewDiag." + tag); } catch {}
	}

	function isLegacyRelateAd(item) {
		const goto = getString(item, 7);
		return goto === "cm" || goto === "game" || hasField(item, 28) || Boolean(getString(item, 32)) || deepTextHasAd(item, 0);
	}

	function isUnifiedRelateAd(card) {
		if ([4, 5, 11].includes(getVarint(card, 1))) return true;
		if (hasField(card, 11)) return true;
		if (deepTextHasAd(card, 0)) return true;
		const basicInfo = card.find(field => field.no === 12 && field.wt === 2);
		return Boolean(basicInfo) && Boolean(getString(parseFields(basicInfo.value), 6));
	}

	function isCommercialUrl(value) {
		return COMMERCIAL_URL.test(String(value ?? ""));
	}

	function urlEntryIsCommercial(entry) {
		if (isCommercialUrl(getString(entry, 1))) return true;
		const link = entry.find(field => field.no === 2 && field.wt === 2);
		if (!link) return false;
		const linkFields = parseFields(link.value);
		return isCommercialUrl(getString(linkFields, 4)) || isCommercialUrl(getString(linkFields, 13));
	}

	function isCommercialReply(reply) {
		const content = reply.find(field => field.no === 12 && field.wt === 2);
		if (!content) return false;
		const contentFields = parseFields(content.value);
		if (isCommercialUrl(getString(contentFields, 1))) return true;
		return contentFields.some(field => field.no === 5 && field.wt === 2 && urlEntryIsCommercial(parseFields(field.value)));
	}

	function cleanReply(reply) {
		let fields = editMessage(reply, 12, content => filterRepeated(content, 5, entry => !urlEntryIsCommercial(entry)));
		fields = editRepeated(fields, 1, cleanReply);
		return fields;
	}

	function removeCommercialReplies(fields, no) {
		return editMessage(fields, no, reply => isCommercialReply(reply) ? null : cleanReply(reply));
	}


	function playerIconFields() {
		try {
			const stored = $persistentStore.read("BiliBiliEx.Skin");
			if (!stored) return null;
			const playerIcon = JSON.parse(stored).player_icon;
			if (!playerIcon) return null;
			const keys = ["url1", "hash1", "url2", "hash2", "drag_left_png", "middle_png", "drag_right_png"];
			const out = [];
			keys.forEach((key, index) => {
				if (playerIcon[key]) out.push({ no: index + 1, wt: 2, value: textEncoder.encode(playerIcon[key]) });
			});
			return out.length ? out : null;
		} catch {
			return null;
		}
	}

	function optimizeResource(fields, baseNo, backupNo, host) {
		const base = fields.find(field => field.no === baseNo && field.wt === 2);
		if (!base) return fields;
		const original = [
			textDecoder.decode(base.value),
			...fields.filter(field => field.no === backupNo && field.wt === 2).map(field => textDecoder.decode(field.value)),
		];
		const sorted = optimizeUrlList(original, host);
		if (sorted.every((url, index) => url === original[index])) return fields;
		const out = [];
		let inserted = false;
		for (const field of fields) {
			if (field.no === baseNo || field.no === backupNo) {
				if (!inserted) {
					out.push({ no: baseNo, wt: 2, value: textEncoder.encode(sorted[0]) });
					for (const url of sorted.slice(1)) out.push({ no: backupNo, wt: 2, value: textEncoder.encode(url) });
					inserted = true;
				}
				continue;
			}
			out.push(field);
		}
		return out;
	}

	function optimizeStream(stream, host) {
		let edited = editMessage(stream, 2, dash => optimizeResource(dash, 1, 2, host));
		edited = editMessage(edited, 3, segment => editRepeated(segment, 1, item => optimizeResource(item, 4, 5, host)));
		edited = editMessage(edited, 4, multi => editRepeated(multi, 1, dash => optimizeResource(dash, 1, 2, host)));
		return edited;
	}

	const PRELOAD_NEEDLE = textEncoder.encode("player_preload=");

	function containsPreload(bytes) {
		let from = 0;
		for (;;) {
			const i = bytes.indexOf(PRELOAD_NEEDLE[0], from);
			if (i < 0 || i + PRELOAD_NEEDLE.length > bytes.length) return false;
			let matched = true;
			for (let j = 1; j < PRELOAD_NEEDLE.length; j++) {
				if (bytes[i + j] !== PRELOAD_NEEDLE[j]) {
					matched = false;
					break;
				}
			}
			if (matched) return true;
			from = i + 1;
		}
	}

	const URI_PREFIX = textEncoder.encode("bilibili:");

	function optimizePreloadFields(fields, host, depth, cache) {
		let changed = false;
		const out = fields.map(field => {
			if (field.wt !== 2 || !containsPreload(field.value)) return field;
			if (field.value.length >= URI_PREFIX.length && URI_PREFIX.every((byte, index) => field.value[index] === byte)) {
				const text = textDecoder.decode(field.value);
				let hit = cache.get(text);
				if (hit === undefined) {
					const next = optimizePreloadUri(text, host);
					hit = next === text ? null : textEncoder.encode(next);
					cache.set(text, hit);
				}
				if (hit) {
					changed = true;
					return { no: field.no, wt: 2, value: hit };
				}
				return field;
			}
			if (depth < 10 && field.value.length > 2) {
				try {
					const sub = parseFields(field.value);
					const edited = optimizePreloadFields(sub, host, depth + 1, cache);
					if (edited !== sub) {
						changed = true;
						return { no: field.no, wt: 2, value: serializeFields(edited) };
					}
				} catch {}
			}
			return field;
		});
		return changed ? out : fields;
	}

	function optimizePreload(fields, host) {
		const edited = optimizePreloadFields(fields, host, 0, new Map());
		if (edited !== fields) changeCount++;
		return edited;
	}

	function optimizeVod(vod, host) {
		let edited = editRepeated(vod, 5, stream => optimizeStream(stream, host));
		edited = editRepeated(edited, 6, item => optimizeResource(item, 2, 3, host));
		edited = editMessage(edited, 7, dolby => editRepeated(dolby, 2, item => optimizeResource(item, 2, 3, host)));
		edited = editMessage(edited, 9, lossLess => editMessage(lossLess, 2, item => optimizeResource(item, 2, 3, host)));
		edited = editRepeated(edited, 14, entry => editMessage(entry, 2, solution => editRepeated(solution, 1, stream => optimizeStream(stream, host))));
		return edited;
	}


	function normalizeBackgroundPlay(conf) {
		if (getVarint(conf, 1) && !getVarint(conf, 2)) return conf;
		let edited = removeFields(removeFields(conf, 1), 2);
		edited = removeFields(edited, 3);
		edited.push({ no: 1, wt: 0, value: 1n });
		changeCount++;
		return edited;
	}

	function processGrpc(rawBody, settings, service, method) {
		const host = PCDN_HOSTS[settings.pcdnHost] || PCDN_HOSTS[0];
		let fields;

		switch (service) {
			case "bilibili.app.playurl.v1.PlayURL":
				if (method === "PlayView") {
					fields = parseFields(rawBody);
					if (settings.cdnOptimize) fields = editMessage(fields, 1, vod => optimizeVod(vod, host));
					fields = editMessage(fields, 5, playArc => editMessage(playArc, 1, normalizeBackgroundPlay));
					return fields;
				}
				break;

			case "bilibili.app.playerunite.v1.Player":
				if (method === "PlayViewUnite") {
					fields = parseFields(rawBody);
					if (settings.cdnOptimize) fields = editMessage(fields, 1, vod => optimizeVod(vod, host));
					{
						const before = changeCount;
						try {
							fields = editMessage(fields, 2, playArcConf => editRepeated(playArcConf, 1, entry => {
								if (getVarint(entry, 1) !== 9) return entry;
								return editMessage(entry, 2, normalizeBackgroundPlay);
							}));
						} catch {
							changeCount = before;
						}
					}
					fields = editMessage(fields, 9, viewInfo => removeFields(viewInfo, 2));
					fields = editMessage(fields, 10, fragmentVideo => filterRepeated(fragmentVideo, 1, item => {
						const info = item.find(field => field.no === 1 && field.wt === 2);
						return !info || getVarint(parseFields(info.value), 3) !== 1;
					}));
					return fields;
				}
				break;

			case "bilibili.app.show.v1.Popular":
				if (method === "Index") {
					fields = parseFields(rawBody);
					fields = optimizePreload(fields, host);
					return fields;
				}
				break;

			case "bilibili.app.dynamic.v2.Dynamic":
				if (method === "DynAll") {
					fields = parseFields(rawBody);
					if (settings.cdnOptimize) fields = optimizePreload(fields, host);
					if (settings.followingHotTopics) fields = removeFields(fields, 3);
					if (settings.followingMostVisited) {
						fields = removeFields(fields, 2);
					} else if (settings.followingMostVisitedLiveOnly) {
						fields = editMessage(fields, 2, upList => {
							const list = upList.filter(field => field.no === 2 && field.wt === 2);
							const listSecond = upList.filter(field => field.no === 10 && field.wt === 2);
							if (!list.length && !listSecond.length) return null;
							const kept = [...list, ...listSecond]
								.filter(field => getVarint(parseFields(field.value), 10) === 1)
								.map(field => ({ no: 2, wt: 2, value: field.value }));
							return kept.length ? [...removeFields(removeFields(upList, 2), 10), ...kept] : null;
						});
					}
					fields = editMessage(fields, 1, dynamicList => filterRepeated(dynamicList, 1, item => getVarint(item, 1) !== 15));
					return fields;
				}
				if (method === "DynVideo") {
					fields = parseFields(rawBody);
					if (settings.cdnOptimize) fields = optimizePreload(fields, host);
					fields = editMessage(fields, 1, dynamicList => filterRepeated(dynamicList, 1, item => getVarint(item, 1) !== 15));
					if (settings.followingMostVisited) fields = removeFields(fields, 2);
					return fields;
				}
				if (method === "DynAllPersonal" || method === "DynVideoPersonal") {
					fields = parseFields(rawBody);
					fields = optimizePreload(fields, host);
					return fields;
				}
				break;

			case "bilibili.app.interface.v1.History":
				if (method === "CursorV2") {
					fields = parseFields(rawBody);
					fields = optimizePreload(fields, host);
					return fields;
				}
				break;

			case "bilibili.app.view.v1.View":
				if (method === "View") {
					fields = parseFields(rawBody);
					if (settings.cdnOptimize) fields = optimizePreload(fields, host);
					fields = removeFields(fields, 30);
					fields = filterRepeated(fields, 10, item => !isLegacyRelateAd(item));
					fields = removeFields(removeFields(removeFields(fields, 31), 41), 48);
					fields = editMessage(fields, 32, item => getVarint(item, 2) === 3 || hasField(item, 11) ? null : item);
					return fields;
				}
				if (method === "RelatesFeed" || method === "PlayerRelates") {
					fields = parseFields(rawBody);
					if (settings.cdnOptimize) fields = optimizePreload(fields, host);
					fields = filterRepeated(fields, 1, item => !isLegacyRelateAd(item));
					return fields;
				}
				if (method === "ViewProgress") {
					fields = parseFields(rawBody);
					fields = removeFields(fields, 1);
					return fields;
				}
				if (method === "TFInfo") {
					fields = parseFields(rawBody);
					if (getVarint(fields, 1)) fields = removeFields(removeFields(fields, 2), 3);
					return fields;
				}
				break;

			case "bilibili.app.viewunite.v1.View":
				if (method === "View") {
					fields = parseFields(rawBody);
					if (settings.cdnOptimize) fields = optimizePreload(fields, host);
					fields = removeFields(fields, 7);
					{
						// 广告卡在播放器下方、tab 上方，可能不在 tab relate 内而在顶层
						// supplement/cm 类字段。核心字段白名单保护，其余 wt2 命中强特征删。
						const VIEW_TOP_KEEP = [1, 2, 3, 4, 5, 8, 9, 10];
						const topDiag = fields.filter(f => f.wt === 2).map(f => {
							const hit = deepTextHasAd([f], 0);
							return { no: f.no, len: f.value.length, hit, sample: hit ? extractDeepText([f], 0).join(" | ").slice(0, 120) : "" };
						});
						const beforeTop = fields.length;
						fields = fields.filter(f => VIEW_TOP_KEEP.includes(f.no) || f.wt !== 2 || !deepTextHasAd([f], 0));
						if (fields.length !== beforeTop) changeCount++;
						recordViewDiag("View", { top: topDiag });
					}
					const playerIcon = settings.unlockPaidGarment ? playerIconFields() : null;
					if (playerIcon) {
						fields = editMessage(fields, 1, viewBase => editMessage(viewBase, 5, config => [
							...removeFields(config, 2),
							{ no: 2, wt: 2, value: serializeFields(playerIcon) },
						]));
					}
					fields = editMessage(fields, 5, tab => {
						let changed = false;
						const out = tab.map(field => {
							if (field.no !== 1 || field.wt !== 2) return field;
							const sub = parseFields(field.value);
							const edited = editMessage(sub, 2, relate => {
								const orig = relate.filter(item => item.no === 2 && item.wt === 2);
								if (!orig.length) return relate;
								console.log(`bilibiliEx view tab card types: ${orig.map(item => getVarint(parseFields(item.value), 1)).join(",")}`);
								const kept = orig.map(item => {
									const card = parseFields(item.value);
									if (getVarint(card, 1) !== 28) return item;
									const cleaned = editMessage(card, 22, list => filterRepeated(list, 1, entry => !isUnifiedRelateAd(entry)));
									return cleaned === card ? item : { no: item.no, wt: 2, value: serializeFields(cleaned) };
								}).filter(item => { const card = parseFields(item.value); const type = getVarint(card, 1); return ![18, 29, 55].includes(type) && (type === 28 || !deepTextHasAd(card, 0)); });
								return kept.length === orig.length && kept.every((item, index) => item === orig[index])
									? relate
									: [...removeFields(relate, 2), ...kept];
							});
							if (edited === sub) return field;
							changed = true;
							return { no: field.no, wt: 2, value: serializeFields(edited) };
						});
						return changed ? out : tab;
					});
					return fields;
				}
				if (method === "AIRelateAsync") {
					fields = parseFields(rawBody);
					if (settings.cdnOptimize) fields = optimizePreload(fields, host);
					fields = removeFields(fields, 1);
					fields = editMessage(fields, 2, list => {
						const cards = list.filter(f => f.no === 1 && f.wt === 2);
						recordViewDiag("AIRelateAsync", { cards: cards.map(f => { const c = parseFields(f.value); const hit = deepTextHasAd(c, 0); return { type: getVarint(c, 1), hit, sample: hit ? extractDeepText(c, 0).join(" | ").slice(0, 120) : "" }; }) });
						const edited = editRepeated(list, 1, card =>
							getVarint(card, 1) === 28 && hasField(card, 22)
								? editMessage(card, 22, relate => filterRepeated(relate, 1, entry => !isUnifiedRelateAd(entry)))
								: card);
						return filterRepeated(edited, 1, card => getVarint(card, 1) === 28 || !deepTextHasAd(card, 0));
					});
					return fields;
				}
				if (method === "RelatesFeed") {
					fields = parseFields(rawBody);
					if (settings.cdnOptimize) fields = optimizePreload(fields, host);
					fields = filterRepeated(fields, 1, item => !isUnifiedRelateAd(item));
					return fields;
				}
				if (method === "ViewProgress") {
					fields = parseFields(rawBody);
					fields = editMessage(fields, 1, progress => removeFields(progress, 1));
					return fields;
				}
				break;

			case "bilibili.community.service.dm.v1.DM":
				if (method === "DmView") {
					fields = parseFields(rawBody);
					if (settings.dmCommand) fields = editRepeated(fields, 22, command => removeFields(command, 1));
					fields = removeFields(fields, 18);
					return fields;
				}
				break;

			case "bilibili.main.community.reply.v1.Reply":
				if (method === "MainList") {
					fields = parseFields(rawBody);
					fields = removeFields(fields, 11);
					fields = filterRepeated(fields, 28, item => getVarint(item, 1) !== 3);
					fields = editRepeated(fields, 2, cleanReply);
					for (const no of [14, 4, 5, 6]) fields = removeCommercialReplies(fields, no);
					return fields;
				}
				if (method === "DetailList") {
					fields = parseFields(rawBody);
					fields = editMessage(fields, 3, cleanReply);
					return fields;
				}
				if (method === "ReplyInfo") {
					fields = parseFields(rawBody);
					fields = editMessage(fields, 1, cleanReply);
					return fields;
				}
				break;

			case "bilibili.main.community.reply.v2.Reply":
				if (method === "SubjectDescription") {
					fields = parseFields(rawBody);
					fields = editMessage(fields, 2, subject => editMessage(subject, 7, list =>
						filterRepeated(list, 1, item => ![5, 8].includes(getVarint(item, 1)))));
					return fields;
				}
				break;

			case "bilibili.pgc.gateway.player.v2.PlayURL":
				if (method === "PlayView") {
					fields = parseFields(rawBody);
					fields = editMessage(fields, 5, playArc => removeFields(playArc, 8));
					fields = editMessage(fields, 6, info => info.some(field => field.no === 3 && field.wt === 2 && field.value.length)
						? info.map(field => field.no === 3 && field.wt === 2 ? { no: field.no, wt: 2, value: new Uint8Array() } : field)
						: info);
					return fields;
				}
				break;

			case "bilibili.polymer.app.search.v1.Search":
				if (method === "SearchAll") {
					fields = parseFields(rawBody);
					if (settings.cdnOptimize) fields = optimizePreload(fields, host);
					fields = filterRepeated(fields, 4, item => {
						if (hasField(item, 25)) return false;
						const type = getString(item, 3);
						return (!settings.hideSearchGamePromo || (!hasField(item, 11) && type !== "pedia_card_pic"))
							&& (!settings.hideSearchRelated || type !== "related_search");
					});
					return fields;
				}
				break;
		}
		return rawBody;
	}

	const settings = { ...DEFAULT_GRPC_SETTINGS };
	if (typeof $argument === "string" && $argument) applyGrpcSettings(settings, JSON.parse($argument));
	const storedSettings = $persistentStore.read("BiliBiliEx.Settings");
	if (storedSettings) applyGrpcSettings(settings, JSON.parse(storedSettings));

	const contentType = ($response.headers?.["Content-Type"] ?? $response.headers?.["content-type"])?.split(";")?.[0];
	if (contentType !== "application/grpc" && contentType !== "application/grpc+proto") {
		console.log(`bilibiliEx grpc skip content-type=${contentType} host=${url.hostname} path=${url.pathname}`);
		return $done({});
	}
	if (!GRPC_HOSTS.includes(url.hostname)) {
		console.log(`bilibiliEx grpc skip host=${url.hostname} path=${url.pathname}`);
		return $done({});
	}

	const [service, method] = url.pathname.split("/").filter(Boolean);
	if (!settings.cdnOptimize) {
		if ((service === "bilibili.app.show.v1.Popular" && method === "Index")
			|| (service === "bilibili.app.dynamic.v2.Dynamic" && (method === "DynAllPersonal" || method === "DynVideoPersonal"))
			|| (service === "bilibili.app.interface.v1.History" && method === "CursorV2")) return $done({});
	}
	let body = $response.body instanceof Uint8Array ? $response.body : new Uint8Array($response.body);
	body = grpcDecode(body);
	if (!body) return $done({});
	changeCount = 0;
	body = processGrpc(body, settings, service, method);
	console.log(`bilibiliEx grpc ${service}/${method} changes=${changeCount}`);
	if (!changeCount || !Array.isArray(body)) return $done({});
	const framed = serializeFields(body, 5);
	new DataView(framed.buffer).setUint32(1, framed.length - 5, false);

	const headers = fixHeaders($request.headers, { ...$response.headers });
	for (const name of ["Content-Length", "content-length", "Transfer-Encoding", "transfer-encoding"]) delete headers[name];
	if (headers["Content-Encoding"]) headers["Content-Encoding"] = "identity";
	if (headers["content-encoding"]) headers["content-encoding"] = "identity";
	return $done({ body: framed, headers });
}

function runEnhancedResponse(pathname) {

const SETTINGS_STORAGE_KEY = "BiliBiliEx.Settings";
const DEFAULT_SETTINGS = {
	hideCreatorCenter: true,
	hideMineVip: true,
	unlockPaidGarment: true,
	mineServices: [],
	moreServices: null,
	hideSearchTrending: true,
	hideSearchDiscover: true,
	hideLiveBanner: true,
	homeTabs: ["直播tab", "推荐tab", "hottopic", "bangumi", "bilibili://pgc/cinema-tab"],
	topMore: ["bilibili://main/top_category", "bilibili://search"],
	feedVideoOnly: true,
	hideFeedVertical: true,
	followingHotTopics: true,
	followingMostVisited: true,
	followingMostVisitedLiveOnly: false,
	cdnOptimize: true,
	pcdnHost: 0,
	bottomTabs: ["home", "dynamic", "消息Bottom", "我的Bottom"],
};
const BOTTOM_MESSAGES_TEMPLATE = {
	id: "messages",
	icon: "http://i0.hdslb.com/bfs/archive/93dae0f0fb2c9887effb2840800d5b639be69351.png",
	icon_selected: "http://i0.hdslb.com/bfs/archive/f96bfd9ffea2e51443aed44dba6d76b7b34891c8.png",
	name: "消息",
	uri: "bilibili://im/home_tab",
	tab_id: "消息Bottom",
};

const SKIN_ENTRY_URI = "bilibili://web/general?url=https%3A%2F%2Fapp.bilibili.com%2FbilibiliEx%2Fskin%2F";

const MORE_EX_TEMPLATE = {
	id: 129515498,
	title: "bilibiliEx",
	uri: "bilibili://web/general?url=https%3A%2F%2Fapp.bilibili.com%2FbilibiliEx%2F",
	icon: "https://raw.githubusercontent.com/nekosayax/bilibiliEx/main/icon/setting.png",
	common_op_item: {},
};

function applyValues(settings, values) {
	for (const key of Object.keys(DEFAULT_SETTINGS)) {
		if (typeof DEFAULT_SETTINGS[key] !== "boolean" || !(key in values)) continue;
		settings[key] = values[key] === true || values[key] === 1;
	}
	if (Number.isInteger(values.pcdnHost) && values.pcdnHost >= 0 && values.pcdnHost < PCDN_HOSTS.length) settings.pcdnHost = values.pcdnHost;
	for (const key of ["mineServices", "moreServices", "homeTabs", "topMore", "bottomTabs"]) {
		if (Array.isArray(values[key])) settings[key] = values[key].filter(value => typeof value === "string");
	}
}

function loadSettings() {
	const settings = { ...DEFAULT_SETTINGS };
	if (typeof $argument === "string" && $argument) applyValues(settings, JSON.parse($argument));
	const stored = $persistentStore.read(SETTINGS_STORAGE_KEY);
	if (stored) applyValues(settings, JSON.parse(stored));
	return settings;
}

function fixBottom(data, settings) {
	if (!Array.isArray(data.bottom)) return false;
	const selected = new Set(settings.bottomTabs);
	selected.add("我的Bottom");
	const items = [];
	for (const serverItem of data.bottom) {
		if (serverItem && selected.has(serverItem.tab_id) && !items.some(item => item.tab_id === serverItem.tab_id)) items.push({ ...serverItem });
	}
	items.sort((a, b) => (Number(a.pos) || 0) - (Number(b.pos) || 0));
	if (selected.has("消息Bottom") && !items.some(item => item.tab_id === "消息Bottom")) {
		const mineIndex = items.findIndex(item => item.tab_id === "我的Bottom");
		if (mineIndex >= 0) items.splice(mineIndex, 0, { ...BOTTOM_MESSAGES_TEMPLATE });
		else items.push({ ...BOTTOM_MESSAGES_TEMPLATE });
	}
	let changed = items.length !== data.bottom.length;
	items.forEach((item, index) => {
		if (item.pos !== index + 1) changed = true;
		item.pos = index + 1;
		if (!data.bottom[index] || data.bottom[index].tab_id !== item.tab_id) changed = true;
	});
	if (changed) data.bottom = items;
	return changed;
}

function recordTabCatalog(data) {
	const catalogItems = (list, key) => (Array.isArray(list) ? list : [])
		.filter(item => item && typeof item[key] === "string" && item.name)
		.map((item, index) => ({ id: item[key], title: item.name, pos: Number(item.pos) || index + 1 }))
		.sort((a, b) => a.pos - b.pos)
		.map(({ id, title }) => ({ id, title }));
	let items = catalogItems(data.tab, "tab_id");
	let topMore = catalogItems(data.top_more, "uri");
	let bottom = catalogItems(data.bottom, "tab_id");
	const existing = $persistentStore.read("BiliBiliEx.TabCatalog");
	if (existing && (!items.length || !topMore.length || !bottom.length)) {
		const old = JSON.parse(existing);
		const keep = list => Array.isArray(list) ? list.filter(item => item && typeof item.id === "string") : [];
		if (!items.length) items = keep(old.tab);
		if (!topMore.length) topMore = keep(old.topMore);
		if (!bottom.length) bottom = keep(old.bottom);
	}
	if (!items.length && !topMore.length && !bottom.length) return;
	const text = JSON.stringify({ tab: items, topMore, bottom });
	if (existing !== text) $persistentStore.write(text, "BiliBiliEx.TabCatalog");
}

function fixTop(data, settings) {
	if (!Array.isArray(data.tab)) return false;
	const selected = new Set(settings.homeTabs);
	selected.add("推荐tab");
	const items = [];
	for (const serverItem of data.tab) {
		if (serverItem && selected.has(serverItem.tab_id) && !items.some(item => item.tab_id === serverItem.tab_id)) items.push({ ...serverItem });
	}
	items.sort((a, b) => (Number(a.pos) || 0) - (Number(b.pos) || 0));
	let changed = items.length !== data.tab.length;
	items.forEach((item, index) => {
		if (item.pos !== index + 1) changed = true;
		item.pos = index + 1;
		if (item.tab_id === "推荐tab") {
			if (item.default_selected !== 1) changed = true;
			item.default_selected = 1;
		} else if ("default_selected" in item && item.default_selected !== null) {
			item.default_selected = null;
			changed = true;
		}
		if (!data.tab[index] || data.tab[index].tab_id !== item.tab_id) changed = true;
	});
	if (changed) data.tab = items;
	return changed;
}

function fixTopButtons(data) {
	if (!Array.isArray(data.top)) return false;
	const items = data.top.filter(item => item && item.tab_id === "消息Top").map(item => ({ ...item }));
	let changed = items.length !== data.top.length;
	items.forEach((item, index) => {
		if (item.pos !== index + 1) changed = true;
		item.pos = index + 1;
	});
	if (changed) data.top = items;
	return changed;
}

function isPromotedFeedItem(item) {
	// 创作推广/会员购/App Store 卡有时伪装成普通 av 视频卡：
	// card_goto=av、small_cover_v2、无 ad_info/is_ad，只剩角标文案可识别。
	// 原先靠 Walvez 补充脚本按角标过滤，但 Surge 同一请求只跑第一个
	// http-response 脚本，bilibili-feed 先命中后补充脚本不再执行，故并入此处。
	const texts = [];
	const collect = value => {
		if (value == null) return;
		if (typeof value === "string") { if (value) texts.push(value); return; }
		if (Array.isArray(value)) { for (const entry of value) collect(entry); return; }
		if (typeof value === "object") {
			for (const key of ["text", "title", "desc", "name", "label"]) {
				if (typeof value[key] === "string" && value[key]) texts.push(value[key]);
			}
		}
	};
	collect(item.desc);
	collect(item.desc_button);
	collect(item.cover_right_text);
	collect(item.goto_icon);
	collect(item.badges);
	collect(item.badge);
	if (item.ad_info && typeof item.ad_info === "object") collect(item.ad_info.creative_content);
	const joined = texts.join(" ");
	return ["创作推广", "会员购", "App Store", "立即探索"].some(badge => joined.includes(badge));
}

function fixFeed(data, settings, isStory) {
	if (!Array.isArray(data.items)) return false;
	const host = PCDN_HOSTS[settings.pcdnHost] || PCDN_HOSTS[0];
	if (isStory) {
		const beforeStory = data.items.length;
		data.items = data.items.filter(item => {
			if (!item || typeof item !== "object") return true;
			const cardType = typeof item.card_type === "string" ? item.card_type : "";
			const cardGoto = typeof item.card_goto === "string" ? item.card_goto : "";
			return !(cardType.startsWith("cm_") || cardGoto.startsWith("ad_") || cardGoto.startsWith("vertical_ad") ||
				item.goto === "ad" || item.is_ad === true || item.is_ad === 1 || item.is_ad === "1" ||
				item.ad_info || item.banner_item || isPromotedFeedItem(item));
		});
		let changed = data.items.length !== beforeStory;
		if (changed) console.log(`bilibiliEx feed/story: ${beforeStory} -> ${data.items.length}`);
		if (settings.cdnOptimize) {
			for (const item of data.items) {
				if (!item || typeof item.uri !== "string") continue;
				const next = optimizePreloadUri(item.uri, host);
				if (next !== item.uri) {
					item.uri = next;
					changed = true;
				}
			}
		}
		return changed;
	}
	const before = data.items.length;
	data.items = data.items.filter(item => {
		if (!item || typeof item !== "object") return !settings.feedVideoOnly;
		if (settings.hideFeedVertical && item.goto === "vertical_av") return false;
		if (isPromotedFeedItem(item)) return false;
		if (settings.feedVideoOnly) {
			return !item.banner_item && !item.ad_info && item.goto !== "ad" && item.is_ad !== true && item.is_ad !== 1 && item.is_ad !== "1" &&
				item.card_goto === "av" &&
				["small_cover_v2", "large_cover_single_v9", "large_cover_v1"].includes(item.card_type);
		}
		const cardType = typeof item.card_type === "string" ? item.card_type : "";
		const cardGoto = typeof item.card_goto === "string" ? item.card_goto : "";
		if (["banner_v8", "banner_ipad_v8"].includes(cardType) && cardGoto === "banner") return false;
		if (cardType === "small_cover_v10" && cardGoto === "game") return false;
		return !(cardType.startsWith("cm_") || cardGoto.startsWith("ad_") || item.goto === "ad" || item.is_ad === true || item.is_ad === 1 || item.is_ad === "1" || item.ad_info || item.banner_item);
	});
	let changed = data.items.length !== before;
	if (changed) console.log(`bilibiliEx feed: ${before} -> ${data.items.length}`);
	if (settings.cdnOptimize) {
		for (const item of data.items) {
			if (!item || typeof item.uri !== "string") continue;
			const next = optimizePreloadUri(item.uri, host);
			if (next !== item.uri) {
				item.uri = next;
				changed = true;
			}
		}
	}
	return changed;
}

function sectionKind(section) {
	if (!section || typeof section !== "object") return null;
	if (section.type === 1) return "creator";
	if (section.type === 4) return "myServices";
	if (section.style === 2) return "more";
	return null;
}

function writeMineCatalog(items) {
	const catalog = {
		mine: items
			.filter(item => item && typeof item.uri === "string" && item.uri !== MORE_EX_TEMPLATE.uri && item.title)
			.map(item => ({ id: item.uri, title: item.title })),
	};
	if (!catalog.mine.length) return;
	const text = JSON.stringify(catalog);
	if ($persistentStore.read("BiliBiliEx.MineCatalog") !== text) $persistentStore.write(text, "BiliBiliEx.MineCatalog");
}

function recordMineCatalog(data) {
	let items = [];
	for (const section of data.sections_v2) {
		if (sectionKind(section) !== "myServices") continue;
		items = Array.isArray(section.items) ? section.items : [];
	}
	writeMineCatalog(items);
}

function sameValue(a, b) {
	if (a === b) return true;
	if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
	if (Array.isArray(a) !== Array.isArray(b)) return false;
	const aKeys = Object.keys(a);
	if (aKeys.length !== Object.keys(b).length) return false;
	return aKeys.every(key => key in b && sameValue(a[key], b[key]));
}

function sameItems(a, b) {
	return Array.isArray(a) && a.length === b.length && a.every((item, index) => sameValue(item, b[index]));
}

function fixMoreItems(section, selected) {
	const serverItems = Array.isArray(section.items) ? section.items : [];
	const uris = [];
	if (selected !== null && selected.includes("bilibili://user_center/feedback")) uris.push("bilibili://user_center/feedback");
	if (selected !== null && selected.includes("https://www.bilibili.com/h5/teenagers/home?navhide=1")) uris.push("https://www.bilibili.com/h5/teenagers/home?navhide=1");
	uris.push("bilibili://user_center/setting");
	const items = [];
	for (const uri of uris) {
		const serverItem = serverItems.find(item => item && item.uri === uri);
		if (serverItem) items.push({ ...serverItem });
	}
	items.push({ ...MORE_EX_TEMPLATE, common_op_item: {} });
	const changed = !sameItems(section.items, items);
	if (changed) section.items = items;
	return changed;
}

function fixMine(data, settings) {
	let changed = false;
	if (settings.unlockPaidGarment && data.mall_home && typeof data.mall_home.uri === "string" && data.mall_home.uri !== SKIN_ENTRY_URI) {
		data.mall_home.uri = SKIN_ENTRY_URI;
		changed = true;
	}
	if (settings.hideMineVip) {
		// 诊断必须在改动前写：上一版删完才记，keys 里看不到被删字段，无法判断服务端下发了什么。
		try {
			const describe = value => value === null ? "null" : Array.isArray(value) ? "array" : typeof value === "object" ? Object.keys(value).slice(0, 12) : typeof value;
			$persistentStore.write(JSON.stringify({
				time: Date.now(),
				keys: Object.keys(data).filter(key => /vip|banner|card|section/i.test(key)),
				use_modular_vip_section: "use_modular_vip_section" in data ? data.use_modular_vip_section : "absent",
				vip_type: data.vip_type,
				vip_status: data.vip && typeof data.vip === "object" ? data.vip.status : undefined,
				vip_section: "vip_section" in data ? describe(data.vip_section) : "absent",
				vip_section_v2: "vip_section_v2" in data ? describe(data.vip_section_v2) : "absent",
				modular_vip_section: "modular_vip_section" in data ? describe(data.modular_vip_section) : "absent",
				sections: Array.isArray(data.sections_v2) ? data.sections_v2.map(section => ({ type: section && section.type, style: section && section.style, title: section && (section.title || section.name || ""), items: section && Array.isArray(section.items) ? section.items.map(item => item && (item.title || item.name || "")).slice(0, 12) : [] })) : [],
			}), "BiliBiliEx.MineDiag");
		} catch {}
		// 对齐上游 nekosayax：置 null 而不是 delete 键。删键后横幅仍在，
		// 疑似客户端把缺键当未下发、按 vip 状态本地合成默认横幅；null 是明确隐藏。
		// 只处理服务端实际下发的键，不无中生有；use_modular_vip_section 不动，
		// 改 false 可能强制回退旧版横幅逻辑。
		for (const key of ["vip_section", "vip_section_v2", "modular_vip_section"]) {
			if (key in data && data[key] !== null) { data[key] = null; changed = true; }
		}
		const isVipBanner = item => {
			if (!item || typeof item !== "object") return false;
			const text = [item.title, item.name, item.text, item.desc, item.uri, item.jump_url, item.url].filter(value => typeof value === "string").join(" ");
			return /开通大会员|開通大會員|大会员.*开通|大會員.*開通|了解更多权益|瞭解更多權益|vip.*banner|banner.*vip/i.test(text) || /bilibili:\/\/vip(\/|\?|$)/i.test(text);
		};
		for (const key of ["sections_v2", "ipad_upper_sections", "ipad_recommend_sections", "ipad_more_sections"]) {
			if (!Array.isArray(data[key])) continue;
			const beforeCount = data[key].length;
			data[key] = data[key].filter(section => {
				if (isVipBanner(section)) return false;
				if (section && Array.isArray(section.items)) {
					const items = section.items.filter(item => !isVipBanner(item));
					if (items.length !== section.items.length) { section.items = items; changed = true; }
					if (!items.length && sectionKind(section) === null) return false;
				}
				return true;
			});
			if (data[key].length !== beforeCount) changed = true;
		}
	}
	if (!Array.isArray(data.sections_v2)) {
		if (Array.isArray(data.ipad_more_sections)) {
			if (Array.isArray(data.ipad_recommend_sections)) {
				writeMineCatalog(data.ipad_recommend_sections);
				const items = data.ipad_recommend_sections.filter(item => item && settings.mineServices.includes(item.uri));
				if (items.length !== data.ipad_recommend_sections.length) changed = true;
				data.ipad_recommend_sections = items;
			}
			if (settings.hideCreatorCenter && Array.isArray(data.ipad_upper_sections) && data.ipad_upper_sections.length) {
				data.ipad_upper_sections = [];
				changed = true;
			}
			const more = { items: data.ipad_more_sections };
			if (fixMoreItems(more, settings.moreServices)) {
				data.ipad_more_sections = more.items;
				changed = true;
			}
		}
		return changed;
	}
	recordMineCatalog(data);
	const before = data.sections_v2.length;
	data.sections_v2 = data.sections_v2.filter(section => {
		const kind = sectionKind(section);
		if (kind === "creator") return !settings.hideCreatorCenter;
		if (kind === "myServices") {
			const items = (Array.isArray(section.items) ? section.items : []).filter(item => item && settings.mineServices.includes(item.uri));
			if (items.length !== (Array.isArray(section.items) ? section.items.length : 0)) changed = true;
			section.items = items;
			return items.length > 0;
		}
		if (kind === "more" && fixMoreItems(section, settings.moreServices)) changed = true;
		return true;
	});
	if (data.sections_v2.length !== before) changed = true;
	return changed;
}

// 开屏装扮注入（对齐哔哩主题模块 chaoscard）：拦截 /x/v2/splash/brand/list，
// 把选肤时存下的 splashes 全屏立绘借壳官方 id 独占写入 list+preload；
// 没选带开屏的装扮时保持原 jq 的清空去广告行为。
function wipeSplashBrand(body) {
	if (!body.data || typeof body.data !== "object") return body;
	for (const key of ["account", "preload", "show"]) if (key in body.data) body.data[key] = null;
	if ("event_list" in body.data) body.data.event_list = [];
	if ("max_time" in body.data) body.data.max_time = 0;
	if ("min_interval" in body.data) body.data.min_interval = 31536000;
	if ("pull_interval" in body.data) body.data.pull_interval = 31536000;
	if (Array.isArray(body.data.list)) body.data.list = [];
	return body;
}

function handleSplashBrand() {
	let body = null;
	try {
		body = JSON.parse($response.body);
	} catch {}
	if (!body || typeof body !== "object") {
		$done({});
		return;
	}
	let skin = null;
	try {
		const stored = $persistentStore.read("BiliBiliEx.Skin");
		if (stored) skin = JSON.parse(stored);
	} catch {}
	const images = skin && Array.isArray(skin.splashes)
		? skin.splashes.filter(item => item && typeof item.url === "string").slice(0, 6).map(item => ({ url: item.url, hash: /^[a-f0-9]{32}$/i.test(item.hash || "") ? item.hash.toLowerCase() : "", size: Number(item.size) || 0, name: item.name || "" }))
		: [];
	if (!loadSettings().unlockPaidGarment || !images.length) {
		$done({ body: JSON.stringify(wipeSplashBrand(body)) });
		return;
	}
	// thumb_hash/size 必须真实：size 在选肤时由皮肤页前端 HEAD 拿好存入 splashes，
	// 这里只同步读 SplashMeta 缓存兜底。绝不在 http-response 脚本里 $httpClient 探测——
	// Surge jsc 回调不触发，async 等待会让脚本永不 $done（logbook 只有开始无完成，开屏注入全丢）。
	let cache = {};
	try {
		cache = JSON.parse($persistentStore.read("BiliBiliEx.SplashMeta") || "{}") || {};
	} catch {}
	for (const image of images) {
		const cached = cache[image.url];
		if (cached) {
			if (!image.hash && cached.hash) image.hash = cached.hash;
			if (!image.size && cached.size) image.size = cached.size;
		}
	}
	// 未购买自选开屏时官方回 code:-400，强制 0 客户端才入库。
	body.code = 0;
	body.message = "0";
	if (!body.data || typeof body.data !== "object") body.data = {};
	const themeName = skin.name || "个性装扮";
	const isMulti = images.length > 1;
	// id/show_hash 按图片 hash 稳定派生：借官方 id 每次都变会让客户端当新图重下，
	// 先白屏等下载；稳定后 preload 落盘，后续冷启动直接读缓存。
	const stableId = (image, index) => image.hash ? 700000000 + (parseInt(image.hash.slice(0, 7), 16) % 200000000) : 700000000 + (Number(skin.item_id) % 100000000) * 10 + index;
	const brandItems = images.map((image, index) => ({
		id: stableId(image, index),
		thumb: image.url,
		thumb_hash: image.hash || "",
		thumb_size: image.size || 200000,
		logo_url: "https://i0.hdslb.com/bfs/archive/1b1a8a4fc78a3b1b2992402ebdc19808b9d251ed.png",
		logo_hash: "87f2da855046aa0a69a375f1c4c7e3b6",
		logo_size: 23686,
		mode: "full",
		thumb_name: isMulti ? `${themeName} #${index + 1}` : themeName,
		source: "brand",
		show_logo: true,
	}));
	body.data.list = brandItems;
	const beginTime = 1577836800;
	const endTime = 2051222400;
	body.data.preload = [{
		show: brandItems.map(item => ({
			id: item.id,
			begin_time: beginTime,
			end_time: endTime,
			probability: isMulti ? (item === brandItems[brandItems.length - 1] ? 100 - Math.floor(100 / brandItems.length) * (brandItems.length - 1) : Math.floor(100 / brandItems.length)) : 100,
			duration: 3000,
			mode: "full",
			show_logo: true,
			logo_position: "center",
			new_splash: false,
			categories: null,
			initial_push_time: 0,
			source: "brand",
		})),
		pull_interval: 1800,
		forcibly: true,
		rule: isMulti ? "random" : "order",
		begin_time: beginTime,
		end_time: endTime,
		force_show_times: 9999,
		show_hash: String(brandItems.reduce((acc, item) => (acc * 31 + item.id) % 1000000007, 7)),
	}];
	try {
		$persistentStore.write(JSON.stringify({ time: Date.now(), name: themeName, images: brandItems.map(item => ({ id: item.id, hash: item.thumb_hash, size: item.thumb_size })) }), "BiliBiliEx.SplashDiag");
	} catch {}
	$done({ body: JSON.stringify(body) });
}

function main() {
	const isTab = pathname === "/x/resource/show/tab/v2";
	const isMine = pathname === "/x/v2/account/mine" || pathname === "/x/v2/account/mine/ipad";
	const isSearchSquare = pathname === "/x/v2/search/square";
	const isLiveFeed = pathname === "/xlive/app-interface/v2/index/feed";
	const isFeed = pathname === "/x/v2/feed/index" || pathname === "/x/v2/feed/index/story";
	const isSkin = pathname === "/x/resource/show/skin";
	const isTopic = pathname === "/topic_svr/v1/topic_svr";
	const isUpList = pathname === "/dynamic_svr/v1/dynamic_svr/mix_uplist";
	if (pathname === "/x/v2/splash/brand/list") {
		handleSplashBrand();
		return;
	}
	if (isTopic || isUpList) {
		const settings = loadSettings();
		if (isTopic ? settings.followingHotTopics : settings.followingMostVisited) {
			$done({ body: "{}" });
		} else {
			$done({});
		}
		return;
	}
	if (!isTab && !isMine && !isSearchSquare && !isLiveFeed && !isFeed && !isSkin) {
		$done({});
		return;
	}
	let searchSettings = null;
	if (isSearchSquare) {
		searchSettings = loadSettings();
		if (!searchSettings.hideSearchTrending && !searchSettings.hideSearchDiscover) {
			$done({});
			return;
		}
	}
	const body = JSON.parse($response.body);
	if (!body || typeof body !== "object") {
		$done({});
		return;
	}
	if (isSearchSquare) {
		if (!Array.isArray(body.data)) {
			$done({});
			return;
		}
		const before = body.data.length;
		body.data = body.data.filter(item => {
			if (!item || typeof item !== "object") return true;
			if (item.type === "trending") return !searchSettings.hideSearchTrending;
			if (item.type === "recommend") return !searchSettings.hideSearchDiscover;
			return true;
		});
		if (body.data.length === before) {
			$done({});
			return;
		}
		$done({ body: JSON.stringify(body) });
		return;
	}
	if (isLiveFeed) {
		if (!body.data || typeof body.data !== "object" || !Array.isArray(body.data.card_list)) {
			$done({});
			return;
		}
		const hideBanner = loadSettings().hideLiveBanner;
		const explicit = value => value === true || value === 1 || value === "1";
		const liveAd = card => {
			if (!card || typeof card !== "object") return false;
			if (explicit(card.is_ad) || explicit(card.show_ad_icon)) return true;
			const content = card.ad_transparent_content;
			if (typeof content === "string") return /\S/.test(content);
			if (Array.isArray(content)) return content.length > 0;
			if (content && typeof content === "object") return Object.keys(content).length > 0;
			return content === true || (typeof content === "number" && content !== 0);
		};
		const before = body.data.card_list.length;
		body.data.card_list = body.data.card_list.filter(card => {
			if (!card || typeof card !== "object") return true;
			if (card.card_type === "banner_v2") return !hideBanner;
			if (card.card_type === "activity_card_v1") return false;
			const small = card.card_data && typeof card.card_data === "object" ? card.card_data.small_card_v1 : undefined;
			return !liveAd(small);
		});
		if (body.data.card_list.length === before) {
			$done({});
			return;
		}
		$done({ body: JSON.stringify(body) });
		return;
	}
	if (body.code !== 0 || !body.data || typeof body.data !== "object") {
		$done({});
		return;
	}
	if (isSkin) {
		if (!loadSettings().unlockPaidGarment) {
			$done({});
			return;
		}
		const stored = $persistentStore.read("BiliBiliEx.Skin");
		if (!stored) {
			$done({});
			return;
		}
		const skin = JSON.parse(stored);
		if (!skin || !skin.user_equip) {
			$done({});
			return;
		}
		delete body.data.common_equip;
		body.data.user_equip = skin.user_equip;
		if (skin.load_equip) body.data.load_equip = skin.load_equip;
		$done({ body: JSON.stringify(body) });
		return;
	}
	let changed = false;
	if (isFeed) {
		changed = fixFeed(body.data, loadSettings(), pathname === "/x/v2/feed/index/story");
	} else if (isTab) {
		const settings = loadSettings();
		recordTabCatalog(body.data);
		if (fixTop(body.data, settings)) changed = true;
		if (Array.isArray(body.data.top_more)) {
			const before = body.data.top_more.length;
			body.data.top_more = body.data.top_more
				.filter(item => item && settings.topMore.includes(item.uri))
				.map((item, index) => {
					if (item.pos !== index + 1) changed = true;
					return { ...item, pos: index + 1 };
				});
			if (body.data.top_more.length !== before) changed = true;
		}
		if (fixTopButtons(body.data)) changed = true;
		if (fixBottom(body.data, settings)) changed = true;
	} else {
		changed = fixMine(body.data, loadSettings());
	}
	if (!changed) {
		$done({});
		return;
	}
	$done({ body: JSON.stringify(body) });
}
main();
}

(function () {
	const url = new URL($request.url);
	const pathname = url.pathname;
	if (pathname === "/x/resource/show/tab/v2" || pathname === "/x/v2/account/mine" || pathname === "/x/v2/account/mine/ipad" || pathname === "/x/v2/search/square" || pathname === "/xlive/app-interface/v2/index/feed" || pathname === "/x/v2/feed/index" || pathname === "/x/v2/feed/index/story" || pathname === "/x/resource/show/skin" || pathname === "/x/v2/splash/brand/list" || pathname === "/topic_svr/v1/topic_svr" || pathname === "/dynamic_svr/v1/dynamic_svr/mix_uplist") {
		runEnhancedResponse(pathname);
	} else {
		runAdblockResponse(url);
	}
})();
