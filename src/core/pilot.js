// Pilot: the viewer takes the controls and flies a small jet through the world on screen (T, or the button on the bar).
// A local addition to this copy, not part of the published site. The hands-off flight is untouched while this is off.
//
// How it sits in the engine (engine.js, frame()): while the pilot is on, the camera is a chase camera behind the jet
// instead of the route's. The world still needs to know how far along its route the viewer is (its update() is handed
// u, and the portal opens by the distance left), so the route's distance follows the point of the route nearest the
// camera. The crossing is by geometry: the jet flies through the opening of the exit portal, and when the camera
// following it reaches the opening the worlds swap, exactly as they do at the route's end.
//
// The jet and its aiming mark are drawn in a small scene of their own, over the finished picture of the world (draw(),
// called by the engine after the world is drawn). So the jet needs nothing from any of the 471 worlds, is lit the same
// in all of them, is never cut in two by a wall it clips, and stays in view while it is through a portal and the
// camera is not yet. Its bolts are another matter: they are drawn IN the world, in the same group as the targets and
// the enemies (targets.js: root, paint), so a wall hides a bolt that has gone behind it and the world's glow takes it.
// There are no collisions: the worlds are sets built for one route, and nothing in them knows what is solid.
//
// The jet is this copy's own design (a delta wing with twin tail fins), not a model of any existing game's craft.
import * as THREE from 'three';
import { Targets, paint, PAINTS } from './targets.js';
import { installArena } from './arena.js';
import { JetSound } from './jetsound.js';
import { makeCat, pose } from './starcat.js';
installArena(Targets);   // the fight in free flight (main.js, ?battle=<world>)

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ease = (dt, rate) => 1 - Math.exp(-dt * rate);
const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _w = new THREE.Vector3(), _l = new THREE.Vector3(), _c = new THREE.Vector3();
const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _qh = new THREE.Quaternion();
const Y = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, -1);
const KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyF', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyM'];
const LOOK = 0.0018;          // radians a pixel of mouse travel
const CROSS = 0.45;           // metres before the opening's plane at which the worlds swap (the engine's own figure)
const PITCH = 1.25;           // the steepest climb or dive, radians (the chase camera keeps the world's up)
// All lengths below are in jet units: one unit is about a third of the jet's length. A unit is sized to the world
// (unitFor), since the worlds differ in size by many orders: a living cell, a room, an orbit.
const BACK = 6.2, ABOVE = 1.7;                    // where the chase camera rides: behind and above the jet
const MUZZLE = [1.05, -0.09, -0.75];               // a cannon's mouth on the right wing (the left is its mirror)
const BOLT_SPEED = 105, BOLT_LIFE = 1.5, FIRE_EVERY = 0.12, BOLTS = 40;
const GATE = 4.5;                                  // the least half-width of an exit's opening, in jet units (gate())
const AIM = 46;                                    // how far ahead of the jet the aiming mark floats
const TAP = 300;                                   // two presses of one steering key within this many milliseconds are a double tap
const LOOP_T = 1.15, HALF_T = 0.95, TURN = Math.PI * 2;   // seconds a backflip takes, and a U-turn; one whole turn
const _fb = new THREE.Vector3(), _up = new THREE.Vector3(), _hb = new THREE.Vector3(), _sd = new THREE.Vector3();
const COOL = new THREE.Color(0x6fe0ff), HOT = new THREE.Color(0xffa040);   // the engine's flame at cruise, and with the afterburner lit
const STAGE = { run: 1.05, jump: 0.5, lift: 0.75, go: 1.25 }, CAT = 0.64;   // the opening, seconds a part (_stage); Cat McSky's size, jet units to one of his
const STREAKS = 48;                                // lines of air past the lens at speed (_streaks)
const TRAIL = 18, TIP = [1.86, -0.1, 1.0];         // points kept of each wingtip's path (_trails); a wingtip, on the right (the left is its mirror)
const ZB = new THREE.Vector3(0, 0, 1), _qr = new THREE.Quaternion(), _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3();

