/* BiliTheme 自动捕获：套装详情接口返回时存入最近浏览并直接应用 */
(function () {
	try {
		var d = JSON.parse($response.body).data;
		if (!d || !d.suit_items || !d.suit_items.skin || !d.suit_items.skin[0]) { $done({}); return; }
		var skin = d.suit_items.skin[0];
		var ids = [String(d.item_id), String(skin.item_id)];
		var splashes = [];
		var sb = d.suit_items.space_bg && d.suit_items.space_bg[0];
		if (sb) {
			ids.push(String(sb.item_id));
			var p = sb.properties || {};
			for (var i = 1; i <= 12; i++) if (p["image" + i + "_portrait"]) splashes.push({ url: p["image" + i + "_portrait"] });
		}
		var theme = { item_id: String(skin.item_id), ids: ids, name: d.name, cover: (skin.properties || {}).image_cover || "", splashes: splashes };
		$persistentStore.write(JSON.stringify(theme), "BiliTheme");
		var cache = { name: d.name, item_id: String(skin.item_id), ids: ids, skin: skin, loading: (d.suit_items.loading && d.suit_items.loading[0]) || null, space_bg: sb || null };
		$persistentStore.write(JSON.stringify(cache), "suit_cache_" + skin.item_id);
		var hist = [];
		try { hist = JSON.parse($persistentStore.read("BiliThemeHistory") || "[]"); } catch (e) { hist = []; }
		hist = hist.filter(function (h) { return h.ids[0] !== theme.ids[0]; });
		hist.unshift(theme);
		$persistentStore.write(JSON.stringify(hist.slice(0, 50)), "BiliThemeHistory");
		console.log("[BiliTheme] 自动捕获并应用: " + d.name);
		$notification.post("哔哩主题", "已应用「" + d.name + "」", "重启哔哩哔哩生效");
	} catch (e) {
		console.log("[BiliTheme] 自动捕获失败: " + e);
	}
	$done({});
})();
