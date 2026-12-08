# About-Loon

个人自用的 Loon 插件与脚本。所有插件地址都是**固定链接**，内容更新后不需要换地址。

**零外部仓库依赖**：三个插件的脚本与图标全部由本仓库托管。任何时候别人删库、改私有、
改代码，都不会影响这里的插件，也不会出现「插件没变但行为变了」。

## 安装

| 插件 | 地址 |
| --- | --- |
| 极氪 · 家充桩（银河） | `https://raw.githubusercontent.com/Rbubblee/About-Loon/main/Plugin/zeekr-charge-native.lpx` |
| 极氪 · 去广告与签到 | `https://raw.githubusercontent.com/Rbubblee/About-Loon/main/Plugin/zeekr-no-ads.lpx` |
| Emby 增强 | `https://raw.githubusercontent.com/Rbubblee/About-Loon/main/Plugin/emby-premiere.plugin` |

需要 Loon 3.3.8 及以上。插件、脚本、重写、MitM 是四个独立开关，都要打开并信任证书。

## 极氪 · 家充桩（银河）

把极氪原生的请求方法名直接映射到银河网关（`getMyEquipments`、`getMyEquipmentDetail`、`getChargeStatus`、`startCharge` 等同名），
参数沿用极氪自己的，只有 4 个接口因命名差异做最小整形。一个脚本、五条规则、五个域名，不需要电脑或中间服务。

| 能力 | 状态 |
| --- | --- |
| 设备列表 / 详情 / 实时状态 | 银河云端 |
| 首页三项、配置中心、卡片、分享、即插即充、充电记录 | 已接入 |
| 启停充电 | 银河云端 |
| 设备升级 | 显示真实固件版本 |
| 机主头像 / 昵称 | 取自极氪 App 自身登录态 |
| 未登录 / 登录失效 | 自动跳转登录页 |

首次使用：装好插件后打开「爱车 → 家充桩」，会自动进入绑定页；也可走「家充桩 → 配置中心 → 银河账号」。
凭据只写入本机，仓库里没有任何账号数据。

MitM 主机名：`sea-home-prod.haohanpower.tech`、`c-h5-prod.haohanpower.tech`、`galaxy-user-api.geely.com`、
`api-recharge.geely.com`、`captcha4.geely.com`。

## 极氪 · 去广告与签到

### 去广告

| 位置 | 做法 |
| --- | --- |
| 「我的」页顶部推广横幅 | 按 `orderNo` 槽位删除，不认文案 |
| 社区 / 首页右侧营销浮窗 | 请求级合成 `isShow=0`，请求不发上游 |
| 极氪商城进站弹窗 | `needPop` 置 `false` |
| 「我的」页头像下方推荐语 | 清空 `recommendText` |

四项在 Loon 的插件设置里可分别开关。全部按响应结构匹配，运营换创意、换落地页、换活动名都不影响；
功能位、社区内容、卡包、订单、积分一律不动。

### 签到

| 项 | 值 |
| --- | --- |
| 执行时间 | 每天 `02:00` 完整流程，`02:10` 只做领取 |
| 内容 | 签到 / 上报步数 / 阅读文章 / 每周点赞 / 领取碎片·能量球·极分 |
| 通知 | **全程不弹**，成功失败都不弹，只在 Loon 脚本日志里留痕 |
| Token | 打开极氪 App「我的」页静默抓取，存本机 `zeekr_val`；**不弹通知、不显示 Token** |
| 开关 | 插件设置里的「每日签到」「抓取登录态」两个独立开关 |
| 自检 | Loon「脚本」列表里手动运行 **「极氪自检（手动运行）」**，只这一次会弹通知 |

**排查只用自检那一条。** 定时任务是静默的，跑成功了你也看不见；怀疑没生效时，
手动运行自检，通知里会写清楚是「缺少 Token」还是「签到了什么、领到了什么」。

> **需要 Loon 3.5.1 及以上。** 签到与抓取规则用的是新版 Script 语法（`${参数名}` + `with enable=`），
> 3.5.1 之前的版本解析不了 `cron ... then script()`，会整行丢弃、任务静默不执行。
> 去广告那四条仍是旧版写法，不受影响。

为什么有 `02:10` 这一条：极氪的碎片和能量球是**异步入账**的，任务做完后 1~3 分钟才可领，
只跑一次必然漏。补领那条只做领取、不重复做任务，约 10 秒结束。不需要就删掉插件里 `cron "10 2 * * *"` 那行。

脚本基于 [m20104600/zeekr-checkin](https://github.com/m20104600/zeekr-checkin) v3.5.0，
已改为本仓库自托管副本（`Script/zeekr_checkin.js`），不再从上游实时拉取，
避免上游账号被盗或改代码时被动执行；改动清单见该文件头部注释。

v3.5.0 相比之前的 v3.3.9 修了两个直接影响领取的问题：批量领取在响应异常或超时时
不再盲目重复提交（改为标记「结果未确认」、等下一轮查询），以及能量球按减碳任务门槛预留。

MitM 主机名：`api-gw-toc.zeekrlife.com`、`zkmall-apigw.halvie.com`。

## Emby 增强

脚本与图标已**收录进本仓库**（`Script/emby.js`、`images/emby.png`），不再实时引用 `Tartarus2014` 的仓库。
上游删库、改私有、改代码都不影响这里，也不会出现「加载的是别人今天改过的脚本」这种情况。
脚本行为不变：只改写 `mb3admin.com` 设备校验接口的响应，不发起任何外部请求。

MitM 主机名：`mb3admin.com`。

## 结构

```
Plugin/     插件
Script/     插件引用的脚本
Login/      银河账号绑定页
Notice/     功能说明页
Upgrade/    设备升级页
images/     图标
tests/      回灌测试数据（公开运营位配置，不含个人信息）
test_v15.js 回灌测试
```

## 更新与缓存

插件与脚本都指向 `main`，内容更新即生效，地址不变。若更新后行为没变：

1. 在 Loon 里清一次缓存，或把插件关掉再打开；
2. `raw.githubusercontent.com` 自身有约 5 分钟缓存，稍等再试。

## 测试

```bash
node test_v15.js
ZEEKR_FIXTURE=/path/to/export.json node test_v15.js
```
