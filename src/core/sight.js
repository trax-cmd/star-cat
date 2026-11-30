// WHAT IS IN THE WAY (a local addition, for the jet's game: targets.js, _reach).
//
// The game asks, many times a world, how far a straight line gets before it meets something solid: a target looks at
// its place before it appears there, a wing of fighters looks at its entrance and measures the room about the route.
// It used to ask three's own Raycaster, which tries every triangle of every shape the line's ball touches: 15 to 45
// thousandths of a second a line in an ordinary world (two to five hundred thousand triangles), eight to ten lines in
// the frame the viewer took the jet and one more every few frames after. That was the stall on pressing T, and the
// stutter that followed it until the game gave the looking up for that world (which it did in most worlds).
//
// Here each large shape gets an index once: a grid of boxes over the shape, in the shape's own space, each box
// holding the triangles that touch it. A line then tries only the triangles in the boxes it passes through: a few
// millionths of a second. The indexes are built a little at a time, between frames (work()), starting before the
// viewer takes the jet (pilot.js, idle()), and for the world behind the portal too. Until a large shape's index is
// built the line does not see that shape (unknown counts them); small shapes are tried whole.
//
// What counts as solid is what counted before: a Mesh drawn solid (not see-through, writing depth), hidden or not,
// not the game's own shapes and not the portal. A shape that says it is not to be looked at (its own raycast) is left
// out. Shapes that move are followed (the line is taken into each shape's own space as that stands now); shapes whose
// points are moved in a shader are not where their points say, as before. Skinned shapes are left out.
import * as THREE from 'three';

const SMALL = 1500;     // triangles: a shape with fewer has no index and is tried whole each time
const LOOSE = 20000;    // a shape with no index yet is tried whole up to this many triangles; a larger one waits for its index
const SPAN = 64;        // boxes: a triangle that lies across more goes on a short list that is always tried
const FEW = 2000;       // copies: an instanced shape with fewer has its copies' balls worked out on the spot
const meshRay = THREE.Mesh.prototype.raycast, instRay = THREE.InstancedMesh.prototype.raycast;
const _mi = new THREE.Matrix4(), _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _c = new THREE.Vector3();
const _lay = new THREE.Layers();   // (what a plain ray would look at)
const R = new Int32Array(6);     // the boxes one triangle touches: x0, x1, y0, y1, z0, z1

const verOf = (at) => (at.isInterleavedBufferAttribute ? at.data.version : at.version);

// The nearest place a line meets one of a shape's triangles, as a part of the way from o to o + d (0 to tmax; tmax if
// none). list: the triangles to try (their numbers), or null for the run from..to. side: 1 the front of a triangle
// only, -1 the back only, 0 either. d0..d1: what the shape draws just now (its drawRange), in corners.
function test(r, list, from, to, ox, oy, oz, dx, dy, dz, side, tmax, d0, d1) {
  const pos = r.pos, ix = r.ix, st = r.stride, of = r.off, at = r.at;
  for (let q = from; q < to; q++) {
    const i3 = (list ? list[q] : q) * 3;
    if (i3 < d0 || i3 >= d1) continue;
    let a, b, c; if (ix) { a = ix[i3]; b = ix[i3 + 1]; c = ix[i3 + 2]; } else { a = i3; b = i3 + 1; c = i3 + 2; }
    let ax, ay, az, bx, by, bz, cx, cy, cz;
    if (pos) {
      let p = a * st + of; ax = pos[p]; ay = pos[p + 1]; az = pos[p + 2];
      p = b * st + of; bx = pos[p]; by = pos[p + 1]; bz = pos[p + 2];
      p = c * st + of; cx = pos[p]; cy = pos[p + 1]; cz = pos[p + 2];
    } else { ax = at.getX(a); ay = at.getY(a); az = at.getZ(a); bx = at.getX(b); by = at.getY(b); bz = at.getZ(b); cx = at.getX(c); cy = at.getY(c); cz = at.getZ(c); }
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az, e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
    const det = e1x * px + e1y * py + e1z * pz;   // over nought: the line meets the triangle's front
    if (side > 0 ? !(det > 1e-20) : side < 0 ? !(det < -1e-20) : !(det > 1e-20 || det < -1e-20)) continue;
    const inv = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az;
    const u = (tx * px + ty * py + tz * pz) * inv; if (!(u >= 0 && u <= 1)) continue;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
    const v = (dx * qx + dy * qy + dz * qz) * inv; if (!(v >= 0 && u + v <= 1)) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
    if (t >= 0 && t < tmax) tmax = t;
  }
  return tmax;
}

