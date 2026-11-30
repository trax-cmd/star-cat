// THE ARENA: air combat in free flight. A local addition to this copy (with pilot.js and targets.js).
//
// The jet's game (targets.js) is laid out along a world's route: a course of targets and fights the jet flies into.
// In free flight (main.js, ?battle=<world>) there is no course: the pilot goes where they like. So here the enemies
// come to the jet, wherever it is, in waves, and keep after it. The kinds are the game's own (their shapes, their
// shots, their mines and seekers, the lasers and rockets that answer them, the health and the score are all
// targets.js); what is different is how they fly, since nothing here knows the route:
//   - A SWARM of drones holds together in a turning ring a little way off, always working round toward the jet's
//     nose, and sends its drones in to ram one after another.
//   - A WING of fighters circles the jet out of reach. A few at a time (more in later waves) are let in to attack:
//     each flies at where the jet will be, fires a burst when its nose is on, breaks away past the jet, and goes
//     back to the circle. One with the jet on its tail jinks. An ACE does all of it faster.
//   - GUNSHIPS fly long straight runs across the fight, firing as they pass and dropping mines behind them for a jet
//     that chases them. Every fifth wave brings a DREADNOUGHT, a gunship several times the size that also launches
//     seekers.
//   - MISSILE BOATS and GUN POSTS hang in the air and drift after the jet to keep it within reach: the boats launch
//     seekers, the posts lay a sight line on the jet and fire down it.
//   - A HEALTH CRATE wanders in when the jet is hurt; what it lets go of comes to a jet that passes near.
// EVERY WAVE HAS AN OBJECTIVE: a CAPITAL SHIP (two in the late waves; every fifth wave a FLAGSHIP with two dreadnoughts
// beside it). It stands on station over a place, turning slowly, well above the roofs: over one of the places the
// world names (a world may offer sites, as Manhattan at Dusk does: the harbour, downtown Brooklyn, the ballpark in the
// Bronx...), the nearest not fought over lately, or else some way ahead of the jet. Its guns and seekers answer a
// jet in reach, a ring of fighters keeps station about it and comes for a jet that closes, and it launches more
// from its bay for as long as it lives. Other groups come for the jet meanwhile, wherever it is. The wave is won
// when the capital ship is down: what is left of its fighters runs. Then a short rest, and the next, elsewhere.
// A fighter let in to attack either comes at the jet from ahead, as before, or works round ONTO ITS TAIL and stays
// there firing until it is shaken off: a hard turn, the brake, a backflip that leaves it out in front.
// Shot down, the run is over (pilot.js: the board). A gold arrow at the edge of the picture points to the
// objective, red ones to the nearest enemies that are out of it, a green one to health.
//
// WHERE THE WORLD ALLOWS IT, ITS BUILDINGS COUNT. A world may offer roofAt(x, z, wide): how high the built-up ground
// is at a place (Manhattan at Dusk does). The enemies then keep above the roofs, and every shot, seeker and rocket
// that goes under a roof line is stopped by the building (targets.js): the towers are cover. The jet itself still
// passes through everything, as in every world.
import * as THREE from 'three';
import { KINDS } from './targets.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const V = THREE.Vector3;
const _a = new V(), _b = new V(), _c = new V(), _d = new V(), _e = new V(), _f = new V(), Y = new V(0, 1, 0);
const WAVE_KEY = 'portals.jet.wave';
const CAP = 72;            // enemies in the air at once, at most: a group waits for room
const LOCK = 0.045;        // (targets.js: how near the aiming line a thing must be for the lasers to bend to it)
const DREADNOUGHT = Object.assign({}, KINDS.heavy, { r: 6.4, hp: 70, pts: 8000, dmg: 14 });
const FLAGSHIP = Object.assign({}, KINDS.cap, { r: 10, hp: 230, pts: 20000, dmg: 14 });

// what comes for the jet while it goes for the wave's objective: the first waves are set; after them a wave is drawn
const PLANS = [
  [['wing', 3, 0.8]],
  [['wing', 4, -0.9], ['swarm', 10, 2.6]],
  [['wing', 4, 0.9], ['ace', 1, -2.0], ['posts', 3, 0.2]],
  [['wing', 4, 1.2], ['wing', 4, -1.2], ['boats', 2, 0.3], ['swarm', 12, -2.6]],
  [['ace', 2, 0.4], ['wing', 5, -0.8], ['swarm', 14, 2.6], ['gunships', 2, 1.4]],
];
const NAMES = { swarm: 'a drone swarm', wing: 'fighters', gunships: 'gunships', boats: 'missile boats', posts: 'gun posts', ace: 'an ace', boss: 'a dreadnought' };
const where = (b) => { const a = Math.atan2(Math.sin(b), Math.cos(b)); return Math.abs(a) < 0.5 ? 'ahead' : Math.abs(a) > 2.4 ? 'behind you' : a > 0 ? 'to the left' : 'to the right'; };

