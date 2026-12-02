// 用真实抓包响应回灌测试 v12 三个脚本（模拟 Loon 运行环境）
const fs = require('fs');
const vm = require('vm');

const H = '/tmp/har';

function loadBody(file) {
  // cp_*.json 是已解 base64 的明文 JSON
  return fs.readFileSync(file, 'utf8');
}

function run(scriptPath, ctx) {
  const code = fs.readFileSync(scriptPath, 'utf8');
  const sandbox = Object.assign({
    console,
    Date,
    JSON,
    TextDecoder,
    Uint8Array,
    ArrayBuffer,
    Object,
    Number,
    String,
    parseInt,
    $notification: { post: (a, b, c) => ctx.notes.push([a, b, c].filter(Boolean).join(' | ')) },
    $persistentStore: { read: () => null, write: () => true },
  }, ctx.globals || {});
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { timeout: 5000 });
}

function testResponse(script, bodyFile, label) {
  let done = null;
  const notes = [];
  const raw = loadBody(bodyFile);
  run(script, {
    notes,
    globals: {
      $response: { status: 200, headers: { 'content-type': 'application/json', 'transfer-encoding': 'chunked' }, body: raw },
      $done: (o) => { done = o; }
    }
  });
  return { done, notes, raw, label };
}

function testRequest(script, label) {
  let done = null;
  const notes = [];
  run(script, {
    notes,
    globals: { $request: { url: 'x', method: 'POST', headers: {}, body: '{"bubbleType":"1"}' }, $done: (o) => { done = o; } }
  });
  return { done, notes, label };
}

const assert = (cond, msg) => { if (!cond) { console.log('  ✗ ' + msg); process.exitCode = 1; } else { console.log('  ✓ ' + msg); } };

// ---------- 1. 我的页：删 orderNo=1 横幅，保留功能位 ----------
console.log('\n[1] 我的页 container/page (cp_14)');
let r = testResponse('Script/zeekr_noad_v12.js', H + '/cp_14.json', 'profile');
let out = JSON.parse(r.done.body);
let rec = out.data.records[0];
let names = rec.places.map(p => p.name + '@' + p.orderNo);
console.log('  通知:', r.notes.join(' || '));
console.log('  剩余位:', names.join(', '));
assert(!names.some(n => n.startsWith('宝藏精选')), '宝藏精选·作品上传 已删除');
assert(!rec.places.some(p => Number(p.orderNo) === 1), 'orderNo=1 广告槽位已空');
assert(names.includes('服务大厅@3'), '服务大厅保留');
assert(names.includes('卡包@0'), '卡包保留');
assert(names.includes('极分@0'), '极分保留');
assert(names.includes('订单@0'), '订单保留');
assert(names.includes('邀请好友@6'), '邀请好友保留（未误删）');
assert(rec.places.length === 9, 'places 10→9');
assert(r.done.headers['content-type'].includes('json'), 'content-type 已设置');
assert(!('transfer-encoding' in r.done.headers), 'transfer-encoding 已移除');

// ---------- 2. 换广告也照样删（模拟同一槽位换创意） ----------
console.log('\n[2] 模拟同一槽位换成全新广告创意');
let j2 = JSON.parse(loadBody(H + '/cp_14.json'));
let p = j2.data.records[0].places.find(p => Number(p.orderNo) === 1);
p.name = '双十二购车节';
p.path = 'https://activity-h5.zeekrlife.com/double12/index';
p.imgSrc = 'https://example.com/new-ad.png';
fs.writeFileSync('/tmp/har/cp_14_swapped.json', JSON.stringify(j2));
let r2 = testResponse('Script/zeekr_noad_v12.js', '/tmp/har/cp_14_swapped.json', 'swapped');
let out2 = JSON.parse(r2.done.body);
assert(!out2.data.records[0].places.some(x => x.name === '双十二购车节'), '换了文案/落地页的新广告同样被删（不靠关键词）');

// ---------- 3. 社区页：不能误伤 ----------
console.log('\n[3] 社区页 container/page (cp_304) 不应被改动');
let r3 = testResponse('Script/zeekr_noad_v12.js', H + '/cp_304.json', 'community');
assert(r3.done && Object.keys(r3.done).length === 0, '社区响应原样放行（$done({})）');

// ---------- 4. 首页启动弹窗：不能误伤 ----------
console.log('\n[4] 启动弹窗 container/page (cp_312) 不应被改动');
let r4 = testResponse('Script/zeekr_noad_v12.js', H + '/cp_312.json', 'popup');
assert(r4.done && Object.keys(r4.done).length === 0, '弹窗响应原样放行');

// ---------- 5. 浮窗：请求级合成 ----------
console.log('\n[5] 浮窗 getBrandCare415Info 请求级合成');
let f1 = testRequest('Script/zeekr_float_v12.js', 'float-req');
let fb = JSON.parse(f1.done.response.body);
console.log('  合成体:', f1.done.response.body);
assert(fb.data.isShow === 0, 'isShow=0');
assert(fb.data.iconUrl === '' && fb.data.linkUrl === '', 'iconUrl/linkUrl 已清空');
assert(f1.done.response.status === 200, 'status 200');

// ---------- 6. 浮窗：响应级兜底 ----------
console.log('\n[6] 浮窗 响应级兜底（模拟请求级失效）');
let f2 = testResponse('Script/zeekr_float_resp_v12.js', H + '/all/306_api_gw_toc_zeekrlife_com_zeekrlife_app_user_anniversary_2022_open_getBrandCare415Info.txt', 'float-resp');
let f2b = JSON.parse(f2.done.body);
assert(f2b.data.isShow === 0, 'isShow 被改为 0');
assert(f2b.data.iconUrl === '' && f2b.data.linkUrl === '' && f2b.data.title === '', '渲染字段已清空');
assert(f2b.success === true && f2b.code === '000000', '外层结构保持，App 不会解析失败');

console.log('\n完成。');
