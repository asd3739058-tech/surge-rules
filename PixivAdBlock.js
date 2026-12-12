// Pixiv 去广告 - 解锁高级会员属性
// Converted from Loon plugin PixivAdBlock (chaoscard / TomCatXue).
// Sets is_premium=true in the OAuth token response so the Pixiv app
// stops reserving ad slots (removing the blank placeholder).
let body = $response.body;
try {
  const obj = JSON.parse(body);
  if (obj && obj.response && obj.response.user) {
    obj.response.user.is_premium = true;
  }
  if (obj && obj.user) {
    obj.user.is_premium = true;
  }
  body = JSON.stringify(obj);
} catch (e) {
  // On any parse failure, pass the original body through unchanged.
}
$done({ body });
