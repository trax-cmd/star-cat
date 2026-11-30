// STAR CAT (a local addition): the game's own name and its pilot, Cat McSky, an orange cat in a bomber jacket.
//
// The cat is this copy's own design, made the way the jet is (pilot.js, jetGeometry): flat-shaded boxes with a colour
// each, no model file and no texture. He stands a little over two units tall in his own measure (feet at 0, facing
// down -z like the jet) and is scaled to the jet by whoever places him. His parts hang from pivots (neck, shoulders,
// hips, the root of the tail) so that he can stand, look about, run and jump: pose() below.
//
// The names live here and nowhere else. To rename the game or the pilot, change GAME.
import * as THREE from 'three';

export const GAME = { title: 'Star Cat', pilot: 'Cat McSky', tag: 'Cat McSky flies the portals' };

const FUR = 0xf08a24, STRIPE = 0xc45f14, CREAM = 0xf7e8c6, PINK = 0xe8707f, JACKET = 0x7a4a26, TRIM = 0x4a2c16, WOOL = 0xf2e4c2,
  BOOT = 0x3a2a1c, EYE = 0x86dc5c, DARK = 0x191613, STRAP = 0x2a2420, LENS = 0xffc24a, PATCH = 0xffd34a, ZIP = 0xd8c9a0;

// a shape built up from boxes and triangles, each with its colour
function shape() {
  const pos = [], col = [], c = new THREE.Color();
  const tri = (a, b, d, hex) => { c.setHex(hex); for (const p of [a, b, d]) { pos.push(p[0], p[1], p[2]); col.push(c.r, c.g, c.b); } };
  const quad = (a, b, d, e, hex) => { tri(a, b, d, hex); tri(a, d, e, hex); };
  const box = (x, y, z, w, h, d, hex) => {
    const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2, z0 = z - d / 2, z1 = z + d / 2;
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], hex); quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], hex);
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], hex); quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], hex);
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], hex); quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], hex);
  };
  // a four-sided point standing on a rectangle (an ear), its front face in a second colour
  const peak = (x, y, z, w, d, h, hex, front) => {
    const a = [x - w / 2, y, z - d / 2], b = [x + w / 2, y, z - d / 2], e = [x + w / 2, y, z + d / 2], f = [x - w / 2, y, z + d / 2], top = [x, y + h, z];
    tri(a, b, top, front == null ? hex : front); tri(b, e, top, hex); tri(e, f, top, hex); tri(f, a, top, hex);
  };
  const mesh = (material) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, material); m.frustumCulled = false; return m;
  };
  return { tri, quad, box, peak, mesh };
}

// Cat McSky. material: the jet's own (vertex colours, flat shading), so he costs no new shader.
export function makeCat(material) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const pivot = (x, y, z, parent) => { const g = new THREE.Group(); g.position.set(x, y, z); (parent || body).add(g); return g; };

  // the jacket: a brown bomber with a wool collar, a dark waistband and cuffs, a zip, and the cream of his chest in its neck
  let s = shape();
  s.box(0, 1.02, 0, 0.62, 0.62, 0.4, JACKET); s.box(0, 0.7, 0, 0.64, 0.1, 0.42, TRIM);
  s.box(0, 1.36, 0.02, 0.56, 0.13, 0.46, WOOL); s.box(0, 1.24, -0.2, 0.2, 0.2, 0.03, CREAM); s.box(0, 0.94, -0.205, 0.03, 0.44, 0.02, ZIP);
  s.box(0.17, 0.92, -0.205, 0.16, 0.03, 0.02, TRIM); s.box(-0.17, 0.92, -0.205, 0.16, 0.03, 0.02, TRIM);   // pocket flaps
  s.box(0, 0.6, 0, 0.5, 0.14, 0.34, FUR);                                                                 // his hips, under the jacket
  body.add(s.mesh(material));

  // the head: orange, a cream muzzle, a pink nose, green eyes, two ears, stripes on the crown, and flying goggles pushed up
  const head = pivot(0, 1.43, 0);
  s = shape();
  s.box(0, 0.3, -0.02, 0.68, 0.54, 0.56, FUR); s.box(0, 0.13, -0.02, 0.76, 0.2, 0.5, FUR);                 // (the cheeks stand out a little)
  s.box(0, 0.17, -0.31, 0.32, 0.2, 0.1, CREAM); s.box(0, 0.25, -0.37, 0.09, 0.06, 0.03, PINK); s.box(0, 0.13, -0.365, 0.02, 0.1, 0.02, DARK);
  for (const sx of [1, -1]) {
    s.box(sx * 0.17, 0.34, -0.3, 0.14, 0.14, 0.03, EYE); s.box(sx * 0.17, 0.34, -0.318, 0.05, 0.12, 0.02, DARK); s.box(sx * 0.19, 0.38, -0.33, 0.03, 0.03, 0.01, 0xffffff);
    s.peak(sx * 0.23, 0.56, 0.04, 0.24, 0.2, 0.27, FUR, PINK);
    s.box(sx * 0.3, 0.56, -0.02, 0.04, 0.03, 0.34, STRIPE);                                                // stripes down the sides of the crown
    s.box(sx * 0.16, 0.5, -0.3, 0.22, 0.13, 0.07, LENS); s.box(sx * 0.16, 0.5, -0.29, 0.26, 0.17, 0.05, STRAP);   // a lens in its frame
  }
  s.box(0, 0.575, -0.02, 0.1, 0.02, 0.36, STRIPE); s.box(0, 0.5, 0, 0.7, 0.07, 0.58, STRAP);               // the middle stripe; the goggles' strap
  head.add(s.mesh(material));

  // an arm: a sleeve, its cuff, a paw; the left one wears a small gold patch
  const arm = (sx) => {
    const g = pivot(sx * 0.4, 1.27, 0); s = shape();
    s.box(0, -0.22, 0, 0.2, 0.46, 0.22, JACKET); s.box(0, -0.47, 0, 0.21, 0.07, 0.23, TRIM); s.box(0, -0.57, 0, 0.18, 0.15, 0.2, FUR);
    if (sx < 0) s.box(-0.105, -0.14, 0, 0.02, 0.13, 0.13, PATCH);
    g.add(s.mesh(material)); return g;
  };
  const armR = arm(1), armL = arm(-1);
  // a leg: fur to the knee and a flying boot
  const leg = (sx) => {
    const g = pivot(sx * 0.16, 0.6, 0); s = shape();
    s.box(0, -0.18, 0, 0.21, 0.38, 0.22, FUR); s.box(0, -0.47, -0.04, 0.24, 0.24, 0.32, BOOT); s.box(0, -0.36, 0, 0.25, 0.05, 0.26, TRIM);
    g.add(s.mesh(material)); return g;
  };
  const legR = leg(1), legL = leg(-1);
  // the tail: out behind and up, ringed, with a cream tip
  const tail = pivot(0, 0.66, 0.18); s = shape();
  s.box(0, 0.03, 0.2, 0.12, 0.12, 0.42, FUR); s.box(0, 0.24, 0.42, 0.115, 0.44, 0.115, FUR); s.box(0, 0.2, 0.42, 0.125, 0.06, 0.125, STRIPE); s.box(0, 0.36, 0.42, 0.125, 0.06, 0.125, STRIPE); s.box(0, 0.52, 0.42, 0.12, 0.12, 0.12, CREAM);
  tail.add(s.mesh(material));
  return { root, body, head, armL, armR, legL, legR, tail, tall: 2.26 };
}

