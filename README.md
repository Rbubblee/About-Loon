# About-Loon

个人自用的 Loon 插件与脚本。所有插件地址都是**固定链接**，内容更新后不需要换地址。

## 一次装齐

```
https://raw.githubusercontent.com/Rbubblee/About-Loon/main/Plugin/all-in-one.lpx
```

合集包含下面五个插件。**装了合集就不要再装单独的插件**，否则规则会重复。

| 内容 | 说明 |
| --- | --- |
| 极氪 · 家充桩（银河） | 让极氪 App 显示自己的银河充电桩 |
| 极氪 · 去广告 | 四类营销位，可分别开关 |
| 美居 · 去广告 | 自营广告链路 |
| ChangeUA | 知乎 / 百度的 User-Agent |
| Emby 增强 | Premiere 解锁 |

## 单独安装

| 插件 | 地址 |
| --- | --- |
| 极氪 · 家充桩（银河） | `https://raw.githubusercontent.com/Rbubblee/About-Loon/main/Plugin/zeekr-charge-native.lpx` |
| 极氪 · 去广告 | `https://raw.githubusercontent.com/Rbubblee/About-Loon/main/Plugin/zeekr-no-ads.lpx` |
| 美居 · 去广告 | `https://raw.githubusercontent.com/Rbubblee/About-Loon/main/Plugin/midea-no-ads.lpx` |
| ChangeUA | `https://raw.githubusercontent.com/Rbubblee/About-Loon/main/Plugin/change-ua.plugin` |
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

## 极氪 · 去广告

| 位置 | 做法 |
| --- | --- |
| 「我的」页顶部推广横幅 | 按 `orderNo` 槽位删除，不认文案 |
| 社区 / 首页右侧营销浮窗 | 请求级合成 `isShow=0`，请求不发上游 |
| 极氪商城进站弹窗 | `needPop` 置 `false` |
| 「我的」页头像下方推荐语 | 清空 `recommendText` |

四项在 Loon 的插件设置里可分别开关。全部按响应结构匹配，运营换创意、换落地页、换活动名都不影响；
功能位、社区内容、卡包、订单、积分一律不动。

MitM 主机名：`api-gw-toc.zeekrlife.com`、`zkmall-apigw.halvie.com`。

## 美居 · 去广告

只拦自营广告链路：开屏广告配置、CMS 广告位列表、广告曝光上报。

原版插件会误伤功能，这里明确不拦：`jpush.cn` / `jiguang.cn`（告警推送与一键登录）、`alibaba.com`（OSS 图片上传）、
`jd.com`（商城跳转）、`smartmidea.net` 主域名。

⚠️ 美居存在证书绑定。启用后若美居整体断网，删除插件里 `[URL Rewrite]` 与 `[Rule]` 两段即可恢复，
此时只剩域名规则。

## 其他

| 插件 | 说明 |
| --- | --- |
| ChangeUA | 知乎、百度（排除网盘与地图）替换为手机夸克 UA |
| Emby 增强 | 脚本来自 `Tartarus2014/Script`，本仓库只做收录 |

## 结构

```
Plugin/     插件（all-in-one.lpx 为合集）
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
