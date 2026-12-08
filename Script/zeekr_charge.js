// zeekr_charge.js v15.18 —— 极氪家充桩：原生请求路径 + 银河数据源
// 设计原则：一个脚本、五条规则、五个 MITM 域名、零外部服务。
//   A. http-response  sea-home-prod/app/*   把极氪的请求方法名原样映射到银河网关，返回真数据
//                                            顺手从 JWT 里取出极氪自己的昵称/头像，补回所有头像位
//   B. http-response  galaxy-user-api/*     被动接住银河 App 自己的会话（可选，兜底引导）
//   C. cron                                 每日续一次 token
//   D. http-request/response  银河三域名      给登录页代签名 + 落库（家充桩功能项里的「银河账号登录」）
//   E. http-response  c-h5-prod/墙盒页面      没登录/登录失效时 302 到登录页；登录后在页面里挂一个
//                                            轻量心跳，状态真变了才让页面自己重拉（无感刷新）
var ZK = "https://sea-home-prod.haohanpower.tech";
var GH = "https://galaxy-user-api.geely.com";
var RH = "https://api-recharge.geely.com";
var GK = "204925390";
var GS = "bVy52qsT6U5ElPOZN4vTkhnMdzedMjx6";
var RK = "204195485";
var RS = "CqPwP83wzdjesmLeDuzK6SljsYN5PvRM";
var TENANT = "569001701001";
var STK = "0010000";
var PK = "galaxy_state_v1";
var UA_Z = "ZeekrLife/5.1.1 (com.zeekrlife.mobile; build:50101001; iOS 18.0) Alamofire/5.11.1";
var UA_G = "GeelyGalaxy/1.59.0 (com.geelygalaxy.customer; build:15900072; iOS 18.0) Alamofire/5.11.1";
var H5BASE = "https://c-h5-prod.haohanpower.tech/wallbox-sdk/zeekr";
// 家充桩「功能」列表里追加的一行「银河账号登录」，点开就是它
var LOGIN = "https://rbubblee.github.io/About-Loon/Login/";
var NOTICE = "https://rbubblee.github.io/About-Loon/Notice/";
var UPGRADE = "https://rbubblee.github.io/About-Loon/Upgrade/";
// 配置中心的「管理」按钮会调极氪的排序接口，那个接口对非极氪桩一律 403（点了只弹"无权限"），
// 而我们的列表每次都是从银河现取、顺序由 ORDER 决定，存了也留不住 —— 所以不给管理按钮，
// 只留一句和原生一致的说明。
var FUNC_TIP = "前3功能将展示在主页";
// 功能项图标：照极氪原生那套线稿重绘（无底、细线、圆角），浅色主题深线 / 深色主题白线
// 放在 images/icons/，同名文件替换即可换图，不用动脚本
// 基址走 @main（换图标时请换文件名，jsdelivr 对同名文件有长缓存）
var ICON_BASE = "https://cdn.jsdelivr.net/gh/Rbubblee/About-Loon@main/images/icons/";
// 注意：极氪 App 取图时会把末尾的 ".png" 剥掉（抓包实测：给 record.png，它请求 .../icons/record），
// 所以仓库里同时放了不带扩展名的同名文件，这里也只写不带扩展名的名字。
var ICONS = {
  "5": "record",   // 充电记录
  "6": "check",    // 家桩自检
  "4": "ota",      // 设备升级
  "9": "pnp",      // 即插即充
  "2": "card",     // 卡片管理
  "17": "net",     // 联网服务
  "7": "share"     // 家桩分享
};
// 关于充电桩那一段也要图标：code 都是原生不认识的名字，直接走 URL
var ABOUT_ICONS = {
  name: "device", id: "sno", provider: "provider",
  warranty: "warranty", phone: "phone", help: "help"
};
function aboutIcon(code, dark) {
  var n = ABOUT_ICONS[code];
  if (!n) return "";
  return ICON_BASE + n + (dark ? "-dark" : "") + ".png.png";
}
function iconOf(code, dark) {
  var n = ICONS[code];
  if (!n) return "";
  // App 取图会把末尾的 ".png" 剥掉（实测：给 record.png，它请求 .../icons/record，404）。
  // 所以给双扩展名 record.png.png：剥一层落回 record.png（真文件、Content-Type: image/png），
  // 万一它哪天不剥了，record.png.png 本身也在仓库里，两条路都通。
  return ICON_BASE + (dark ? n + "-dark" : n) + ".png.png";
}

// ------------------------------------------------------------------ base64
var B64C = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
var B64I = null;
function b64enc(bytes) {
  var out = "", i = 0, n = bytes.length;
  while (i < n) {
    var b0 = bytes[i++] & 255;
    var b1 = i < n ? bytes[i++] & 255 : -1;
    var b2 = i < n ? bytes[i++] & 255 : -1;
    out += B64C.charAt(b0 >> 2);
    out += B64C.charAt(((b0 & 3) << 4) | (b1 < 0 ? 0 : b1 >> 4));
    out += b1 < 0 ? "=" : B64C.charAt(((b1 & 15) << 2) | (b2 < 0 ? 0 : b2 >> 6));
    out += b2 < 0 ? "=" : B64C.charAt(b2 & 63);
  }
  return out;
}
function b64dec(s) {
  s = String(s || "").replace(/[^A-Za-z0-9+/=]/g, "");
  if (!B64I) {
    B64I = {};
    for (var k = 0; k < B64C.length; k++) B64I[B64C.charAt(k)] = k;
  }
  var out = [], buf = 0, bits = 0;
  for (var i = 0; i < s.length; i++) {
    var c = s.charAt(i);
    if (c === "=") break;
    var v = B64I[c];
    if (v == null) continue;
    buf = (buf << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 255);
    }
  }
  return out;
}
function utf8(str) {
  str = String(str == null ? "" : str);
  var out = [];
  for (var i = 0; i < str.length; i++) {
    var c = str.charCodeAt(i);
    if (c < 128) out.push(c);
    else if (c < 2048) { out.push(192 | (c >> 6), 128 | (c & 63)); }
    else if (c >= 0xd800 && c <= 0xdbff) {
      var c2 = str.charCodeAt(++i);
      var cp = 65536 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
      out.push(240 | (cp >> 18), 128 | ((cp >> 12) & 63), 128 | ((cp >> 6) & 63), 128 | (cp & 63));
    } else { out.push(224 | (c >> 12), 128 | ((c >> 6) & 63), 128 | (c & 63)); }
  }
  return out;
}

