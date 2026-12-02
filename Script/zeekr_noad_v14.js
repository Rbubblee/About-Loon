// ============================================================
// zeekr_noad_v14.js  (2026-12-02)
// 极氪 App「我的」页 —— 宝藏精选·作品上传 广告横幅屏蔽
//
// 接口: POST https://api-gw-toc.zeekrlife.com/zeekrlife-mp-bnr/open/v1/container/page
//       (响应体 chunked、无 content-encoding，是明文 JSON)
//
// 为什么重写（v11 及以前全部按文案删，换广告就漏）：
//   真实抓包 2026-12-02 显示，「我的」页整页由一条 container 配置驱动：
//     data.records[] 中 tag=HAIBAO / type=banner 的那条 = 个人页容器
//       places[] 里每一项是一个「位」：
//         orderNo=6 → 邀请好友      (功能)
//         orderNo=3 → 服务大厅      (功能)
//         orderNo=1 → 广告横幅位     ← 本次要清的就是这个「位」
//         orderNo=0 → 卡包/极分/订单/我的活动… (功能金刚位)
//   所以按 orderNo 槽位删，而不是按「宝藏精选」这些字删：
//   下次广告换成任何创意、任何落地页，只要还占 orderNo=1 这个位，就照样不显示。
//
// 识别个人页容器用服务端内容类型 tag=HAIBAO（海报容器），不依赖任何文案。
// 其它容器（社区推荐顶部 banner / 金刚位 / 开屏 / 启动弹窗）一律不动。
// ============================================================

var DEBUG = true; // 诊断通知；稳定后可改 false

// ---------- 工具 ----------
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
    var last = parseInt($persistentStore.read('zn14_' + key) || '0', 10) || 0;
    if (now - last < (ms || 600000)) return;
    $persistentStore.write(String(now), 'zn14_' + key);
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

// ---------- 核心：按槽位删广告横幅 ----------
function stripBannerSlot(root) {
  var removed = [];
  var data = root && root.data;
  var records = data && data.records;
  if (!records || !records.length) return removed;

  for (var i = 0; i < records.length; i++) {
    var rec = records[i];
    if (!rec || !rec.places || !rec.places.length) continue;

    // 只处理「个人页」海报容器：tag=HAIBAO，与创意文案无关
    var tag = String(rec.tag || '').toUpperCase();
    if (tag !== 'HAIBAO') continue;

    var kept = [];
    for (var j = 0; j < rec.places.length; j++) {
      var p = rec.places[j];
      // 广告横幅独占 orderNo=1 槽位 —— 删位，不认字
      if (p && Number(p.orderNo) === 1) {
        removed.push({ name: p.name || '', orderNo: p.orderNo, path: p.path || '' });
        continue;
      }
      kept.push(p);
    }
    rec.places = kept;
  }
  return removed;
}

// ---------- 主流程 ----------
(function () {
  var raw = bodyToText($response && $response.body);
  // 无条件通知：只要收到这条，就证明响应体被 Loon 解密并交到了脚本手里
  notifyThrottled('enter', 'v14 收到 container/page', 'body=' + (raw ? raw.length + 'B' : 'null'), 30000);

  if (!raw) {
    notifyThrottled('empty', '响应体为空，已放行', 'container/page 未拿到 body（检查 requires-body）', 3600000);
    $done({});
    return;
  }

  if (raw.charCodeAt(0) === 0x1f || raw.charCodeAt(0) === 0x08) {
    notify('body 是压缩流，无法解析', '请在插件里确认 requires-body=true');
    $done({});
    return;
  }

  var json;
  try {
    json = JSON.parse(raw);
  } catch (e) {
    notify('JSON 解析失败，已放行', String((e && e.message) || e) + ' | 开头: ' + raw.slice(0, 60));
    $done({});
    return;
  }

  var removed = stripBannerSlot(json);

  if (!removed.length) {
    // 没命中就不动响应，避免干扰其它页面
    notifyThrottled('seen', 'v12 已生效', '本次响应无广告横幅位（正常，非我的页）', 1800000);
    $done({});
    return;
  }

  var names = [];
  for (var i = 0; i < removed.length; i++) {
    names.push((removed[i].name || '(无名)') + ' @orderNo=' + removed[i].orderNo);
  }
  notify('已移除广告横幅位 ' + removed.length + ' 个', names.join(' / '));

  $done({
    status: ($response && $response.status) || 200,
    headers: cleanHeaders($response && $response.headers),
    body: JSON.stringify(json)
  });
})();