// ---------- the jet's shape: flat-shaded triangles with a colour each ----------
function jetGeometry() {
  const pos = [], col = [];
  const C = (hex) => new THREE.Color(hex);
  const hull = C(0xd5dae2), under = C(0x8b93a0), wing = C(0xaab2be), dark = C(0x2c3038), accent = C(0xff8a1c), glass = C(0x1b7fa6), glass2 = C(0x0f4a66);
  const tri = (a, b, c, k) => { for (const p of [a, b, c]) { pos.push(p[0], p[1], p[2]); col.push(k.r, k.g, k.b); } };
  const quad = (a, b, c, d, k) => { tri(a, b, c, k); tri(a, c, d, k); };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const up = (p, dy) => [p[0], p[1] + dy, p[2]];
  // the nose points down -z, up is +y, the right wing is +x; each half is made once and mirrored
  for (const sx of [1, -1]) {
    const m = (p) => [p[0] * sx, p[1], p[2]];
    // the body: a four-sided spindle, long in the nose
    const N = [0, 0, -1.9], T = [0, 0.26, -0.1], B = [0, -0.2, 0.1], R = m([0.36, 0.02, 0.15]), Tt = [0, 0.2, 1.15], Bt = [0, -0.12, 1.15], Rt = m([0.24, 0.02, 1.2]);
    const Tn = mix(N, T, 0.28), Rn = mix(N, R, 0.28), Bn = mix(N, B, 0.28);
    tri(N, Tn, Rn, accent); tri(N, Rn, Bn, accent);
    quad(Tn, T, R, Rn, hull); quad(Rn, R, B, Bn, under);
    quad(T, Tt, Rt, R, hull); quad(B, R, Rt, Bt, under); tri(Tt, Bt, Rt, dark);
    // the canopy
    const Cf = [0, 0.14, -1.0], Ct = [0, 0.43, -0.4], Cb = [0, 0.26, 0.3], Cs = m([0.18, 0.17, -0.3]);
    tri(Cf, Ct, Cs, glass); tri(Ct, Cb, Cs, glass2);
    // the wing: a delta, thick at the root and a blade at the tip, with a stripe across it and a small upturned tip
    const Wf = m([0.3, 0, -0.4]), Wb = m([0.26, 0, 1.0]), Tf = m([1.8, -0.14, 0.72]), Tb = m([1.8, -0.14, 1.1]);
    quad(up(Wf, 0.07), Tf, Tb, up(Wb, 0.07), wing); quad(up(Wf, -0.05), up(Wb, -0.05), Tb, Tf, under);
    tri(up(Wf, 0.07), up(Wf, -0.05), Tf, under); tri(up(Wb, 0.07), Tb, up(Wb, -0.05), dark);
    const s = (t, z) => up(mix(mix(Wf, Tf, t), mix(Wb, Tb, t), z), 0.075 * (1 - t) + 0.012);
    quad(s(0.52, 0.02), s(0.66, 0.02), s(0.66, 0.98), s(0.52, 0.98), accent);
    quad(Tf, Tb, m([1.98, 0.2, 1.22]), m([1.95, 0.2, 0.98]), accent);
    // one of the two tail fins, leaning outward
    const F0 = m([0.16, 0.13, 0.5]), F1 = m([0.16, 0.12, 1.15]), F2 = m([0.46, 0.66, 1.32]), F3 = m([0.43, 0.66, 1.06]);
    quad(F0, F1, F2, F3, hull); tri(F3, F2, m([0.5, 0.78, 1.34]), accent);
    // the cannon under the wing: a thin dark spindle
    const g = m([MUZZLE[0], MUZZLE[1], 0.1]), r = 0.07, G0 = m([MUZZLE[0], MUZZLE[1], MUZZLE[2]]), G1 = m([MUZZLE[0], MUZZLE[1], 0.85]);
    const ring = [[g[0] + r, g[1], g[2]], [g[0], g[1] + r, g[2]], [g[0] - r, g[1], g[2]], [g[0], g[1] - r, g[2]]];
    for (let i = 0; i < 4; i++) { tri(G0, ring[i], ring[(i + 1) % 4], dark); tri(G1, ring[(i + 1) % 4], ring[i], dark); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

export class Pilot {
  constructor(engine, canvas, say) {
    this.e = engine; this.canvas = canvas; this.say = say || (() => {});
    this.on = false;
    // the chase camera (what the engine reads) and the jet it follows
    this.pos = new THREE.Vector3(); this.quat = new THREE.Quaternion();
    this.ship = new THREE.Vector3(); this.yaw = 0; this.pitch = 0; this.speed = 0; this.unit = 1;
    this.bank = 0; this.turn = 0; this.roll = 0; this.spin = 0;   // the lean into a turn; the turn's rate; a barrel roll's angle and what is left of it
    // THE BACKFLIP (a double tap of S or the down arrow): the jet pulls up and over through a whole turn and comes
    // out on the heading it went in on, having gone forward less than half as far as it would have flown: whatever
    // was on its tail is then ahead of it. loop: what is left of the turn; flip: how far round it is; orbit: where
    // the jet is on its circle, from where it started it (the chase camera stays with that point and backs off, so
    // the whole circle is seen: a camera that went round with the jet would turn the world over instead).
    this.loop = 0; this.flip = 0; this.loopR = 0; this.orbit = new THREE.Vector3(); this.slow = 0;
    // THE U-TURN (a double tap of W or the up arrow) is the first half of the same circle: the jet pulls up and over
    // onto its back, now heading the way it came and higher by the circle's height, and rolls upright. The camera
    // swings round the side of the turn to come in behind it again (over the top it would have to turn upside down).
    this.half = false; this.loopAll = TURN; this.loopT = LOOP_T;   // which of the two it is; its whole angle; its seconds
    this.tapWay = 0; this.tapAt = 0; this.tapPitch = 0; this.undo = 0;   // the steering key last pressed (1 left, -1 right, 2 back, 3 forward), when, and the climb it was pressed at; the dive the two taps gave, to be taken back
    this.sx = 0; this.sy = 0; this.mx = 0; this.my = 0;           // steering from the keys (eased) and from the mouse (as it comes)
    this.boost = 0;
    this.gear = 1;              // the viewer's own pace, by the mouse wheel: times the world's cruise
    this.held = new Set(); this.trigger = false; this.cool = 0; this.side = 1;
    this.track = 0;             // the route's distance nearest the camera
    this.toExit = Infinity;     // metres from the jet to the middle of the exit portal
    this.through = false;       // the jet has flown through the opening and the camera has not yet
    this.back = null;           // on handing back: what is left of the way from where the camera was to the route
    this.M = new THREE.Matrix4();
    this.n = 0; this.drag = false; this.time = 0; this.rollAt = 0;
    this.free = false;          // free flight (main.js, ?fly=<world>): the world and the jet and nothing else
    this.battle = false;        // ...and a fight in it (main.js, ?battle=<world>; arena.js): waves of enemies that come to the jet
    this.endOf = null;          // the world whose route's end the jet has reached
    this.pastTold = false; this.atExit = false; this.exitNow = null;   // told that the portal was flown past; about the exit with the next world ready; where the jet stands to it
    this.waiting = false; this.toldWait = null; this.gameOff = null; this.gameErrs = 0;   // held at a portal with no world behind it; the world it was said of; the world whose game is off after errors; errors running
    this.warm = 0;              // the jet's and the game's shaders: 0 not asked for, 1 being built, 2 built, 3 used once (ready), 9 given up
    this.takeAt = 0; this.taken = null;   // when the jet was last taken, and how long that took (crash.js: state.jetTaken)
    this.onChange = () => {};
    // STAR CAT (starcat.js). The game opens on a title scene, not on a flight: the jet stands on the floor of the
    // antechamber with Cat McSky beside it and the first portal ahead (stageBegin). When the visitor starts, he runs
    // to the jet and jumps in, it lifts and goes, and the lens comes round behind it as the flight is handed to the
    // visitor (_stage, _stageEnd). All of it is the pilot being 'on' with stage set: the engine takes its lens from
    // here and calls fly() as ever, and fly() plays the scene. A run that ends is told to onDown (main.js: the board).
    this.stage = false; this.st = null; this.grounded = false; this.onDown = () => {};
    // ON A PHONE (ui/touch.js): a stick under the left thumb (tx, ty: how far it is pushed, -1 to 1) and buttons under
    // the right, which call stick, press, fire, rocket and move below. autoFire: the lasers fire by themselves while
    // the aiming mark has a target, since two thumbs cannot steer, hold the trigger and work the buttons at once.
    this.tx = 0; this.ty = 0; this.autoFire = false;
    // HOW THE FLIGHT FEELS (the first of three passes on it: the engine, the thrust and the speed). The jet has a sound
    // of its own (jetsound.js). Lighting the afterburner is an event: a knock, a shove forward, the flame goes long,
    // wide and orange, the lens widens and falls back, and the air streaks past. The brake is one too: panels stand up
    // out of the jet's back, the flame all but goes out, the lens closes up on the jet, and the speed comes off
    // faster than it is ever put on.
    this.sound = new JetSound();
    this.fov = 1;               // the lens's field of view, times the world's own (engine.js reads it)
    this.brake = 0; this.kick = 0; this.wasBoost = false; this.wasBrake = false; this.streak = 0;   // the brake, eased; the afterburner's knock, dying away; how strongly the air streaks
    this._build();
    // what the lasers are for: each world's course of targets, the score and the chain (targets.js)
    this.targets = new Targets(this.say, (type, f0, f1, secs, vol) => this._tone(type, f0, f1, secs, vol));
    // THE SECOND PASS ON THE FEEL: the guns, what they hit, and what hits the jet. Each laser has a flash at its
    // cannon, a crack and a small recoil. A bolt that lands shows on the aiming mark (it jumps and goes white) and
    // is heard. A thing that bursts is heard by how big it was and how near, and a near one shakes the lens. A
    // hit on the jet is a crunch, a hard shake and the lens snapping in. Under 30 health a warning sounds and the
    // edge of the screen beats red, faster under 15.
    this.targets.fx = (name, a, at) => this._fx(name, a, at);
    this.shake = 0; this.punch = 0; this.hitAt = -9; this.recoil = 0; this.muzzle = [0, 0]; this.alarmAt = 0; this.low = 0;
    // THE THIRD PASS: the moves, the lens and the air. The lens leans into a turn with the jet (a fifth of the jet's
    // own lean), so the horizon tips. A roll, a backflip and a U-turn are heard as the air they tear. White vapour
    // streams off the wingtips in a hard turn, in a roll or a loop, and with the afterburner lit. The air is heard
    // in a hard turn. A portal is a boom and a jolt of the lens. Taking the jet spools the turbine up. And the jet
    // is never quite still under the lens: it rides the air a little.
    this.vapour = 0; this.trailNew = true;
    // A FOURTH PASS, THE PILOT'S OWN CHOICE OF WHAT: THE WORLD ANSWERS BACK (targets.js, touch). Until now a world was
    // a picture flown through. A laser now throws sparks where it strikes scenery, the enemies' shots and seekers
    // stop at it, and the jet raises a wake of spray from any surface it skims within seven units of.
    this.sparkAt = 0; this.skim = 0; this.skimK = 0; this.skimAt = new THREE.Vector3(); this.puffIn = 0; this.hadLock = false;
    this._bolts();
    this._sprayBuild();

    window.addEventListener('keyup', (ev) => { if (this.owns(ev)) ev.preventDefault(); this.held.delete(ev.code); });
    window.addEventListener('blur', () => { this.held.clear(); this.trigger = false; });
    canvas.addEventListener('click', () => { if (this.on && document.pointerLockElement !== canvas) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* the drag below still steers */ } } });
    // (Esc lets the mouse go, and the jet then flies on unsteered with nothing to say why: the pilot is told)
    document.addEventListener('pointerlockchange', () => {
      const has = document.pointerLockElement === canvas;
      if (this.on && this.hadLock && !has) this.say('The mouse is free, so it no longer steers. Click the picture to take it back (the keys still steer)', 5000);
      this.hadLock = has;
    });
    canvas.addEventListener('mousedown', (ev) => {
      if (!this.on) return;
      this.sound.wake();
      if (ev.button === 0) { this.drag = true; this.trigger = true; }
      else if (ev.button === 2) { this.rocketNow = true; ev.preventDefault(); }   // the right button: the rockets (targets.js: launch)
    });
    canvas.addEventListener('contextmenu', (ev) => { if (this.on) ev.preventDefault(); });   // (and no menu comes up over the flight)
    // (only the left button's release stops the lasers. Any button's release used to: letting go of the right button
    // after a rocket stopped the lasers while the left was still held, so the two could not be fired together)
    window.addEventListener('mouseup', (ev) => { if (ev.button === 0 || !(ev.buttons & 1)) { this.drag = false; this.trigger = false; } });
    window.addEventListener('mousemove', (ev) => {
      if (!this.looking()) return;
      this.mx -= (ev.movementX || 0) * LOOK; this.my -= (ev.movementY || 0) * LOOK;
    });
    canvas.addEventListener('wheel', (ev) => {
      if (!this.on) return;
      ev.preventDefault();
      this.gear = clamp(this.gear * (ev.deltaY < 0 ? 1.25 : 0.8), 0.2, 8);
      this.say('Your pace: ' + (Math.round(this.gear * 10) / 10) + ' times this world\'s own', 1400);
    }, { passive: false });
  }

  // ---------- what is drawn over the world: the jet, its engine's glow, the aiming mark ----------
  _build() {
    const scene = this.scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x39424f, 2.1));
    const sun = new THREE.DirectionalLight(0xfff4e2, 2.6); sun.position.set(0.5, 1, 0.35); scene.add(sun);
    const jet = this.jet = new THREE.Group();
    jet.add(new THREE.Mesh(jetGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })));
    // the engine's glow: a cone out of the tail that lengthens with the speed
    const flame = this.flame = new THREE.Mesh(new THREE.ConeGeometry(0.17, 1, 7, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5),
      new THREE.MeshBasicMaterial({ color: 0x6fe0ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    flame.position.set(0, 0.03, 1.15); jet.add(flame);
    const core = this.core = new THREE.Mesh(new THREE.ConeGeometry(0.09, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    core.position.copy(flame.position); jet.add(core);
    // the brake: two panels on the jet's back, hinged at their front edge, orange underneath where they show when open
    this.flaps = [];
    for (const sx of [1, -1]) {
      const g = new THREE.BufferGeometry(), a = [sx * 0.07, 0.085, 0], b = [sx * 0.3, -0.06, 0], c = [sx * 0.27, -0.065, 0.5], d = [sx * 0.07, 0.07, 0.5], k = new THREE.Color(0xff5a1c);
      g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(6).fill([k.r, k.g, k.b]).flat(), 3));
      const m = new THREE.Mesh(g, jet.children[0].material); m.position.set(0, 0.145, 0.38); jet.add(m); this.flaps.push(m);
    }
    // the flash at each cannon's mouth as it fires
    this.flash = [];
    { const g = new THREE.ConeGeometry(0.15, 0.9, 5, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.45), m = core.material.clone(); m.color.setHex(0xc8ffc0);
      for (const sx of [1, -1]) { const f = new THREE.Mesh(g, m); f.position.set(MUZZLE[0] * sx, MUZZLE[1], MUZZLE[2]); f.visible = false; jet.add(f); this.flash.push(f); } }
    scene.add(jet);
    // Cat McSky, and what the antechamber's mirror floor shows of him and the jet: the same shapes turned over and
    // dimmed (the floor is a dark mirror, and this scene is drawn over the world's picture, so it mirrors nothing itself)
    { const mat = jet.children[0].material, dim = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, color: 0x151a27 });
      this.cat = makeCat(mat); this.cat.root.visible = false; scene.add(this.cat.root);
      this.mirror = new THREE.Group(); this.mirror.scale.y = -1; this.mirror.visible = false; scene.add(this.mirror);
      this.jet2 = new THREE.Mesh(jet.children[0].geometry, dim); this.mirror.add(this.jet2);
      this.cat2 = makeCat(dim); this.mirror.add(this.cat2.root); }
    // the air at speed: thin bright lines that come out of the distance ahead and past the lens on every side. One mesh,
    // rebuilt each frame it shows (_streaks), set on the lens (draw).
    { const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STREAKS * 18), 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(STREAKS * 18), 3));
      g.setDrawRange(0, 0);
      const m = this.air = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.matrixAutoUpdate = false; scene.add(m);
      const g2 = new THREE.BufferGeometry(), nv = 2 * (TRAIL - 1) * 18;
      g2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv), 3)); g2.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nv), 3)); g2.setDrawRange(0, 0);
      this.wake = new THREE.Mesh(g2, m.material); scene.add(this.wake);
      this.tips = [new Float32Array(TRAIL * 3), new Float32Array(TRAIL * 3)];   // each wingtip's path, newest first
      this.airAt = []; let r = 20240;
      const rnd = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; };
      for (let i = 0; i < STREAKS; i++) this.airAt.push({ a: rnd() * Math.PI * 2, r: 3 + 6.5 * rnd(), d: -6 + 76 * rnd(), w: 0.03 + 0.03 * rnd() }); }
    // the aiming mark: a square frame ahead of the jet, always drawn over everything
    const mark = this.mark = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 4, 1, Math.PI / 4),
      new THREE.MeshBasicMaterial({ color: 0x7dff8a, transparent: true, opacity: 0.8, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    mark.renderOrder = 10; scene.add(mark);
    scene.traverse((o) => { o.frustumCulled = false; });
  }

  // Spray off a surface the jet skims: soft pale puffs left on the surface where the jet passed over it.
  _sprayBuild() {
    const geo = new THREE.SphereGeometry(1, 14, 9); this.puffs = [];
    for (let i = 0; i < 18; i++) {
      const m = paint(0xe8f0f4, { add: true, shade: 0, opacity: 0, glow: 0.5, fogMax: 0.7 }), g = new THREE.Mesh(geo, m);
      g.visible = false; g.frustumCulled = false; this.targets.root.add(g); this.puffs.push({ g, m, life: 0, all: 1, size: 1, k: 0, vel: new THREE.Vector3() });
    }
  }
  // (every other frame one look straight down from the jet, seven units; the nearer the surface and the faster the jet, the more spray)
  _spray(dt, A, push) {
    const u = this.unit, T = this.targets;
    if ((this.n & 1) === 0) {
      _t1.copy(this.ship); _t1.y -= 7 * u;
      const k = T.touch(A, this.ship, _t1);
      this.skimK = k < 1 ? (1 - k) * clamp(push, 0.5, 1.5) : 0;
      if (k < 1) this.skimAt.copy(this.ship).lerp(_t1, k);
    }
    this.skim += (this.skimK - this.skim) * ease(dt, 6);
    this.puffIn -= dt;
    if (this.skimK > 0.08 && this.puffIn <= 0) {
      this.puffIn = 0.022 + 0.04 * (1 - Math.min(1, this.skimK));
      const p = this.puffs.find((x) => x.life <= 0);
      if (p) {
        p.life = p.all = 0.38 + 0.2 * Math.random(); p.k = Math.min(1, this.skimK); p.size = u * (0.32 + 0.45 * p.k);
        p.g.position.copy(this.skimAt); p.g.position.x += (Math.random() - 0.5) * 1.3 * u; p.g.position.z += (Math.random() - 0.5) * 1.3 * u; p.g.visible = true;
        p.vel.set(Math.random() - 0.5, 0.5 + 0.8 * Math.random(), Math.random() - 0.5).multiplyScalar(1.3 * u);
      }
    }
    for (const p of this.puffs) {
      if (p.life <= 0) continue;
      p.life -= dt; if (p.life <= 0) { p.g.visible = false; continue; }
      const t = 1 - p.life / p.all, w = p.size * (0.6 + 1.6 * t), seen = clamp((p.g.position.distanceTo(this.pos) - 2.5 * u) / (3.5 * u), 0, 1);   // (gone before it is under the lens: there it would fill the picture)
      p.g.position.addScaledVector(p.vel, dt); p.g.scale.set(w, p.size * (0.3 + 0.8 * t), w); p.m.uniforms.uOpacity.value = 0.26 * p.k * (1 - t) * seen;
    }
  }
  // a shot struck scenery: heard, but not every one of a stream of them
  _spark(at) { if (this.time - this.sparkAt < 0.07) return; this.sparkAt = this.time; this.sound.play('spark', at ? clamp(1 - at.distanceTo(this.ship) / (70 * this.unit), 0, 1) : 0.6); }

  // Vapour off the wingtips. Each tip's last TRAIL places are kept (in the world, so the ribbon stays where the tip
  // went), and joined by a ribbon that faces the lens, bright and wide at the tip, gone at its end.
  _trails() {
    const u = this.unit, g = this.wake.geometry, H = this.tips, n = TRAIL;
    _q.setFromEuler(_e.set(this.pitch + this.flip, this.yaw, this.bank + this.roll, 'YXZ'));
    for (let w = 0; w < 2; w++) {
      const h = H[w]; _t1.set(TIP[0] * (w ? -1 : 1), TIP[1], TIP[2]).multiplyScalar(u).applyQuaternion(_q).add(this.ship);
      if (this.trailNew) for (let i = 0; i < n; i++) { h[i * 3] = _t1.x; h[i * 3 + 1] = _t1.y; h[i * 3 + 2] = _t1.z; }
      else { h.copyWithin(3, 0, (n - 1) * 3); h[0] = _t1.x; h[1] = _t1.y; h[2] = _t1.z; }
    }
    this.trailNew = false;
    const k = this.vapour;
    if (k < 0.03) { if (g.drawRange.count) g.setDrawRange(0, 0); return; }
    const P = g.attributes.position.array, C = g.attributes.color.array; let o = 0;
    for (let w = 0; w < 2; w++) {
      const h = H[w];
      for (let i = 0; i < n - 1; i++) {
        const a = i * 3, b = a + 3, fa = 1 - i / (n - 1), fb = 1 - (i + 1) / (n - 1);
        _t1.set(h[b] - h[a], h[b + 1] - h[a + 1], h[b + 2] - h[a + 2]); _t2.set(this.pos.x - h[a], this.pos.y - h[a + 1], this.pos.z - h[a + 2]);
        _t1.cross(_t2); const l = _t1.length() || 1; _t1.multiplyScalar(0.055 * u / l);   // across the ribbon: square to its run and to the line of sight
        const wa = 0.35 + 0.65 * fa, wb = 0.35 + 0.65 * fb, ca = 0.45 * k * fa * fa, cb = 0.45 * k * fb * fb;
        const q = (j, x, y, z, c) => { P[o + j] = x; P[o + j + 1] = y; P[o + j + 2] = z; C[o + j] = c * 0.85; C[o + j + 1] = c * 0.93; C[o + j + 2] = c; };
        const ax0 = h[a] - _t1.x * wa, ay0 = h[a + 1] - _t1.y * wa, az0 = h[a + 2] - _t1.z * wa, ax1 = h[a] + _t1.x * wa, ay1 = h[a + 1] + _t1.y * wa, az1 = h[a + 2] + _t1.z * wa;
        const bx0 = h[b] - _t1.x * wb, by0 = h[b + 1] - _t1.y * wb, bz0 = h[b + 2] - _t1.z * wb, bx1 = h[b] + _t1.x * wb, by1 = h[b + 1] + _t1.y * wb, bz1 = h[b + 2] + _t1.z * wb;
        q(0, ax0, ay0, az0, ca); q(3, ax1, ay1, az1, ca); q(6, bx1, by1, bz1, cb); q(9, ax0, ay0, az0, ca); q(12, bx1, by1, bz1, cb); q(15, bx0, by0, bz0, cb);
        o += 18;
      }
    }
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.setDrawRange(0, o / 3);
  }

  // Something happened in the game (targets.js, fx): it is made heard and felt.
  _fx(name, a, at) {
    const u = this.unit;
    if (name === 'boom') {
      const near = at ? clamp(1 - at.distanceTo(this.ship) / (70 * u), 0, 1) : 1;
      this.sound.play('boom', a, near);
      this.shake = Math.max(this.shake, near * near * (0.25 + 0.25 * a));
    } else if (name === 'hit') { this.sound.play('hit'); this.hitAt = this.time; }
    else if (name === 'spark') this._spark(at);
    // (the run is over: the burst is seen, then the flight is handed back to the route and the board comes up)
    else if (name === 'down') setTimeout(() => { if (this.on && !this.stage) this.leave(true); this.onDown(a); }, 1100);
    else if (name === 'hurt') { this.sound.play('hurt'); this.shake = Math.max(this.shake, 0.5); this.punch = -0.09; }   // (the game's own jolt shakes the lens as well)
    else if (name === 'rocket') { this.sound.play('rocket'); this.shake = Math.max(this.shake, 0.3); this.recoil = 1; }
  }

  // The air at speed. push: the speed against the world's cruise. Nothing at cruise; full with the afterburner lit.
  // Each line keeps its place round the lens's axis and comes toward the lens along it; d is how far ahead it is, in
  // jet units, from 70 ahead to 6 behind. Far off they are all near the middle of the picture, so they fan outward.
  _streaks(dt, push) {
    this.streak += (clamp((push - 1.25) / 1.1, 0, 1) - this.streak) * ease(dt, 5);
    const k = this.streak, g = this.air.geometry;
    if (k < 0.02) { if (g.drawRange.count) g.setDrawRange(0, 0); return; }
    const P = g.attributes.position.array, C = g.attributes.color.array, flow = (24 + 70 * k) * dt, len = 3 + 10 * k;
    for (let i = 0, o = 0; i < STREAKS; i++, o += 18) {
      const s = this.airAt[i]; s.d -= flow; if (s.d < -6) s.d += 76;
      const x = Math.cos(s.a) * s.r, y = Math.sin(s.a) * s.r, tx = -Math.sin(s.a) * s.w, ty = Math.cos(s.a) * s.w, z0 = -s.d, z1 = -(s.d + len);
      const b = 0.36 * k * clamp((70 - s.d) / 18, 0, 1) * clamp((s.d - 1) / 14, 0, 1);   // (gone before it reaches the lens: a line across the whole picture is a scratch, not speed)
      P[o] = x - tx; P[o + 1] = y - ty; P[o + 2] = z0; P[o + 3] = x + tx; P[o + 4] = y + ty; P[o + 5] = z0; P[o + 6] = x + tx; P[o + 7] = y + ty; P[o + 8] = z1;
      P[o + 9] = x - tx; P[o + 10] = y - ty; P[o + 11] = z0; P[o + 12] = x + tx; P[o + 13] = y + ty; P[o + 14] = z1; P[o + 15] = x - tx; P[o + 16] = y - ty; P[o + 17] = z1;
      for (let j = 0; j < 18; j += 3) { const far = j === 6 || j === 12 || j === 15 ? 0.15 : 1; C[o + j] = 0.72 * b * far; C[o + j + 1] = 0.86 * b * far; C[o + j + 2] = b * far; }   // (each line fades toward its far end)
    }
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.setDrawRange(0, STREAKS * 6);
  }

  // The bolts: a white-hot core in a green glow, a pool of them, drawn in the world with the targets (targets.js: root).
  // (seen from behind a bolt is all but end-on: it is drawn fat enough to read as a streak leaving the wing)
  _bolts() {
    const coreGeo = new THREE.BoxGeometry(0.17, 0.17, 5.5), glowGeo = new THREE.BoxGeometry(0.52, 0.52, 6.6);
    const coreMat = paint(0xeaffe0, { shade: 0, glow: 2.2, fogMax: 0.4 });
    const glowMat = paint(0x35ff4a, { add: true, shade: 0, opacity: 0.6, glow: 1.2, fogMax: 0.4 });
    this.bolts = [];
    for (let i = 0; i < BOLTS; i++) {
      const g = new THREE.Group(); g.add(new THREE.Mesh(glowGeo, glowMat), new THREE.Mesh(coreGeo, coreMat)); g.visible = false; g.traverse((o) => { o.frustumCulled = false; });
      this.targets.root.add(g);
      this.bolts.push({ g, vel: new THREE.Vector3(), life: 0, from: new THREE.Vector3(), sparked: false, par: i & 1 });
    }
  }

  // one jet unit in world A, in metres: from the pace of its own route, and never so small that its near plane cuts the jet
  // HOW WIDE THE EXIT MUST BE FOR THIS JET, as a multiple of the size the world gave it (1: as it is). The jet is sized
  // to the world's pace (unitFor), the opening to the world's scenery: in a world flown at a hundred metres a second
  // the jet came out four times as wide as the opening, which could not then be entered at all, and a pilot who flew
  // past it was left behind it with nowhere to go. The opening's half-width is kept at GATE jet units or more (most
  // worlds have that already and are left alone). The engine eases the portal to it (frame(), portal.setGate).
  gate(A) { const r0 = (A.portal._r0 || A.portal.boundR || 10) * 0.72; return clamp(GATE * this.unitFor(A) / Math.max(0.05, r0), 1, 10); }
  unitFor(A) { return Math.max((A.path.length / Math.max(1, A.duration)) / 16, (A.cam && A.cam.near || 0.3) / 0.5, 0.01); }

  // true while mouse movement steers (the pointer is held by the picture, or the button is down on it)
  looking() { return this.on && (document.pointerLockElement === this.canvas || this.drag); }
  // true for a key press the pilot takes for itself while it is on
  owns(ev) { return this.on && KEYS.includes(ev.code); }
  key(ev) {
    if (this.stage || !this.owns(ev)) return false;   // (the title scene has its own keys: ui/starcat-ui.js)
    this.sound.wake();
    if (ev.code === 'KeyM' && !ev.repeat) this.say(this.sound.toggle() ? 'The jet\'s sound is on (M turns it off)' : 'The jet\'s sound is off (M turns it on again)', 2600);
    if (ev.code === 'KeyF' && !ev.repeat) this.rocketNow = true;   // the rockets, for a hand with no right button
    const free = !this.spin && !this.loop && this.time >= this.rollAt;   // one manoeuvre at a time, and a short wait after each
    if (ev.code === 'KeyE' && !ev.repeat && free) { this.spin = (this.turn < -0.15 ? -1 : 1) * TURN; this.sound.play('whoosh', -Math.sign(this.spin), false); }   // a barrel roll, into the turn
    // A DOUBLE TAP of a steering key: left or right is a barrel roll that way, back is a backflip, forward a U-turn. (A held key repeats
    // by itself: only a real second press counts.)
    if (!ev.repeat) {
      const c = ev.code, way = c === 'KeyA' || c === 'ArrowLeft' ? 1 : c === 'KeyD' || c === 'ArrowRight' ? -1 : c === 'KeyS' || c === 'ArrowDown' ? 2 : c === 'KeyW' || c === 'ArrowUp' ? 3 : 0;
      if (way) {
        const now = performance.now(), twice = this.tapWay === way && now - this.tapAt < TAP;
        this.tapWay = twice ? 0 : way; this.tapAt = now; if (!twice) this.tapPitch = this.pitch;
        if (twice && free) { if (way > 1) this._flipStart(way === 3); else { this.spin = way * TURN; this.sound.play('whoosh', -way, false); } }
      }
    }
    this.held.add(ev.code); ev.preventDefault(); return true;
  }
  // the circle is sized to the jet (in a world flown fast it would otherwise be a mile high) and flown in the same time at any pace
  _flipStart(half) {
    const u = this.unit;
    this.half = !!half; this.loopAll = this.loop = half ? Math.PI : TURN; this.loopT = half ? HALF_T : LOOP_T; this.flip = 0; this.orbit.set(0, 0, 0);
    this.undo = this.tapPitch - this.pitch; this.sy = 0;   // (the two taps also dived or climbed a little: the jet comes out as it was flying before them)
    this.loopR = half ? clamp(this.speed * HALF_T / Math.PI * 0.6, 3 * u, 5.5 * u) : clamp(this.speed * LOOP_T / TURN * 0.8, 3.4 * u, 6.5 * u);
    this.sound.play('whoosh', 0, true);
  }

  _low(lv) { this.low = lv | 0; document.body.classList.toggle('lowhp', this.low > 0); document.body.classList.toggle('lowhp2', this.low > 1); }   // 0 well, 1 under 30 health, 2 under 15

  // what the touch controls ask for (ui/touch.js)
  stick(x, y) { this.tx = clamp(x || 0, -1, 1); this.ty = clamp(y || 0, -1, 1); }
  press(code, down) { if (down && (!this.on || this.stage)) return; if (down) { this.sound.wake(); this.held.add(code); } else this.held.delete(code); }
  fire(down) { if (down && (!this.on || this.stage)) return; if (down) this.sound.wake(); this.trigger = !!down; }
  rocket() { if (this.on && !this.stage) this.rocketNow = true; }
  move(kind) {
    if (!this.on || this.stage || this.spin || this.loop || this.time < this.rollAt) return;
    if (kind === 'roll') { const way = this.tx < -0.25 ? 1 : this.tx > 0.25 ? -1 : this.turn < -0.15 ? -1 : 1; this.spin = way * TURN; this.sound.play('whoosh', -way, false); }   // (the way the stick leans, or into the turn)
    else { this.tapPitch = this.pitch; this._flipStart(kind === 'turn'); }
  }

  toggle() { if (this.stage) return this.on; if (this.on) this.leave(); else this.enter(); return this.on; }

  enter() {
    const e = this.e, A = e.cur;
    if (!A || e.opts.freeze) return;
    if (!(e.camera.position.lengthSq() < Infinity) || !(e.camQuat.lengthSq() > 0.5)) return;   // (before the first frame there is no lens to take over: a jet set down nowhere stays nowhere)
    this.takeAt = performance.now(); this.takeN = 0; this._f0 = 0;
    this.pos.copy(e.camera.position); this.quat.copy(e.camQuat); this.back = null;
    _f.copy(FWD).applyQuaternion(e.camQuat);
    this.yaw = Math.atan2(-_f.x, -_f.z); this.pitch = clamp(Math.asin(clamp(_f.y, -1, 1)), -PITCH, PITCH);
    // the jet comes in ahead of the lens, where the chase camera would have it, so taking the controls moves nothing
    this.unit = this.unitFor(A);
    _f.copy(FWD).applyQuaternion(_q.setFromEuler(_e.set(this.pitch, this.yaw, 0, 'YXZ')));
    this.ship.copy(this.pos).addScaledVector(_f, BACK * this.unit).addScaledVector(Y, -ABOVE * this.unit);
    this.speed = Math.max(e.speed || 0, A.path.length / Math.max(1, A.duration));
    this._fresh(A, true);
    if (document.activeElement && document.activeElement !== document.body && document.activeElement.blur) document.activeElement.blur();   // so that space fires and presses no button
    this.on = true; this._place(); this.onChange(true);
    // (how to fly is on the title page now. It used to come up here as a paragraph across the flight, which could be
    // neither read nor flown past. The two test flights, which have no title page, keep one short line each.)
    if (this.battle) this.say('The Battle for New York: bring down each wave\'s carrier. The gold arrow points to it', 6000);
    else if (this.free) this.say('Free flight: no enemies, no damage, no portal. T hands the flight back', 4000);
  }
  // everything of a flight that starts from nothing (sound: the jet's sound is woken, which needs a key press or a click)
  _fresh(A, sound) {
    this.bank = this.turn = this.roll = this.spin = this.sx = this.sy = this.mx = this.my = this.boost = 0;
    this.loop = this.flip = this.slow = this.tapWay = 0; this.half = false; this.orbit.set(0, 0, 0);
    this.fov = 1; this.brake = this.kick = this.streak = 0; this.wasBoost = this.wasBrake = false; if (sound) this.sound.start();
    this.shake = this.punch = this.recoil = 0; this.hitAt = -9; this.muzzle[0] = this.muzzle[1] = 0; this._low(0);
    this.skim = this.skimK = 0; for (const p of this.puffs) { p.life = 0; p.g.visible = false; }
    this.vapour = 0; this.trailNew = true; if (sound) setTimeout(() => { if (this.on) this.sound.play('spool'); }, 150);   // (the sound itself takes a moment to wake)
    this.track = A.dist; this.held.clear(); this.trigger = false; this.through = false; this.n = 0; this.rocketNow = false;
    for (const b of this.bolts) { b.life = 0; b.g.visible = false; }
  }

  // ---------- STAR CAT: the title scene and the take-off ----------
  // The title scene is set: the jet on the antechamber's floor six metres down the hall from the route's start, its
  // nose to the portal; Cat McSky off its left wing, turned to the lens; the lens low behind them both. Nothing
  // moves until stageGo. (The antechamber's floor is at height nought and its route runs straight down -z:
  // worlds/_antechamber.js.) False where there is no antechamber to set it in.
  stageBegin() {
    const e = this.e, A = e.cur;
    if (!A || !A.def.antechamber || this.on || e.opts.freeze) return false;
    const u = this.unit = this.unitFor(A), V = () => new THREE.Vector3();
    A.path.posAtDist(0, _v);
    const S = this.st = { name: 'title', t: 0, all: 0, floor: 0, cat: V(), from: V(), mount: V(), camT: V(), look: V(), qT: new THREE.Quaternion(), catYaw: 0, catY: 0, catK: 1, hidden: false, w: 0, run: 0, step: 0, tuck: 0 };
    this._fresh(A, false);
    this.ship.set(_v.x, S.floor + 0.25 * u, _v.z - 12 * u); this.yaw = this.pitch = this.speed = 0; this.back = null; this.track = A.dist; this.toExit = Infinity;
    S.cat.set(this.ship.x - 2.5 * u, S.floor, this.ship.z + 1.5 * u); S.from.copy(S.cat);
    S.mount.set(this.ship.x - 0.85 * u, S.floor, this.ship.z - 0.2 * u);
    S.camT.set(this.ship.x - 2.7 * u, S.floor + 1.55 * u, this.ship.z + 7.6 * u); S.look.set(this.ship.x + 2.6 * u, S.floor + 0.25 * u, this.ship.z - 3 * u);   // (both stand left of the middle: the page's panels are on the right)
    if (window.innerHeight > window.innerWidth * 1.05) { S.camT.set(this.ship.x - 1.3 * u, S.floor + 2.2 * u, this.ship.z + 14.5 * u); S.look.set(this.ship.x - 1.3 * u, S.floor - 1.3 * u, this.ship.z - 3 * u); }   // (a phone held upright: from further back, both in the narrow picture)
    this.pos.copy(S.camT); _m.lookAt(S.camT, S.look, Y); this.quat.setFromRotationMatrix(_m); S.qT.copy(this.quat);
    S.catYaw = S.home = Math.atan2(-(S.camT.x - S.cat.x), -(S.camT.z - S.cat.z)) * 0.72;   // (turned most of the way to the lens: a little of his side shows)
    this.fov = 0.86; this.stage = true; this.grounded = true; this.on = true;
    this.mark.visible = false; this.flame.visible = this.core.visible = false; this.cat.root.visible = true; this.mirror.visible = true;
    document.body.classList.add('sc-stage');
    this._stagePlace();
    return true;
  }
  // the visitor has asked to fly (a key press or a click, so the jet's sound may begin)
  stageGo() { const S = this.st; if (!S || S.name !== 'title') return false; S.name = 'run'; S.t = 0; this.sound.start(); return true; }
  // One frame of the scene. title: he waits, looks about, lifts a paw now and then. run: to the jet's side. jump:
  // up and into the cockpit. lift: the engine lights and the jet comes up off the floor. go: it gathers the
  // world's own pace toward the portal, the lens swings in behind it, and the flight is the visitor's.
  _stage(A, B, dt) {
    const S = this.st, u = this.unit, k01 = (x) => clamp(x, 0, 1), soft = (x) => x * x * (3 - 2 * x);
    this.time += dt; S.t += dt; S.all += dt;
    // (made ready meanwhile, as idle() does while a route flies itself: the game's shaders and the looks' indexes)
    if (this.warm === 0) this._warmStart(); else if (this.warm === 2) this._warmDraw();
    try { this.targets.ahead(A, B && B.scene ? B : null, 2); } catch (err) { /* then as they come */ }
    let w = 0, wave = 0, look = 0;
    S.run = S.tuck = 0; S.catY = 0; S.catK = 1;
    if (S.name === 'title') { const c = S.all % 8; wave = c > 5.2 && c < 7 ? soft(k01(Math.min(c - 5.2, 7 - c) / 0.35)) : 0; look = 0.25 * Math.sin(S.all * 0.45); }
    else if (S.name === 'run') {
      const k = k01(S.t / STAGE.run);
      S.cat.lerpVectors(S.from, S.mount, k); S.run = k01(S.t / 0.14); S.step = S.t * 17;
      const to = Math.atan2(-(S.mount.x - S.from.x), -(S.mount.z - S.from.z)); S.catYaw += (to - S.catYaw) * ease(dt, 16);
      if (k >= 1) { S.name = 'jump'; S.t = 0; this.sound.play('whoosh', 0, false); }
    } else if (S.name === 'jump') {
      const k = k01(S.t / STAGE.jump);
      _t1.copy(this.ship); _t1.y += 0.18 * u; _t1.z -= 0.35 * u;   // the cockpit
      S.cat.lerpVectors(S.mount, _t1, k); S.catY = 1.5 * u * k * (1 - k) * 4 * 0.5; S.tuck = soft(k); S.catK = 1 - 0.5 * k * k;
      S.catYaw += (0 - S.catYaw) * ease(dt, 9); w = 0.12 * soft(k);
      if (k >= 1) { S.hidden = true; S.name = 'lift'; S.t = 0; this.grounded = false; this.flame.visible = this.core.visible = true; this.kick = 0.45; this.sound.play('spool'); }
    } else if (S.name === 'lift') {
      const k = soft(k01(S.t / STAGE.lift));
      this.ship.y = S.floor + (0.25 + 1.3 * k) * u; this.pitch = 0.1 * k; w = 0.12 + 0.5 * k;
      if (S.t >= STAGE.lift) { S.name = 'go'; S.t = 0; this.kick = 1; this.sound.play('kick'); }
    } else {
      const k = k01(S.t / STAGE.go), cruise = A.path.length / Math.max(1, A.duration);
      this.speed = cruise * 1.5 * soft(k); this.pitch += (0.13 - this.pitch) * ease(dt, 4); this.boost = 0.6 * (1 - k);
      _f.copy(FWD).applyQuaternion(_q.setFromEuler(_e.set(this.pitch, this.yaw, 0, 'YXZ'))); this.ship.addScaledVector(_f, this.speed * dt);
      w = 0.62 + 0.38 * soft(k01(k / 0.75));
      if (k >= 1) { this._stageEnd(A); return false; }
    }
    S.wave = wave; S.turn = look; S.w = w;   // (turn: his head, turned; S.look is where the title's lens looks)
    this.kick *= Math.exp(-dt * 4.5);
    const cruise = A.path.length / Math.max(1, A.duration);
    this.sound.set(Math.max(0.2, this.speed / Math.max(1e-6, cruise * 1.5)), this.boost, 0, 0);
    // the lens: from where it stands for the title to where the chase camera would have it, by w
    _f.copy(FWD).applyQuaternion(_q.setFromEuler(_e.set(this.pitch, this.yaw, 0, 'YXZ')));
    _c.copy(this.ship).addScaledVector(_f, -BACK * u).addScaledVector(Y, ABOVE * u);
    _m.lookAt(_c, _t2.copy(this.ship).addScaledVector(_f, 16 * u), Y); _qr.setFromRotationMatrix(_m);
    _t1.copy(S.camT); _t1.x += 0.07 * u * Math.sin(S.all * 0.5); _t1.y += 0.05 * u * Math.sin(S.all * 0.37);   // (it is held, not bolted down)
    this.pos.copy(_t1).lerp(_c, w); this.quat.copy(S.qT).slerp(_qr, w);
    { const sh = 0.16 * this.kick * u; if (sh > 1e-6) { this.pos.x += (Math.random() - 0.5) * sh; this.pos.y += (Math.random() - 0.5) * sh; } }
    this.fov = 0.86 + 0.14 * w;
    this._stagePlace();
    return false;
  }
  // puts the jet, Cat McSky and the floor's picture of them where the scene has them
  _stagePlace() {
    const S = this.st, u = this.unit, c = this.cat, d = this.cat2;
    this._place();
    const o = { run: S.run, step: S.step, tuck: S.tuck, wave: S.wave || 0, look: S.turn || 0 };
    c.root.visible = d.root.visible = !S.hidden;
    c.root.position.copy(S.cat); c.root.position.y += S.catY; c.root.rotation.set(0, S.catYaw, 0); c.root.scale.setScalar(CAT * u * S.catK);
    pose(c, S.all, o); pose(d, S.all, o);
    d.root.position.copy(c.root.position); d.root.rotation.copy(c.root.rotation); d.root.scale.copy(c.root.scale);
    this.mirror.position.y = 2 * S.floor; this.jet2.position.copy(this.jet.position); this.jet2.quaternion.copy(this.jet.quaternion); this.jet2.scale.copy(this.jet.scale);
  }
  // the flight is the visitor's: from here it is the game as it has always begun, a jet at the world's pace before the first portal
  _stageEnd(A) {
    const v = this.speed, p = this.pitch;
    this.st = null; this.stage = false; this.grounded = false;
    this.mirror.visible = false; this.cat.root.visible = false; this.mark.visible = true;
    document.body.classList.remove('sc-stage');
    this._fresh(A, true);
    this.speed = v; this.pitch = p; this.yaw = 0; this.fov = 1; this.takeAt = performance.now(); this.takeN = 0; this._f0 = 0;
    this._place(); this.onChange(true);
  }

  leave(quiet) {
    const e = this.e, A = e.cur;
    if (this.stage) return;
    this.on = false; this.held.clear(); this.drag = false; this.trigger = false; this.tx = this.ty = 0;
    this.fov = 1; this.sound.stop(); this._low(0);
    this.targets.detach();   // the targets, the enemies and the bolts leave the world's scene with the jet
    if (document.pointerLockElement === this.canvas) { try { document.exitPointerLock(); } catch (err) { /* released already */ } }
    // back to the route from where the camera is, as a glide: the route's camera starts from this gap and closes it
    if (A) { A.path.posAtDist(A.dist, _v); this.back = new THREE.Vector3().subVectors(this.pos, _v); }
    this.onChange(false);
    if (!quiet) this.say('Back on the route: it flies itself again', 3200);
  }

  // One frame of the viewer's flight in world A (B: the world behind its portal, if it is ready). dt in seconds.
  // Returns true when the camera has followed the jet through the opening: the engine then swaps the worlds and calls crossed().
  fly(A, B, dt) {
    if (!(dt > 0)) { this._place(); return false; }   // a still (a saved picture): nothing moves
    if (this.stage) return this._stage(A, B, dt);    // STAR CAT's title scene and take-off
    if (this.takeAt) this._f0 = performance.now();
    if (B && B.scene && !this.free) this.targets.sight.ahead(B.scene);   // (the next world's shapes are indexed before the jet is in it: sight.js)
    const h = this.held, path = A.path, L = path.length, cruise = L / Math.max(1, A.duration);
    this.time += dt;
    this.unit += (this.unitFor(A) - this.unit) * ease(dt, 1.4);   // through a portal the jet grows or shrinks to the new world's size
    const u = this.unit;

    // steering: the keys (eased, so a tap is a nudge) and the mouse (as it comes)
    const kx = (h.has('KeyA') || h.has('ArrowLeft') ? 1 : 0) - (h.has('KeyD') || h.has('ArrowRight') ? 1 : 0) - this.tx * 1.3;   // (the keys, and a phone's stick)
    const ky = this.loop ? 0 : (h.has('KeyW') || h.has('ArrowUp') ? 1 : 0) - (h.has('KeyS') || h.has('ArrowDown') ? 1 : 0) - this.ty * 1.25;   // (in a backflip the keys do not climb or dive: the second tap is still down)
    this.sx += (kx - this.sx) * ease(dt, 7); this.sy += (ky - this.sy) * ease(dt, 7);
    const dYaw = this.sx * 1.45 * dt + this.mx, dPitch = this.sy * 1.1 * dt + this.my; this.mx = this.my = 0;
    this.yaw += dYaw; this.pitch = clamp(this.pitch + dPitch, -PITCH, PITCH);
    this.turn += (clamp(dYaw / dt, -4, 4) - this.turn) * ease(dt, 6);
    this.bank += (clamp(this.turn * 0.6, -1.05, 1.05) - this.bank) * ease(dt, 5);   // the jet leans into its turn
    if (this.spin) { const step = Math.sign(this.spin) * Math.min(Math.abs(this.spin), dt * Math.PI * 2 / 0.55); this.roll += step; this.spin -= step; if (Math.abs(this.spin) < 1e-4) { this.spin = 0; this.roll = 0; this.rollAt = this.time + 0.45; } }   // a short wait before the next roll: rolling without end would stop every shot
    if (this.loop) {
      const step = Math.min(this.loop, dt * this.loopAll / this.loopT); this.flip += step; this.loop -= step;
      this.pitch = clamp(this.pitch + this.undo * step / this.loopAll, -PITCH, PITCH);
      if (this.loop < 1e-4) {
        // (a U-turn ends on its back, heading the other way: said as a heading, that is the turn made and half a roll still to do)
        if (this.half) { this.yaw += Math.PI; this.pitch = -this.pitch; this.roll = Math.PI; this.spin = Math.PI; this.half = false; }
        this.loop = this.flip = 0; this.orbit.set(0, 0, 0); this.rollAt = this.time + 0.45; this.slow = 0.6;
      }
    }
    _qh.setFromEuler(_e.set(this.pitch, this.yaw, 0, 'YXZ'));
    _f.copy(FWD).applyQuaternion(_qh);
    // the backflip and the U-turn: _fb is where the jet was going, _f where its nose points on the circle, _up the circle's own up
    const looping = this.loop > 0;
    if (looping) { _fb.copy(_f); _up.copy(Y).applyQuaternion(_qh); _f.copy(FWD).applyQuaternion(_q.setFromEuler(_e.set(this.pitch + this.flip, this.yaw, 0, 'YXZ'))); }

    // the jet always flies: Shift boosts it, Q holds it back, the wheel sets its own pace. In each world's own cruise.
    const boosting = h.has('ShiftLeft') || h.has('ShiftRight'), braking = h.has('KeyQ') && !boosting;
    if (boosting && !this.wasBoost) { this.kick = 1; this.speed += cruise * 0.45 * this.gear; this.sound.play('kick'); }   // the afterburner lights: a shove, not a slide
    if (braking && !this.wasBrake) this.sound.play('brake');
    this.wasBoost = boosting; this.wasBrake = braking;
    this.boost += ((boosting ? 1 : 0) - this.boost) * ease(dt, 4);
    this.brake += ((braking ? 1 : 0) - this.brake) * ease(dt, 7);
    this.kick *= Math.exp(-dt * 4.5);
    this.speed += (cruise * 1.5 * this.gear * (boosting ? 2.4 : braking ? 0.28 : 1) - this.speed) * ease(dt, braking ? 4.4 : boosting ? 3.2 : 2.6);   // (the brake bites harder than the thrust builds)
    const push = this.speed / Math.max(1e-6, cruise * 1.5);
    this.fov += (1 + 0.14 * this.boost + 0.04 * clamp(push - 1, 0, 2) - 0.07 * this.brake + 0.05 * this.kick + this.punch - this.fov) * ease(dt, 6);
    this.punch *= Math.exp(-dt * 6); this.shake *= Math.exp(-dt * 7); this.recoil *= Math.exp(-dt * 16);
    this.muzzle[0] -= dt; this.muzzle[1] -= dt;
    this.sound.set(push, this.boost, this.brake, Math.max(clamp(Math.abs(this.turn) / 2.6, 0, 1), 0.7 * Math.min(1, this.skim)));   // (the air is heard in a hard turn, and low over a surface)
    this._streaks(dt, push);
    this.vapour += (Math.max(clamp((Math.abs(this.turn) - 1.0) / 1.5, 0, 1), this.spin || this.loop ? 0.9 : 0, 0.5 * this.boost) - this.vapour) * ease(dt, this.spin || this.loop ? 12 : 4);

    // where the jet stands to the exit, before and after this step, in the opening's own space (z: metres before its plane)
    const R = (A.portal.boundR || 10) * 0.72, ex = A.exitInv; let held = false;
    const z0 = _l.copy(this.ship).applyMatrix4(ex).z;
    if (looping) { const vl = this.loopAll * this.loopR / this.loopT; _w.copy(_f).multiplyScalar(vl * dt); this.orbit.add(_w); this.ship.add(_w); if (!this.half) this.ship.addScaledVector(_fb, 0.4 * vl * dt); }   // round the circle (and, in a backflip, a little on)
    else this.ship.addScaledVector(_f, this.speed * dt);
    _l.copy(this.ship).applyMatrix4(ex);
    let z1 = _l.z; const off = Math.hypot(_l.x, _l.y);
    if (off < R && z0 > CROSS && z1 <= CROSS) {
      if (B) this.through = true;
      // no world behind the opening yet: the jet is held just short of it until there is one (and the pilot is told why,
      // once for each world: a jet that stops dead at a blank portal looks like a crash)
      else if (!this.free) {   // (in free flight there is no world to wait for: the jet flies on past the place)
        _l.z = z1 = CROSS + 0.15; this.ship.copy(_l).applyMatrix4(A.exit); held = true;
        if (this.toldWait !== A) { this.toldWait = A; this.say('The next world is still being built. The portal opens as soon as it is ready: hold on, or circle round', 6000); }
      }
    } else if (this.through && z1 > CROSS + 1) this.through = false;   // it turned round and came back out
    this.toExit = Math.hypot(off, z1);
    this.waiting = held;   // held at the portal for want of a world behind it (crash.js counts the seconds)
    // FLOWN PAST THE PORTAL: the opening is entered from its front only, and behind it most worlds have nothing. The
    // pilot is told once for each pass, and the trail's arrow leads back round (the route ends at the opening).
    // (behind the opening's plane AND having flown to the route's end in this world: a route may start, or pass, behind
    // its own exit. Once at the end is enough: a pilot circling there is nearest now one stretch of the route, now another)
    if (this.track > L - 30 * u) this.endOf = A;
    const behind = z1 < -3 * u && off < 120 * u && this.endOf === A;
    if (!this.through && behind && !this.free) { if (!this.pastTold) { this.pastTold = true; this.say('You flew past the portal. Turn round and fly into it from the front: follow the arrow', 5000); } }
    else if (z1 > 2 * u) this.pastTold = false;
    // where the jet stands to the exit, for a report (crash.js): about the exit, or behind it, with the next world ready
    this.exitNow = { off: Math.round(off * 10) / 10, z: Math.round(z1 * 10) / 10, r: Math.round(R * 10) / 10 };
    this.atExit = !!B && !this.through && this.endOf === A && this.toExit < 250 * u;   // (a pilot who cannot get in flies wide circles about it)

    // the chase camera: behind and above the jet, a little late in following it, looking past it at where it is going
    const zc0 = _l.copy(this.pos).applyMatrix4(ex).z;
    if (looping && this.half) {
      // (in a U-turn: round the side of the turn, level with the jet, from behind where it began to behind where it ends, looking across the turn)
      const r = this.loopR, a = this.flip, D = BACK * u + 1.5 * r * Math.sin(a);
      _hb.set(_fb.x, 0, _fb.z).normalize(); _sd.crossVectors(_hb, Y);
      _hb.multiplyScalar(-Math.cos(a)).addScaledVector(_sd, Math.sin(a));   // which way the camera stands from the turn
      _l.copy(this.ship).sub(this.orbit); _l.y += this.orbit.y;
      _c.copy(_l).addScaledVector(_hb, D).addScaledVector(Y, ABOVE * u);
      this.pos.lerp(_c, ease(dt, 9));
      _m.lookAt(this.pos, _c.copy(_l).addScaledVector(_hb, -16 * u), Y);
    } else if (looping) {
      // (in a backflip: with the point the circle started from, further back and higher, looking the way the jet was going)
      const r = this.loopR;
      _c.copy(this.ship).sub(this.orbit).addScaledVector(_fb, -(BACK * u + 1.5 * r)).addScaledVector(Y, ABOVE * u).addScaledVector(_up, 0.7 * r);
      this.pos.lerp(_c, ease(dt, 5));
      _m.lookAt(this.pos, _c.copy(this.ship).sub(this.orbit).addScaledVector(_fb, 16 * u).addScaledVector(_up, 0.7 * r), Y);
    } else {
      this.slow = Math.max(0, this.slow - dt);   // (and it closes up again gently when the jet comes out)
      _c.copy(this.ship).addScaledVector(_f, -BACK * u * (1 + 0.22 * this.boost - 0.13 * this.brake)).addScaledVector(Y, ABOVE * u);
      this.pos.lerp(_c, ease(dt, 10 - 6 * this.slow / 0.6));
      _m.lookAt(this.pos, _c.copy(this.ship).addScaledVector(_f, 16 * u), Y);
    }
    _q.setFromRotationMatrix(_m);
    if (!looping) _q.multiply(_qr.setFromAxisAngle(ZB, this.bank * 0.2));   // (the lens leans into the turn with the jet: the horizon tips)
    this.quat.slerp(_q, ease(dt, 12));
    // (not in a U-turn: its camera swings out ahead of the jet, and at a portal's mouth that is through the opening. The
    // jet is turning away from the portal: it is not carried into the next world facing the way it came)
    if (this.through && B && !(looping && this.half) && zc0 > CROSS - 0.01 && _l.copy(this.pos).applyMatrix4(ex).z <= CROSS) { this.M.multiplyMatrices(B.entry, ex); this._place(); return true; }

    this._trails(); this._spray(dt, A, push);
    // what shakes the lens: the afterburner (a knock when it lights, a tremor while it burns), a burst near by, a hit, the guns
    { const sh = (0.028 * this.boost + 0.2 * this.kick + 0.42 * this.shake + 0.03 * this.recoil) * u; if (sh > 1e-6) { this.pos.x += (Math.random() - 0.5) * sh; this.pos.y += (Math.random() - 0.5) * sh; this.pos.z += (Math.random() - 0.5) * sh; } }

    // THE GAME (targets.js) NEVER STOPS THE FLIGHT. An error in it is reported (crash.js) and the flight goes on; the
    // same world erring three frames running loses its targets and enemies for the rest of that world, and the next
    // world starts clean. Without this, one bad frame in the game would stand the whole picture still for good.
    // FREE FLIGHT: no game at all. The lasers still fire (their bolts live in the game's group, so it is put in the
    // world and given the world's light), and that is the whole of it.
    if (this.free && !this.battle) {
      this.rocketNow = false;
      try { this.targets.attach(A); this.targets.ahead(A, null, 1.5); this.targets._look(A, this.e.camera.quaternion, this.e.postNow); this._fire(dt, _f); }
      catch (err) { if (this.e.crash) this.e.crash.report('an error in the jet\'s lasers in free flight (the flight goes on)', err); }
    } else if (this.gameOff !== A) {
      try {
        if (this.rocketNow) { this.rocketNow = false; this.targets.launch(this.ship, _f, u, this.speed); }
        this.targets.update(A, dt, this.ship, looping ? _fb : _f, this.track, u, this.speed, !!this.spin, this.e.camera, this.e.postNow, this.unitFor(A));   // (to the game a jet in a backflip is still going where it was going)
        // a shot that lands knocks the camera about for a moment
        if (this.targets.jolt > 0.02) { const j = this.targets.jolt * 0.4 * u; this.pos.x += (Math.random() - 0.5) * j; this.pos.y += (Math.random() - 0.5) * j; this.pos.z += (Math.random() - 0.5) * j; }
        this._fire(dt, _f);
        this.gameErrs = 0;
      } catch (err) {
        if (this.e.crash) this.e.crash.report('an error in the jet\'s game (the flight goes on)', err); else console.error('game', err);
        if (++this.gameErrs >= 3) {
          this.gameOff = A; this.gameErrs = 0;
          try { this.targets._drop(); } catch (e2) { /* as it stands */ }
          this.say('Something broke in this world\'s targets and enemies: they are off until the next world. A report was saved', 7000);
        }
      }
    }

    this.targets.touchFrame(A);
    // low on health: a warning, and the edge of the screen beats red (ui.css: body.lowhp)
    { const hp = this.targets.shield, low = (!this.free || this.battle) && this.gameOff !== A && hp > 0 && hp <= 30;
      const lv = low ? (hp <= 15 ? 2 : 1) : 0; if (lv !== this.low) this._low(lv);
      if (low && this.time >= this.alarmAt) { this.alarmAt = this.time + (hp <= 15 ? 0.7 : 1.4); this.sound.play('alarm', hp <= 15); } }

    // the route's distance nearest the camera: a search about the last answer, and now and then one along the whole
    // route (a viewer who cuts a corner is nearer a later stretch than the one they left)
    const p = this.pos, end = L - 0.5;
    let best = clamp(this.track, 0, end), bd = path.posAtDist(best, _v).distanceToSquared(p);
    const near = (span) => { for (let w = span; w > 0.05; w /= 4) { const c = best; for (let i = -4; i <= 4; i++) { if (!i) continue; const d = clamp(c + i * w / 4, 0, end), q = path.posAtDist(d, _v).distanceToSquared(p); if (q < bd) { bd = q; best = d; } } } };
    near(Math.max(L * 0.04, 6));
    if (++this.n % 30 === 0) {
      let found = false;
      for (let i = 0; i <= 48; i++) { const d = end * i / 48, q = path.posAtDist(d, _v).distanceToSquared(p); if (q < bd * 0.36) { bd = q; best = d; found = true; } }
      if (found) near(end / 48);
    }
    this.track = best;
    // (eased, so that things a world moves by its place on the route do not hop when the nearest point does)
    A.dist += (best - A.dist) * ease(dt, 7);
    A.dist = clamp(A.dist, 0, B ? end : L - 1);
    this._place();
    return false;
  }

  // the lasers: while the trigger is held, a bolt from each cannon in turn, aimed at the mark
  _fire(dt, fwd) {
    const u = this.unit;
    this.cool -= dt;
    if ((this.trigger || this.held.has('Space') || (this.autoFire && this.targets.locked && !this.flip)) && this.cool <= 0) {
      this.cool = FIRE_EVERY;
      const b = this.bolts.find((x) => x.life <= 0);
      if (b) {
        this.side = -this.side;
        _q.setFromEuler(_e.set(this.pitch + this.flip, this.yaw, this.bank + this.roll, 'YXZ'));
        b.g.position.set(MUZZLE[0] * this.side, MUZZLE[1], MUZZLE[2]).multiplyScalar(u).applyQuaternion(_q).add(this.ship);
        // at the mark, or at the target under the nose if there is one (targets.js: locked). In a backflip the guns
        // fire wherever the nose points, straight out: over the top, that is behind
        const lock = this.flip ? null : this.targets.locked;
        if (lock) _w.copy(lock.pos); else _w.copy(this.ship).addScaledVector(fwd, AIM * u);
        _w.sub(b.g.position).normalize();
        b.vel.copy(_w).multiplyScalar(BOLT_SPEED * u + this.speed);
        b.g.quaternion.setFromUnitVectors(FWD, _w); b.g.scale.setScalar(u); b.life = BOLT_LIFE; b.g.visible = true;
        b.from.copy(b.g.position); b.sparked = false;
        this.sound.play('shot', this.side); this.muzzle[this.side > 0 ? 0 : 1] = 0.055; this.recoil = Math.max(this.recoil, 0.6);
      }
    }
    for (const b of this.bolts) {
      if (b.life <= 0) continue;
      b.life -= dt; _v.copy(b.g.position); b.g.position.addScaledVector(b.vel, dt);
      if (this.targets.strike(_v, b.g.position, this.ship, u)) { b.life = 0; this.hitAt = this.time; }
      else if (this.targets.roof && b.g.position.y < this.targets.roof(b.g.position.x, b.g.position.z)) b.life = 0;   // a building in the way (a world that knows its roofs: arena.js)
      if (b.life > 0 && !b.sparked && ((this.n + b.par) & 1) === 0 && this.e.cur) {
        const k = this.targets.touch(this.e.cur, b.from, b.g.position);
        if (k < 1) { b.sparked = true; _w.copy(b.from).lerp(b.g.position, k); this.targets._burst(_w, u * 0.3, 0xb8ffb0); this._spark(_w); } else b.from.copy(b.g.position);
      }
      if (b.life <= 0) b.g.visible = false; else if (b.life < 0.25) b.g.scale.set(u * b.life * 4, u * b.life * 4, u);   // it thins away at the end of its reach
    }
  }
  // one short tone sliding from f0 to f1 (the game's: targets.js calls for them), by the jet's own sound
  _tone(type, f0, f1, secs, vol) { this.sound.tone(type, f0, f1, secs, vol); }

  // puts the jet, its glow and the aiming mark where the flight has them
  _place() {
    const u = this.unit, jet = this.jet;
    jet.position.copy(this.ship); jet.scale.setScalar(u);
    for (let i = 0; i < 2; i++) { const f = this.flash[i], on = this.muzzle[i] > 0; f.visible = on; if (on) { const k = 0.7 + 0.6 * Math.random(); f.scale.set(k, k, 0.6 + 0.8 * Math.random()); f.rotation.z = Math.random() * 6.28; } }
    jet.visible = !(this.targets && this.targets.safe > 0 && Math.floor(this.time * 14) % 2);   // it flickers while no shot can land on it
    jet.quaternion.setFromEuler(_e.set(this.pitch + this.flip + this.sy * 0.12, this.yaw + this.sx * 0.1, this.bank + this.roll, 'YXZ'));
    const cruise = this.e.cur ? this.e.cur.path.length / Math.max(1, this.e.cur.duration) : 1, push = clamp(this.speed / Math.max(1e-6, cruise * 1.5), 0.2, 3);
    const bo = this.boost, br = this.brake, flick = 0.92 + 0.08 * Math.sin(this.time * 47) + 0.1 * bo * Math.sin(this.time * 113);
    const len = (0.55 + 0.75 * push) * (1 + 0.7 * bo) * (1 - 0.72 * br) * flick, wide = 1 + 0.55 * bo + 0.5 * this.kick;
    this.flame.scale.set(wide, wide, len); this.core.scale.set(wide, wide, len * 0.6);
    this.flame.material.color.copy(COOL).lerp(HOT, bo);
    this.flaps[0].rotation.x = this.flaps[1].rotation.x = -0.95 * br;   // the brake's panels stand up into the stream
    _f.copy(FWD).applyQuaternion(_qh.setFromEuler(_e.set(this.pitch + this.flip, this.yaw, 0, 'YXZ')));
    // the aiming mark: ahead of the nose, or on the target the lasers have bent to, where it turns gold
    const lock = this.targets && !this.flip ? this.targets.locked : null;
    if (lock) this.mark.position.copy(lock.pos); else this.mark.position.copy(this.ship).addScaledVector(_f, AIM * u);
    const landed = clamp(1 - (this.time - this.hitAt) / 0.13, 0, 1);   // a bolt has just landed: the mark jumps and goes white
    this.mark.quaternion.copy(this.quat); this.mark.scale.setScalar((lock ? Math.max(u * 1.5, lock.k.r * u * 1.9) : u * 1.5) * (1 + 0.4 * landed));
    this.mark.material.color.setHex(landed > 0 ? 0xffffff : lock ? 0xffd34a : 0x7dff8a);
    if (this.recoil > 0.01) jet.position.addScaledVector(_f, -0.07 * u * this.recoil);   // (the guns knock the jet back a hair)
    if (!this.grounded) jet.position.y += u * (0.05 * Math.sin(this.time * 1.7) + 0.02 * Math.sin(this.time * 4.3));   // (and it rides the air: never dead still under the lens)
  }

  // The worlds have been swapped: the camera, the jet, its heading and its bolts are carried through the portal.
  crossed() {
    this.M.decompose(_v, _q, _s);
    this.pos.applyMatrix4(this.M); this.ship.applyMatrix4(this.M); this.quat.premultiply(_q);
    this.orbit.applyQuaternion(_q).multiplyScalar(_s.x);   // (a backflip begun before the portal is finished behind it)
    for (const h of this.tips) for (let i = 0; i < TRAIL * 3; i += 3) { _v.set(h[i], h[i + 1], h[i + 2]).applyMatrix4(this.M); h[i] = _v.x; h[i + 1] = _v.y; h[i + 2] = _v.z; }
    this.sound.play('portal'); this.kick = Math.max(this.kick, 0.6); this.fov += 0.1;   // a portal is felt: a boom, a jolt, the lens thrown wide for a moment
    _f.copy(FWD).applyQuaternion(_qh.setFromEuler(_e.set(this.pitch, this.yaw, 0, 'YXZ'))).applyQuaternion(_q);
    this.yaw = Math.atan2(-_f.x, -_f.z); this.pitch = clamp(Math.asin(clamp(_f.y, -1, 1)), -PITCH, PITCH);
    for (const b of this.bolts) if (b.life > 0) { b.g.position.applyMatrix4(this.M); b.from.applyMatrix4(this.M); b.vel.applyQuaternion(_q); b.g.quaternion.premultiply(_q); }
    for (const p of this.puffs) { p.life = 0; p.g.visible = false; } this.skim = this.skimK = 0; this.targets.touchAvg = 0;
    const B = this.e.cur;
    if (B) { this.track = 0; B.dist = 0; }
    this.targets.cleared();   // the tally of the world just left; the next frame lays out the new one's course
    this.through = false; this.n = 0; this._place();
  }

  // Called by the engine once the world is on the screen: the jet and its aiming mark go over it.
  draw(renderer, camera) {
    if (!this.on) return;
    const auto = renderer.autoClear;
    renderer.autoClear = false; renderer.setRenderTarget(null); renderer.clearDepth();
    this.air.matrix.copy(camera.matrixWorld).scale(_s.setScalar(this.unit)); this.air.matrixWorldNeedsUpdate = true;   // (the streaks ride on the lens)
    try { renderer.render(this.scene, camera); } finally { renderer.autoClear = auto; }
    if (!this.stage) this.targets.overlay(camera, this.canvas);
    if (this.takeAt) {   // how long taking the jet took: its first frame, and the worst frame of the three seconds after
      const now = performance.now(), ms = Math.round(now - (this._f0 || now)), T = this.targets;
      if (!this.takeN++) this.taken = { firstFrame: ms, sinceKey: Math.round(now - this.takeAt), worst: ms, world: (this.e.cur && this.e.cur.def.id) || '', shadersReady: this.warm >= 3, indexReady: T.sight.ready };
      else if (ms > this.taken.worst) this.taken.worst = ms;
      if (now - this.takeAt > 3000) { this.taken.frames = this.takeN; this.taken.looksOff = !!T.blind; if (this.e.crash) this.e.crash.note('JET', 'taken: ' + JSON.stringify(this.taken)); this.takeAt = 0; }
    }
  }

  // BEFORE THE JET IS TAKEN. The engine calls this each frame the route flies itself. Pressing T used to stand the
  // picture still: in that one frame the jet's and the game's shader programs were built and first used (seven of
  // them), and the game looked at the world for its first enemies with eight to ten slow lines (sight.js). Both are
  // now done ahead, a little a frame, where nobody sees: the programs are built in the background (_warmStart) and
  // each material gets its first use on a buffer of 16 pixels and one pixel of the screen (_warmDraw); the indexes
  // the looks go by are built for this world and the one behind the portal (targets.js, ahead).
  idle(A, B) {
    if (!A || this.e.opts.freeze) return;
    if (this.warm === 0) this._warmStart(); else if (this.warm === 2) this._warmDraw();
    try { this.targets.ahead(A, B && B.scene ? B : null, 2); } catch (err) { /* the looks are then made as they come */ }
  }
  // Every material the game draws inside a world is one small shader (targets.js, paint), drawn into the world's own
  // kind of buffer; the jet and its mark are drawn straight to the screen. A program is made for the kind of buffer
  // it draws into, so each is asked for with its buffer set. (The game's materials keep the program they first drew
  // with whatever world they are in later, so once is enough for the whole visit.)
  _warmStart() {
    const e = this.e, r = e.renderer, was = r.getRenderTarget();
    this.warm = 1;
    try {
      const scene = this.warmScene = new THREE.Scene(), tri = this.warmTri = new THREE.BufferGeometry();
      tri.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -2, 0.1, 0, -2, 0, 0.1, -2], 3));
      for (const m of PAINTS) { const o = new THREE.Mesh(tri, m); o.frustumCulled = false; scene.add(o); }
      const cam = this.warmCam = new THREE.PerspectiveCamera(60, 1, 0.1, 10);
      r.setRenderTarget(e._warmRT); const a = r.compileAsync(scene, cam);
      r.setRenderTarget(null); const b = r.compileAsync(this.scene, e.camera);
      const done = () => { if (this.warm === 1) this.warm = 2; };
      Promise.all([a, b]).then(done, done);
    } catch (err) { this.warm = 9; }
    finally { r.setRenderTarget(was); }
  }
  _warmDraw() {
    const e = this.e, r = e.renderer, was = r.getRenderTarget(), auto = r.autoClear, test = r.getScissorTest(), box = r.getScissor(new THREE.Vector4());
    this.warm = 3;
    try {
      r.setRenderTarget(e._warmRT); r.render(this.warmScene, this.warmCam);
      // (the jet: one pixel in the corner of the screen, which the frame about to be drawn covers)
      r.setRenderTarget(null); r.autoClear = false; r.setScissor(0, 0, 1, 1); r.setScissorTest(true);
      r.render(this.scene, e.camera);
    } catch (err) { this.warm = 9; }
    finally { r.setScissor(box); r.setScissorTest(test); r.autoClear = auto; r.setRenderTarget(was); }
    if (this.warmTri) this.warmTri.dispose();
    this.warmScene = this.warmTri = this.warmCam = null;
  }

  // Hand-back: what is left of the gap between where the camera was and the route, added to the route's camera and let go of.
  ease(camPos, dt) {
    if (!this.back) return;
    camPos.add(this.back);
    this.back.multiplyScalar(Math.exp(-dt * 2.2));
    if (this.back.lengthSq() < 1e-4) this.back = null;
  }
}
