// Crash reports: when the page breaks, freezes or gets stuck, it writes down what it was doing.
// A local addition to this copy (with pilot.js and targets.js), not part of the published site.
//
// WHAT IT WATCHES FOR
//   - an error anywhere on the page, or a promise nobody caught;
//   - an error in a frame (the engine draws nothing more until it stops: the picture stands still);
//   - an error in the jet's game (pilot.js reports it and flies on);
//   - a world that failed to build;
//   - the picture standing still for four seconds while the page is in view;
//   - the jet held at a portal for eight seconds because the world behind it is not ready;
//   - the browser taking the graphics away;
//   - a visit that ended without the page being closed (the tab itself crashed): found at the next visit, from the
//     notes the page keeps in the browser every two seconds;
//   - the jet about the exit for twenty-five seconds with the next world ready and not through it (nothing has broken,
//     but the pilot cannot get on: the report says where the jet stands to the opening);
//   - the page going silent: every two seconds it tells the local server it is alive (_beat), and when a page in view
//     says nothing for twelve seconds the SERVER writes the report, from the last word it had. That is the one
//     report a page cannot write itself: a page that hangs for good, or a tab that dies, writes nothing;
//   - the pilot asking for one: F2, for the moment something looks wrong and nothing above has fired.
// The server also writes a line when a visit begins and when it ends, so the file shows whether the page that had
// the trouble was running this code at all; and it tells the page when the game's files have changed since the page
// was loaded, which the page says on screen (press F5): a page left open through a change runs the old game.
//
// WHAT A REPORT HOLDS: what happened, the error's own text, where the flight was (the world, the world behind the
// portal and whether it is ready, how far along the route, the level, health and score of the run), how the page was
// doing (frames a second, quality, what the graphics card holds, memory where the browser says), and the last sixty
// things that happened before it (each world entered, each world queued and ready, each warning). No names, no
// addresses, nothing typed: the browser's own description of itself is the only thing in it that is about the machine.
//
// WHERE A REPORT GOES
//   - to the local server this copy is run from (tools/serve.mjs, POST /__report), which adds it as one line to
//     crash-reports.log in the folder above the game's. That is the copy to read. It never leaves this computer;
//   - into this browser's storage (the last eight, 'portals.crash'), in case the server is not the one running;
//   - onto the page, as a short line with a Copy button.
const KEY = 'portals.crash', LIVE = 'portals.crash.live', CRUMBS = 60, KEEP = 8;
const short = (x, n) => { const s = String(x == null ? '' : x); return s.length > n ? s.slice(0, n) + ' (cut)' : s; };
const textOf = (err) => short((err && (err.stack || err.message)) || err, 1800);

