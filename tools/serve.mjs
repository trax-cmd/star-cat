// A small static file server for running the site on your own machine. It needs nothing installed but Node.
// Usage: node tools/serve.mjs [folder] [port]      (npm start serves the source as it is on port 8000; npm run preview serves dist/ on 8001)
// It answers only on this machine (127.0.0.1) and serves only files inside the folder it was given.
// Served from source, the gallery asks once for atlas.json, a file only the build makes: that one "not found" is expected.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', process.argv[2] || '.');
const port = Number(process.argv[3] || process.env.PORT || 8000);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml',
};
// Crash reports (a local addition, src/core/crash.js): the page posts one to /__report and it is added, one line each, to
// crash-reports.log in the folder above the game's. Only from a page this server itself served, only so much at a
// time, and the file's place is fixed here: nothing in a request can choose where it is written.
const REPORTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'crash-reports.log');
const REPORT_MAX = 64 * 1024, BEAT_MAX = 24 * 1024, LOG_MAX = 4 * 1024 * 1024;
// only a page this server served: the browser names where a request comes from, and a page cannot write those names itself
// (and the request must be addressed to this machine by its own name: a far site that points its name here is not this server's page)
const ownPage = (req) => { const from = req.headers.origin; if (![`localhost:${port}`, `127.0.0.1:${port}`].includes(req.headers.host)) return false; return from ? [`http://localhost:${port}`, `http://127.0.0.1:${port}`].includes(from) : req.headers['sec-fetch-site'] === 'same-origin'; };
const text = (x, n = 300) => String(x == null ? '' : x).slice(0, n);
function addLine(rep, done) {
  try { if (fs.existsSync(REPORTS) && fs.statSync(REPORTS).size > LOG_MAX) fs.renameSync(REPORTS, REPORTS + '.old'); } catch (e) { /* it grows a little more */ }
  fs.appendFile(REPORTS, JSON.stringify({ received: new Date().toISOString(), ...rep }) + '\n', (e) => { if (done) done(e); });
}
// the body of a POST as one object, or an answer of refusal
function takeObject(req, res, say, max, then) {
  if (req.method !== 'POST' || !ownPage(req)) return say(403, 'forbidden');
  let size = 0; const parts = [];
  req.on('data', (chunk) => { size += chunk.length; if (size > max) { say(413, 'too large'); req.destroy(); } else parts.push(chunk); });
  req.on('end', () => {
    if (size > max || res.writableEnded) return;
    let o; try { o = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch (e) { return say(400, 'not a report'); }
    if (!o || typeof o !== 'object' || Array.isArray(o)) return say(400, 'not a report');
    then(o);
  });
}
function takeReport(req, res, say) {
  takeObject(req, res, say, REPORT_MAX, (rep) => {
    addLine(rep, (e) => (e ? say(500, 'not saved') : say(200, 'saved')));
    console.log(`crash report: ${text(rep.kind || '?', 120)}`);
  });
}
// THE PAGE'S WORD THAT IT IS ALIVE (POST /__beat, every two seconds from crash.js, with where the flight is). A page
// that hangs for good or a tab that dies can write no report: so when a page in view says nothing for twelve seconds
// the report is written HERE, from the last word it sent. A visit's beginning and end get a line each, so the file
// shows which code a visit ran. The answer carries the age of the game's files (version), by which a page left open
// through a change knows it is running the old game. All of it is kept in this process and in the one file.
const pages = new Map(), SILENT = 12000;
let verAt = 0, ver = '';
function version() {
  const now = Date.now(); if (now - verAt < 3000) return ver; verAt = now;
  let m = 0;
  const look = (f, deep) => { try { const st = fs.statSync(f); if (st.isDirectory()) { if (deep < 3) for (const n of fs.readdirSync(f)) look(path.join(f, n), deep + 1); } else if (st.mtimeMs > m) m = st.mtimeMs; } catch (e) { /* not there */ } };
  for (const f of ['index.html', 'src/main.js', 'src/core', 'src/ui']) look(path.join(root, f), 0);
  return (ver = String(Math.round(m)));
}
function takeBeat(req, res, say) {
  takeObject(req, res, say, BEAT_MAX, (b) => {
    if (typeof b.id !== 'string' || !/^[a-z0-9]{8,24}$/.test(b.id)) return say(400, 'not a beat');
    const now = Date.now(); let pg = pages.get(b.id);
    if (!pg) {
      if (pages.size >= 16) pages.delete(pages.keys().next().value);
      pg = { last: now }; pages.set(b.id, pg);
      addLine({ kind: 'a visit began', note: true, visit: b.id, page: text(b.page), browser: text(b.browser), files: version() });
    }
    if (pg.silent) { addLine({ kind: `the page spoke again after ${Math.round((now - pg.last) / 1000)} seconds of silence (it had hung, or the computer slept: it had not died)`, note: true, visit: b.id, state: b.state && typeof b.state === 'object' ? b.state : null }); pg.silent = 0; }
    pg.last = now; pg.visible = b.visible !== false; pg.page = text(b.page); pg.browser = text(b.browser);
    if (b.state && typeof b.state === 'object') pg.state = b.state;
    if (Array.isArray(b.crumbs)) pg.crumbs = b.crumbs.slice(-12);
    if (b.closed) { if (!pg.closed) { pg.closed = true; addLine({ kind: 'the visit ended (the page was closed or reloaded)', note: true, visit: b.id, state: pg.state || null }); } }
    else pg.closed = false;
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ version: version() }));
  });
}
let watched = Date.now();
setInterval(() => {
  const now = Date.now(), slept = now - watched > 9000; watched = now;   // (this process itself stood still: the computer slept. Nobody is judged by that gap)
  for (const [id, pg] of pages) {
    if (slept) { pg.last = now; continue; }
    if (pg.closed) { if (now - pg.last > 600000) pages.delete(id); continue; }
    if (!pg.visible || pg.silent || now - pg.last < SILENT) continue;
    pg.silent = now;
    addLine({ kind: 'the page went silent: no word from it for twelve seconds (it hung, the tab crashed, or the browser was shut hard)', detail: 'written by the local server from the last word the page sent; "doing" in the state is what the engine was at', visit: id, when: new Date(pg.last).toISOString(), state: pg.state || null, crumbs: pg.crumbs || [], page: pg.page, browser: pg.browser });
    console.log('crash report: the page went silent');
  }
}, 3000).unref();
if (!fs.existsSync(root)) { console.error(`there is no folder ${root}` + (process.argv[2] === 'dist' ? ' yet: run "npm run build" first' : '')); process.exit(1); }
const server = http.createServer((req, res) => {
  const say = (code, text) => { res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(text); };
  let url, rel;
  try { url = new URL(req.url, 'http://localhost'); rel = decodeURIComponent(url.pathname); } catch (e) { return say(400, 'bad request'); }
  if (rel.includes('\0')) return say(400, 'bad request');
  if (rel === '/__report') return takeReport(req, res, say);
  if (rel === '/__beat') return takeBeat(req, res, say);
  let file = path.join(root, rel);
  if (file !== root && !file.startsWith(root + path.sep)) return say(403, 'forbidden');
  fs.stat(file, (err, st) => {
    if (!err && st.isDirectory()) {
      // a folder is its index.html; without the closing slash the page's relative addresses would point one level too high
      if (!rel.endsWith('/')) { res.writeHead(301, { Location: url.pathname + '/' + url.search }); return res.end(); }
      file = path.join(file, 'index.html');
    }
    fs.readFile(file, (e2, body) => {
      if (e2) return say(404, 'not found');
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(req.method === 'HEAD' ? undefined : body);
    });
  });
});
server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `port ${port} is in use (is another copy of this server still running?): try "node tools/serve.mjs ${process.argv[2] || '.'} ${port + 10}"` : String(e)); process.exit(1); });
server.listen(port, '127.0.0.1', () => console.log(`Portals is running at http://localhost:${port}/   (Ctrl+C stops it)`));
