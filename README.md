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

## 其他插件

| 文件 | 说明 |
| --- | --- |
| `Plugin/充电桩修改.lpx` | 家充桩页面接入银河家充桩数据，依赖 `Script/charge_*.js` |
| `Plugin/Midea_remove_ads.lpx` | 美的美居 App 去广告与第三方追踪屏蔽 |
| `Plugin/ChangeUA.plugin` | 指定网站替换 User-Agent |
| `Plugin/EmbyPremiere解锁.plugin` | Emby 配置增强 |

## 结构

```
Plugin/     插件文件（.lpx / .plugin）
Script/     插件引用的脚本
images/     图标
tests/      回灌测试数据（真实抓包响应，已确认不含个人信息）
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