// which boxes of grid G triangle i touches, into R; answers how many (not a number for a triangle with a bad point)
function boxes(r, G, i) {
  const pos = r.pos, ix = r.ix, st = r.stride, of = r.off, i3 = i * 3;
  let a, b, c; if (ix) { a = ix[i3]; b = ix[i3 + 1]; c = ix[i3 + 2]; } else { a = i3; b = i3 + 1; c = i3 + 2; }
  a = a * st + of; b = b * st + of; c = c * st + of;
  const ax = pos[a], bx = pos[b], cx = pos[c], ay = pos[a + 1], by = pos[b + 1], cy = pos[c + 1], az = pos[a + 2], bz = pos[b + 2], cz = pos[c + 2], e = G.eps;
  const x0 = Math.min(G.nx - 1, Math.max(0, Math.floor((Math.min(ax, bx, cx) - G.x0) * G.sx - e))), x1 = Math.min(G.nx - 1, Math.max(0, Math.floor((Math.max(ax, bx, cx) - G.x0) * G.sx + e)));
  const y0 = Math.min(G.ny - 1, Math.max(0, Math.floor((Math.min(ay, by, cy) - G.y0) * G.sy - e))), y1 = Math.min(G.ny - 1, Math.max(0, Math.floor((Math.max(ay, by, cy) - G.y0) * G.sy + e)));
  const z0 = Math.min(G.nz - 1, Math.max(0, Math.floor((Math.min(az, bz, cz) - G.z0) * G.sz - e))), z1 = Math.min(G.nz - 1, Math.max(0, Math.floor((Math.max(az, bz, cz) - G.z0) * G.sz + e)));
  R[0] = x0; R[1] = x1; R[2] = y0; R[3] = y1; R[4] = z0; R[5] = z1;
  return (x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1);
}

