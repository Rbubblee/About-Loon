// ============================================================
// zeekr_v15_float.js
// 极氪 App 社区/首页 —— 右侧营销浮窗
//
// 接口: POST https://api-gw-toc.zeekrlife.com/zeekrlife-app-user/anniversary/2022/open/getBrandCare415Info
//       请求体 {"bubbleType":"1"}
//       响应 {"success":true,"code":"000000","data":{"isShow":1,"iconUrl":"...","linkUrl":"...","title":"..."}}
//
// 做法：请求阶段直接合成「无浮窗」响应，上游请求不发。
//   不看 title / linkUrl 文案，运营换什么创意都不会出现浮窗。
//   请求带 x_ca_sign 签名，不能改请求体，只做合成响应。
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

(function () {
  if (!readArg('float')) { $done({}); return; }

  $done({
    response: {
      status: 200,
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        success: true,
        code: '000000',
        msg: '成功',
        data: { needLogin: 0, iconUrl: '', isShow: 0, linkUrl: '', title: '' },
        date: Date.now()
      })
    }
  });
})();
