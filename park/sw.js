/* 停車小工具：頁面和 Leaflet 存在手機上，下次打開不用等網路（頁面先用存的、背景抓新的，下次打開就是新的） */
var C = "park-v1";
var SHELL = ["./", "./index.html", "./icon.png",
  "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(C).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== C; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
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