const ARENA = {
  // the fight begins (or begins again) in world A
  _arenaBegin(A, u) {
    this._drop(); this.world = A; this.name = A.def.name || A.def.id || '';
    this.hits = 0; this.total = 0; this.chain = 0; this.bestChain = 0;
    const L = A.path.length; this.cruise = L / Math.max(1, A.duration); this.vref = this.cruise * 1.5; this.blind = true;
    let low = Infinity; for (let i = 0; i <= 40; i++) low = Math.min(low, A.path.posAtDist(L * i / 40, _a).y);
    let best = 0; try { best = Number(localStorage.getItem(WAVE_KEY)) || 0; } catch (err) { /* no storage here */ }
    this.ar = { wave: 0, phase: 'rest', at: this.time + 4, began: this.time, groups: [], pending: [], spawnAt: 0, max: 2, tokens: 0, live: 0, crateAt: this.time + 30, best, ground: low - 10 * u, said: '',
      goals: [], goalName: '', used: [], blasts: [], hull: 0, km: 0, tailAt: 0 };
    this._hud();
  },

  // how high the ground or the roofs stand about a place (wide: the highest for a hundred metres about)
  _arenaFloor(x, z, wide) { return this.roof ? this.roof(x, z, wide) : this.ar.ground; },
  // a place it means to fly to is kept above the roofs ahead of it, and under the fight's ceiling
  _arenaKeep(tgt, t, u) {
    const look = t.spd * 1.3, fl = Math.max(this._arenaFloor(t.pos.x, t.pos.z, true), this._arenaFloor(t.pos.x + t.dir.x * look, t.pos.z + t.dir.z * look, true), this._arenaFloor(t.pos.x + t.dir.x * look * 2, t.pos.z + t.dir.z * look * 2, true)) + 5 * u;
    if (tgt.y < fl) tgt.y = fl;
    if (t.pos.y < fl) tgt.y = Math.max(tgt.y, t.pos.y + 40 * u);   // under the line: up, before anything else
    const top = this._arenaFloor(t.pos.x, t.pos.z, true) + 70 * u; if (tgt.y > top) tgt.y = top;
  },

  // one more enemy in the air
  _arenaAdd(kind, pos, more) {
    const k = (more && more.k) || KINDS[kind], m = this._model(kind); this.group.add(m.g);
    const t = { kind, k, d: 0, at: pos.clone(), pos: pos.clone(), right: new V(1, 0, 0), up: new V(0, 1, 0), sway: 0, ph: Math.random() * 6.283, g: m.g, ring: m.ring, state: 1, born: this.time,
      hp: k.hp || 1, mode: 'hold', since: 0, flinch: 0, side: Math.random() < 0.5 ? -1 : 1, shot: 0, pass: 0,
      dir: new V(0, 0, 1), upv: new V(0, 1, 0), spd: this.vref, bank: 0, swell: 0, wing: { fit: 1 }, shots: 0, next: 0, away: new V(), orb: 0, wait: 0, has: false, vel: new V(), t0: this.time };
    if (m.spin) t.spin = m.spin;
    if (kind === 'post') {
      t.aim = pos.clone(); t.line = new THREE.Group(); t.lineM = new THREE.Mesh(this.lineGeo, this.aimMat); t.line.add(t.lineM, new THREE.Mesh(this.lineGeo, this.lineGhost));
      t.line.visible = false; t.line.traverse((o) => { o.frustumCulled = false; }); this.group.add(t.line);
    }
    if (more) Object.assign(t, more);
    this.list.push(t); if (k.foe) this.total++;
    return t;
  },

  // a group arrives: n of a kind, from a bearing off the jet's nose (to the left is positive), some way out
  _arenaGroup(type, ship, fwd, u, n, bearing) {
    const S = this.ar;
    _f.set(fwd.x, 0, fwd.z); if (_f.lengthSq() < 1e-6) _f.set(0, 0, -1); _f.normalize();
    const c = Math.cos(bearing), s = Math.sin(bearing), D = (type === 'boats' || type === 'posts' ? 150 : 205) * u;
    const out = new V(_f.x * c + _f.z * s, 0, -_f.x * s + _f.z * c), side = new V().crossVectors(out, Y);
    const base = new V().copy(ship).addScaledVector(out, D); { const rf = this._arenaFloor(base.x, base.z, true); base.y = Math.max(Math.min(ship.y + (Math.random() * 22 - 6) * u, rf + 65 * u), rf + 12 * u); }
    const G = { type, members: [], center: base.clone(), ax: new V(1, 0, 0), b: Math.atan2(out.z, out.x), side: Math.random() < 0.5 ? -1 : 1, ramAt: this.time + 3.5, ramEvery: Math.max(0.35, 0.95 - S.wave * 0.07), turn: Math.min(2.1, 1.45 + S.wave * 0.05) };
    const toJet = new V().subVectors(ship, base).normalize();
    const add = (kind, at, more) => { const t = this._arenaAdd(kind, at, Object.assign({ grp: G, idx: G.members.length }, more)); t.dir.copy(toJet); G.members.push(t); return t; };
    if (type === 'swarm') { for (let i = 0; i < n; i++) add('drone', _a.copy(base).add(_b.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(26 * u)), { mode: 'ring', ph2: i / n * 6.283 }); }
    else if (type === 'wing' || type === 'ace') {
      for (let i = 0; i < n; i++) { const row = Math.ceil(i / 2), sd = i % 2 ? 1 : -1; add(type === 'ace' && i === 0 ? 'ace' : 'raid', _a.copy(base).addScaledVector(side, sd * row * 7 * u).addScaledVector(out, row * 6 * u).addScaledVector(Y, row * 1.5 * u), { wait: 0.3 + i * 0.9, orb: G.b + sd * row * 0.12 }); }
    } else if (type === 'gunships' || type === 'boss') {
      for (let i = 0; i < n; i++) add('heavy', _a.copy(base).addScaledVector(side, (i - (n - 1) / 2) * 22 * u).addScaledVector(Y, (type === 'boss' ? 20 : 8) * u), type === 'boss' ? { k: DREADNOUGHT, hp: DREADNOUGHT.hp, boss: true, mode: 'run' } : { mode: 'run' });
    } else if (type === 'boats') { for (let i = 0; i < n; i++) add('boat', _a.copy(base).addScaledVector(side, (i - (n - 1) / 2) * 40 * u), { mode: 'rest', hy: 6 + 10 * Math.random() }); }
    else if (type === 'posts') { for (let i = 0; i < n; i++) add('post', _a.copy(base).addScaledVector(side, (i - (n - 1) / 2) * 30 * u).addScaledVector(Y, (i % 2) * 9 * u), { mode: 'rest', hy: -2 + 14 * Math.random() }); }
    S.groups.push(G);
  },

  // where the next objective stands: one of the world's own places, the nearest that has not been fought over lately
  // and is not right under the jet; in a world that names none, some way ahead of the jet
  _arenaSite(ship, fwd, u, flag) {
    const S = this.ar;
    if (this.sites) {
      let best = null, bd = Infinity;
      for (const s of this.sites) { if (S.used.includes(s)) continue; const d = Math.hypot(s.x - ship.x, s.z - ship.z); if (flag && s.big) { best = s; break; } if (d > 170 * u && d < bd) { bd = d; best = s; } }
      if (!best) best = this.sites.find((s) => !S.used.includes(s)) || this.sites[0];
      S.used.push(best); if (S.used.length > Math.min(5, this.sites.length - 2)) S.used.shift();
      return best;
    }
    _f.set(fwd.x, 0, fwd.z); if (_f.lengthSq() < 1e-6) _f.set(0, 0, -1); _f.normalize();
    return { name: 'ahead of you', x: ship.x + _f.x * 250 * u, z: ship.z + _f.z * 250 * u, plain: true };
  },

  // the next wave: its objective and what guards it, what comes for the jet meanwhile, and the word for it
  _arenaWave(ship, fwd, u) {
    const S = this.ar;
    // the dead leave the list
    this.list = this.list.filter((t) => { if (t.state === 1) return true; this.group.remove(t.g); if (t.line) this.group.remove(t.line); return false; });
    S.groups = S.groups.filter((G) => G.members.some((t) => t.state === 1));
    S.wave++; S.phase = 'fight'; S.began = this.time; S.max = Math.min(8, 4 + Math.floor(S.wave / 2)); this.hits = 0; this.total = 0;
    const w = S.wave, flag = w % 5 === 0, n = flag ? 1 : w > 6 ? 2 : 1, site = this._arenaSite(ship, fwd, u, flag);
    // THE OBJECTIVE: over its place, clear of every roof it turns above
    let alt = 46 * u; for (let i = 0; i < 12; i++) alt = Math.max(alt, this._arenaFloor(site.x + Math.cos(i * 0.5236) * 75 * u, site.z + Math.sin(i * 0.5236) * 75 * u, true) + 30 * u);
    alt = Math.max(alt, this._arenaFloor(site.x, site.z, true) + 30 * u);
    const G = { type: 'fleet', members: [], center: new V(site.x, alt, site.z), ax: new V(1, 0, 0), b: 0, side: 1, ramAt: Infinity, ramEvery: 9, turn: 1 }; S.groups.push(G);
    S.goals = []; S.goalName = flag ? 'flagship' : n > 1 ? 'carriers' : 'carrier';
    for (let i = 0; i < n; i++) {
      const k = flag ? FLAGSHIP : Object.assign({}, KINDS.cap, { hp: KINDS.cap.hp + 14 * (w - 1) }), a0 = Math.random() * 6.283;
      const home = new V(site.x + (i - (n - 1) / 2) * 110 * u, alt + i * 9 * u, site.z), pos = new V(home.x + Math.cos(a0) * 60 * u, home.y, home.z + Math.sin(a0) * 60 * u);
      const c = this._arenaAdd('cap', pos, { k, hp: k.hp, hp0: k.hp, grp: G, idx: i, mode: 'station', home, long: 3, orb: a0, bayAt: this.time + 7, kids: 0, brood: 5 + 2 * w, next: this.time + 2 });
      c.dir.set(-Math.sin(a0) * c.side, 0, Math.cos(a0) * c.side); c.spd = this.vref * 0.16; G.members.push(c); S.goals.push(c);
    }
    // its fighters, on station about it
    for (let i = 0, esc = Math.min(10, 3 + w); i < esc; i++) {
      const c = S.goals[i % n], a = i / esc * 6.283;
      const t = this._arenaAdd('raid', new V(c.pos.x + Math.cos(a) * 55 * u, c.pos.y + (i % 2 ? 5 : -5) * u, c.pos.z + Math.sin(a) * 55 * u), { grp: G, idx: 10 + i, guard: c, orb: a, wait: 0.4 + i * 0.5 });
      t.dir.set(-Math.sin(a), 0, Math.cos(a)); G.members.push(t);
    }
    if (flag) for (const sd of [-1, 1]) { const t = this._arenaAdd('heavy', new V(site.x + sd * 95 * u, alt - 6 * u, site.z + 40 * u), { k: DREADNOUGHT, hp: DREADNOUGHT.hp, boss: true, mode: 'run', grp: G, idx: 30 + sd }); G.members.push(t); }
    // what comes for the jet meanwhile
    let plan = PLANS[w - 1];
    if (!plan) {   // drawn: more groups and larger ones as the waves go on, fighters before all else
      const pool = ['wing', 'wing', 'wing', 'swarm', 'gunships', 'boats', 'posts'], rb = () => (Math.random() - 0.5) * 5.2;
      plan = [];
      for (let i = 0, m = Math.min(7, 3 + Math.floor(w / 3)); i < m; i++) { const p = pool[Math.floor(Math.random() * pool.length)]; plan.push([p, p === 'swarm' ? Math.min(20, 10 + Math.floor(w / 2)) : p === 'wing' ? (w > 7 ? 5 : 4) : p === 'posts' ? 4 : p === 'boats' ? 3 : 2, rb()]); }
      if (w % 2 === 0) plan.push(['ace', 2, rb()]);
    }
    S.pending = plan.map((p) => p.slice()); S.spawnAt = this.time + 3;
    this._call('Wave ' + w + ': ' + (flag ? 'the flagship' : n > 1 ? 'two carriers' : 'a carrier') + (site.plain ? ' ' : ' over ') + site.name);
    this.tone('square', 440, 660, 0.25, 0.05);
    if (S.wave > S.best) { S.best = S.wave; try { localStorage.setItem(WAVE_KEY, String(S.best)); } catch (err) { /* no storage here */ } }
    this._hud();
  },

  // the jet is shot down: the run is over (pilot.js hands the flight back and the page brings up the board); the next
  // run starts from the first wave
  _arenaDown(ship, u) {
    const S = this.ar, was = this.score, wave = S ? S.wave : 0;
    this._burst(ship, u * 2.6, 0xffa23a); this.tone('sawtooth', 420, 30, 0.9, 0.12); this.fx('boom', 3, ship);
    this._drop();
    this.runs++; this.score = 0; this.chain = 0; this.shield = 100; this.safe = 4; this.clip = 3; this.reload = 0; this.hits = 0; this.total = 0;
    if (S) { S.wave = 0; S.phase = 'rest'; S.at = this.time + 5; S.groups = []; S.pending = []; S.goals = []; S.blasts = []; S.used = []; S.crateAt = this.time + 30; }
    this.fx('down', { score: was, worlds: Math.max(1, wave), battle: true });
    this._hud();
  },

  // ---------- one frame of the fight: returns what the lasers would bend to ----------
  _arena(A, dt, ship, fwd, u, speed, rolling, lens) {
    const S = this.ar, time = this.time; this.lensNow = lens;
    let live = 0, pressing = 0, crate = false;
    for (const t of this.list) { if (t.state !== 1) continue; if (t.k.foe && !t.flee) live++; if (t.has) pressing++; if (t.kind === 'crate') crate = true; }
    S.live = live; S.tokens = S.max - pressing;
    // a capital ship that has just gone down comes apart along its length
    for (const t of S.goals) if (t.state !== 1 && !t.sunk) { t.sunk = true; for (let i = 0; i < 16; i++) S.blasts.push({ at: time + i * 0.13, s: (2.5 + 4.5 * Math.random()) * u, p: new V().copy(t.pos).addScaledVector(t.dir, (Math.random() - 0.5) * 8.5 * t.k.r * u).addScaledVector(Y, (Math.random() - 0.5) * 1.4 * t.k.r * u) }); }
    if (S.blasts.length) S.blasts = S.blasts.filter((b) => { if (b.at > time) return true; this._burst(b.p, b.s, Math.random() < 0.5 ? 0xffa23a : 0xfff0c0); this.fx('boom', 3, b.p); return false; });
    const standing = S.goals.some((t) => t.state === 1);
    if (S.phase === 'rest') { if (time >= S.at) this._arenaWave(ship, fwd, u); }
    else if (S.goals.length ? !standing : (!S.pending.length && (live === 0 || (live <= 2 && time - S.began > 60)))) {
      const bonus = (S.goals.length ? 1500 : 500) * S.wave; this._add(bonus); this.pops.push({ at: ship.clone(), text: 'wave ' + S.wave + ' cleared +' + bonus.toLocaleString('en-US'), gold: true });
      this._call(S.goals.length ? 'The ' + (S.goalName === 'carriers' ? 'carriers are' : S.goalName + ' is') + ' down. Wave ' + S.wave + ' cleared' : 'Wave ' + S.wave + ' cleared'); this.tone('triangle', 660, 1320, 0.3, 0.07);
      for (const t of this.list) if (t.state === 1 && t.k.foe) { t.flee = time; t.has = false; }   // what is left of them runs
      S.pending = []; S.phase = 'rest'; S.at = time + 7;
    }
    else if (S.pending.length) { if (live < CAP - 8 && time >= S.spawnAt) { const p = S.pending.shift(); this._arenaGroup(p[0], ship, fwd, u, p[1], p[2]); S.spawnAt = time + 2.2; } }
    // health comes when it is needed, and not too often
    if (!crate && time >= S.crateAt && this.shield < 80 && !this.aid.some((h) => h.live)) {
      _f.set(fwd.x, 0, fwd.z); if (_f.lengthSq() < 1e-6) _f.set(0, 0, -1); _f.normalize(); _c.crossVectors(_f, Y);
      const sd = Math.random() < 0.5 ? -1 : 1; _a.copy(ship).addScaledVector(_f, 120 * u).addScaledVector(_c, sd * 70 * u); _a.y = Math.max(ship.y + 6 * u, this._arenaFloor(_a.x, _a.z, true) + 12 * u);
      const t = this._arenaAdd('crate', _a, { mode: 'wander', side: sd }); t.dir.copy(_c).multiplyScalar(-sd);
      S.crateAt = time + Math.min(50, 24 + S.wave * 3); this._call('Health crate ' + (sd > 0 ? 'to the right' : 'to the left'));
    }
    for (const G of S.groups) if (G.type === 'swarm') this._arenaSwarm(G, dt, ship, fwd, u);
    let lock = null, lockAng = LOCK * (this.aim || 1);
    for (const t of this.list) {
      if (t.state !== 1) continue;
      if (t.flinch > 0) t.flinch -= dt;
      t.swell *= Math.exp(-dt * 5);
      if (t.flee) { this._arenaFlee(t, dt, ship, u); continue; }
      if (t.kind === 'drone') this._arenaDrone(t, dt, ship, fwd, u, speed, rolling);
      else if (t.kind === 'raid' || t.kind === 'ace') this._arenaFighter(t, dt, ship, fwd, u, speed, S);
      else if (t.kind === 'cap') this._arenaCap(t, dt, ship, fwd, u, speed, S);
      else if (t.kind === 'heavy') this._arenaHeavy(t, dt, ship, fwd, u, speed);
      else if (t.kind === 'boat' || t.kind === 'post') this._arenaHover(t, dt, ship, fwd, u, speed, S);
      else if (t.kind === 'crate') this._arenaCrate(t, dt, ship, fwd, u);
      if (t.state !== 1) continue;
      _a.subVectors(t.pos, ship); const d = _a.length();
      if (d > 3 * u && d < (t.long ? 240 : 150) * u) { const ang = Math.acos(clamp(_a.dot(fwd) / d, -1, 1)); if (ang < lockAng) { lockAng = ang; lock = t; } }
    }
    // the objective, for the page: how much of it is left and how far off it is
    let hull = 0, full = 0, near = Infinity;
    for (const t of S.goals) { full += t.hp0; if (t.state === 1) { hull += Math.max(0, t.hp); near = Math.min(near, t.pos.distanceTo(ship)); } }
    S.hull = full ? Math.ceil(100 * hull / full) : 0; S.km = this.sites && near < Infinity ? Math.round(near / 100) / 10 : 0;
    const said = S.wave + '|' + live + '|' + S.phase + '|' + S.hull + '|' + (S.km > 1 ? S.km : 0); if (said !== S.said) { S.said = said; this._hud(); }
    return { lock, ang: lockAng };
  },

  // A CAPITAL SHIP: it keeps its station, turning slowly about it. Its guns fire in threes at a jet in reach, a seeker
  // goes out now and then, and a fighter leaves its bay every few seconds while it lives and has any left.
  _arenaCap(t, dt, ship, fwd, u, speed, S) {
    _a.subVectors(ship, t.pos); const dist = _a.length() || 1;
    t.since += dt;
    // (it flies for a place always a little further round its circle than it is, and is held level at its height:
    // a ship this size does not loop)
    t.orb = Math.atan2(t.pos.z - t.home.z, t.pos.x - t.home.x) + 0.6 * t.side;
    _b.set(t.home.x + Math.cos(t.orb) * 60 * u, t.home.y, t.home.z + Math.sin(t.orb) * 60 * u);
    this._steer(t, _b, 0.2, this.vref * 0.16, dt);
    t.pos.y += (t.home.y - t.pos.y) * (1 - Math.exp(-dt * 0.8)); t.dir.y *= Math.exp(-dt * 3); t.dir.normalize(); t.upv.set(0, 1, 0);
    if (dist < 170 * u && dist > 12 * u && this.time >= t.next) { this._shoot(t, ship, fwd, speed, u); t.shots++; t.swell = 1; t.next = this.time + (t.shots % 3 ? 0.2 : Math.max(0.9, 1.7 - S.wave * 0.06)); }
    if (!t.seekAt) t.seekAt = this.time + 7;
    if (this.time >= t.seekAt && dist < 230 * u && dist > 50 * u) { this._seek(t, ship, u); t.seekAt = this.time + Math.max(4.5, 9 - S.wave * 0.4); }
    if (this.time >= t.bayAt) {
      t.bayAt = this.time + Math.max(5, 9.5 - S.wave * 0.45);
      let about = 0; for (const m of t.grp.members) if (m.state === 1 && m.guard === t) about++;
      if (t.kids < t.brood && about < 6 + S.wave && S.live < CAP - 6) {
        t.kids++;
        const k = this._arenaAdd('raid', _c.copy(t.pos).addScaledVector(Y, -0.7 * t.k.r * u), { grp: t.grp, idx: 40 + t.kids, guard: t, orb: Math.random() * 6.283, wait: 0.6, hunter: dist < 260 * u });
        k.dir.copy(t.dir).addScaledVector(Y, -0.4).normalize(); t.grp.members.push(k); this.tone('square', 520, 780, 0.12, 0.03);
      }
    }
    this._arenaPose(t, u);
  },

  // what is left of a beaten wave runs: up and away from the jet, and is gone
  _arenaFlee(t, dt, ship, u) {
    if (this.time - t.flee > 4.5) { if (t.line) t.line.visible = false; this._gone(t); return; }
    if (t.line) t.line.visible = false;
    if (t.kind === 'boat' || t.kind === 'post') { t.pos.y += 34 * u * dt; t.g.position.copy(t.pos); return; }
    _a.subVectors(t.pos, ship); _a.y = 0; if (_a.lengthSq() < 1e-6) _a.set(1, 0, 0); _a.normalize();
    _b.copy(t.pos).addScaledVector(_a, 220 * u).addScaledVector(Y, 130 * u);
    this._steer(t, _b, 1.7, this.vref * 2.1, dt); this._arenaPose(t, u);
  },

  // its shape set in the world; one that passes the lens at arm's length shrinks as it goes by, so it does not fill the picture
  _arenaPose(t, u) { this._pose(t, u); if (this.lensNow) { const c = clamp((t.pos.distanceTo(this.lensNow) - 3 * u) / (10 * u), 0.12, 1); if (c < 1) t.g.scale.multiplyScalar(c); } },

  // a fighter (or an ace): the circle (or its station by the ship it guards), the attack from ahead or from the
  // jet's tail, the break
  _arenaFighter(t, dt, ship, fwd, u, speed, S) {
    const ace = t.kind === 'ace', vref = this.vref, tgt = _b;
    _a.subVectors(ship, t.pos); const dist = _a.length() || 1;
    t.since += dt;
    let rate = ace ? 2.0 : 1.3, want = vref * 1.15;
    const leave = () => {
      t.mode = 'break'; t.since = 0; t.has = false;
      _c.crossVectors(t.dir, Y); if (_c.lengthSq() < 1e-6) _c.set(1, 0, 0); _c.normalize();
      t.away.copy(t.dir).addScaledVector(_c, 0.8 * t.side).addScaledVector(Y, 0.3 + 0.35 * Math.random()).normalize();
    };
    if (t.mode === 'hold') {
      const ward = t.guard && t.guard.state === 1 ? t.guard : null;
      if (ward && !t.hunter && ship.distanceTo(ward.pos) > 200 * u) {   // the ship it guards is not threatened: it keeps station about it
        t.orb += dt * 0.34 * t.side;
        tgt.set(ward.pos.x + Math.cos(t.orb) * 58 * u, ward.pos.y + (7 * Math.sin(t.orb * 1.3 + t.ph) - 2) * u, ward.pos.z + Math.sin(t.orb) * 58 * u);
        want = vref * 0.95;
      } else {
        t.hunter = t.hunter || !!ward;   // (once it has come out for the jet it stays out)
        t.orb += dt * 0.3 * t.side;
        tgt.set(ship.x + Math.cos(t.orb) * 70 * u, ship.y + (3 + 13 * Math.sin(t.orb * 1.7 + t.ph)) * u, ship.z + Math.sin(t.orb) * 70 * u).addScaledVector(fwd, 72 * u);   // (the circle is flown ahead of the jet: where the pilot can see it, and where an attack comes from the front)
        want = vref * (dist > 140 * u ? 1.75 : 1.25);
        if (S.tokens > 0 && t.since > t.wait && dist < 175 * u) { S.tokens--; t.has = true; t.mode = Math.random() < (ace ? 0.6 : 0.42) ? 'tail' : 'attack'; t.since = 0; t.shots = 0; t.next = this.time + 0.5; }
      }
    } else if (t.mode === 'attack') {
      tgt.copy(ship).addScaledVector(fwd, speed * Math.min(1.5, dist / (42 * u + 1.3 * speed)) * 0.85);
      want = vref * 1.3;
      const ang = Math.acos(clamp(t.dir.dot(_a) / dist, -1, 1)), burst = ace || S.wave > 3 ? 3 : 2;
      if (dist < 125 * u && dist > 18 * u && ang < 0.2 && this.time >= t.next) { this._shoot(t, ship, fwd, speed, u); t.shots++; t.swell = 1; t.next = this.time + (t.shots % burst === 0 ? (ace ? 0.9 : 1.5) : 0.17); }
      if (dist < 22 * u || t.since > 8 || t.shots >= burst * (ace ? 3 : 2)) leave();
    } else if (t.mode === 'tail') {
      // ONTO THE JET'S TAIL. back: how far behind the jet it is, along the jet's own heading. Behind and within gun
      // range it follows, matching the jet's pace, and fires in threes; until then it works round to a place behind.
      // It gives up when it has fired enough, or has been at it too long, or the jet has got it out in front.
      const back = _a.dot(fwd);
      if (back > 10 * u && dist < 100 * u) {
        tgt.copy(ship).addScaledVector(fwd, speed * 0.3);
        want = Math.max(speed * (dist > 58 * u ? 1.3 : dist < 30 * u ? 0.82 : 1.04), vref * 0.55); rate = ace ? 2.3 : 1.65;
        const ang = Math.acos(clamp(t.dir.dot(_a) / dist, -1, 1));
        if (ang < 0.17 && this.time >= t.next) {
          this._shoot(t, ship, fwd, speed, u); t.shots++; t.swell = 1; t.next = this.time + (t.shots % 3 === 0 ? (ace ? 1.0 : 1.4) : 0.2);
          if (this.time >= S.tailAt) { S.tailAt = this.time + 9; this._call(ace ? 'An ace is on your tail' : 'A fighter is on your tail'); }
        }
      } else { tgt.copy(ship).addScaledVector(fwd, -62 * u).addScaledVector(Y, 5 * u); want = Math.max(vref * 1.5, speed * 1.35); rate *= 1.25; }
      if (t.since > 12 || t.shots >= (ace ? 12 : 9) || (back < -8 * u && dist < 48 * u)) leave();
    } else {
      tgt.copy(t.pos).addScaledVector(t.away, 90 * u); want = vref * 1.4; rate *= 1.3;
      if (t.since > 2.4 + (t.ph % 1)) { t.mode = 'hold'; t.since = 0; t.wait = 0.4 + Math.random() * (ace ? 1 : 2.6); t.orb = Math.atan2(t.pos.z - ship.z, t.pos.x - ship.x); }
    }
    // the jet on its tail with its nose on it: it jinks
    if (t.mode !== 'attack' && t.mode !== 'tail') { _d.subVectors(t.pos, ship); const dd = _d.length() || 1; if (dd < 85 * u && _d.dot(fwd) / dd > 0.985) { _c.crossVectors(t.dir, Y); if (_c.lengthSq() > 1e-6) { _c.normalize(); tgt.addScaledVector(_c, Math.sin(this.time * 2.6 + t.ph) * 42 * u).addScaledVector(Y, Math.cos(this.time * 1.9 + t.ph) * 22 * u); rate *= 1.25; } } }
    this._arenaKeep(tgt, t, u);
    this._steer(t, tgt, rate, want, dt); this._arenaPose(t, u);
  },

  // a swarm's middle works round toward the jet's nose and keeps its distance; it sends the next drone in
  _arenaSwarm(G, dt, ship, fwd, u) {
    G.b += dt * 0.16 * G.side;
    _a.copy(ship).addScaledVector(_b.set(Math.cos(G.b), 0, Math.sin(G.b)), 46 * u).addScaledVector(fwd, 34 * u); _a.y += 2 * u; _a.y = Math.min(_a.y, this._arenaFloor(_a.x, _a.z, true) + 60 * u);
    const fl = this._arenaFloor(_a.x, _a.z, true) + 9 * u; if (_a.y < fl) _a.y = fl;
    G.center.lerp(_a, 1 - Math.exp(-dt * 1.0));
    _c.subVectors(G.center, ship); _c.y = 0; if (_c.lengthSq() < 1e-6) _c.set(0, 0, 1); _c.normalize(); G.ax.crossVectors(Y, _c);
    if (this.time >= G.ramAt) {
      G.ramAt = this.time + G.ramEvery;
      let pick = null, best = 130 * u;
      for (const t of G.members) if (t.state === 1 && t.mode === 'ring') { const d = t.pos.distanceTo(ship); if (d < best) { best = d; pick = t; } }
      if (pick) { pick.mode = 'ram'; pick.since = 0; }
    }
  },
  _arenaDrone(t, dt, ship, fwd, u, speed, rolling) {
    const G = t.grp, tgt = _b; let rate = 2.8, want;
    _a.subVectors(ship, t.pos); const dist = _a.length() || 1;
    t.since += dt; if (t.spin) t.spin.rotation.z += dt * 14;
    if (t.mode === 'ram') {
      tgt.copy(ship).addScaledVector(fwd, speed * Math.min(0.45, dist / (this.vref * 2.6)));
      rate = G.turn; want = this.vref * 1.5;
      if (dist < 1.8 * u + (t.spd + speed) * dt * 0.5) {   // it has reached the jet
        if (rolling) { this._add(50); this.hits++; this.pops.push({ at: ship.clone(), text: 'knocked aside +50', gold: false }); this._burst(t.pos, u * 0.7, 0x9fe8ff); this.tone('triangle', 1200, 2400, 0.09, 0.05); }
        else { this._burst(t.pos, u * 1.1, t.k.body); if (this.safe <= 0) this._hurt(t.k.dmg, ship, u); }
        this._gone(t); return;
      }
      if ((t.since > 1.2 && _a.dot(t.dir) < 0 && dist > 26 * u) || t.since > 7) { t.mode = 'ring'; t.since = 0; }   // it missed: back to the ring
    } else {
      const a = this.time * 1.25 * t.side + t.ph2, r = (10 + 6 * Math.sin(t.ph * 3 + this.time * 0.6)) * u;
      tgt.copy(G.center).addScaledVector(G.ax, Math.cos(a) * r).addScaledVector(Y, Math.sin(a) * r * 0.8 + Math.sin(a * 0.7 + t.ph) * 3 * u);
      const off = t.pos.distanceTo(tgt); want = this.vref * (off > 55 * u ? 2.0 : off > 16 * u ? 1.5 : 1.15);
    }
    this._arenaKeep(tgt, t, u);
    this._steer(t, tgt, rate, want, dt); this._arenaPose(t, u);
  },

  // a gunship: long straight runs across the fight, its guns as it passes, mines behind it for whoever follows
  _arenaHeavy(t, dt, ship, fwd, u, speed) {
    _a.subVectors(ship, t.pos); const dist = _a.length() || 1;
    t.since += dt;
    if (!t.to || t.pos.distanceTo(t.to) < 45 * u || t.since > 28) {
      t.since = 0; t.to = t.to || new V();
      _c.copy(_a); _c.y = 0; if (_c.lengthSq() < 1e-6) _c.set(0, 0, -1); _c.normalize(); _d.crossVectors(_c, Y);
      t.to.copy(ship).addScaledVector(_c, 170 * u).addScaledVector(_d, t.side * 48 * u); t.to.y = ship.y + (t.boss ? 14 : 6) * u; t.side = -t.side;
    }
    _b.copy(t.to); this._arenaKeep(_b, t, u);
    this._steer(t, _b, t.boss ? 0.42 : 0.6, this.vref * (dist > 230 * u ? 1.6 : t.boss ? 0.7 : 0.85), dt);
    if (dist < 140 * u && dist > 16 * u && this.time >= t.next) { this._shoot(t, ship, fwd, speed, u); t.shots++; t.swell = 1; t.next = this.time + (t.shots % (t.boss ? 4 : 2) ? 0.18 : t.boss ? 1.1 : 1.7); }
    if (this.time >= (t.mineAt || 0)) {
      t.mineAt = this.time + (t.boss ? 1.5 : 2.3);
      _d.subVectors(t.pos, ship); const dd = _d.length() || 1;
      if (dd < 135 * u && _d.dot(fwd) / dd > 0.5 && _d.dot(t.dir) > 0) {   // the jet is behind it, and coming
        const m = this.mines.find((x) => !x.live);
        if (m) { m.live = true; m.born = this.time; m.ph = Math.random() * 6.283; m.g.visible = true; m.pos.copy(t.pos).addScaledVector(t.dir, -t.k.r * u); m.rest.copy(m.pos).addScaledVector(Y, -1.5 * u); this.tone('square', 300, 150, 0.12, 0.04); }
      }
    }
    if (t.boss && this.time >= (t.seekAt || this.time + 3) && dist < 200 * u && dist > 40 * u) { this._seek(t, ship, u); t.seekAt = this.time + 4.5; } else if (t.boss && !t.seekAt) t.seekAt = this.time + 3;
    this._arenaPose(t, u);
  },

  // a missile boat or a gun post: it hangs in the air and drifts after the jet to keep it in reach
  _arenaHover(t, dt, ship, fwd, u, speed, S) {
    _a.subVectors(ship, t.pos); const far = _a.length() || 1, boat = t.kind === 'boat', reach = boat ? 175 : 118;
    const want = far > (reach - 25) * u ? this.vref * 1.3 : far < 60 * u ? 0 : this.vref * 0.2;
    t.vel.lerp(_c.copy(_a).multiplyScalar(want / far), 1 - Math.exp(-dt * 1.3)); t.pos.addScaledVector(t.vel, dt);
    const roofs = this._arenaFloor(t.pos.x, t.pos.z, true), level = Math.max(roofs + 10 * u, Math.min(ship.y + t.hy * u, roofs + 65 * u));
    t.pos.y += (level - t.pos.y) * (1 - Math.exp(-dt * 0.9)) + Math.sin(this.time * 1.5 + t.ph) * 0.3 * u * dt;
    const grow = clamp((this.time - t.born) / 0.9, 0, 1); let charge = 0, line = 0;
    if (boat) {
      const salvo = S.wave > 4 ? 2 : 1;
      if (!(grow >= 1 && far < reach * u && far > 40 * u)) { t.mode = 'rest'; t.t0 = this.time - 1; }
      else if (t.mode === 'rest') { if (this.time - t.t0 > 2.6) { t.mode = 'arm'; t.t0 = this.time; this.tone('square', 440, 880, 0.25, 0.04); } }
      else if (t.mode === 'arm') { charge = clamp((this.time - t.t0) / 0.8, 0, 1); if (charge >= 1) { t.mode = 'fire'; t.t0 = this.time; t.shot = 0; } }
      else { charge = 1; if (this.time - t.t0 >= t.shot * 0.35) { t.shot++; this._seek(t, ship, u); if (t.shot >= salvo) { t.mode = 'rest'; t.t0 = this.time + 1.4; } } }
      t.g.visible = true; t.g.position.copy(t.pos); t.g.scale.setScalar(t.k.r * u * (0.15 + 0.85 * grow) * (1 + 0.12 * charge + (t.flinch > 0 ? 0.25 : 0)));
      _c.set(ship.x, t.pos.y, ship.z); if (_c.distanceToSquared(t.pos) > 1e-6) t.g.lookAt(_c);
      t.ring.scale.setScalar(0.6 * (1 + 0.7 * charge));
    } else {
      const pace = 46 * u + 0.6 * speed, burst = S.wave > 3 ? 3 : 2;
      _b.copy(ship).addScaledVector(fwd, speed * (far / (pace + speed * 0.7)) * 0.9);
      if (!(grow >= 1 && far < reach * u && far > 14 * u)) { t.mode = 'rest'; t.t0 = this.time - 1; }
      else if (t.mode === 'rest') { if (this.time - t.t0 > 1.7) { t.mode = 'aim'; t.t0 = this.time; t.aim.copy(_b); } }
      else if (t.mode === 'aim') { line = 1; t.aim.lerp(_b, 1 - Math.exp(-dt * 7)); if (this.time - t.t0 > 0.9) { t.mode = 'lock'; t.t0 = this.time; } }
      else if (t.mode === 'lock') { line = 2; charge = clamp((this.time - t.t0) / 0.34, 0, 1); if (charge >= 1) { t.mode = 'burst'; t.t0 = this.time; t.shot = 0; } }
      else { line = 2; charge = 1; if (this.time - t.t0 >= t.shot * 0.16) { t.shot++; this._volley(t, pace, u); if (t.shot >= burst) { t.mode = 'rest'; t.t0 = this.time; } } }
      t.line.visible = line > 0;
      if (line) { _c.subVectors(t.aim, t.pos); const len = _c.length() || 1; _c.multiplyScalar(1 / len); const w = (line > 1 ? 0.22 : 0.07 * (0.7 + 0.3 * Math.sin(this.time * 40))) * u;
        t.line.position.copy(t.pos); t.line.quaternion.setFromUnitVectors(_e.set(0, 0, 1), _c); t.line.scale.set(w, w, len * 1.12); t.lineM.material = line > 1 ? this.lockMat : this.aimMat; }
      t.g.visible = true; t.g.position.copy(t.pos); t.g.scale.setScalar(t.k.r * u * (0.15 + 0.85 * grow) * (1 + 0.2 * charge + (t.flinch > 0 ? 0.3 : 0)));
      t.g.lookAt(line ? t.aim : ship); t.ring.rotation.z = this.time * (line ? 6 : 2.2); t.ring.scale.setScalar(1 + 0.35 * charge);
    }
  },

  // a health crate: it wanders across ahead of the jet, slow enough to catch, and leaves if nobody opens it
  _arenaCrate(t, dt, ship, fwd, u) {
    t.since += dt; if (t.spin) t.spin.rotation.y += dt * 9;
    _a.subVectors(ship, t.pos); const dist = _a.length() || 1;
    if (t.since > 45 || dist > 420 * u) { this._gone(t); return; }
    _f.set(fwd.x, 0, fwd.z); if (_f.lengthSq() < 1e-6) _f.set(0, 0, -1); _f.normalize(); _c.crossVectors(_f, Y);
    _b.copy(ship).addScaledVector(_f, 70 * u).addScaledVector(_c, Math.sin(this.time * 0.35 + t.ph) * 45 * u); _b.y = ship.y + (4 + 6 * Math.sin(this.time * 0.5 + t.ph)) * u;
    this._arenaKeep(_b, t, u);
    this._steer(t, _b, 1.1, this.vref * (dist > 120 * u ? 1.3 : 0.92), dt);
    t.g.visible = true; t.g.position.copy(t.pos); t.g.scale.setScalar(t.k.r * u * (1 + (t.flinch > 0 ? 0.25 : 0))); t.g.rotation.set(0, this.time * 0.6, 0);
  },

  // ---------- on the page: arrows at the edge of the picture toward what is out of it ----------
  _arenaArrows(camera, box) {
    if (!this.elArrows) { this.elArrows = []; for (let i = 0; i < 7; i++) { const el = document.createElement('div'); el.className = 'foe-arrow'; document.body.appendChild(el); this.elArrows.push(el); } }
    const cand = [];
    if (this.jet) {
      for (const t of this.list) if (t.state === 1 && t.g.visible && !t.flee && (t.k.foe || t.kind === 'crate')) cand.push({ p: t.pos, aid: t.kind === 'crate', goal: t.kind === 'cap', d: t.kind === 'cap' ? -1 : t.pos.distanceTo(this.jet) * (t.kind === 'crate' ? 0.01 : t.boss ? 0.3 : 1) });
      for (const h of this.aid) if (h.live) cand.push({ p: h.pos, aid: true, d: 0 });
      cand.sort((x, y) => x.d - y.d);
    }
    const R = Math.min(box.width, box.height) * 0.43, cx = box.left + box.width / 2, cy = box.top + box.height / 2;
    let n = 0;
    for (const c of cand) {
      if (n >= this.elArrows.length) break;
      _a.copy(c.p).project(camera);
      if (_a.z < 1 && Math.abs(_a.x) < 0.94 && Math.abs(_a.y) < 0.92) continue;   // in the picture already
      _b.copy(c.p).applyMatrix4(camera.matrixWorldInverse);
      const ang = Math.atan2(_b.y, _b.x), el = this.elArrows[n++];
      el.style.left = (cx + Math.cos(ang) * R) + 'px'; el.style.top = (cy - Math.sin(ang) * R) + 'px'; el.style.transform = 'rotate(' + (-ang) + 'rad)';
      el.style.opacity = String(c.goal ? 1 : clamp(1.15 - c.d / (260 * (this.unitNow || 1)), 0.35, 1));
      if (el._aid !== c.aid) { el._aid = c.aid; el.classList.toggle('aid', c.aid); }
      if (el._goal !== !!c.goal) { el._goal = !!c.goal; el.classList.toggle('goal', !!c.goal); }
      if (!el._on) { el._on = true; el.classList.add('on'); }
    }
    for (; n < this.elArrows.length; n++) { const el = this.elArrows[n]; if (el._on) { el._on = false; el.classList.remove('on'); } }
  },
};

export function installArena(Targets) { Object.assign(Targets.prototype, ARENA); }
