// Reddit 去广告（自写版，替代 ddgksf2013 混淆脚本）
// 冷启动 home_feed 广告节点结构与刷新不同，旧脚本只过滤 data.*.edges 一层，
// 这里递归遍历整个 GraphQL 响应，删除任意层级的广告节点。
// Surge 脚本引擎兼容：只用基础 JS，不用 TextDecoder/URL/可选链等新语法。

function isAdNode(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
  var t = obj.__typename;
  if (t === 'AdPost' || t === 'AdMetadataCell' || t === 'PromotedPost' ||
      t === 'AdCell' || t === 'TreeAd' || t === 'CommunityAd') return true;
  if (obj.isAdPost === true) return true;
  if (obj.isPromoted === true) return true;
  if (obj.adPayload && typeof obj.adPayload === 'object') return true;
  if (obj.promotedPost && typeof obj.promotedPost === 'object') return true;
  if (Array.isArray(obj.cells)) {
    for (var i = 0; i < obj.cells.length; i++) {
      var c = obj.cells[i];
      if (c && (c.__typename === 'AdMetadataCell' || c.isAdPost === true)) return true;
    }
  }
  // edge 包裹：{ node: {...广告...} }
  if (obj.node && typeof obj.node === 'object' && isAdNode(obj.node)) return true;
  return false;
}

function clean(value) {
  if (Array.isArray(value)) {
    var out = [];
    for (var i = 0; i < value.length; i++) {
      if (isAdNode(value[i])) continue;
      out.push(clean(value[i]));
    }
    return out;
  }
  if (value && typeof value === 'object') {
    var result = {};
    for (var key in value) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) continue;
      var v = value[key];
      // 广告数组字段直接清空
      if ((key === 'commentsPageAds' || key === 'treeAds' ||
           key === 'adPosts' || key === 'promotedPosts') && Array.isArray(v)) {
        result[key] = [];
        continue;
      }
      // NSFW / Premium / 个性化广告标志改写（保留旧脚本行为）
      if (key === 'isNsfw' && v === true) { result[key] = false; continue; }
      if (key === 'isNsfwMediaBlocked' && v === true) { result[key] = false; continue; }
      if (key === 'isNsfwContentShown' && v === false) { result[key] = true; continue; }
      if (key === 'isPremiumMember' && v === false) { result[key] = true; continue; }
      if (key === 'isEmployee' && v === false) { result[key] = true; continue; }
      if (key === 'isAdPersonalizationAllowed' && v === true) { result[key] = false; continue; }
      if (key === 'isThirdPartyInfoAdPersonalizationAllowed' && v === true) { result[key] = false; continue; }
      if (key === 'isObfuscated' && v === true) { result[key] = false; continue; }
      if (key === 'obfuscatedPath' && typeof v === 'string') { result[key] = null; continue; }
      result[key] = clean(v);
    }
    return result;
  }
  return value;
}

(function () {
  var opName = '';
  try {
    if (typeof $request !== 'undefined' && $request.headers) {
      opName = $request.headers['x-apollo-operation-name'] || '';
    }
  } catch (e) {}
  if (/Ads/i.test(opName)) { $done({ body: '{}' }); return; }
  var body = null;
  try {
    body = JSON.parse($response.body);
  } catch (e) {
    $done({});
    return;
  }
  try {
    $done({ body: JSON.stringify(clean(body)) });
  } catch (e) {
    $done({});
  }
})();
