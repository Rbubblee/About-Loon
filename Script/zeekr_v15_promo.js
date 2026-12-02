// ============================================================
// zeekr_v15_promo.js
// 极氪 App「我的」页 —— 头像下方的推广文案（当前「邀试驾[得好礼]」）
//
// 接口: POST https://api-gw-toc.zeekrlife.com/zeekrlife-mp-sconfig/toc/v1/userInfo/home
//       响应 data.recommendText = "邀试驾[得好礼]"
//
// 只清空 recommendText 这一个营销字段，积分/勋章/签到/粉丝数等功能数据不动。
// 不认文案：服务端换成任何推荐语，这个字段一律置空。
// ============================================================

function readArg(key) {
  try {
    if (typeof $argument === 'undefined' || $argument === null) return true;
    var a = $argument;
    if (typeof a === 'boolean') return a;
    if (a && typeof a === 'object') {
      if (typeof a[key] === 'boolean') return a[key];
      if (typeof a[key] === 'string') return a[key].toLowerCase() !== 'false';
      if (Object.prototype.toString.call(a) === '[object Array]' && a.length) {
        var v = a[0];
        if (typeof v === 'boolean') return v;
        if (typeof v === 'string') return v.toLowerCase() !== 'false';
      }
    }
    var s = String(a).toLowerCase();
    return !(s === 'false' || s === '0');
  } catch (e) { return true; }
}

function utf8Decode(bytes) {
  try {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(bytes);
  } catch (e) {}
  var s = '';
  for (var i = 0; i < bytes.length; i++) s += '%' + ('0' + bytes[i].toString(16)).slice(-2);
  try { return decodeURIComponent(s); } catch (e2) { return ''; }
}

function bodyToText(body) {
  if (body === undefined || body === null) return '';
  if (typeof body === 'string') return body;
  try {
    if (typeof Uint8Array !== 'undefined' && body instanceof Uint8Array) return utf8Decode(body);
    if (typeof ArrayBuffer !== 'undefined' && body instanceof ArrayBuffer) return utf8Decode(new Uint8Array(body));
    if (body.buffer && typeof body.byteLength === 'number') return utf8Decode(new Uint8Array(body.buffer));
  } catch (e) {}
  return String(body);
}

function cleanHeaders(h) {
  var out = {};
  if (h && typeof h === 'object') {
    for (var k in h) {
      if (!Object.prototype.hasOwnProperty.call(h, k)) continue;
      var lk = String(k).toLowerCase();
      if (lk === 'content-length' || lk === 'transfer-encoding' || lk === 'content-encoding') continue;
      out[k] = h[k];
    }
  }
  out['content-type'] = 'application/json; charset=utf-8';
  return out;
}

(function () {
  if (!readArg('promo')) { $done({}); return; }

  var raw = bodyToText($response && $response.body);
  if (!raw) { $done({}); return; }

  var json;
  try { json = JSON.parse(raw); } catch (e) { $done({}); return; }

  var d = json && json.data;
  if (!d || typeof d !== 'object') { $done({}); return; }
  if (typeof d.recommendText !== 'string' || !d.recommendText) { $done({}); return; }

  d.recommendText = '';

  $done({
    status: ($response && $response.status) || 200,
    headers: cleanHeaders($response && $response.headers),
    body: JSON.stringify(json)
  });
})();
