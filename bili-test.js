// Diagnostic: replace mall HTML entirely to test whether response modification reaches the WebView
$done({status:200, headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}, body:"<html><body style='font-size:40px;padding:60px'>BiliTheme 修改已到达 WebView</body></html>"});