// ------------------------------------------------------------------ md5
function md5(bytes) {
  var msg = bytes.slice(0);
  var bitLen = msg.length * 8;
  msg.push(0x80);
  while (msg.length % 64 !== 56) msg.push(0);
  var lo = bitLen >>> 0, hi = Math.floor(bitLen / 4294967296) >>> 0;
  msg.push(lo & 255, (lo >>> 8) & 255, (lo >>> 16) & 255, (lo >>> 24) & 255);
  msg.push(hi & 255, (hi >>> 8) & 255, (hi >>> 16) & 255, (hi >>> 24) & 255);

  var K = [
    0xd76aa478, 0xe8c7b756, 0x242070db, 0xc1bdceee, 0xf57c0faf, 0x4787c62a, 0xa8304613, 0xfd469501,
    0x698098d8, 0x8b44f7af, 0xffff5bb1, 0x895cd7be, 0x6b901122, 0xfd987193, 0xa679438e, 0x49b40821,
    0xf61e2562, 0xc040b340, 0x265e5a51, 0xe9b6c7aa, 0xd62f105d, 0x02441453, 0xd8a1e681, 0xe7d3fbc8,
    0x21e1cde6, 0xc33707d6, 0xf4d50d87, 0x455a14ed, 0xa9e3e905, 0xfcefa3f8, 0x676f02d9, 0x8d2a4c8a,
    0xfffa3942, 0x8771f681, 0x6d9d6122, 0xfde5380c, 0xa4beea44, 0x4bdecfa9, 0xf6bb4b60, 0xbebfbc70,
    0x289b7ec6, 0xeaa127fa, 0xd4ef3085, 0x04881d05, 0xd9d4d039, 0xe6db99e5, 0x1fa27cf8, 0xc4ac5665,
    0xf4292244, 0x432aff97, 0xab9423a7, 0xfc93a039, 0x655b59c3, 0x8f0ccc92, 0xffeff47d, 0x85845dd1,
    0x6fa87e4f, 0xfe2ce6e0, 0xa3014314, 0x4e0811a1, 0xf7537e82, 0xbd3af235, 0x2ad7d2bb, 0xeb86d391
  ];
  var S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
           5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
           4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
           6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];

  var a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  for (var off = 0; off < msg.length; off += 64) {
    var M = [];
    for (var i = 0; i < 16; i++) {
      M[i] = msg[off + i * 4] | (msg[off + i * 4 + 1] << 8) | (msg[off + i * 4 + 2] << 16) | (msg[off + i * 4 + 3] << 24);
    }
    var A = a0, B = b0, C = c0, D = d0;
    for (var j = 0; j < 64; j++) {
      var F, g;
      if (j < 16) { F = (B & C) | (~B & D); g = j; }
      else if (j < 32) { F = (D & B) | (~D & C); g = (5 * j + 1) % 16; }
      else if (j < 48) { F = B ^ C ^ D; g = (3 * j + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * j) % 16; }
      var tmp = D; D = C; C = B;
      var x = (A + F + K[j] + M[g]) | 0;
      B = (B + ((x << S[j]) | (x >>> (32 - S[j])))) | 0;
      A = tmp;
    }
    a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
  }
  var out = [], words = [a0, b0, c0, d0];
  for (var w = 0; w < 4; w++) {
    out.push(words[w] & 255, (words[w] >>> 8) & 255, (words[w] >>> 16) & 255, (words[w] >>> 24) & 255);
  }
  return out;
}
function md5b64(s) {
  if (!s) return "1B2M2Y8AsgTpgAmY7PhCfg==";
  return b64enc(md5(utf8(s)));
}

// ------------------------------------------------------------------ sha256 / hmac
var SHA_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
];
function sha256(bytes) {
  var msg = bytes.slice(0);
  var bitLen = msg.length * 8;
  msg.push(0x80);
  while (msg.length % 64 !== 56) msg.push(0);
  var hi = Math.floor(bitLen / 4294967296);
  msg.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255);
  var lo = bitLen >>> 0;
  msg.push((lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);

  var h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  var W = new Array(64);
  for (var off = 0; off < msg.length; off += 64) {
    for (var i = 0; i < 16; i++) {
      W[i] = (msg[off + i * 4] << 24) | (msg[off + i * 4 + 1] << 16) | (msg[off + i * 4 + 2] << 8) | msg[off + i * 4 + 3];
    }
    for (var t = 16; t < 64; t++) {
      var s0 = rotr(W[t - 15], 7) ^ rotr(W[t - 15], 18) ^ (W[t - 15] >>> 3);
      var s1 = rotr(W[t - 2], 17) ^ rotr(W[t - 2], 19) ^ (W[t - 2] >>> 10);
      W[t] = (W[t - 16] + s0 + W[t - 7] + s1) | 0;
    }
    var a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
    for (var j = 0; j < 64; j++) {
      var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      var ch = (e & f) ^ (~e & g);
      var t1 = (hh + S1 + ch + SHA_K[j] + W[j]) | 0;
      var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      var maj = (a & b) ^ (a & c) ^ (b & c);
      var t2 = (S0 + maj) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
    h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
  }
  var out = [];
  for (var x = 0; x < 8; x++) {
    out.push((h[x] >>> 24) & 255, (h[x] >>> 16) & 255, (h[x] >>> 8) & 255, h[x] & 255);
  }
  return out;
}
function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
function hmacSha256(keyStr, msgStr) {
  var key = utf8(keyStr);
  if (key.length > 64) key = sha256(key);
  var ipad = [], opad = [];
  for (var i = 0; i < 64; i++) {
    var kb = i < key.length ? key[i] : 0;
    ipad.push(kb ^ 0x36);
    opad.push(kb ^ 0x5c);
  }
  return sha256(opad.concat(sha256(ipad.concat(utf8(msgStr)))));
}

// ------------------------------------------------------------------ misc
function gmt8() {
  var days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var mons = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function p(n) { return (n < 10 ? "0" : "") + n; }
  var d = new Date(Date.now() + 8 * 3600 * 1000);
  return days[d.getUTCDay()] + ", " + p(d.getUTCDate()) + " " + mons[d.getUTCMonth()] + " " +
    d.getUTCFullYear() + " " + p(d.getUTCHours()) + ":" + p(d.getUTCMinutes()) + ":" + p(d.getUTCSeconds()) + " GMT+8";
}
function uuid() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    var r = (Math.random() * 16) | 0, v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  }).toUpperCase();
}
function sq(u) {
  if (!u || typeof u !== "string") return "";
  if (u.indexOf("galaxy-oss.geely.com") < 0) return u;
  if (u.indexOf("x-oss-process") >= 0) return u;
  return u + (u.indexOf("?") >= 0 ? "&" : "?") + "x-oss-process=image/resize,m_fill,w_200,h_200";
}

