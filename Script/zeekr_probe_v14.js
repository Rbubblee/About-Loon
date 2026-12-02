// ============================================================
// zeekr_probe_v14.js  (2026-12-02)
// 用途：一锤定音的诊断探针。
//
// 为什么需要它：
//   插件里的「自检」是 generic 脚本，手动运行即可弹通知 ——
//   但这只能证明「脚本能下载、能执行」，不能证明
//   「Loon 真的把 api-gw-toc.zeekrlife.com 的 HTTPS 解开了」。
//   两者完全独立：证书没信任 / MitM 开关没开 / 脚本总开关没开时，
//   generic 照样能手动跑，而 http-request / http-response 一次都不会触发。
//
// 本脚本挂在 https://api-gw-toc.zeekrlife.com/ 整个域名上（http-request），
// 只要 App 有任意一个该域名的请求被脚本看见，就说明：
//   MitM 解密成功 + 规则引擎在跑 + 插件脚本开关是开的
// 反之，一条通知都不弹 = 问题在 MitM 层，改任何匹配逻辑都没用。
//
// 只放行，不改任何请求。
// ============================================================

(function () {
  var url = ($request && $request.url) || '';
  var path = url.replace(/^https?:\/\/[^\/]+/, '').split('?')[0];

  try {
    var now = Date.now();
    var last = parseInt($persistentStore.read('zn14_probe') || '0', 10) || 0;
    if (now - last > 60000) {
      $persistentStore.write(String(now), 'zn14_probe');
      $notification.post('v14 探针：MitM 生效', '请求已被脚本接管', path.slice(0, 60));
    }
  } catch (e) {}

  // 原样放行，绝不修改请求
  $done({});
})();
