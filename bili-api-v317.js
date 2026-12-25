/* 由 tools/build.js 生成：主题配置持久化 API */
/**
 * BiliTheme: Settings API
 * 哔哩主题 — 主题配置持久化 API（http-request 脚本，三端通用）
 *
 * 端点:
 *   POST /settings/theme/api/select  body: item_id=xx[&ids=a,b,c][&name=xx][&cover=xx][&splashes=json][&act_id=xx]
 *   GET  /settings/theme/api/config  → 当前选中的主题信息
 *
 * 存储结构:
 *   $persistentStore["BiliTheme"] = { item_id, name, ids, cover, splashes?, act_id? }
 */
const VERSION = "3.2.16";
const STORAGE_ROOT = "BiliTheme";
const BASE = "/settings/theme/api";

const $app = typeof $loon !== "undefined" ? "Loon"
	: typeof $environment !== "undefined" && $environment["surge-version"] ? "Surge"
	: typeof $task !== "undefined" ? "Quantumult X"
	: "Unknown";

function storeRead(root) {
	let raw;
	if ($app === "Quantumult X") raw = $prefs.valueForKey(root);
	else raw = $persistentStore.read(root);
	if (typeof raw !== "string") return raw ?? {};
	try { return JSON.parse(raw); } catch { return {}; }
}

function storeWrite(root, obj) {
	const raw = JSON.stringify(obj);
	if ($app === "Quantumult X") return $prefs.setValueForKey(raw, root);
	return $persistentStore.write(raw, root);
}

function reply(status, data, cors = true) {
	const headers = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
	if (cors) headers["Access-Control-Allow-Origin"] = "*";
	const body = typeof data === "string" ? data : JSON.stringify(data);
	if ($app === "Quantumult X") $done({ status, headers, body });
	else $done({ response: { status, headers, body } });
}

(async () => {
	const urlStr = $request.url;
	const _m = urlStr.match(/^https?:\/\/[^\/?#]+([^?#]*)/) || [];
	const path = _m[1] || "/";
	if (!path.startsWith(BASE)) { $done({}); return; }
	const sub = path.slice(BASE.length);

	/* POST 表单解析 */
	let form = {};
	if ($request.body && typeof $request.body === "string") {
		for (const kv of $request.body.split("&")) {
			const i = kv.indexOf("=");
			if (i > 0) form[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, " "));
		}
	}

	switch (sub) {

		case "/page": {
			const html = `<!DOCTYPE html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>哔哩主题</title><style>body{font-family:-apple-system,sans-serif;margin:24px;color:#212121}h2{color:#fb7299}input{width:100%;box-sizing:border-box;padding:14px;font-size:16px;border:1px solid #ddd;border-radius:12px;margin:12px 0}button{width:100%;padding:14px;font-size:17px;font-weight:600;color:#fff;background:#fb7299;border:0;border-radius:12px}#msg{margin-top:16px;font-size:15px;line-height:1.6}</style></head><body><h2>👕 哔哩主题注入</h2><p>在装扮商城打开想换的套装详情页，复制链接或套装 ID 粘贴到下面，点注入，重启 B 站生效。</p><input id="v" placeholder="粘贴套装详情链接或 ID"><button id="b">注入主题</button><div id="msg"></div><script>
document.getElementById("b").onclick=async function(){
 var v=document.getElementById("v").value.trim();
 var m=v.match(/id=(\d+)/)||v.match(/(\d{5,})/);
 var msg=document.getElementById("msg");
 if(!m){msg.textContent="没识别到套装 ID，检查一下粘贴内容。";return;}
 msg.textContent="注入中…";
 try{
  var r=await fetch("/settings/theme/api/select-suit",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:"suit_id="+m[1]});
  var d=await r.json();
  msg.textContent=d.ok?("已注入「"+d.name+"」，重启 B 站生效。"):("失败："+(d.error||r.status));
 }catch(e){msg.textContent="失败："+e;}
};
<\/script></body></html>`;
			$done({ response: { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }, body: html } });
			return;
		}
		case "/select-suit": {
			const suitId = String(form.suit_id || "").trim();
			if (!/^\d+$/.test(suitId)) { reply(400, { error: "missing suit_id" }); return; }
			const data = await new Promise((resolve) => {
				$httpClient.get({ url: "https://api.bilibili.com/x/garb/v2/mall/suit/detail?item_id=" + suitId, headers: { "User-Agent": "Mozilla/5.0" } },
					(err, resp, body) => { try { resolve(JSON.parse(body).data); } catch { resolve(null); } });
			});
			if (!data || !data.suit_items || !data.suit_items.skin || !data.suit_items.skin[0]) {
				reply(404, { error: "套装不存在或没有皮肤" }); return;
			}
			const skin = data.suit_items.skin[0];
			const ids = [String(data.item_id), String(skin.item_id)];
			let splashes = [];
			const sb = data.suit_items.space_bg && data.suit_items.space_bg[0];
			if (sb) {
				ids.push(String(sb.item_id));
				const p = sb.properties || {};
				for (let i = 1; i <= 12; i++) if (p["image" + i + "_portrait"]) splashes.push(p["image" + i + "_portrait"]);
			}
			const theme = { item_id: String(skin.item_id), ids, name: data.name, cover: (skin.properties || {}).image_cover || "", splashes };
			storeWrite(STORAGE_ROOT, theme);
			console.log("[BiliTheme] 设置页注入成功: " + data.name);
			reply(200, { ok: true, name: data.name });
			return;
		}
		case "/ping": {
			console.log("[BiliTheme] ping: 商城页注入 JS 已执行 (" + urlStr + ")");
			reply(200, { ok: true });
			return;
		}
		case "/config": {
			const d = storeRead(STORAGE_ROOT);
			const theme = d?.item_id ? d : (d?.config?.skin || null);
			reply(200, { theme: theme || null });
			return;
		}
		case "/select": {
			const itemId = String(form.item_id || "").trim();
			if (!itemId) {
				console.log("[BiliTheme] 保存失败: 请求缺少 item_id 参数");
				reply(400, { error: "missing item_id" });
				return;
			}
			const idsStr = String(form.ids || itemId).trim();
			const ids = idsStr ? idsStr.split("&").filter(Boolean) : [itemId];
			let splashes = null;
			if (form.splashes) {
				try {
					const parsed = JSON.parse(form.splashes);
					if (Array.isArray(parsed) && parsed.length > 0) splashes = parsed;
				} catch {}
			}
			const theme = {
				item_id: itemId,
				name: String(form.name || "个性装扮").trim(),
				ids: ids,
				cover: String(form.cover || "").trim(),
			};
			if (splashes) theme.splashes = splashes;
			if (form.act_id) theme.act_id = String(form.act_id).trim();
			storeWrite(STORAGE_ROOT, theme);
			const extraDesc = splashes ? `, 典藏全屏开屏: ${splashes.length}张` : "";
			console.log(`[BiliTheme] 主题已保存:「${theme.name}」(item_id: ${theme.item_id}, 套装部件数: ${theme.ids.length}${extraDesc})`);
			reply(200, { saved: true, ...theme });
			return;
		}
		default:
			reply(404, { error: "unknown endpoint: " + sub });
	}
})();