// ------------------------------------------------------------------ 极氪身份：头像 / 昵称
// 极氪 H5 有三处要头像：家充桩首页的机主卡片、设备详情、分享列表。
// 由于桩不是极氪的，极氪后端的 getEquipmentUserSimpleInfo 一律回 403「没有操作权限」，
// 头像位就一直是空的。但极氪 App 每次换 ctoken 都会带一个 JWT 过来，payload 里的
// accountInfoDTO 就有头像和昵称——从这里取，填满所有头像位，用的是极氪自己的头像。
function jwtSeg(tok) {
  var parts = String(tok || "").replace(/^Bearer\s+/i, "").split(".");
  if (parts.length < 2) return "";
  var s = parts[1].replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  return b64ToStr(b64dec(s));
}
function jwtPayload(tok) {
  try { return JSON.parse(jwtSeg(tok)); } catch (e) { return null; }
}
function rememberZkUser(tok) {
  var p = jwtPayload(tok);
  if (!p) return;
  var s = loadState(), ch = false, acc = null;
  if (typeof p.sub === "string" && p.sub.charAt(0) === "{") {
    try { acc = (JSON.parse(p.sub) || {}).accountInfoDTO || null; } catch (e) {}
  }
  if (acc) {
    if (acc.avatar && acc.avatar !== s.zkAvatar) { s.zkAvatar = acc.avatar; ch = true; }
    if (acc.nickname && acc.nickname !== s.zkName) { s.zkName = acc.nickname; ch = true; }
    // accountId 是 19 位，JSON.parse 会掉精度，从原文按字符串取
    var mid = jwtSeg(tok).match(/\\?"accountId\\?"\s*:\s*"?(\d{15,25})"?/);
    var id = mid ? mid[1] : (acc.accountId ? String(acc.accountId) : "");
    if (id && id !== s.zkId) { s.zkId = id; ch = true; }
    if (acc.mobile) { s.zkMobile = acc.mobile; ch = true; }
  } else if (p.data) {
    // 桩请求上带的那种短 JWT：只有 data.userId
    try {
      var d = typeof p.data === "string" ? JSON.parse(p.data) : p.data;
      if (d && d.userId) { s.zkId = String(d.userId); ch = true; }
    } catch (e) {}
  }
  if (ch) saveState();
}
// 所有头像位统一出口：有极氪头像就用极氪的，没有才退回银河的
function zkAv(u) {
  var s = loadState();
  return s.zkAvatar || u || "";
}
// 极氪 getEquipmentUserSimpleInfo 的等价物：极氪后端 403，这里自己合成
function userSimple() {
  var s = loadState();
  var name = s.zkName || "极氪用户", face = s.zkAvatar || "";
  return JSON.stringify({
    code: "0", message: "SUCCESS",
    data: {
      userId: s.zkId || s.userId || "",
      userName: name, nickname: name, nickName: name,
      avatar: face, avatarUrl: face, userAvatar: face,
      // 分享管理页把这份 data 直接当 equipmentInfo 渲染头部：
      // 「桩主 + 头像 + 设备名 + 4G在线 | 交流 | 桩码: xxx」，缺一个字段那一行就是空的
      equipmentId: s.lastEquipmentId || "",
      equipmentName: s.lastEquipmentName || "我的充电桩",
      providerNo: s.lastProviderNo || "",
      connectorTypeDesc: s.lastConnTypeDesc || "交流",
      connectorStatus: s.lastConnStatus == null ? 1 : s.lastConnStatus,
      isOwner: 1, isAuth: 1,
      bindTime: s.bindTime || ""
    }
  });
}
// 凭据是否可用：没有 token，或续期已经失败过，就当作"没登录"
function isLogged() {
  var s = loadState();
  return !!(s.rechargeToken && s.centerRefreshToken && !s.dead);
}

// ------------------------------------------------------------------ state
var ST = null;
function loadState() {
  if (ST) return ST;
  var raw = "";
  try { raw = $persistentStore.read(PK) || ""; } catch (e) {}
  try { ST = raw ? JSON.parse(raw) : {}; } catch (e) { ST = {}; }
  // 首次安装：允许用插件参数 st=<base64 json> 注入种子 token
  if (!ST.rechargeToken) {
    var seed = readSeed();
    if (seed && seed.rechargeToken) {
      ST = seed;
      saveState();
    }
  }
  if (!ST || typeof ST !== "object") ST = {};
  return ST;
}
function readSeed() {
  var a = typeof $argument === "undefined" ? null : $argument;
  var txt = "";
  if (a && typeof a === "object") txt = a.st || "";
  else if (typeof a === "string") {
    var m = a.match(/st=([A-Za-z0-9+/=]+)/);
    if (m) txt = m[1];
  }
  if (!txt) return null;
  try { return JSON.parse(decodeURIComponent(escape(b64ToStr(b64dec(txt))))); } catch (e) {}
  try { return JSON.parse(b64ToStr(b64dec(txt))); } catch (e) {}
  return null;
}
function b64ToStr(b) {
  var s = "";
  for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return s;
}
function saveState() {
  try { $persistentStore.write(JSON.stringify(ST || {}), PK); } catch (e) {}
}
function remind(kind, title, sub, body) {
  try {
    var last = $persistentStore.read("galaxy_notify_" + kind) || "";
    var now = String(Date.now());
    if (now - last < 600000) return;
    $persistentStore.write(now, "galaxy_notify_" + kind);
    $notification.post(title, sub || "", body || "");
  } catch (e) {}
}

// ------------------------------------------------------------------ HTTP
function req(opts, cb) {
  var o = {
    url: opts.url,
    headers: opts.headers || {},
    timeout: opts.timeout || 12000,
    autoRedirect: true
  };
  if (opts.body != null && opts.body !== "") o.body = opts.body;
  o.headers = o.headers || {};
  o.headers["x-lg-self"] = "1";
  var fn = (opts.method || "GET").toUpperCase() === "POST" ? $httpClient.post : $httpClient.get;
  fn(o, function (err, resp, data) {
    if (err) return cb(String(err), null, "");
    var txt = data == null ? "" : String(data);
    if (data && typeof data !== "string" && data.byteLength != null) txt = b64ToStr(data);
    cb(null, resp, txt);
  });
}
function jget(txt) { try { return JSON.parse(txt); } catch (e) { return null; } }

// ------------------------------------------------------------------ 签名
function signGalaxy(method, p, body, glUserId, token) {
  var md5 = md5b64(body);
  var hdrs = [
    ["X-Ca-Key", GK],
    ["X-Ca-Nonce", uuid()],
    ["X-Ca-Signature-Method", "HmacSHA256"],
    ["X-Ca-Timestamp", String(Date.now())],
    ["X-Ca-Version", "1"],
    ["gl_user_id", glUserId || ""]
  ];
  if (token) hdrs.push(["token", token]);
  var names = [];
  var lines = [method, "application/json", md5, "application/json; charset=UTF-8", gmt8()];
  for (var i = 0; i < hdrs.length; i++) {
    names.push(hdrs[i][0]);
    lines.push(hdrs[i][0] + ":" + hdrs[i][1]);
  }
  lines.push(p);
  var h = {
    "User-Agent": "CA_iOS_SDK_2.0",
    Accept: "application/json",
    "Content-Type": "application/json; charset=UTF-8",
    Date: lines[4],
    "Content-MD5": md5,
    "X-Ca-Signature": b64enc(hmacSha256(GS, lines.join("\n"))),
    "X-Ca-Signature-Headers": names.join(","),
    tenantId: TENANT,
    appId: "galaxy-app",
    appVersion: "1.59.0",
    gl_app_version: "1.59.0",
    gl_app_build: "15900072",
    platform: "IOS",
    deviceType: "IOS",
    gl_dev_platform: "iOS",
    gl_dev_brand: "Apple"
  };
  for (var j = 0; j < hdrs.length; j++) h[hdrs[j][0]] = hdrs[j][1];
  return h;
}
function signRecharge(method, p, body, token) {
  var md5 = md5b64(body);
  var hdrs = [
    ["X-Ca-Key", RK],
    ["X-Ca-Nonce", uuid()],
    ["X-Ca-Signature-Method", "HmacSHA256"],
    ["X-Ca-Timestamp", String(Date.now())],
    ["X-Ca-Version", "1"]
  ];
  if (token) hdrs.push(["token", token]);
  var names = [];
  var lines = [method, "application/json", md5, "application/json; charset=UTF-8", gmt8()];
  for (var i = 0; i < hdrs.length; i++) {
    names.push(hdrs[i][0]);
    lines.push(hdrs[i][0] + ":" + hdrs[i][1]);
  }
  lines.push(p);
  var h = {
    "User-Agent": UA_G,
    Accept: "application/json",
    "Content-Type": "application/json; charset=UTF-8",
    Date: lines[4],
    "Content-MD5": md5,
    "X-Ca-Signature": b64enc(hmacSha256(RS, lines.join("\n"))),
    "X-Ca-Signature-Headers": names.join(",")
  };
  for (var j = 0; j < hdrs.length; j++) h[hdrs[j][0]] = hdrs[j][1];
  return h;
}


