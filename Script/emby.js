// ============================================================
// emby.js —— Emby Premiere 解锁
//
// 来源：Tartarus2014/Script 的 Emby.js，原样收录进本仓库。
// 收进来的原因：原来插件直接指向作者仓库，对方删库/改私有/改代码，
// 这边就跟着失效，甚至可能被动执行未知代码。现在脚本归本仓库托管。
//
// 行为：只拦 mb3admin.com 的设备校验接口，把非 200 的响应改写成
//       resultCode=GOOD（有效期 999 天）。不发起任何外部请求，
//       不上报，不读写本地存储。
// ============================================================

const CHECK_URL = 'mb3admin.com/admin/service/registration/validateDevice'

const url = $request.url
const isCheckUrl = (url) => url.includes(CHECK_URL)

if (isCheckUrl(url) && $response.status != 200) {
  const unlock = {
    cacheExpirationDays: 999,
    resultCode: 'GOOD',
    message: 'Device Valid'
  }

  const status = 200
  const headers = $response.headers
  const body = JSON.stringify(unlock)

  $done({ status, headers, body })
} else {
  $done({})
}