// How he stands or moves. t: seconds, for what never stops (breath, the tail, a blink of a look). run: 0 standing to
// 1 running; step: where he is in his stride, radians. look: the head turned, radians. wave: 0 to 1, the right paw
// raised. tuck: 0 to 1, curled for a jump.
export function pose(cat, t, o = {}) {
  const run = o.run || 0, sw = Math.sin(o.step || 0) * 0.95 * run, tuck = o.tuck || 0, wave = o.wave || 0, still = 1 - run;
  cat.legL.rotation.x = sw - 1.1 * tuck; cat.legR.rotation.x = -sw - 1.3 * tuck;
  cat.armL.rotation.x = -sw * 0.9 + 0.9 * tuck; cat.armR.rotation.x = sw * 0.9 + 0.9 * tuck - 2.6 * wave;
  cat.armL.rotation.z = -0.1 * still; cat.armR.rotation.z = 0.1 * still + 0.25 * wave * Math.sin(t * 9);
  cat.body.rotation.x = -0.24 * run - 0.5 * tuck;
  cat.body.position.y = 0.012 * Math.sin(t * 2.1) * still + 0.07 * Math.abs(Math.cos(o.step || 0)) * run;
  cat.head.rotation.set(0.04 * Math.sin(t * 1.3) * still + 0.2 * run, (o.look || 0) + 0.08 * Math.sin(t * 0.7) * still, 0.05 * Math.sin(t * 0.9) * still);
  cat.tail.rotation.set(-0.25 * run, 0.38 * Math.sin(t * 2.3) + 0.2 * Math.sin(t * 5.1) * run, 0);
}

// ---------- the board: the best runs flown in this browser ----------
// Kept in this browser's own storage and nowhere else: nothing is sent anywhere. A name is letters, digits, spaces and
// a few marks, twelve at the most, and is only ever shown as text.
const SCORES = 'starcat.scores', BATTLE = 'starcat.battle', NAME = 'starcat.name', KEEP = 10;   // (two boards: the journey's, by worlds reached, and the Battle for New York's, by wave)
export const cleanName = (s) => String(s == null ? '' : s).replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12).toUpperCase();
export function scores(battle) {
  try {
    const a = JSON.parse(localStorage.getItem(battle ? BATTLE : SCORES) || '[]');
    if (!Array.isArray(a)) return [];
    return a.filter((r) => r && Number.isFinite(r.score) && Number.isFinite(r.worlds)).map((r) => ({ name: cleanName(r.name) || 'PILOT', score: Math.max(0, Math.floor(r.score)), worlds: Math.max(1, Math.floor(r.worlds)), at: Number(r.at) || 0 }))
      .sort((p, q) => q.score - p.score || q.worlds - p.worlds).slice(0, KEEP);
  } catch (err) { return []; }
}
// puts a run on the board; returns the board and the run's place on it (0 first), or -1 if it did not make it
export function addScore(name, score, worlds, battle) {
  const row = { name: cleanName(name) || 'PILOT', score: Math.max(0, Math.floor(score) || 0), worlds: Math.max(1, Math.floor(worlds) || 1), at: Date.now() };
  const all = scores(battle).concat(row).sort((p, q) => q.score - p.score || q.worlds - p.worlds || p.at - q.at).slice(0, KEEP);
  try { localStorage.setItem(battle ? BATTLE : SCORES, JSON.stringify(all)); localStorage.setItem(NAME, row.name); } catch (err) { /* not kept on this machine */ }
  return { board: all, place: all.indexOf(row) };
}
export const lastName = () => { try { return cleanName(localStorage.getItem(NAME)); } catch (err) { return ''; } };