// 银河用户中心调用（GET，token 可为空）
function galaxyGet(p, token, cb) {
  var h = signGalaxy("GET", p, "", "", token || "");
  req({ method: "GET", url: GH + p, headers: h }, cb);
}
// 银河设备网关调用（token 失效时自动刷新并重试一次）
function gep(p, bodyObj, cb, retried) {
  var s = loadState();
  if (!s.rechargeToken) return cb("no-token");
  var body = JSON.stringify(bodyObj || {});
  var h = signRecharge("POST", p, body, s.rechargeToken);
  req({ method: "POST", url: RH + p, headers: h, body: body }, function (err, resp, txt) {
    if (err) return cb(err);
    var j = jget(txt);
    var code = j ? String(j.code) : "";
    if (!retried && (code === "999" || code === "401")) {
      return refresh(function () { gep(p, bodyObj, cb, true); });
    }
    cb(null, resp, txt);
  });
}

// ------------------------------------------------------------------ token 轮换
// 链路：/api/v1/login/refresh（旋转 centerToken+refreshToken）
//      → /api/v1/oauth2/code → /gep/v2/common/getTokenByCode → 新 rechargeToken
function refresh(next) {
  var s = loadState();
  var fail = function (msg) { s.dead = 1; saveState(); next(msg); };
  var rt = s.centerRefreshToken;
  if (!rt) return fail("缺少 centerRefreshToken：请先用引导插件安装一次");
  var p1 = "/api/v1/login/refresh?refreshToken=" + encodeURIComponent(rt);
  galaxyGet(p1, "", function (e1, r1, t1) {
    if (e1) return fail(e1);
    var j1 = jget(t1) || {};
    var d1 = j1.data && j1.data.centerTokenDto;
    if (!d1 || !d1.token) return fail("login/refresh 失败: " + String(t1).slice(0, 120));
    s.centerToken = d1.token;
    if (d1.refreshToken) s.centerRefreshToken = d1.refreshToken;
    if (!s.userId && d1.userId) s.userId = String(d1.userId);
    saveState();

    var p2 = "/api/v1/oauth2/code?client_id=30000023&response_type=code&scope=snsapiUserinfo,snsapiMobile";
    galaxyGet(p2, s.centerToken, function (e2, r2, t2) {
      if (e2) return fail(e2);
      var j2 = jget(t2) || {};
      var code = j2.data && j2.data.code;
      if (!code) return fail("oauth2/code 失败: " + String(t2).slice(0, 120));

      var body = JSON.stringify({ sourceTypeKey: STK, code: code });
      var h = signRecharge("POST", "/gep/v2/common/getTokenByCode", body, "");
      req({ method: "POST", url: RH + "/gep/v2/common/getTokenByCode", headers: h, body: body }, function (e3, r3, t3) {
        if (e3) return fail(e3);
        var j3 = jget(t3) || {};
        var d3 = j3.data || {};
        if (!d3.authToken) return fail("getTokenByCode 失败: " + String(t3).slice(0, 120));
        s.rechargeToken = d3.authToken;
        if (d3.refreshToken) s.rechargeRefreshToken = d3.refreshToken;
        if (d3.userId) s.userId = String(d3.userId);
        s.exp = Date.now() + 1700 * 1000;
        s.sinceRefresh = Date.now();
        s.lastRefresh = new Date().toISOString();
        delete s.dead;
        saveState();
        next(null, true);
      });
    });
  });
}
function ensureToken(cb) {
  var s = loadState();
  if (s.rechargeToken && s.exp && Date.now() < s.exp - 120000) return cb(null, true);
  if (s.sinceRefresh && Date.now() - s.sinceRefresh < 20000 && s.rechargeToken) return cb(null, true);
  if (!s.rechargeToken) refresh(cb);
  else if (!s.centerRefreshToken) return cb(null, true); // 有 token 但无 refresh，先凑合用
  else refresh(function (e) { cb(e, !!s.rechargeToken); });
}

// ------------------------------------------------------------------ 极氪方法 → 银河方法
// 键 = 极氪请求的最后一段（原生方法名），值 = [GE P 版本, 银河方法名]
// 名称一致的直接同名映射，不一致的只有 4 个，集中在这张表里，不再散落 if 分支
var MAP = {
  getMyEquipments:          ["v2", "getMyEquipments"],
  getMyEquipmentDetail:     ["v1", "getMyEquipmentDetail"],
  getMyEquipmentShares:     ["v1", "getMyEquipmentShares"],
  getEquipmentVersion:      ["v1", "getEquipmentVersions"],
  getChargeStatus:          ["v1", "getChargeStatus"],
  getChargeUser:            ["v1", "getChargeUser"],
  startCharge:              ["v1", "startCharge"],
  stopCharge:               ["v1", "stopCharge"],
  getEquipmentCards:        ["v2", "getMyEquipmentCards"],
  getEquipmentVins:         ["v2", "getEquipmentBindVins"],
  getChargeOrders:          ["v2", "getEquipmentChargeOrders"],
  getChargeOrderCalc:       ["v2", "getEquipmentChargeOrderCalc"],
  getEquipmentConfigCenter: ["v1", "getMyEquipmentDetail"]
};
// 原样透传的字段：都是极氪原生请求里本来就带的，避免自己造参数
var PASS = ["equipmentId", "providerNo", "pageNum", "pageSize", "calcType"];

function methodOf(u) {
  var p = u.split("?")[0];
  var i = p.lastIndexOf("/");
  return i < 0 ? "" : p.slice(i + 1);
}
function reqBody() {
  var raw = "";
  try { raw = $request.body || ""; } catch (e) { return {}; }
  if (!raw || typeof raw !== "string") return {};
  var j = jget(raw);
  if (j) return j;
  try { j = jget(b64ToStr(b64dec(raw))); } catch (e) {}
  return j || {};
}
function gepBody(orig) {
  var s = loadState();
  var o = { sourceTypeKey: STK, userId: s.userId || "" };
  for (var i = 0; i < PASS.length; i++) {
    var k = PASS[i];
    if (orig[k] != null && orig[k] !== "") o[k] = orig[k];
  }
  if (!o.equipmentId) o.equipmentId = s.lastEquipmentId || "";
  if (!o.providerNo) o.providerNo = s.lastProviderNo || "";
  return o;
}
function remember(d) {
  var s = loadState();
  if (!d) return;
  var item = d.resultList ? (d.resultList[0] || {}) : d;
  var ch = false;
  if (item.equipmentId) {
    s.lastEquipmentId = item.equipmentId;
    s.lastProviderNo = item.providerNo || s.lastProviderNo;
    ch = true;
  }
  // 设备名/枪型/在线状态：分享页顶部那张卡要显示「4G在线 | 交流 | 桩码: …」，
  // 它读的是 getEquipmentUserSimpleInfo，我们把详情里的这几个字段顺手存下来复用。
  if (item.equipmentName && item.equipmentName !== s.lastEquipmentName) { s.lastEquipmentName = item.equipmentName; ch = true; }
  if (item.connectorTypeDesc && item.connectorTypeDesc !== s.lastConnTypeDesc) { s.lastConnTypeDesc = item.connectorTypeDesc; ch = true; }
  var cs = item.connectorStatus;
  if (cs == null && item.equipStatusInfo) cs = item.equipStatusInfo.status;
  if (cs != null && cs !== s.lastConnStatus) { s.lastConnStatus = cs; ch = true; }
  if (ch) saveState();
}

