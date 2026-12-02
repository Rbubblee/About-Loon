// ============================================================
// zeekr_v15_mall.js
// 极氪商城（H5）—— 进入时自动弹出的券包/活动弹窗
//
// 接口: GET https://zkmall-apigw.halvie.com/pub/v1/index/popInfo
//       响应 {"code":"000000","data":{"popId":null,"popBgPic":null,"contentType":null,
//             "popCouponInfoList":[],"routeUrl":"","needPop":false}}
//
// 结构比文案稳定：needPop 置 false 并清空可渲染字段，弹窗就不出。
// 不匹配任何活动名/券名，换活动同样有效。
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
  if (!readArg('mall')) { $done({}); return; }

  var raw = bodyToText($response && $response.body);
  if (!raw) { $done({}); return; }

  var json;
  try { json = JSON.parse(raw); } catch (e) { $done({}); return; }

  var d = json && json.data;
  if (!d || typeof d !== 'object') { $done({}); return; }

  d.needPop = false;
  d.popId = null;
  d.popBgPic = null;
  d.contentType = null;
  d.routeUrl = '';
  if (Object.prototype.toString.call(d.popCouponInfoList) === '[object Array]') d.popCouponInfoList = [];

  $done({
    status: ($response && $response.status) || 200,
    headers: cleanHeaders($response && $response.headers),
    body: JSON.stringify(json)
  });
})();