// The index of one shape, built in small steps (each yield hands the frame back).
function* build(r) {
  const at = r.at, n = r.n;
  if (!r.pos || r.copy) {   // its points are kept some other way than as plain numbers: a plain copy of them (taken again if they have moved)
    const cp = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i++) { cp[i * 3] = at.getX(i); cp[i * 3 + 1] = at.getY(i); cp[i * 3 + 2] = at.getZ(i); if ((i & 2047) === 2047) yield; }
    r.pos = cp; r.stride = 3; r.off = 0; r.copy = true;
  }
  const pos = r.pos, st = r.stride, of = r.off;
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < at.count; i++) {
    const p = i * st + of, x = pos[p], y = pos[p + 1], z = pos[p + 2];
    if (x - x === 0 && y - y === 0 && z - z === 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    if ((i & 8191) === 8191) yield;
  }
  if (!(x1 >= x0)) { r.state = -1; return; }
  const big = Math.max(x1 - x0, y1 - y0, z1 - z0, 1e-9), pad = big * 1e-5 + 1e-9;
  x0 -= pad; y0 -= pad; z0 -= pad; x1 += pad; y1 += pad; z1 += pad;
  const ex = x1 - x0, ey = y1 - y0, ez = z1 - z0, fx = ex > big * 0.02, fy = ey > big * 0.02, fz = ez > big * 0.02, dims = (fx ? 1 : 0) + (fy ? 1 : 0) + (fz ? 1 : 0) || 1;
  // about four triangles to a box if they lay evenly; a flat shape gets one layer of boxes
  const want = Math.min(262144, Math.max(8, n / 4)), k = Math.pow(want / ((fx ? ex : 1) * (fy ? ey : 1) * (fz ? ez : 1)), 1 / dims);
  const nx = fx ? Math.min(256, Math.max(1, Math.round(ex * k))) : 1, ny = fy ? Math.min(256, Math.max(1, Math.round(ey * k))) : 1, nz = fz ? Math.min(256, Math.max(1, Math.round(ez * k))) : 1;
  const G = { x0, y0, z0, x1, y1, z1, nx, ny, nz, sx: nx / ex, sy: ny / ey, sz: nz / ez, eps: 1e-3, start: null, items: null, big: null, stamp: null, q: 0 };
  const cells = nx * ny * nz, start = new Uint32Array(cells + 1), wide = [];
  for (let i = 0; i < n; i++) {
    const span = boxes(r, G, i);
    if (span > SPAN) wide.push(i);
    else if (span >= 1) for (let z = R[4]; z <= R[5]; z++) for (let y = R[2]; y <= R[3]; y++) for (let x = R[0], c = (z * ny + y) * nx + x + 1; x <= R[1]; x++, c++) start[c]++;
    if ((i & 2047) === 2047) yield;
  }
  for (let c = 0; c < cells; c++) start[c + 1] += start[c];
  const items = new Uint32Array(start[cells]), next = start.slice(0, cells);
  yield;
  for (let i = 0; i < n; i++) {
    const span = boxes(r, G, i);
    if (span >= 1 && span <= SPAN) for (let z = R[4]; z <= R[5]; z++) for (let y = R[2]; y <= R[3]; y++) for (let x = R[0], c = (z * ny + y) * nx + x; x <= R[1]; x++, c++) items[next[c]++] = i;
    if ((i & 2047) === 2047) yield;
  }
  G.start = start; G.items = items; G.big = Uint32Array.from(wide); G.stamp = new Uint32Array(cells);
  // (the ball round it, for a shape three has not measured: one that is never culled has none, and measuring a large one takes a moment)
  r.ball = { center: new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), radius: Math.hypot(ex, ey, ez) / 2 };
  r.grid = G; r.ver = verOf(at); r.state = 2;
}

// a line through a shape that has its index: the wide triangles, then box by box along the line, nearest first
function through(r, ox, oy, oz, dx, dy, dz, side, tmax, d0, d1) {
  const G = r.grid;
  if (G.big.length) tmax = test(r, G.big, 0, G.big.length, ox, oy, oz, dx, dy, dz, side, tmax, d0, d1);
  // the part of the line that is inside the shape's box
  let t0 = 0, t1 = tmax;
  for (let k = 0; k < 3; k++) {
    const o = k === 0 ? ox : k === 1 ? oy : oz, d = k === 0 ? dx : k === 1 ? dy : dz, lo = k === 0 ? G.x0 : k === 1 ? G.y0 : G.z0, hi = k === 0 ? G.x1 : k === 1 ? G.y1 : G.z1;
    if (d > -1e-30 && d < 1e-30) { if (o < lo || o > hi) return tmax; continue; }
    let ta = (lo - o) / d, tb = (hi - o) / d; if (ta > tb) { const s = ta; ta = tb; tb = s; }
    if (ta > t0) t0 = ta; if (tb < t1) t1 = tb;
    if (!(t0 <= t1)) return tmax;
  }
  const nx = G.nx, ny = G.ny, nz = G.nz, e = G.eps, stamp = G.stamp, start = G.start, items = G.items;
  if (++G.q > 4e9) { G.q = 1; stamp.fill(0); }
  const id = G.q, steps = Math.max(1, Math.min(1024, Math.ceil(Math.max(Math.abs(dx) * G.sx, Math.abs(dy) * G.sy, Math.abs(dz) * G.sz) * (t1 - t0))));
  for (let k = 0; k < steps; k++) {
    const ta = t0 + (t1 - t0) * k / steps, tb = t0 + (t1 - t0) * (k + 1) / steps;
    if (ta > tmax) break;   // something nearer than this step has been met already
    const xa = (ox + dx * ta - G.x0) * G.sx, xb = (ox + dx * tb - G.x0) * G.sx, ya = (oy + dy * ta - G.y0) * G.sy, yb = (oy + dy * tb - G.y0) * G.sy, za = (oz + dz * ta - G.z0) * G.sz, zb = (oz + dz * tb - G.z0) * G.sz;
    const cx0 = Math.min(nx - 1, Math.max(0, Math.floor(Math.min(xa, xb) - e))), cx1 = Math.min(nx - 1, Math.max(0, Math.floor(Math.max(xa, xb) + e)));
    const cy0 = Math.min(ny - 1, Math.max(0, Math.floor(Math.min(ya, yb) - e))), cy1 = Math.min(ny - 1, Math.max(0, Math.floor(Math.max(ya, yb) + e)));
    const cz0 = Math.min(nz - 1, Math.max(0, Math.floor(Math.min(za, zb) - e))), cz1 = Math.min(nz - 1, Math.max(0, Math.floor(Math.max(za, zb) + e)));
    for (let z = cz0; z <= cz1; z++) for (let y = cy0; y <= cy1; y++) for (let x = cx0, c = (z * ny + y) * nx + x; x <= cx1; x++, c++) {
      if (stamp[c] === id) continue; stamp[c] = id;
      const s = start[c], f = start[c + 1];
      if (f > s) tmax = test(r, items, s, f, ox, oy, oz, dx, dy, dz, side, tmax, d0, d1);
    }
  }
  return tmax;
}