// 我们自己造出来的响应，必须把上游的缓存头摘掉：否则 App 会发 If-None-Match 拿到 304，
// 或者按 Cache-Control 直接用旧缓存——表现就是"改了数据但页面还是老的"。
function noCacheHeaders(h) {
  var out = {}, skip = {
    etag: 1, "last-modified": 1, expires: 1, "cache-control": 1, pragma: 1,
    "content-length": 1, "content-encoding": 1, age: 1
  };
  try {
    for (var k in h) if (!skip[String(k).toLowerCase()]) out[k] = h[k];
  } catch (e) {}
  out["Cache-Control"] = "no-store, no-cache, must-revalidate";
  out["Pragma"] = "no-cache";
  return out;
}

// ------------------------------------------------------------------ 响应整形（只保留 4 处必要差异）
function funcList(dd, id, no) {
  var ROUTES = {
    "1": "/bluetooth-guide/center",
    "2": "/card-manage/center",
    "5": "/charging-record/enter",
    "7": "/share-equipment/management",
    "9": "/charge-plug/center",
    "17": "/data-plan-renewal/center"
  };
  // 极氪桩靠蓝牙/OTA 才能用的四项。银河桩没有对应协议，页面本身跳不过去（jumpUrl 为空），
  // 点了会像"死按钮"。改成跳一张说明页：能点、能看懂为什么不能点。
  // 设备升级有真接口（银河 getEquipmentVersions，早期版本就是用它渲染的），
  // 跳自己的升级页：页面上显示当前固件版本、有没有新版本、OTA 进度。
  var BY_BLE = {
    "0": NOTICE + "?k=charge",
    "4": UPGRADE,
    "6": NOTICE + "?k=check",
    "8": NOTICE + "?k=auth"
  };
  // 原生「配置中心 → 桩功能」的顺序：记录 / 自检 / 升级 / 即插即充 / 卡片 / 联网
  // 首页只显示前 3 个，所以顺序就是首页那排图标；原生没有的项（设备充电/蓝牙/身份验证）直接不出现
  var ORDER = ["5", "6", "4", "9", "2", "17", "7"];
  var SKIP = { "0": 1, "1": 1, "8": 1 };
  var qs = "?isHiddenNav=1&equipmentId=" + encodeURIComponent(dd.equipmentId || id) +
           "&providerNo=" + encodeURIComponent(dd.providerNo || no);
  var raw = dd.equipFuncInfoList || [], pool = {}, out = [];
  for (var i = 0; i < raw.length; i++) {
    var c0 = String(raw[i].code);
    if (!SKIP[c0]) pool[c0] = raw[i];
  }
  var seq = [], seen = {};
  for (var k = 0; k < ORDER.length; k++) {
    if (pool[ORDER[k]]) { seq.push(pool[ORDER[k]]); seen[ORDER[k]] = 1; }
  }
  for (var c in pool) if (!seen[c]) seq.push(pool[c]);   // 以后银河加了新项，接在后面不丢
  for (var n = 0; n < seq.length; n++) {
    var code = String(seq[n].code), route = ROUTES[code] || "";
    out.push({
      // code 换成原生不认识的名字：实测原生对认识的 code 走"内置图标"，压根不去取 lightIconUrl
      // （Loon 请求记录里 images/icons 一条都没有）。换名后它退化成和「银河账号登录」一样的
      // 未知项处理，才会去读我们给的图；跳转本来就靠 jumpUrl，不受影响。
      code: "lg_" + code, desc: seq[n].desc,
      // enable：EquipFuncInfoModel 里决定"能不能点"的就是这个字段，缺了会渲染成禁用态
      enable: 1,
      icon: iconOf(code, false), iconUrl: iconOf(code, false),
      lightIconUrl: iconOf(code, false), darkIconUrl: iconOf(code, true),
      replacedUrl: "",
      jumpUrl: route ? H5BASE + route + qs : (BY_BLE[code] || ""),
      callbackData: null, callbackValue: null, showRedDot: false
    });
  }
  // 唯一新增项：银河账号登录（jumpUrl 指向登录页，不占新规则、不占新域名）
  out.push({
    code: "galaxy_login", desc: "银河账号", enable: 1,
    icon: ICON_BASE + "login.png.png", iconUrl: ICON_BASE + "login.png.png",
    lightIconUrl: ICON_BASE + "login.png.png", darkIconUrl: ICON_BASE + "login-dark.png.png",
    replacedUrl: "", jumpUrl: LOGIN,
    callbackData: null, callbackValue: null, showRedDot: false
  });
  return out;
}
function item(code, desc) {
  var ic = aboutIcon(code, false);
  return { code: code, desc: desc, enable: 1,
           icon: ic, iconUrl: ic,
           lightIconUrl: ic, darkIconUrl: aboutIcon(code, true), replacedUrl: "",
           jumpUrl: "", callbackData: null, callbackValue: null, showRedDot: false };
}
function shapeConfig(dd, id, no) {
  var st = loadState(), owner = dd.equipOwnerInfo || {};
  var face = zkAv(sq(owner.avatarUrl || dd.userAvatar || dd.avatarUrl || ""));
  var oName = owner.userName || st.zkName || "";
  var about = [
    item("name", "设备名称：" + (dd.equipmentName || "-")),
    item("id", "设备编号：" + (dd.equipmentId || "-")),
    item("provider", "服务商：" + (dd.providerNo || "-")),
    item("warranty", "保修：" + (dd.warrantyStartTime || "-") + " 至 " + (dd.warrantyEndTime || "-")),
    item("phone", "厂家电话：" + (dd.manufacturerPhone || "-"))
  ];
  // 原生「关于充电桩」里还有一个可点的「帮助中心」，顺手接上（同域 H5 页，不会跳空）
  var help = item("help", "帮助中心");
  help.jumpUrl = H5BASE + "/support/center";
  about.push(help);
  return {
    code: "0", message: "SUCCESS",
    data: {
      isFirstShow: false,
      connectorType: dd.connectorType || null,
      equipmentName: dd.equipmentName || "",
      equipmentId: dd.equipmentId || id,
      providerNo: dd.providerNo || no,
      // 配置中心顶部的机主头像：极氪后端 403 拿不到，这里补齐（多个别名，省得 H5 认别的名字）
      userAvatar: face, avatarUrl: face, avatar: face,
      userName: oName, userNickName: oName,
      equipOwnerInfo: {
        userId: owner.userId || st.zkId || st.userId || "",
        userName: oName, nickName: oName,
        avatarUrl: face, userAvatar: face,
        bindTime: owner.bindTime || dd.bindTime || ""
      },
      // 段落标题/说明也照原生给上：原生这两块是数据渲染的，不给就是光秃秃一排项。
      // 字段名拿不到原样，就按常见叫法多给几个别名，多的键原生会忽略。
      equipmentFuncConfig: {
        title: "桩功能", name: "桩功能",
        subTitle: FUNC_TIP, subDesc: FUNC_TIP, desc: FUNC_TIP,
        manageText: "", manage: "", showManage: 0,
        itemModelList: funcList(dd, id, no)
      },
      equipmentAboutConfig: {
        title: "关于充电桩", name: "关于充电桩",
        itemModelList: about
      }
    }
  };
}
function shapeCards(d) {
  var src = (d && d.resultList) || [], ids = [];
  for (var i = 0; i < src.length; i++) if (src[i].cardId) ids.push(src[i].cardId);
  return { code: "0", message: "SUCCESS", data: ids };
}
function shapeShares(d) {
  var st = loadState();
  var src = (d && d.resultList) || [], list = [];
  for (var i = 0; i < src.length; i++) {
    var x = src[i], av = sq(x.avatarUrl || x.userAvatar || "");
    var self = String(x.userId || "") === String(st.userId || "");
    if (self) av = zkAv(av);
    var nm = x.userName || x.shareUserName || x.nickName || "";
    var uid = x.userId || x.sharedUserId || "";
    list.push({
      // 家桩分享页读的是 sharedUser* 与 authStatus（见 H5 share-equipment 组件），
      // 只给 userId/userName 会渲染成空白行
      sharedUserId: uid, sharedUserNickName: nm, sharedUserAvatar: av,
      sharedUserPhone: x.mobile || x.phone || x.sharedUserPhone || "",
      authStatus: x.isAuth != null ? x.isAuth : (x.authStatus != null ? x.authStatus : 0),
      // 兼容别名
      userId: uid, userName: nm,
      avatarUrl: av, userAvatar: av, shareTime: x.shareTime, isAuth: x.isAuth
    });
  }
  return { code: "0", message: "SUCCESS", data: { shareInfoList: list } };
}
function shapeVins(d) {
  var src = (d && d.pncVinList) || [], vins = [];
  for (var i = 0; i < src.length; i++) vins.push({ vin: src[i].vin, carName: src[i].carName });
  return {
    code: "0", message: "SUCCESS",
    data: {
      showPnc: 1, showKeyOn: 0,
      isPnc: (d.pnc && d.pnc.isPnc) || 0,
      equipmentVinList: vins,
      pncDescribe: d.pncDescribe || ""
    }
  };
}
// 列表项里银河不给名字/头像，补一次详情（只在不完整时发，等于原生的"详情补全"）
function enrichList(j, done) {
  var s = loadState();
  var list = (j.data && j.data.resultList) || [];
  if (!list.length) return done(j);
  var it = list[0];
  var face0 = zkAv(sq(it.userAvatar || it.avatarUrl || ""));
  if (face0) it.userAvatar = it.avatarUrl = face0;
  if (it.equipmentName && it.userAvatar && face0) return done(j);
  gep("/gep/v1/home/charge/getMyEquipmentDetail",
    { sourceTypeKey: STK, userId: s.userId, equipmentId: it.equipmentId, providerNo: it.providerNo },
    function (e, r, t) {
      var dd = ((jget(t) || {}).data) || {};
      if (dd.equipmentName) it.equipmentName = dd.equipmentName;
      var owner = dd.equipOwnerInfo || {};
      var face = zkAv(sq(owner.avatarUrl || it.avatarUrl || it.userAvatar || ""));
      if (face) it.avatarUrl = it.userAvatar = face;
      if (owner.userId) it.userId = owner.userId;
      it.connectorStatus = it.connectorStatus != null ? it.connectorStatus : 1;
      it.connectorTypeDesc = it.connectorTypeDesc || "交流";
      done(j);
    });
}

