// test_v15.js —— 用真实抓包回灌，验证 v15 四个脚本与开关行为
// 数据来源：tests/container_page.json（2026-12-02 极氪 App「我的」页 container/page 原始响应）
// 可用 ZEEKR_FIXTURE 环境变量指向别的抓包导出文件
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function run(file, ctx) {
  let done = null;
  const sandbox = {
    console, Date, JSON, TextDecoder, Uint8Array, ArrayBuffer, Object, Number, String, parseInt,
    $request: ctx.request || { url: '', method: 'POST', headers: {} },
    $response: ctx.response,
    $done: (o) => { done = o; },
  };
  if (ctx.argument !== undefined) sandbox.$argument = ctx.argument;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox);
  return done;
}

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (extra ? '  → ' + extra : '')); }
}

const FIXTURE = process.env.ZEEKR_FIXTURE || path.join(__dirname, 'tests', 'container_page.json');
const rawBanner = fs.readFileSync(FIXTURE, 'utf8');
const bannerResp = () => ({ status: 200, headers: { 'content-type': 'application/json', 'transfer-encoding': 'chunked' }, body: rawBanner });

console.log('\n[1] 推广横幅：删除 orderNo=1，其余位保留');
{
  const out = run('Script/zeekr_v15_banner.js', { response: bannerResp(), argument: true });
  const places = JSON.parse(out.body).data.records[0].places;
  const names = places.map((p) => p.name);
  check('广告位「宝藏精选·作品上传」已删除', !names.some((n) => n.indexOf('宝藏精选') >= 0), names.join(','));
  check('邀请好友@6 保留', places.some((p) => p.name === '邀请好友' && p.orderNo === 6));
  check('服务大厅@3 保留', places.some((p) => p.name === '服务大厅' && p.orderNo === 3));
  check('金刚位保留 7 个', places.filter((p) => p.orderNo === 0).length === 7);
  check('共剩 9 个位', places.length === 9, String(places.length));
}

console.log('\n[2] 推广横幅：换成任何创意仍然删除（不认文案）');
{
  const j = JSON.parse(rawBanner);
  const rec = j.data.records[0];
  rec.places = rec.places.map((p) => (p.orderNo === 1
    ? { ...p, name: '双十二购车节', path: 'https://activity-h5.zeekrlife.com/whatever?x=1' }
    : p));
  const out = run('Script/zeekr_v15_banner.js', {
    response: { status: 200, headers: {}, body: JSON.stringify(j) }, argument: true,
  });
  const names = JSON.parse(out.body).data.records[0].places.map((p) => p.name);
  check('创意改名后仍被删除', !names.includes('双十二购车节'), names.join(','));
}

console.log('\n[3] 推广横幅：开关关闭时不改动响应');
{
  const out = run('Script/zeekr_v15_banner.js', { response: bannerResp(), argument: false });
  check('开关 false 直接放行', out && Object.keys(out).length === 0, JSON.stringify(out));
}

console.log('\n[4] 营销浮窗：请求级合成 isShow=0');
{
  const out = run('Script/zeekr_v15_float.js', {
    request: { url: 'https://api-gw-toc.zeekrlife.com/zeekrlife-app-user/anniversary/2022/open/getBrandCare415Info' },
    argument: true,
  });
  const d = JSON.parse(out.response.body).data;
  check('isShow=0', d.isShow === 0);
  check('iconUrl/linkUrl/title 已清空', d.iconUrl === '' && d.linkUrl === '' && d.title === '');
  check('不发上游请求（返回合成 response）', !!out.response && out.response.status === 200);
}

console.log('\n[5] 营销浮窗：开关关闭时放行');
{
  const out = run('Script/zeekr_v15_float.js', { request: { url: 'x' }, argument: false });
  check('开关 false 放行原请求', out && !out.response, JSON.stringify(out));
}

console.log('\n[6] 商城弹窗：needPop 置 false');
{
  const body = JSON.stringify({
    code: '000000',
    data: { popId: '123', popBgPic: 'https://x/a.png', contentType: 1, popCouponInfoList: [{ id: 1 }], routeUrl: 'https://x', needPop: true },
  });
  const out = run('Script/zeekr_v15_mall.js', { response: { status: 200, headers: {}, body }, argument: true });
  const d = JSON.parse(out.body).data;
  check('needPop=false', d.needPop === false);
  check('popId/popBgPic/routeUrl 清空', d.popId === null && d.popBgPic === null && d.routeUrl === '');
  check('券列表清空', Array.isArray(d.popCouponInfoList) && d.popCouponInfoList.length === 0);
}

console.log('\n[7] 营销文案：只清 recommendText，功能数据不动');
{
  const src = {
    success: true, code: '000000',
    data: { integralLeft: 6847, zeekr: 1245, medalCount: 17, signStatus: true, signInNumber: 199, recommendText: '邀试驾[得好礼]' },
  };
  const out = run('Script/zeekr_v15_promo.js', {
    response: { status: 200, headers: {}, body: JSON.stringify(src) }, argument: true,
  });
  const d = JSON.parse(out.body).data;
  check('recommendText 已清空', d.recommendText === '');
  check('积分/极值/勋章/签到未被改动',
    d.integralLeft === 6847 && d.zeekr === 1245 && d.medalCount === 17 && d.signStatus === true && d.signInNumber === 199);
}

console.log('\n[8] 非我的页响应（无 HAIBAO 容器）不误伤');
{
  const body = JSON.stringify({ success: true, data: { records: [{ tag: 'BBS', places: [{ name: '社区banner', orderNo: 1 }] }] } });
  const out = run('Script/zeekr_v15_banner.js', { response: { status: 200, headers: {}, body }, argument: true });
  check('未命中即原样放行', out && Object.keys(out).length === 0);
}

console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
