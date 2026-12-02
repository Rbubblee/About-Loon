// ============================================================
// zeekr_diag_v13.js  (2026-12-02)
// 自检脚本：手动运行一次，弹出通知即说明「脚本能下载 + 能执行」。
// 用于区分故障层级：
//   弹通知 → 脚本链路正常，问题只在规则匹配/响应改写
//   不弹   → 脚本根本没跑到（下载失败 / 插件没启用 / Loon 脚本开关关闭）
// ============================================================

(function () {
  var ok = false;
  try {
    $notification.post(
      'ZEEKR NOAD v13',
      '自检：脚本链路正常',
      '能看到这条 = 脚本能下载并执行；广告仍在说明是响应改写没生效'
    );
    ok = true;
  } catch (e) {}
  try {
    $persistentStore.write(ok ? 'ok' : 'post-failed', 'zn13_diag');
    $persistentStore.write(String(Date.now()), 'zn13_diag_time');
  } catch (e2) {}
  $done({});
})();