// 统一出口：拿到银河响应后按方法做最小整形
function finish(method, id, no, txt, cb) {
  var j = jget(txt);
  if (!j) return cb(null);
  var d = j.data || {};
  remember(d);
  if (String(j.code) !== "0") return cb(null);      // 业务错误不覆盖原生响应，避免把页面搞坏
  if (method === "getMyEquipments") {
    return enrichList(j, function (jj) { cb(JSON.stringify(jj)); });
  }
  if (method === "getEquipmentConfigCenter") return cb(JSON.stringify(shapeConfig(d, id, no)));
  if (method === "getEquipmentCards") return cb(JSON.stringify(shapeCards(d)));
  if (method === "getMyEquipmentShares") return cb(JSON.stringify(shapeShares(d)));
  if (method === "getEquipmentVins") return cb(JSON.stringify(shapeVins(d)));
  if (method === "getMyEquipmentDetail") {
    var face = zkAv(sq((d.equipOwnerInfo || {}).avatarUrl || d.userAvatar || ""));
    if (face) {
      if (d.equipOwnerInfo) d.equipOwnerInfo.avatarUrl = face;
      d.userAvatar = face;
      d.avatarUrl = face;
    }
    // 首页「开始充电」下面那三个按钮取的就是这份 equipFuncInfoList 的前 3 项，
    // 和配置中心那份是两条独立的数据。不整形就会是银河的原顺序（设备充电/蓝牙连接/充电记录）、
    // 没有图标、也没有 jumpUrl —— 看起来就是"点不动又没图标"。
    d.equipFuncInfoList = funcList(d, d.equipmentId || id, d.providerNo || no);
    return cb(JSON.stringify(j));
  }
  cb(txt);
}

// ------------------------------------------------------------------ 会话：被动接住银河 App 自己的登录态
function capture(txt) {
  var j = jget(txt);
  if (!j || !j.data) return;
  var s = loadState(), d = j.data, changed = false;
  // userId 是 19 位数字，JSON 解析会掉精度；优先从原文里按字符串取
  var mid = String(txt).match(/"id"\s*:\s*"?(\d{15,25})"?/);
  if (mid) { s.userId = mid[1]; changed = true; }
  if (d.centerTokenDto) {
    if (d.centerTokenDto.token) { s.centerToken = d.centerTokenDto.token; changed = true; }
    if (d.centerTokenDto.refreshToken) { s.centerRefreshToken = d.centerTokenDto.refreshToken; changed = true; }
    if (!mid && d.centerUserInfoDto && d.centerUserInfoDto.id) { s.userId = String(d.centerUserInfoDto.id); changed = true; }
  }
  if (d.authToken) {
    s.rechargeToken = d.authToken;
    if (d.refreshToken) s.rechargeRefreshToken = d.refreshToken;
    if (!mid && d.userId) s.userId = String(d.userId);
    s.exp = Date.now() + 1500 * 1000;
    s.sinceRefresh = Date.now();
    changed = true;
  }
  if (changed) saveState();
}

// ------------------------------------------------------------------ 登录页支持（可选入口）
// 只有「银河账号登录」这一行用得到：页面是纯静态 GitHub Pages，自己不签名。
//   带 __lg=1 的请求 → 补 X-Ca 签名后放行（浏览器不能设 Date，必须由这里签）
//   /__bootstrap    → 直接把 Loon 里的会话收尾、回 JSON 给页面
// 其余银河流量（银河 App 自己）原样放过，行为不变。
var ALLOW_ORIGIN = /^https?:\/\/(rbubblee\.github\.io|raw\.githack\.com|cdn\.jsdelivr\.net|raw\.githubusercontent\.com|127\.0\.0\.1|localhost)(:\d+)?$/;

function corsHeaders(origin, acrh) {
  return {
    "Access-Control-Allow-Origin": origin || "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": acrh || "*",
    "Access-Control-Expose-Headers": "*",
    "Access-Control-Max-Age": "600",
    "Vary": "Origin"
  };
}
function splitUrl(u) {
  var i = u.indexOf("://");
  var j = u.indexOf("/", i + 3);
  if (j < 0) return { host: u.slice(i + 3), path: "/" };
  return { host: u.slice(i + 3, j), path: u.slice(j) };
}
function signFor(host, method, path, body) {
  var s = loadState();
  if (host.indexOf("api-recharge") >= 0) {
    var tk = /getTokenByCode/.test(path) ? "" : (s.rechargeToken || "");
    return signRecharge(method, path, body || "", tk);
  }
  return signGalaxy(method, path, body || "", s.userId || "", s.centerToken || "");
}
function respond(obj, origin, acrh) {
  var h = corsHeaders(origin, acrh);
  h["Content-Type"] = "application/json; charset=UTF-8";
  $done({ response: { status: 200, headers: h, body: JSON.stringify(obj) } });
}