// the ball round each copy of an instanced shape, in the instanced shape's own space (x, y, z, radius), in small steps
function* balls(o, I, n) {
  const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
  const bs = g.boundingSphere, im = o.instanceMatrix.array, sph = new Float32Array(n * 4), c = bs.center, rad = bs.radius;
  for (let i = 0; i < n; i++) {
    const p = i * 16, m0 = im[p], m1 = im[p + 1], m2 = im[p + 2], m4 = im[p + 4], m5 = im[p + 5], m6 = im[p + 6], m8 = im[p + 8], m9 = im[p + 9], m10 = im[p + 10];
    sph[i * 4] = m0 * c.x + m4 * c.y + m8 * c.z + im[p + 12]; sph[i * 4 + 1] = m1 * c.x + m5 * c.y + m9 * c.z + im[p + 13]; sph[i * 4 + 2] = m2 * c.x + m6 * c.y + m10 * c.z + im[p + 14];
    sph[i * 4 + 3] = rad * Math.sqrt(Math.max(m0 * m0 + m1 * m1 + m2 * m2, m4 * m4 + m5 * m5 + m6 * m6, m8 * m8 + m9 * m9 + m10 * m10));
    if ((i & 2047) === 2047) yield;
  }
  I.sph = sph; I.n = n; I.ver = o.instanceMatrix.version; I.busy = false;
}

export class Sight {
  constructor() {
    this.geos = new WeakMap();    // shape -> its record (and index)
    this.insts = new WeakMap();   // instanced shape -> the balls round its copies
    this.queue = [];              // indexes being built: { gen, scene, r }
    this.list = []; this.scene = null; this.next = null; this.skip = []; this.at = 0;
    this.unknown = 0;             // large shapes the last line could not look at (their index is not built yet)
    this.built = 0; this.builtMs = 0;
  }

