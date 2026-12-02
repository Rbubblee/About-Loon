// ============================================================
// zeekr_v15_banner.js
// 极氪 App「我的」页 —— 顶部推广横幅
//
// 接口: POST https://api-gw-toc.zeekrlife.com/zeekrlife-mp-bnr/open/v1/container/page
// 结构: data.records[] 中 tag=HAIBAO(个人页容器) 的 places[] 每一项是一个显示位
//         orderNo=6 邀请好友 / 3 服务大厅 / 1 推广横幅 / 0 金刚位（卡包、极分、订单…）
//
// 按「槽位」删除而不是按文案：广告独占 orderNo=1，服务端换任何创意、
// 换任何落地页，只要还在这个位就照样不显示。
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
  if (!readArg('banner')) { $done({}); return; }

  var raw = bodyToText($response && $response.body);
  if (!raw) { $done({}); return; }
  if (raw.charCodeAt(0) === 0x1f || raw.charCodeAt(0) === 0x08) { $done({}); return; }

  var json;
  try { json = JSON.parse(raw); } catch (e) { $done({}); return; }

  var data = json && json.data;
  var records = data && data.records;
  if (!records || !records.length) { $done({}); return; }

  var changed = false;
  for (var i = 0; i < records.length; i++) {
    var rec = records[i];
    if (!rec || !rec.places || !rec.places.length) continue;
    if (String(rec.tag || '').toUpperCase() !== 'HAIBAO') continue;

    var kept = [];
    for (var j = 0; j < rec.places.length; j++) {
      var p = rec.places[j];
      if (p && Number(p.orderNo) === 1) { changed = true; continue; }
      kept.push(p);
    }
    rec.places = kept;
  }

  if (!changed) { $done({}); return; }

  $done({
    status: ($response && $response.status) || 200,
    headers: cleanHeaders($response && $response.headers),
    body: JSON.stringify(json)
  });
})();