// 页面发来的 __lg=1 请求：不在中间改 URL 再放行（上游错误响应常常不带 CORS 头，
// 浏览器就直接变成"网络不通"），而是脚本自己用 $httpClient 发一遍，把结果原样 + CORS 回给页面。
// 这样页面永远只跟插件打交道，跨域、状态码、签名三件事都不再依赖链路细节。
function proxy(host, method, path, body, origin, acrh) {
  var h = signFor(host, method, path, body);
  var o = { url: "https://" + host + path, headers: h, timeout: 15000 };
  if (method === "POST") o.body = body || "";   // 必须带，哪怕空串，否则少了 Content-Length 语义
  else if (body) o.body = body;
  var fn = method === "POST" ? $httpClient.post : $httpClient.get;
  fn(o, function (e, r, data) {
    var headers = corsHeaders(origin, acrh);
    headers["Content-Type"] = "application/json; charset=UTF-8";
    if (e) {
      return $done({ response: { status: 200, headers: headers,
        body: JSON.stringify({ code: "plugin-error", message: "插件转发失败：" + String(e) }) } });
    }
    var txt = data == null ? "" : (typeof data === "string" ? data : b64ToStr(data));
    // 关键：代理是"自己发的请求"，响应阶段规则不会再跑一遍，所以得在这里手动收会话
    // （登录成功后 centerToken 就落在这儿，否则下一步 oauth2/code 会报 user-login-invalid-expired）
    try { capture(txt); } catch (e) {}
    $done({ response: { status: (r && r.status) || 200, headers: headers, body: txt } });
  });
}

// 页面第 ⑧ 步：确认凭据齐了，顺手记住设备号，回一句"绑好了"
function bootstrap(origin, acrh) {
  var s = loadState();
  if (!s.rechargeToken || !s.centerRefreshToken) {
    return respond({ ok: false, msg: "凭据不完整，请重新走一遍登录" }, origin, acrh);
  }
  gep("/gep/v2/home/charge/getMyEquipments", { sourceTypeKey: STK, userId: s.userId }, function (e, r, t) {    var name = "";
    var list = ((jget(t) || {}).data || {}).resultList || [];
    if (list.length) {
      s.lastEquipmentId = list[0].equipmentId;
      s.lastProviderNo = list[0].providerNo;
      saveState();
      name = list[0].equipmentName || "";
    }
    remind("bind", "充电桩已绑定", name || "银河账号已接通", "回极氪 App → 家充桩");
    respond({ ok: true, userId: s.userId, equipmentId: s.lastEquipmentId || "", name: name }, origin, acrh);
  });
}

function loginFlow(u, hasResp) {
  var method = "GET", hdrs = {};
  try { method = ($request && $request.method) || "GET"; } catch (e) {}
  try { hdrs = ($request && $request.headers) || {}; } catch (e) {}
  var origin = hdrs.origin || hdrs.Origin || "";
  var acrh = hdrs["access-control-request-headers"] || hdrs["Access-Control-Request-Headers"] || "";

  // 响应阶段：补 CORS（页面是跨域调的），顺手收下 token
  if (hasResp) {
    try { capture($response.body || ""); } catch (e) {}
    if (origin && ALLOW_ORIGIN.test(origin)) return $done({ headers: corsHeaders(origin, acrh) });
    return $done({});
  }

  if (/\/__bootstrap(\?|$)/.test(u)) return bootstrap(origin, acrh);
  if (/\/__live(\?|$)/.test(u)) return live(origin, acrh);
  if (/\/__versions(\?|$)/.test(u)) return versions(origin, acrh);

  if (method === "OPTIONS") {
    return $done({ response: { status: 204, headers: corsHeaders(origin, acrh), body: "" } });
  }

  if (/[?&]__lg=1/.test(u)) {
    var parts = splitUrl(u);
    var path = parts.path.replace(/([?&])__lg=1&?/, function (m0, sep) { return sep === "?" ? "?" : "&"; });
    path = path.replace(/[?&]$/, "").replace("?&", "?");
    var body = "";
    try { body = $request.body; } catch (e) { body = ""; }
    if (body == null) body = "";
    if (typeof body !== "string") {
      // 有的版本给的是字节数组/Uint8Array
      try { body = b64ToStr(body); } catch (e) { body = ""; }
    }
    return proxy(parts.host, method, path, body, origin, acrh);
  }

  $done({});
}

// ------------------------------------------------------------------ 心跳：把"实时性"补回来
// 极氪的实时状态是 socket.io 推的（WebSocket 101），Loon 改不了 WS 帧，页面本身也不轮询，
// 所以只有进页面那一下是新的。这里换个思路：页面里挂一个 15 秒的心跳，问本脚本要一次最新状态
// （/__live，脚本侧代签名直连银河），只有"状态真的变了"才让页面自己重拉一次数据。
var LIVE_API = GH + "/__live";
var LIVE_JS = ''
+ '(function(){try{'
+ 'if(window.__lgLive)return;window.__lgLive="15.18";'
+ 'var hits=0,cool=0,last="",busy=0,fail=0,same=0,iv=3000,T=null;'
+ 'try{var op=XMLHttpRequest.prototype.open;'
+ 'XMLHttpRequest.prototype.open=function(m,u){try{if(String(u).indexOf("/app/")>=0)hits++;}catch(e){}return op.apply(this,arguments);};}catch(e){}'
+ 'function rearm(ms){if(ms===iv)return;iv=ms;try{clearInterval(T);}catch(e){}T=setInterval(tick,iv);}'
+ 'function boom(){if(Date.now()<cool)return;cool=Date.now()+8000;try{location.reload();}catch(e){}}'
+ 'function tick(){'
+ 'if(busy)return;'
+ 'if(document.visibilityState&&document.visibilityState!=="visible")return;'
+ 'busy=1;'
+ 'var x=new XMLHttpRequest();'
+ 'x.open("GET","' + LIVE_API + '?t="+Date.now(),true);'
+ 'x.onload=function(){busy=0;'
+ 'var j=null;try{j=JSON.parse(x.responseText);}catch(e){fail++;if(fail>=3)rearm(15000);return;}'
+ 'if(!j||!j.ok||!j.sig){fail++;if(fail>=3)rearm(15000);return;}'
+ 'fail=0;'
+ 'if(!last){last=j.sig;return;}'
+ 'if(j.sig===last){same++;if(same>=60&&iv<10000)rearm(10000);return;}'
+ 'last=j.sig;same=0;rearm(3000);'
+ 'var before=hits;'
+ 'try{document.dispatchEvent(new Event("visibilitychange"));}catch(e){}'
+ 'try{window.dispatchEvent(new Event("focus"));}catch(e){}'
+ 'setTimeout(function(){'
+ 'if(hits!==before)return;'
+ 'var a=document.activeElement;'
+ 'if(a&&/^(INPUT|TEXTAREA)$/.test(a.tagName))return;'
+ 'boom();'
+ '},1500);'
+ '};'
+ 'x.onerror=function(){busy=0;fail++;if(fail>=3)rearm(15000);};'
+ 'x.send();'
+ '}'
+ 'T=setInterval(tick,iv);'
+ 'setTimeout(tick,1500);'
+ '}catch(e){}})();';

