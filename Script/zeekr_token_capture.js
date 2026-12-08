// ============================================================
// zeekr_token_capture.js
// 极氪 App —— 把登录态里的 Authorization 存进本机（只做这一件事）
//
// 为什么单独写一个脚本：
//   签到主脚本 zeekr_checkin.js 有 1900 多行、70KB。如果让它在
//   http-request 阶段每条请求都加载一次，等于每次点开 App 都解析一遍
//   大文件。抓 Token 这件事本身只需要读两个请求头，所以拆成这个
//   几十行的轻量脚本，只在命中的那一条请求上跑。
//
// 挂在哪：
//   http-request  ^https?://api-gw-toc\.zeekrlife\.com/...
//   配合 MitM 该域名 + 信任 CA 证书。打开极氪 App 任意一个有登录态的
//   页面（「我的」最稳），Token 就静默存进来了，不弹任何通知。
//
// 存成什么：
//   {"authorization":"Bearer ...","device_id":"...","ts":...}
//   键名 zeekr_val —— 与签到脚本 zeekrTokenFromStore / zeekrDeviceIdFromStore
//   的读取格式完全一致，两边不用额外适配。
//
// 不做什么：
//   不改请求、不改响应、不上报、不弹窗。$done({}) 原样放行。
// ============================================================

(function () {
  var KEY = 'zeekr_val';
  // 与插件 #!name 的版本号保持一致；抓取成功时会打进 Loon 脚本日志。
  var VERSION = '17.0';

  // 插件里的「抓取登录态」开关。Loon 传进来的是 [true] / [false]，
  // 兼容布尔、字符串、数组三种形态；参数缺失时按开启处理。
  function argEnabled() {
    try {
      if (typeof $argument === 'undefined' || $argument === null) return true;
      var a = $argument;
      if (typeof a === 'boolean') return a;
      if (a && typeof a === 'object') {
        var v = Object.prototype.toString.call(a) === '[object Array]' ? a[0] : a.capture;
        if (typeof v === 'boolean') return v;
        if (typeof v === 'string') return !(v.toLowerCase() === 'false' || v === '0');
        return true;
      }
      var s = String(a).toLowerCase();
      return !(s === 'false' || s === '0');
    } catch (e) {
      return true;
    }
  }

  function done() {
    try {
      if (typeof $done === 'function') $done({});
    } catch (e) {}
  }

  function readStore(k) {
    try {
      if (typeof $persistentStore !== 'undefined' && $persistentStore && $persistentStore.read) {
        return $persistentStore.read(k);
      }
    } catch (e) {}
    return null;
  }

  function writeStore(v, k) {
    try {
      if (typeof $persistentStore !== 'undefined' && $persistentStore && $persistentStore.write) {
        $persistentStore.write(v, k);
        return true;
      }
    } catch (e) {}
    return false;
  }

  function log(msg) {
    try {
      if (typeof console !== 'undefined' && console.log) console.log('[极氪抓Token v' + VERSION + '] ' + msg);
    } catch (e) {}
  }

  try {
    if (!argEnabled()) {
      done();
      return;
    }

    var headers = (typeof $request !== 'undefined' && $request && $request.headers) || {};
    var auth = '';
    var deviceId = '';

    for (var k in headers) {
      if (!Object.prototype.hasOwnProperty.call(headers, k)) continue;
      var name = String(k).toLowerCase();
      var val = headers[k];
      if (val === null || val === undefined) continue;
      if (name === 'authorization') auth = String(val).trim();
      else if (name === 'device_id' || name === 'device-id' || name === 'deviceid') {
        deviceId = String(val).trim();
      }
    }

    // 没带登录态的请求（登录页、埋点、公开接口）直接放过，不做任何事
    if (!auth || auth.length < 16) {
      done();
      return;
    }

    var prevRaw = readStore(KEY);
    var prevAuth = '';
    var prevDevice = '';
    if (prevRaw) {
      try {
        var o = JSON.parse(String(prevRaw));
        prevAuth = (o && (o.authorization || o.Authorization)) || '';
        prevDevice = (o && o.device_id) || '';
      } catch (e) {
        prevAuth = String(prevRaw).trim();
      }
    }

    // Token 和设备号都没变就不写，避免每条请求都动一次存储
    if (prevAuth === auth && (!deviceId || prevDevice === deviceId)) {
      done();
      return;
    }

    var ok = writeStore(
      JSON.stringify({
        authorization: auth,
        device_id: deviceId || prevDevice || '',
        ts: Date.now(),
      }),
      KEY
    );

    // 只写日志，不弹通知。需要核对时看 Loon 的脚本日志即可。
    log(ok ? '已保存（无通知）' : '⚠️ 存储写入失败，签到任务无法自动取 Token');
  } catch (e) {
    log('抓取异常: ' + ((e && e.message) || e));
  }

  done();
})();