  _rec(geo) {
    const at = geo.attributes && geo.attributes.position, ix = geo.index || null;
    let r = this.geos.get(geo);
    if (r && r.at === at && r.index === ix) return r;
    r = { geo, at, index: ix, ix: ix ? ix.array : null, n: 0, state: -1, pos: null, stride: 3, off: 0, grid: null, ball: null, copy: false, ver: 0, tries: 0 };
    if (at && at.count >= 3 && at.itemSize >= 3) {
      r.n = Math.floor((ix ? ix.count : at.count) / 3); r.state = r.n > 0 ? 0 : -1;
      if (at.isInterleavedBufferAttribute) { if (at.data.array instanceof Float32Array && !at.normalized) { r.pos = at.data.array; r.stride = at.data.stride; r.off = at.offset; } }
      else if (at.array instanceof Float32Array && !at.normalized) { r.pos = at.array; r.stride = at.itemSize; }
    }
    this.geos.set(geo, r);
    return r;
  }
  _want(r, scene) {
    if (r.state !== 0 || r.n <= SMALL) return;
    r.state = 1; this.queue.push({ gen: build(r), scene, r });
  }
  _walk(o, scene, keep) {
    if (this.skip.includes(o)) return;
    if (o.isMesh && !o.isSkinnedMesh && !o.isBatchedMesh && o.geometry && o.geometry.attributes && o.geometry.attributes.position && o.layers.test(_lay) && o.raycast === (o.isInstancedMesh ? instRay : meshRay)) {
      if (keep) this.list.push(o);
      this._want(this._rec(o.geometry), scene);
      if (o.isInstancedMesh && keep) this._copies(o, scene);
    }
    const ch = o.children; for (let i = 0; i < ch.length; i++) this._walk(ch[i], scene, keep);
  }
  // the balls round an instanced shape's copies: there, being worked out, or (null) not to be had just now
  _copies(o, scene) {
    const n = Math.min(o.count, o.instanceMatrix.count); if (!(n > 0)) return null;
    let I = this.insts.get(o); if (!I) { I = { sph: null, n: 0, ver: -1, busy: false, moved: 0 }; this.insts.set(o, I); }
    if (I.sph && I.n === n && I.ver === o.instanceMatrix.version) return I;
    if (I.busy) return null;
    if (I.sph && ++I.moved > 3 && n > FEW) return null;   // its copies keep moving, and there are many: it is not looked at
    const gen = balls(o, I, n);
    if (n <= FEW) { while (!gen.next().done) { /* at once */ } return I; }
    I.busy = true; this.queue.push({ gen, scene, I });
    return null;
  }

  // The world on screen: its solid shapes are listed and their indexes asked for. skip: what is not the world's (the
  // game's own shapes, the portal). Called again now and then while the jet is flown (a world may add shapes as it goes).
  watch(scene, skip) {
    if (scene !== this.scene) this._shed(scene, this.next);
    this.scene = scene; this.skip = skip || []; this.list.length = 0; this.at = performance.now();
    if (scene) this._walk(scene, scene, true);
  }
  // The world behind the portal: its indexes are asked for too, after this world's, so that the next course can look at once.
  ahead(scene) {
    if (scene === this.next || scene === this.scene) return;
    this._shed(this.scene, scene); this.next = scene;
    const was = this.skip; this.skip = [];
    try { if (scene) this._walk(scene, scene, false); } finally { this.skip = was; }
  }
  // what was being built for a world that is neither of these two is let go (and can be asked for again)
  _shed(a, b) {
    this.queue = this.queue.filter((j) => { if (j.scene === a || j.scene === b) return true; if (j.r) j.r.state = 0; if (j.I) j.I.busy = false; return false; });
  }
  forget() { this._shed(null, null); this.scene = this.next = null; this.list.length = 0; }
  get ready() { for (const j of this.queue) if (j.scene === this.scene) return false; return true; }

  // Builds what is waiting, for ms thousandths of a second at the most. True when nothing is left.
  work(ms) {
    if (!this.queue.length) return true;
    const t = performance.now();
    while (this.queue.length) {
      const j = this.queue[0]; let done = false;
      try { do { done = j.gen.next().done; } while (!done && performance.now() - t < ms); }
      catch (err) { done = true; if (j.r) j.r.state = -1; if (j.I) j.I.busy = false; }
      if (done) { this.queue.shift(); this.built++; }
      if (performance.now() - t >= ms) break;
    }
    this.builtMs += performance.now() - t;
    return !this.queue.length;
  }

