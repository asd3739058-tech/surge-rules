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
const SETTINGS_STORAGE_KEY = "BiliBiliEx.Settings";
function loadSettings() {
	const settings = {};
	if (typeof $argument === "string" && $argument) Object.assign(settings, JSON.parse($argument));
	const stored = $persistentStore.read(SETTINGS_STORAGE_KEY);
	if (stored) Object.assign(settings, JSON.parse(stored));
	return settings;
}

function enabled(settings, key) {
	return !(key in settings) || settings[key] === true || settings[key] === 1;
}

function emptyGrpc() {
	$done({
		response: {
			status: 200,
			headers: { "Content-Type": "application/grpc", "Content-Length": "5", "grpc-status": "0" },
			body: new Uint8Array(5),
		},
	});
}

function runViewEndRequest(settings) {
	if (!enabled(settings, "hideViewEndPage")) {
		$done({});
		return;
	}
	emptyGrpc();
}

function runLiveQualityRequest(settings) {
	if (!enabled(settings, "liveHighestQuality")) {
		$done({});
		return;
	}
	const raw = $request.url;
	const hashIndex = raw.indexOf("#");
	const head = hashIndex >= 0 ? raw.slice(0, hashIndex) : raw;
	const tail = hashIndex >= 0 ? raw.slice(hashIndex) : "";
	const queryIndex = head.indexOf("?");
	if (queryIndex < 0) {
		$done({});
		return;
	}
	let changed = false;
	const params = head.slice(queryIndex + 1).split("&").map(param => {
		const eq = param.indexOf("=");
		const key = eq >= 0 ? param.slice(0, eq) : param;
		if (key !== "qn") return param;
		if (eq >= 0 && param.slice(eq + 1) === "30000") return param;
		changed = true;
		return "qn=30000";
	});
	if (!changed) {
		$done({});
		return;
	}
	$done({ url: head.slice(0, queryIndex + 1) + params.join("&") + tail });
}

function runSearchWordsRequest(settings, pathname) {
	if (!enabled(settings, "hideSearchDefaultWords")) {
		$done({});
		return;
	}
	if (pathname === "/bilibili.app.interface.v1.Search/DefaultWords") {
		emptyGrpc();
	} else {
		$done({
			response: {
				status: 200,
				headers: { "Content-Type": "application/json" },
				body: "{}",
			},
		});
	}
}

(function () {
	const pathname = new URL($request.url).pathname;
	const settings = loadSettings();
	if (pathname === "/bilibili.app.viewunite.v1.View/ViewEndPage") {
		runViewEndRequest(settings);
	} else if (pathname === "/bilibili.app.interface.v1.Search/DefaultWords" || /^\/search_svr\/v\d+\/Search\/recommend_words$/.test(pathname)) {
		runSearchWordsRequest(settings, pathname);
	} else if (pathname === "/xlive/app-room/v2/index/getRoomPlayInfo") {
		runLiveQualityRequest(settings);
	} else {
		$done({});
	}
})();
