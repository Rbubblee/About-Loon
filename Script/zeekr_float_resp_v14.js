// ============================================================
// zeekr_float_resp_v14.js  (2026-12-02)
// 兜底：万一 Loon 版本不支持请求级合成响应，用这条响应改写把浮窗关掉。
// 接口同 zeekr_float_v14.js（getBrandCare415Info）。
// 只认结构：data.isShow=0 并清空所有可渲染字段，不匹配任何文案。
// ============================================================

var DEBUG = true;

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

function notify(title, body) {
  if (!DEBUG) return;
  try { $notification.post('ZEEKR NOAD v14', title || '', body || ''); } catch (e) {}
}

function notifyThrottled(key, title, body, ms) {
  if (!DEBUG) return;
  try {
    var now = Date.now();
    var last = parseInt($persistentStore.read('zn14fr_' + key) || '0', 10) || 0;
    if (now - last < (ms || 600000)) return;
    $persistentStore.write(String(now), 'zn14fr_' + key);
  } catch (e) {}
  notify(title, body);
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
  var raw = bodyToText($response && $response.body);
  notifyThrottled('enter', 'v14 收到浮窗响应', 'body=' + (raw ? raw.length + 'B' : 'null'), 30000);
  var json = null;
  try { json = raw ? JSON.parse(raw) : null; } catch (e) {}

  if (!json || typeof json !== 'object') {
    notifyThrottled('bad', '浮窗响应无法解析（已放行）', raw ? raw.slice(0, 60) : 'body 为空', 600000);
    $done({});
    return;
  }

  json.data = json.data && typeof json.data === 'object' ? json.data : {};
  var d = json.data;
  d.isShow = 0;
  d.needLogin = 0;
  ['iconUrl', 'imgUrl', 'imageUrl', 'picUrl', 'bannerUrl', 'linkUrl', 'url', 'jumpUrl', 'title']
    .forEach(function (k) { if (typeof d[k] === 'string') d[k] = ''; });

  notifyThrottled('wiped', '已屏蔽社区浮窗（响应级兜底）', 'isShow=0，iconUrl/linkUrl 已清空', 600000);

  $done({
    status: ($response && $response.status) || 200,
    headers: cleanHeaders($response && $response.headers),
    body: JSON.stringify(json)
  });
})();