export class CrashLog {
  constructor(engine) {
    this.e = engine; this.crumbs = []; this.told = new Map(); this.count = 0;
    this.began = Date.now(); this.lastFrame = performance.now(); this.frames = 0; this.fps = 0; this.held = 0; this.frozen = false; this.nextAt = 0; this.nextWas = null;
    this.last = null;   // the last report made, for the Copy button
    this.stuck = 0; this.version = null; this.stale = false;
    // this visit's name to the local server: sixteen letters and digits made here, about nobody
    try { this.id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join(''); } catch (err) { this.id = 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

    // the tab crashed last time? (the notes of a visit that never said goodbye)
    try {
      const was = JSON.parse(localStorage.getItem(LIVE) || 'null');
      if (was && !was.closed && was.piloting) this._file({ kind: 'the last visit ended without the page being closed (the tab may have crashed)', detail: 'found at this visit, from the notes the page kept', when: was.when, state: was.state, crumbs: was.crumbs, earlier: true, page: location.pathname + location.search, browser: navigator.userAgent });
    } catch (err) { /* no storage here, or nothing kept */ }
    window.addEventListener('pagehide', () => { this._keep(true); this._beat(true); });
    document.addEventListener('visibilitychange', () => this._beat(false));   // out of view its timers may be slowed: the server is told, and does not take the quiet for a death

    window.addEventListener('error', (ev) => { if (ev.error || ev.message) this.report('an error on the page', ev.error || (ev.message + ' at ' + ev.filename + ':' + ev.lineno)); });
    window.addEventListener('unhandledrejection', (ev) => this.report('a promise nobody caught', ev.reason));
    // what the page itself complains of goes into the notes; the engine's own words for a failed world or a broken jet make a report
    for (const level of ['error', 'warn']) {
      const was = console[level].bind(console);
      console[level] = (...a) => {
        was(...a);
        try {
          const line = a.map((x) => (x && x.stack) || (x && x.message) || String(x)).join(' ');
          this.note(level, short(line, 300));
          if (level === 'error' && a[0] === 'world failed') this.report('a world failed to build: ' + a[1], a[2]);
          else if (level === 'error' && a[0] === 'pilot') this.report('an error drawing the jet', a[1]);
        } catch (err) { /* never from here */ }
      };
    }
    const canvas = engine.renderer && engine.renderer.domElement;
    if (canvas) canvas.addEventListener('webglcontextlost', () => this.report('the browser took the graphics away', 'webglcontextlost'));

    // every frame is counted, and an error in one is caught on its way out (it is thrown on: the engine's loop goes round again)
    const frame = engine.frame.bind(engine);
    engine.frame = (raw, dt) => {
      try { const r = frame(raw, dt); this.frames++; this.lastFrame = performance.now(); if (this.frozen) { this.frozen = false; this.note('frames', 'the picture is moving again'); } return r; }
      catch (err) { this.report('an error in a frame (the picture stands still while it lasts)', err); throw err; }
    };
    // the worlds as they come and go
    const queue = engine._queueNext.bind(engine);
    engine._queueNext = (def) => { const r = queue(def); try { const n = engine.next; this.nextAt = performance.now(); this.nextWas = n; this.note('queued', (n && n.def && n.def.id) || '?'); } catch (err) { /* a note only */ } return r; };

    window.addEventListener('keydown', (ev) => { if (ev.code === 'F2') { ev.preventDefault(); this.ask(); } });   // the pilot asks for one
    this.timer = setInterval(() => this._watch(), 1000);
    this.keeper = setInterval(() => { this._keep(false); this._beat(false); }, 2000);
    this._beat(false);

    // the line on the page
    const box = this.box = document.createElement('div'); box.id = 'crash';
    this.elText = document.createElement('span');
    const copy = this.copy = document.createElement('button'); copy.type = 'button'; copy.textContent = 'Copy report';
    copy.onclick = async () => { try { await navigator.clipboard.writeText(JSON.stringify(this.last, null, 1)); copy.textContent = 'Copied'; } catch (err) { copy.textContent = 'Could not copy'; } setTimeout(() => { copy.textContent = 'Copy report'; }, 1800); };
    const shut = document.createElement('button'); shut.type = 'button'; shut.textContent = 'Close'; shut.onclick = () => box.classList.remove('on');
    box.append(this.elText, copy, shut); document.body.appendChild(box);
  }

  // one line for the notes: what kind of thing, and its words
  note(kind, text) {
    this.crumbs.push([Math.round((Date.now() - this.began) / 100) / 10, kind, short(text, 300)]);
    if (this.crumbs.length > CRUMBS) this.crumbs.shift();
  }

  // where the flight is and how the page is doing, as plain values
  state() {
    const e = this.e, A = e.cur, B = e.next, P = e.pilot, T = P && P.targets, s = {};
    try {
      s.world = A && A.def ? A.def.id : null; s.worldsFlown = e.count;
      s.next = B ? ((B.def && B.def.id) || '?') : null; s.nextReady = !!(B && B.ready); s.nextWaited = B && !B.ready && this.nextAt ? Math.round((performance.now() - this.nextAt) / 100) / 10 : 0;
      if (A && A.path) { s.routeLength = Math.round(A.path.length); s.along = Math.round(A.dist); s.duration = A.duration; }
      s.paused = !!(e.settings && e.settings.paused); s.graphicsLost = !!e.lost; s.clearing = e._trash ? e._trash.length : 0;
      s.fps = this.fps; s.doing = (e.perf && e.perf.phase) || ''; s.quality = e.tier; s.pixelRatio = e.pr ? Math.round(e.pr * 100) / 100 : null; s.size = (e.w || 0) + 'x' + (e.h || 0);
      const info = e.renderer && e.renderer.info;
      if (info) { s.geometries = info.memory.geometries; s.textures = info.memory.textures; s.programs = info.programs ? info.programs.length : null; }
      if (performance.memory) s.memoryMB = Math.round(performance.memory.usedJSHeapSize / 1048576);
      s.piloting = !!(P && P.on);
      if (P && P.taken) s.jetTaken = P.taken;   // the last time the jet was taken: thousandths of a second for its first frame and for the worst frame of the three seconds after
      if (P && P.on) {
        s.jet = { nearestRoute: Math.round(P.track), toPortal: Math.round(P.toExit), unit: Math.round(P.unit * 100) / 100, speed: Math.round(P.speed), pace: Math.round(P.gear * 100) / 100, through: !!P.through, exit: P.exitNow || null, exitWidened: A && A.portal ? Math.round((A.portal._gate || 1) * 100) / 100 : 1, aboutExit: this.stuck, heldAtPortal: Math.round(this.held * 10) / 10, gameOff: !!(P.gameOff && P.gameOff === A) };
        if (T) s.run = { world: T.level + 1, health: Math.round(T.shield), score: T.score, rockets: T.clip, things: T.list.length, live: T.list.filter((t) => t.state === 1).length, offRoute: Math.round(T.lost * 100) / 100, raysOff: !!T.blind };
      }
      s.visible = document.visibilityState; s.minutes = Math.round((Date.now() - this.began) / 6000) / 10;
    } catch (err) { s.stateError = String(err); }
    return s;
  }

  // Something has gone wrong: write it down, once for each distinct thing (the same error every frame is one report
  // with a count, not a thousand).
  report(kind, err) {
    try {
      const detail = textOf(err), key = kind + '|' + detail.slice(0, 160), seen = this.told.get(key);
      if (seen) { seen.times++; return seen; }
      if (this.count >= 40) return null;   // a page that is past helping does not fill the disk
      const rep = { kind, detail, when: new Date().toISOString(), times: 1, state: this.state(), crumbs: this.crumbs.slice(), page: location.pathname + location.search, browser: navigator.userAgent };
      this.told.set(key, rep); this.count++;
      this.note('REPORT', kind);
      this._file(rep);
      return rep;
    } catch (e2) { return null; }
  }

  // to the server's file, to this browser's storage, and onto the page
  _file(rep) {
    this.last = rep;
    try { const all = JSON.parse(localStorage.getItem(KEY) || '[]'); all.push(rep); while (all.length > KEEP) all.shift(); localStorage.setItem(KEY, JSON.stringify(all)); } catch (err) { /* no storage here */ }
    let saved = false;
    try {
      fetch('/__report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(rep), keepalive: true })
        .then((r) => { saved = r.ok; }).catch(() => {}).finally(() => this._say(rep, saved));
    } catch (err) { this._say(rep, false); }
  }
  _say(rep, saved) {
    if (!this.box) return;
    const asked = rep.kind.indexOf('the pilot asked') === 0, where = saved ? 'saved to crash-reports.log.' : 'kept in this browser: press Copy report.';
    const about = rep.kind.indexOf('the jet has been about the exit') === 0;   // nothing broke: the pilot is told what gets them through
    this.elText.textContent = asked ? 'Report ' + where : about ? 'Not getting through the portal? Fly into it from the front, near its middle (the arrow leads round to it). A report was ' + where
      : (rep.earlier ? 'Last time: ' : 'Something went wrong: ') + rep.kind + '. A report was ' + where;
    this.copy.style.display = ''; this.box.classList.add('on');
  }
  // a plain word on the page that is not a report
  _tell(text) { if (!this.box) return; this.elText.textContent = text; this.copy.style.display = 'none'; this.box.classList.add('on'); }

  // To the local server, every two seconds and when the page comes into or goes out of view: that the page is alive,
  // and where the flight is. The server writes the report if the page then goes silent (tools/serve.mjs), and answers
  // with the age of the game's files, by which a page that has been left open through a change knows it is old.
  _beat(closed) {
    try {
      const body = JSON.stringify({ id: this.id, closed, visible: document.visibilityState === 'visible', state: this.state(), crumbs: this.crumbs.slice(-12), page: location.pathname + location.search, browser: navigator.userAgent });
      if (closed) { navigator.sendBeacon('/__beat', new Blob([body], { type: 'application/json' })); return; }
      fetch('/__beat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (!j || !j.version) return;
          if (this.version == null) this.version = j.version;
          else if (j.version !== this.version && !this.stale) { this.stale = true; this.note('stale', 'the game\'s files changed after this page was loaded'); this._tell('The game was updated while this page was open. Press F5 to load the new version.'); }
        }).catch(() => { /* another server, or none: the page's own notes still stand */ });
    } catch (err) { /* never from here */ }
  }

  // once a second: the picture standing still, the jet held at a portal, how many frames went by
  _watch() {
    const e = this.e, now = performance.now(), P = e.pilot;
    this.fps = this.frames; this.frames = 0;
    const B = e.next, here = e.cur && e.cur.def ? e.cur.def.id : null;
    if (here !== this.here) { this.here = here; this.note('world', here + ' (world ' + e.count + ' of the visit)'); }
    if (this.nextWas && B && B !== this.nextWas && B.ready) { this.note('ready', ((B.def && B.def.id) || '?') + ' after ' + Math.round((now - this.nextAt) / 100) / 10 + ' s'); this.nextWas = null; }
    if (document.visibilityState !== 'visible' || (e.settings && e.settings.paused) || e.opts.hold || e.opts.freeze) { this.lastFrame = now; this.held = 0; return; }
    if (e.cur && now - this.lastFrame > 4000 && !this.frozen) { this.frozen = true; this.report('the picture has stood still for four seconds', 'no frame was finished in that time'); }
    const waiting = P && P.on && P.waiting && !(B && B.ready);
    this.held = waiting ? this.held + 1 : 0;
    // about the exit, the next world ready, and not through: nothing is broken, but the pilot is not getting on
    // (counted up each second there and down each second away, so a wide circle about the opening does not start it again)
    this.stuck = !P || !P.on || here !== this.stuckIn ? 0 : P.atExit && B && B.ready ? this.stuck + 1 : Math.max(0, this.stuck - 1);
    this.stuckIn = here;
    if (this.stuck === 25) this.report('the jet has been about the exit for twenty-five seconds with the next world ready, and has not gone through', 'in ' + here + ': where the jet stands to the opening, in metres (off: from its middle line, z: before its plane, under nought is behind it, r: how far from the line it may pass) ' + JSON.stringify(P.exitNow) + '; jet unit ' + Math.round(P.unit * 100) / 100 + ', speed ' + Math.round(P.speed));
    if (this.held === 8) this.report('the jet has been held at the portal for eight seconds: the world behind it is not ready', 'next: ' + (B ? ((B.def && B.def.id) || '?') + (B.ready ? ' (ready)' : ' (still being built)') : 'nothing is queued'));
  }

  // the notes of this visit, kept in the browser so that a tab that dies leaves them behind
  _keep(closed) {
    try { const state = this.state(); localStorage.setItem(LIVE, JSON.stringify({ closed, when: new Date().toISOString(), piloting: state.piloting, state, crumbs: this.crumbs.slice(-30) })); } catch (err) { /* no storage here */ }
  }

  // the pilot asks for a report (F2)
  ask() { const rep = this.report('the pilot asked for a report (F2)', 'asked at ' + new Date().toISOString() + ' #' + (this.count + 1)); return rep; }
}
