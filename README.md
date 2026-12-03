# About-Loon

个人自用的 Loon 插件与脚本集合。

## Zeekr NOAD（极氪 App 去广告）

订阅地址：

```
https://raw.githubusercontent.com/Rbubblee/About-Loon/main/Plugin/Zeekr_remove_ads.lpx
```

### 屏蔽范围

| 类别 | 位置 | 实现方式 |
| --- | --- | --- |
| 推广横幅 | 「我的」页顶部 | 删除 `tag=HAIBAO` 容器中 `orderNo=1` 的显示位 |
| 营销浮窗 | 社区页右侧 | 请求级合成 `isShow=0`，请求不发上游 |
| 商城弹窗 | 极氪商城进站 | `needPop` 置 `false`，清空弹窗内容与券列表 |
| 营销文案 | 「我的」页头像下方 | 清空 `recommendText` |

四项在 Loon 的插件设置页可分别开关。

### 为什么不会失效

全部按**响应结构**匹配，不认任何文案。服务端换创意、换落地页、换活动名，只要还落在同一个位置（同一个 `orderNo` 槽位、同一个字段），就照样被处理。

功能位、社区内容、卡包、订单、积分、勋章等数据一律不动。

### 依赖

- Loon 3.3.8 及以上
- 开启 MitM 并信任证书
- MitM 主机名需包含：`api-gw-toc.zeekrlife.com`、`zkmall-apigw.halvie.com`
- **Loon 设置中的「脚本」开关必须打开**（与 MitM、重写是三个独立开关）

## Midea NOAD（美的美居去广告）

订阅地址：

```
https://raw.githubusercontent.com/Rbubblee/About-Loon/main/Plugin/Midea_remove_ads.lpx
```

### 屏蔽范围

| 类别 | 接口 |
| --- | --- |
| 开屏 / 首页广告配置 | `/v3/advertisement/get` |
| CMS 广告位列表 | `/api/mcsp_cc/cc-web/mcsp/content/external/ad/list.do`、`listByAdPosCodes.do` |
| 广告页信息 | `/api/cms_api/cc-web/mcsp/content/external/ad/toc/positionPage/ne/list.do` |
| 广告曝光上报 | `/api/cms_api/cc-web/mcsp/content/external/ad/ne/exposure.do` |
| 第三方广告与归因 | 穿山甲、Mintegral、Sigmob、Appsflyer、Adjust、GrowingIO 等 |

对应客户端类：`BHAdvertLaunchView`（开屏）、`BHAdvertHomeBannerView`（首页）、`BHAdvertMineBannerView`（我的页）、`MALL_INDEX_POPUP_AD`（商城弹窗）。

### 为什么 v1 无效

美居的广告是**自营**的，走自家 CMS，不挂第三方广告联盟。v1 只拦第三方 SDK 域名，等于拦空气。

同时 v1 有几条规则会**误伤功能**：

- `jpush.cn` / `jiguang.cn` —— JPush 是设备告警推送的唯一通道（包内 814 处引用），拦掉后门锁、烟感、完成提醒全部收不到，且极光认证还承担一键登录。
- `alibaba.com` —— 阿里云 OSS 图片上传。
- `jd.com` —— 商城商品跳转。
- `volcengine.com` / `flurry.com` / `xiaomi.com` / `vivo.com.cn` / `hicloud.com` / `alicdn.com` —— 包内 **0 次引用**，纯空转。

### 依赖与风险

- Loon 3.3.8 及以上
- 开启 MitM 并信任证书，主机名需包含 `www.smartmidea.net`、`mp-prod.smartmidea.net`
- **美居存在证书绑定**。若启用 MitM 后 App 整体断网，删除插件中 `[URL Rewrite]` 与 `[MitM]` 两段即可恢复联网（此时仅保留域名规则）
- 使用 `reject-dict` 返回空 JSON 而非直接断连，避免客户端卡在超时上白屏

## 极氪家充桩（原生通道）

订阅地址：

```
https://raw.githubusercontent.com/Rbubblee/About-Loon/main/Plugin/zeekr-charge-native.lpx
```

让极氪 App 的「家充桩」页面显示自己的银河充电桩。一个脚本、五条规则、五个域名，不依赖电脑或中间服务。

### 做法

把极氪原生的请求方法名直接映射到银河网关（`getMyEquipments`、`getMyEquipmentDetail`、`getChargeStatus`、`startCharge` 等同名），
参数沿用极氪自己的，只有 4 个接口因命名差异做最小整形。

| 能力 | 状态 |
| --- | --- |
| 设备列表 / 详情 / 实时状态 | 接入银河云端 |
| 首页三项（充电记录 / 家桩自检 / 设备升级） | 与配置中心同一份数据 |
| 配置中心、卡片管理、分享、即插即充、充电记录 | 已接入 |
| 启停充电 | 调用银河云端接口 |
| 机主头像 / 昵称 | 取自极氪 App 自身的登录态 |
| 未登录 / 登录失效 | 打开家充桩自动跳转登录页 |

### 依赖

- Loon 3.3.8 及以上，开启 MitM 并信任证书
- MitM 主机名：`sea-home-prod.haohanpower.tech`、`c-h5-prod.haohanpower.tech`、
  `galaxy-user-api.geely.com`、`api-recharge.geely.com`、`captcha4.geely.com`
- 银河账号在 `Login/` 页面完成绑定，凭据只写入本机

## 其他插件

| 文件 | 说明 |
| --- | --- |
| `Plugin/zeekr-charge-native.lpx` | 极氪家充桩接入银河充电桩，见上方章节 |
| `Plugin/Midea_remove_ads.lpx` | 美的美居 App 去广告，见上方章节 |
| `Plugin/ChangeUA.plugin` | 指定网站替换 User-Agent |
| `Plugin/EmbyPremiere解锁.plugin` | Emby 配置增强 |

## 结构

```
Plugin/     插件文件（.lpx / .plugin）
Script/     插件引用的脚本
images/     图标
Login/      银河账号绑定页
Notice/     功能说明页
Upgrade/    设备升级页
tests/      回灌测试数据（公开运营位配置，不含个人信息）
test_v15.js 回灌测试
```

## 测试

```bash
node test_v15.js
```

测试数据来自真实抓包响应，覆盖：广告位删除、换创意仍删除、开关关闭放行、浮窗合成、商城弹窗、文案清空、非目标页面不误伤。

换一份抓包跑同一套断言：

```bash
ZEEKR_FIXTURE=/path/to/export.json node test_v15.js
```
