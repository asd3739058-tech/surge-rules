// BiliTheme: 皮肤接口请求处理 - 删缓存头防304, is_free_theme改0 (neon Step3)
const headers = Object.assign({}, $request.headers);
delete headers["If-None-Match"]; delete headers["if-none-match"];
delete headers["If-Modified-Since"]; delete headers["if-modified-since"];
let url = $request.url.replace(/is_free_theme=1/, "is_free_theme=0");
$done({ url, headers });
