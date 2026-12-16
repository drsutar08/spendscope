import { PDFJS_LIB, PDFJS_WORKER } from './pdfjs.generated';

/**
 * React Native has no PDF text extractor, so a hidden WebView runs pdf.js and
 * hands back positioned text items. The PDF bytes go into the WebView on the
 * device; nothing is uploaded. pdf.js is bundled with the app (see
 * scripts/bundle-pdfjs-mobile.mjs), and the page's CSP blocks every network
 * request, so the reader works offline and cannot load or send anything.
 */

// Inside a <script>, "</script" or "<!--" in the source would end or derail the tag: escape every "<".
const embed = (s: string) => JSON.stringify(s).replace(/</g, '\\u003c');

// No network at all (default-src 'none'); scripts only inline or from the blob: URLs made below; no eval.
const CSP = "default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:";

export const PDF_READER_HTML = `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<script>
function send(m){ window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
var LIB = ${embed(PDFJS_LIB)};
var WORKER = ${embed(PDFJS_WORKER)};
function blobUrl(src){ return URL.createObjectURL(new Blob([src], { type: 'text/javascript' })); }
</script>
</head><body><script>
function b64ToBytes(b64){ var s = atob(b64), n = s.length, a = new Uint8Array(n); for (var i = 0; i < n; i++) a[i] = s.charCodeAt(i); return a; }
// pdf.js asks for character maps and standard fonts with fetch(). There is no network here: this stand-in asks the
// app for the file over the message bridge (the data is bundled with the app) and refuses every other URL.
var DATA_URL = 'https://localhost/pdfjs/';
var assetWaits = {}, nextAsset = 1;
window.fetch = function(url){
  var path = String(url && url.url || url);
  if (path.indexOf(DATA_URL) !== 0) return Promise.reject(new TypeError('Network access is disabled in the PDF reader.'));
  return new Promise(function(resolve, reject){
    var id = nextAsset++;
    assetWaits[id] = { resolve: resolve, reject: reject };
    send({ type: 'asset', id: id, path: path.slice(DATA_URL.length) });
  });
};
window.__asset = function(id, b64){
  var w = assetWaits[id]; if (!w) return;
  delete assetWaits[id];
  if (b64 == null) w.resolve(new Response(null, { status: 404, statusText: 'Not Found' }));
  else w.resolve(new Response(b64ToBytes(b64), { status: 200 }));
};
window.extract = async function(id, b64, password){
  try {
    var task = pdfjsLib.getDocument({
      data: b64ToBytes(b64), password: password || undefined, isEvalSupported: false,
      cMapUrl: DATA_URL + 'cmaps/', cMapPacked: true, standardFontDataUrl: DATA_URL + 'standard_fonts/',
      // The worker has its own fetch, which cannot see the stand-in above: load these on this thread instead.
      useWorkerFetch: false
    });
    var doc = await task.promise;
    var items = [];
    for (var p = 1; p <= doc.numPages; p++) {
      var page = await doc.getPage(p);
      var c = await page.getTextContent();
      for (var i = 0; i < c.items.length; i++) {
        var it = c.items[i];
        if (typeof it.str !== 'string' || !it.str.trim()) continue;
        items.push([it.str, Math.round(it.transform[4]*10)/10, Math.round(it.transform[5]*10)/10, Math.round(it.width*10)/10, p]);
      }
    }
    await task.destroy();
    send({ type: 'result', id: id, items: items });
  } catch (e) {
    send({ type: 'error', id: id, name: e && e.name, code: e && e.code, message: String(e && e.message || e) });
  }
};
// Load pdf.js last, so "ready" is only sent once extract() exists.
var pdfjsLib = null;
import(blobUrl(LIB)).then(function(lib){
  lib.GlobalWorkerOptions.workerSrc = blobUrl(WORKER);
  pdfjsLib = lib;
  LIB = WORKER = null;
  send({ type: 'ready' });
}).catch(function(e){ send({ type: 'loadError', message: String(e && e.message || e) }); });
</script></body></html>`;
