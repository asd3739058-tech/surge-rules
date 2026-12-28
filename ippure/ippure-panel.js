// IPPure Map — Surge Panel 版
// 参数(argument): 策略组名，如 Proxy；留空探测当前默认出口。多个面板可各填不同策略组。
// 数据: my.ippure.com/v1/info 纯净度评分；失败回退 1.1.1.1 trace 只显示 IP。
var policy = "";
try { policy = String($argument || "").trim(); } catch (e) {}

var CUTS = [15, 25, 40, 50, 70];
var LABELS = ["极低风险", "低风险", "中低风险", "中等风险", "偏高风险", "高风险"];
var COLORS = ["#22C55E", "#84CC16", "#EAB308", "#F59E0B", "#F97316", "#DC2626"];
var ICONS = ["house.fill", "sparkles", "minus.circle.fill", "questionmark.circle.fill", "exclamationmark.triangle.fill", "flame.fill"];

function tier(score) {
  for (var i = 0; i < CUTS.length; i++) if (score < CUTS[i]) return i;
  return 5;
}
function req(url, cb) {
  var opts = { url: url, headers: { Accept: "application/json, text/plain" }, timeout: 6 };
  if (policy) opts.policy = policy;
  $httpClient.get(opts, function (err, resp, data) {
    cb(err, resp && resp.status, data);
  });
}
function done(title, content, icon, color) {
  $done({ title: title, content: content, icon: icon || "globe", "icon-color": color || "#3B82F6" });
}
var head = policy ? policy : "当前出口";
req("https://my.ippure.com/v1/info", function (err, status, data) {
  var info = null;
  if (!err && status === 200 && data) { try { info = JSON.parse(data); } catch (e) {} }
  if (!info || !info.ip) {
    req("https://1.1.1.1/cdn-cgi/trace", function (e2, s2, d2) {
      var ip = "";
      if (d2) { var m = String(d2).match(/ip=([^\n]+)/); if (m) ip = m[1]; }
      if (ip) done("IPPure · " + head, ip + "\n纯净度评分获取失败", "exclamationmark.triangle.fill", "#F59E0B");
      else done("IPPure · " + head, "探测失败" + (err ? ": " + err : " HTTP " + status), "xmark.circle.fill", "#DC2626");
    });
    return;
  }
  var score = (typeof info.fraudScore === "number") ? Math.max(0, Math.min(100, info.fraudScore)) : null;
  var t = score === null ? null : tier(score);
  var loc = [info.country, info.region, info.city].filter(function (x) { return x; }).join(" · ");
  var asn = info.asn ? "AS" + String(info.asn).replace(/^as/i, "") : "";
  var org = info.asOrganization || "";
  var kind = info.isResidential === true ? "住宅IP" : (info.isResidential === false ? "机房IP" : "");
  var lines = [];
  lines.push(info.ip + (kind ? "  " + kind : ""));
  if (score !== null) lines.push("纯净度风险分 " + score + " · " + LABELS[t]);
  if (loc) lines.push(loc);
  if (asn || org) lines.push((asn + " " + org).trim());
  done("IPPure · " + head, lines.join("\n"),
    t === null ? "globe" : ICONS[t],
    t === null ? "#3B82F6" : COLORS[t]);
});
