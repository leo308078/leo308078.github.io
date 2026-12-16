/* 停車小工具：頁面和 Leaflet 存在手機上，下次打開不用等網路（頁面先用存的、背景抓新的，下次打開就是新的） */
var C = "park-v23";   /* 改版就改這個號碼：新的裝好會把開著的頁面直接換成新版 */
var SHELL = ["./", "./index.html", "./icon.png",
  "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(C).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  var upgraded = false;
  e.waitUntil(caches.keys().then(function (ks) {
    var old = ks.filter(function (k) { return k !== C && /^park-v/.test(k); });   /* 只清自己的舊版；park-data 和別的頁（旅遊書…）不動 */
    upgraded = old.length > 0;
    return Promise.all(old.map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }).then(function () {
    if (!upgraded) return;                          // 第一次裝：不用重開
    return self.clients.matchAll({ type: "window" }).then(function (cs) {
      cs.forEach(function (c) { try { c.navigate(c.url); } catch (x) {} });
    });
  }));
});
/* 底圖圖磚：看過的存在手機（最多約 2,500 張、25 MB，超過就丟最舊的；45 天後重抓）→ 常去的地方一打開就有，沒網路也看得到 */
var T = "park-tiles", TMAX = 2500, puts = 0;
function tile(req) {
  return caches.open(T).then(function (c) {
    return c.match(req).then(function (hit) {
      if (hit && Date.now() - Date.parse(hit.headers.get("date") || 0) < 45 * 864e5) return hit;
      return fetch(req).then(function (r) {
        if (r && r.ok && r.type !== "opaque") {
          c.put(req, r.clone()).catch(function () {});
          if (++puts % 100 === 0) c.keys().then(function (ks) { ks.slice(0, Math.max(0, ks.length - TMAX)).forEach(function (k) { c.delete(k); }); });
        }
        return r;
      }).catch(function (x) { if (hit) return hit; throw x; });
    });
  });
}
self.addEventListener("fetch", function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (u.hostname === "wmts.nlsc.gov.tw") { e.respondWith(tile(e.request)); return; }
  var same = u.origin === location.origin && u.pathname.indexOf("/park/") === 0;
  var lib = u.hostname === "cdnjs.cloudflare.com" && u.pathname.indexOf("/leaflet/1.9.4/") > 0;
  if (!same && !lib) return;                       // 查停車場的資料、地圖圖磚：不經過這裡
  var key = same && (u.pathname === "/park/" || u.pathname === "/park/index.html") ? "./index.html" : e.request;
  e.respondWith(caches.open(C).then(function (c) {
    return c.match(key, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(e.request).then(function (r) { if (r && r.ok) c.put(key, r.clone()); return r; }).catch(function () { return hit; });
      return hit || net;
    });
  }));
});
