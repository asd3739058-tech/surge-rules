// Bilibili Module/List 诊断脚本（临时）：抓进度条标识的接口
// 拦截 bilibili.app.resource.v1.Module/List 的响应，把里面的 URL 挑出来通过通知发出来，
// 用来确认进度条标识（thumb）的图片地址和字段在哪。
// 用完就删，不参与任何修改。
(function () {
  try {
    var body = $response.body;
    if (!body) {
      $notification.post('Module/List', 'no body', '');
      $done({});
      return;
    }
    // body 在 binary-body-mode 下是 Latin-1 字符串，直接当字符串扫 URL
    var str = String(body);
    var re = /https?:\/\/[^\s"'\\\x00-\x1F]+/g;
    var urls = str.match(re) || [];
    // 只留跟进度条/装扮/图片相关的
    var keys = ['progress', 'bar', 'thumb', 'icon', 'garb', 'suit', 'skin', 'player', '2233', 'bili'];
    var hit = [];
    for (var i = 0; i < urls.length; i++) {
      var low = urls[i].toLowerCase();
      for (var j = 0; j < keys.length; j++) {
        if (low.indexOf(keys[j]) !== -1) { hit.push(urls[i]); break; }
      }
    }
    // 去重
    var uniq = [];
    var seen = {};
    for (var k = 0; k < hit.length; k++) {
      if (!seen[hit[k]]) { seen[hit[k]] = 1; uniq.push(hit[k]); }
    }
    var msg = 'total=' + urls.length + ' hit=' + uniq.length + '\n' + uniq.slice(0, 8).join('\n');
    $notification.post('Module/List', 'URLs ' + uniq.length + '/' + urls.length, msg);
  } catch (e) {
    $notification.post('Module/List', 'error', String(e && e.message || e));
  }
  $done({});
})();