// /__versions：升级页的数据口。银河有真接口 getEquipmentVersions（早期版本就是拿它渲染升级页的），
// 这里代签名取一次，把字段揉成页面能直接用的形状。
function versions(origin, acrh) {
  var s = loadState();
  var eid = s.lastEquipmentId, pno = s.lastProviderNo || "";
  if (!eid) return respond({ ok: false, msg: "no-equipment" }, origin, acrh);
  gep("/gep/v1/home/charge/getEquipmentVersions",
    { sourceTypeKey: STK, userId: s.userId, equipmentId: eid, providerNo: pno },
    function (e, r, t) {
      if (e) return respond({ ok: false, msg: "network", detail: String(e) }, origin, acrh);
      var j = jget(t) || {}, d = j.data || {};
      var cur = d.currentVersion || d.version || d.softwareVersion || "";
      var arr = d.versionList || d.versionInfoList || d.resultList || d.list || [];
      var out = [];
      for (var i = 0; i < arr.length; i++) {
        var x = arr[i] || {};
        out.push({
          version: x.version || x.versionName || x.versionNo || "",
          time: x.releaseTime || x.createTime || x.updateTime || "",
          desc: x.description || x.releaseNote || x.desc || "",
          latest: !!(x.isLatest || x.latest)
        });
      }
      respond({
        ok: String(j.code) === "0" || !!cur,
        code: String(j.code == null ? "" : j.code), message: j.message || "",
        equipmentId: eid, current: cur,
        newVersion: d.newVersion || d.latestVersion || "",
        needOta: !!(d.isNeedOta || d.needOta),
        isOta: d.isOta == null ? null : d.isOta,
        percent: d.unionPercent == null ? (d.percent == null ? null : d.percent) : d.unionPercent,
        list: out, data: d, ts: Date.now()
      }, origin, acrh);
    });
}

// /__live：给页面的心跳口，返回一个只够判断"变没变"的指纹
function live(origin, acrh) {
  var s = loadState();
  var eid = s.lastEquipmentId, pno = s.lastProviderNo || "";
  if (!eid) return respond({ ok: false, msg: "no-equipment" }, origin, acrh);
  gep("/gep/v1/home/charge/getChargeStatus",
    { sourceTypeKey: STK, userId: s.userId, equipmentId: eid, providerNo: pno },
    function (e, r, t) {
      var j = jget(t) || {}, d = j.data || {};
      // 银河空闲时回 1200 且 data 为空，此时也要给一个稳定指纹，别让它来回抖
      var st = d.connectorStatus != null ? d.connectorStatus
             : (d.status != null ? d.status : (String(j.code) === "1200" ? "idle" : ""));
      var oid = d.orderId || d.chargeOrderId || d.chargeOrderNo || "";
      // 指纹要比"状态码"更敏感：插枪/拔枪有时状态码不动、只有文案或枪状态变，
      // 所以把 desc / 枪状态一起算进去，否则页面收不到变化、图标就不会跳。
      var plug = d.gunStatus != null ? d.gunStatus
               : (d.plugStatus != null ? d.plugStatus : (d.plugged != null ? d.plugged : ""));
      var desc = d.connectorStatusDesc || d.statusDesc || d.statusText || "";
      var sig = String(st) + "|" + String(oid) + "|" + String(plug) + "|" + String(desc);
      respond({ ok: true, sig: sig, status: st, desc: desc, ts: Date.now() }, origin, acrh);
    });
}

// ------------------------------------------------------------------ 入口
function main() {
  var hasResp = typeof $response !== "undefined" && $response;
  var url = "";
  try { url = $request ? ($request.url || "") : ""; } catch (e) { url = ""; }
  var selfReq = false;
  try { selfReq = !!($request && $request.headers && ($request.headers["x-lg-self"] || $request.headers["X-Lg-Self"])); } catch (e) {}

  // C. 定时续期（无请求上下文）
  if (!url) {
    refresh(function (e) { if (e) console.log("[lg] keepalive fail " + e); $done({}); });
    return;
  }
  if (selfReq) { $done({}); return; }

  // D. 登录页（galaxy-user-api / api-recharge / captcha4）：只认带 __lg=1 或 __bootstrap 的请求，
  //    其余银河流量原样放过，不改变银河 App 自己的行为
  if (/^https?:\/\/(galaxy-user-api|api-recharge|captcha4)\.geely\.com\//.test(url)) {
    loginFlow(url, hasResp);
    return;
  }

  // E. 墙盒 H5：没登录/登录失效就直接 302 去登录页（装完插件第一次也能进去，不会卡死）
  if (/^https?:\/\/c-h5-prod\.haohanpower\.tech\/wallbox-sdk\/zeekr\//.test(url)) {
    if (!hasResp) { $done({}); return; }
    if (!/[?&]__nologin=1/.test(url) && !isLogged()) {
      $done({ status: 302, headers: { Location: LOGIN, "Cache-Control": "no-store" }, body: "" });
      return;
    }
    // 登录状态下只做一件事：在 </body> 前挂心跳。改不动就原样放过，绝不冒风险
    var html = "";
    try { html = $response.body || ""; } catch (e) { html = ""; }
    if (typeof html === "string" && html.indexOf("__lgLive") < 0 && html.indexOf("</body>") > 0) {
      $done({ status: 200, body: html.replace("</body>", "<script>" + LIVE_JS + "</script></body>"),
              headers: noCacheHeaders($response.headers) });
      return;
    }
    $done({});
    return;
  }

  // A. 极氪家充桩 → 银河数据
  if (!hasResp) { $done({}); return; }
  var method = methodOf(url);

  // A0. 顺手把极氪自己的头像/昵称记下来（JWT 里带着），后面所有头像位都用它
  try {
    var rb = reqBody();
    if (rb && rb.token) rememberZkUser(String(rb.token));
  } catch (e) {}
  try {
    var ah = ($request && $request.headers) || {};
    rememberZkUser(ah.authorization || ah.Authorization || "");
  } catch (e) {}

  // A1. 极氪后端对非极氪桩一律 403，这个接口自己合成（头像/昵称/机主身份）
  if (method === "getEquipmentUserSimpleInfo") {
    $done({ status: 200, body: userSimple(), headers: noCacheHeaders(hasResp ? $response.headers : null) });
    return;
  }

  var m = MAP[method];
  if (!m) { $done({}); return; }

  ensureToken(function (e) {
    var st = loadState();
    if ((e && !st.rechargeToken) || st.dead) { $done({}); return; }
    var body = gepBody(reqBody());
    var path = "/gep/" + m[0] + "/home/charge/" + m[1];
    var s = loadState();
    // 银河的账单接口必须带 calcType（0=按次，1=按日），极氪请求里没有这个字段
    if (method === "getChargeOrders" && body.calcType == null) body.calcType = 0;
    if (method === "getChargeOrderCalc" && body.calcType == null) body.calcType = 1;
    if (method === "getEquipmentConfigCenter") {
      path = "/gep/v1/home/charge/getMyEquipmentDetail";
      body = { sourceTypeKey: STK, userId: s.userId, equipmentId: body.equipmentId, providerNo: body.providerNo };
    }
    gep(path, body, function (err, r, txt) {
      if (err) { $done({}); return; }
      finish(method, body.equipmentId, body.providerNo, txt, function (out) {
        if (out == null) { $done({}); return; }
        // 显式 200：上游可能是 304（App 带 If-None-Match），304 会让 App 直接吃旧缓存、丢掉我们的正文
        $done({ status: 200, body: out, headers: noCacheHeaders(hasResp ? $response.headers : null) });
      });
    });
  });
}

main();