  // How far a straight line from a to b gets before it meets something solid, as a part of the whole (1: it gets there).
  reach(a, b) {
    const ax = a.x, ay = a.y, az = a.z, wx = b.x - ax, wy = b.y - ay, wz = b.z - az, ww = wx * wx + wy * wy + wz * wz;
    let best = 1; this.unknown = 0;
    if (!(ww > 1e-18)) return 1;
    const list = this.list;
    for (let k = 0; k < list.length; k++) {
      const o = list[k], m = Array.isArray(o.material) ? o.material[0] : o.material, geo = o.geometry;
      if (!m || m.transparent || m.depthWrite === false || m.visible === false || !geo) continue;
      const r = this._rec(geo); if (r.state < 0) continue;
      const side = m.side === THREE.DoubleSide ? 0 : m.side === THREE.BackSide ? -1 : 1, dr = geo.drawRange, d0 = dr.start, d1 = dr.start + dr.count;
      const e = o.matrixWorld.elements;
      if (o.isInstancedMesh) {
        const I = this._copies(o, this.scene); if (!I) { this.unknown++; continue; }
        // the line in the instanced shape's own space, then copy by copy: the ball first, the shape after
        _mi.copy(o.matrixWorld).invert(); _v.set(ax, ay, az).applyMatrix4(_mi); _w.set(b.x, b.y, b.z).applyMatrix4(_mi);
        const ox = _v.x, oy = _v.y, oz = _v.z, dx = _w.x - ox, dy = _w.y - oy, dz = _w.z - oz, dd = dx * dx + dy * dy + dz * dz;
        if (!(dd > 1e-30)) continue;
        const sph = I.sph, n = Math.min(I.n, o.count), im = o.instanceMatrix.array;
        for (let i = 0; i < n; i++) {
          const p = i * 4, cx = sph[p] - ox, cy = sph[p + 1] - oy, cz = sph[p + 2] - oz, rr = sph[p + 3];
          let t = (cx * dx + cy * dy + cz * dz) / dd; if (t < 0) t = 0; else if (t > best) t = best;
          const qx = cx - dx * t, qy = cy - dy * t, qz = cz - dz * t;
          if (qx * qx + qy * qy + qz * qz > rr * rr) continue;
          _m.fromArray(im, i * 16).invert(); _v.set(ox, oy, oz).applyMatrix4(_m); _w.set(ox + dx, oy + dy, oz + dz).applyMatrix4(_m);
          best = this._shape(r, _v.x, _v.y, _v.z, _w.x - _v.x, _w.y - _v.y, _w.z - _v.z, side, best, d0, d1);
        }
        continue;
      }
      // the ball round the shape, where the shape stands now: a line that misses it misses the shape
      let bs = geo.boundingSphere || r.ball;
      if (!bs) { if (r.n > LOOSE) { this.unknown++; this._want(r, this.scene); continue; } geo.computeBoundingSphere(); bs = geo.boundingSphere; }
      const c = bs.center, cx = e[0] * c.x + e[4] * c.y + e[8] * c.z + e[12] - ax, cy = e[1] * c.x + e[5] * c.y + e[9] * c.z + e[13] - ay, cz = e[2] * c.x + e[6] * c.y + e[10] * c.z + e[14] - az;
      const rad = bs.radius * Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]));
      let t = (cx * wx + cy * wy + cz * wz) / ww; if (t < 0) t = 0; else if (t > best) t = best;
      const qx = cx - wx * t, qy = cy - wy * t, qz = cz - wz * t;
      if (!(qx * qx + qy * qy + qz * qz <= rad * rad)) continue;
      _mi.copy(o.matrixWorld).invert(); _v.set(ax, ay, az).applyMatrix4(_mi); _w.set(b.x, b.y, b.z).applyMatrix4(_mi);
      best = this._shape(r, _v.x, _v.y, _v.z, _w.x - _v.x, _w.y - _v.y, _w.z - _v.z, side, best, d0, d1);
    }
    return best;
  }
  // one shape, the line in the shape's own space
  _shape(r, ox, oy, oz, dx, dy, dz, side, best, d0, d1) {
    if (r.state === 2) {
      if (verOf(r.at) === r.ver) return through(r, ox, oy, oz, dx, dy, dz, side, best, d0, d1);
      // its points have been moved since the index was made: made again twice, and after that it goes without one
      r.grid = null; r.state = ++r.tries > 2 ? 3 : 0; this._want(r, this.scene);
    } else if (r.state === 0) this._want(r, this.scene);
    if (r.n <= SMALL || (r.pos && r.n <= LOOSE)) return test(r, null, 0, r.n, ox, oy, oz, dx, dy, dz, side, best, d0, d1);
    this.unknown++;
    return best;
  }
}
