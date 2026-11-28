/* BiliTheme: 商城 H5 页缓存击穿（Surge 专用小脚本）
 *
 * 问题：B 站 WebView 打开装扮商城 H5 页时会带 If-None-Match 发条件请求，
 * 服务器回 304 空体，响应脚本拿不到 HTML 就没法注入，页面用的是注入前的旧缓存，
 * 所以新加的悬浮按钮一直出不来（Surge 日志里会看到 "Script skipped modification"）。
 *
 * 做法：给商城 H5 页 URL 加一个固定参数 bt_nocache=1，让这次请求脱离旧缓存键，
 * 服务器回完整 200 HTML，响应脚本再注入。之后这份带参数的页面被缓存下来就是
 * 已注入的版本，后续 304 走缓存也没关系。
 */
const url = $request.url;
if (url.indexOf("bt_nocache=1") === -1) {
	$done({ url: url + (url.indexOf("?") === -1 ? "?" : "&") + "bt_nocache=1" });
} else {
	$done({});
}
