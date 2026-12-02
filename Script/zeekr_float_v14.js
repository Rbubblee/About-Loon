// ============================================================
// zeekr_float_v14.js  (2026-12-02)
// 极氪 App 社区/首页 —— 右侧营销浮窗屏蔽（当前创意：邀好友得好礼）
//
// 接口: POST https://api-gw-toc.zeekrlife.com/zeekrlife-app-user/anniversary/2022/open/getBrandCare415Info
//       请求体 {"bubbleType":"1"}
//       响应体 {"success":true,"code":"000000","data":{"needLogin":0,"iconUrl":"...",
//                "isShow":1,"linkUrl":"...邀请好友试驾...","title":"..."},"date":...}
//
// 做法：请求阶段直接合成「无浮窗」响应，上游请求根本不发出去。
//   不依赖任何响应改写能力，也不看 title / linkUrl 里的文案 —— 换创意同样没有浮窗。
//
// 注意：这是 http-request 规则，只做合成响应，不修改请求（请求带 x_ca_sign 签名，动不得）。
// ============================================================

var DEBUG = true;

var EMPTY = JSON.stringify({
  success: true,
  code: '000000',
  msg: '成功',
  data: { needLogin: 0, iconUrl: '', isShow: 0, linkUrl: '', title: '' },
  date: Date.now()
});

function notify(title, body) {
  if (!DEBUG) return;
  try { $notification.post('ZEEKR NOAD v14', title || '', body || ''); } catch (e) {}
}

function notifyThrottled(key, title, body, ms) {
  if (!DEBUG) return;
  try {
    var now = Date.now();
    var last = parseInt($persistentStore.read('zn14f_' + key) || '0', 10) || 0;
    if (now - last < (ms || 600000)) return;
    $persistentStore.write(String(now), 'zn14f_' + key);
  } catch (e) {}
  notify(title, body);
}

(function () {
  // 请求阶段：直接回「不显示浮窗」
  notifyThrottled('enter', 'v14 收到浮窗请求', 'getBrandCare415Info → 已合成 isShow=0', 30000);
  notifyThrottled('blocked', '已屏蔽社区浮窗', 'getBrandCare415Info → isShow=0（请求级合成）', 600000);
  $done({
    response: {
      status: 200,
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: EMPTY
    }
  });
})();
