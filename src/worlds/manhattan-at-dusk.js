// MANHATTAN AT DUSK. A local addition to this copy (not one of the published site's worlds).
//
// New York at its real size: one unit is one metre. The island of Manhattan from the Battery to Inwood with its
// street grid, about forty thousand buildings, the towers of Midtown and the Financial District, Central Park, the
// East River bridges, the harbour with the Statue of Liberty, and around it Brooklyn, Queens, the Bronx, Staten
// Island and the Jersey shore, each with the places it is known by (THE OTHER BOROUGHS, below). The sun sets
// straight down the cross streets.
//
// AXES: x is east, z is south (north is -z), y is up. Fifth Avenue is x = 0. Houston Street is z = 0 and numbered
// street n is at z = -n * 80.5. The grid is laid square to the axes (the real one is turned 29 degrees).
//
// HOW IT IS DRAWN, so that a city this size costs little:
//   - every building is one instance of one box, with its windows, its lit rooms and its masonry drawn by the
//     shader from the building's own size and number (no textures);
//   - the streets, the street lamps and the cars are drawn by the ground's shader from the grid's arithmetic;
//   - the far boroughs are a ground shader of lights, with low buildings only near the water;
//   - landmarks, bridges, the statue and the park's trees are small meshes of flat-shaded triangles;
//   - the sky is a shader on a dome, and every surface fades into the sky's own horizon colour with distance, so
//     the land meets the sky without a seam.
// The ground and the water are drawn first and without depth (nothing is ever under them), which is what lets a
// world forty kilometres across be seen through one ordinary depth buffer.
import * as THREE from 'three';
import { makePath, clamp, smoothstep } from '../kit/core.js';

const ST = 80.5;                                   // metres from one numbered street to the next
const zOf = (street) => -street * ST;
// avenue centre lines, west to east: 11th 10th 9th 8th 7th 6th 5th Madison Park Lexington 3rd 2nd 1st York B D
const AVE = [-1500, -1250, -1000, -750, -500, -250, 0, 140, 280, 420, 560, 760, 960, 1160, 1360, 1560];
const MAJOR = [14, 23, 34, 42, 57, 72, 79, 86, 96, 110, 125, 145, 155];   // the wide cross streets
const LAND_Y = 2.5;

// ---------- the shores, as outlines [x, z] ----------
const MANHATTAN = [[0, 3350], [-420, 3150], [-780, 2700], [-1050, 2200], [-1250, 1500], [-1480, 700], [-1620, 0], [-1700, -1100], [-1720, -2000], [-1720, -3400], [-1700, -4750], [-1640, -6000], [-1600, -8000], [-1560, -9500], [-1500, -11000], [-1380, -12500], [-1300, -14500], [-1250, -16500], [-1150, -17600], [-800, -18100],
  [-350, -17950], [-150, -17300], [-120, -16200], [0, -15000], [180, -13800], [330, -12600], [700, -11600], [1250, -10700], [1560, -10000], [1560, -9200], [1420, -8300], [1400, -7000], [1330, -5800], [1280, -4750], [1270, -3400], [1330, -2700], [1500, -1900], [1760, -1100], [1820, -300], [1780, 500], [1650, 1100], [1250, 1600], [900, 2150], [650, 2700], [380, 3150]];
const FAR = 60000;
const JERSEY = [[-3300, 9000], [-3100, 6500], [-3150, 4500], [-2750, 3000], [-3000, 0], [-3150, -3500], [-3000, -9000], [-2550, -14800], [-2300, -25000], [-2300, -FAR], [-FAR, -FAR], [-FAR, 12000], [-4500, 12000]];
const LONG_ISLAND = [[1200, 12000], [1000, 7500], [1500, 5000], [1750, 3400], [2350, 2600], [3100, 1700], [2750, 0], [2500, -2300], [2150, -4000], [2100, -7300], [2600, -9300], [5000, -10500], [FAR, -12000], [FAR, 17500], [9000, 17300], [6200, 17060], [3600, 16920], [2300, 16500], [1500, 15600], [800, 14000]];
const BRONX = [[1800, -10300], [1500, -10900], [950, -11800], [560, -12700], [420, -13800], [250, -15000], [120, -16200], [100, -17300], [-300, -18250], [-1000, -18500], [-1200, -19200], [-1250, -FAR], [FAR, -FAR], [FAR, -12300], [5200, -10900], [2900, -9800]];
const STATEN = [[-3500, 9800], [-1500, 12500], [-1500, FAR], [-FAR, FAR], [-FAR, 13000], [-6000, 11000]];
const ROOSEVELT = [[1660, -3700], [1820, -3750], [1880, -5200], [1860, -6700], [1720, -6750], [1680, -5200]];
const GOVERNORS = [[520, 3900], [760, 3720], [1060, 3900], [1120, 4400], [900, 4780], [600, 4650]];
const inside = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

// parks [x0, x1, z0, z1]: nothing is built in them and the ground's shader paints them green (the first is Central Park)
const PARKS = [[-735, -15, zOf(110) + 9, zOf(59) - 9], [-220, -20, zOf(42) + 9, zOf(40) - 9], [15, 125, zOf(26), zOf(23)], [155, 265, zOf(17), zOf(14)], [-330, -130, -340, -200], [1180, 1340, -800, -560], [-450, 380, 2950, 3350], [-1640, -1545, zOf(118), zOf(72)]];
// the park's water [cx, cz, rx, rz]: the Reservoir, the Lake, the Harlem Meer, the Pond
const PONDS = [[-375, -7560, 300, 290], [-520, -6050, 170, 100], [-130, -8720, 110, 75], [-110, -4860, 75, 45]];
const LAWNS = [[-375, -6900, 150, 170], [-560, -5330, 120, 150]];   // the Great Lawn, Sheep Meadow: no trees

// ---------- shader text shared by every surface ----------
const COMMON = /* glsl */`
uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uZen; uniform vec3 uHor; uniform vec3 uWarm; uniform vec3 uAmb;
uniform float uFog; uniform float uNight; uniform float uTime; uniform float uStars;
// how many times coarser than its own grid a wall must be read so that a cell is about three pixels (g: the grid's coordinate)
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash21(i), hash21(i+vec2(1.,0.)), f.x), mix(hash21(i+vec2(0.,1.)), hash21(i+vec2(1.,1.)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
// the sky's colour in a direction: the horizon is warm toward the sun and cool away from it
vec3 skyCol(vec3 d){
  float e = clamp(d.y, 0., 1.);
  float sa = max(dot(normalize(d.xz + vec2(1e-5)), normalize(uSun.xz)), 0.);
  vec3 hor = mix(uHor, uWarm, pow(sa, 2.5) * .85);
  vec3 c = mix(hor, uZen, pow(e, .62));
  c = mix(c, mix(uHor, uZen, .5), smoothstep(.0, .5, e) * (1. - sa) * .35);
  c += uWarm * (pow(sa, 6.) * exp(-e * 9.) * .9 + pow(sa, 40.) * exp(-e * 22.) * 1.2);
  return c;
}
// THE LIT ROOMS OF A WALL OF WINDOWS, at every distance and every slant. g: the wall's grid (one cell a window);
// key: the building's and the face's own number; lit: the share of rooms lit; wsz: the window's share of its cell;
// pair: how many windows wide a room is. When a window is finer than three pixels, across or up (a wall seen far
// off, or along its length), the rooms are read in blocks of two, four, eight that way only, each size fading into
// the next: so a far tower is a scatter of lights, never a glowing box, and a slanted wall has no stripes.
// lod: 0 where each window is drawn, 1 where the wall is read in blocks.
vec3 rooms(vec2 g, vec2 key, float lit, vec2 wsz, float pair, out float lod){
  vec2 fw = max(fwidth(g), vec2(1e-5)), lv = clamp(log2(fw / .34), 0., 5.), s0 = exp2(floor(lv)), t = fract(lv);
  lod = clamp(max(lv.x, lv.y), 0., 1.);
  vec3 acc = vec3(0.);
  for (int i = 0; i < 4; i++){
    vec2 k = vec2(float(i & 1), float(i >> 1)); float wgt = (k.x > .5 ? t.x : 1. - t.x) * (k.y > .5 ? t.y : 1. - t.y);
    if (wgt < .004) continue;
    vec2 sc = s0 * (1. + k), q = g / sc, cell = floor(q), f = abs(fract(q) - .5) * 2., aa = fw / sc * 1.5;
    bool nearX = sc.x < 1.5, nearY = sc.y < 1.5;
    float r = hash21(vec2(nearX ? floor(cell.x / pair + key.y) : cell.x, cell.y) + key + sc * 1.7);
    float share = nearY && hash21(vec2(cell.y, key.x)) < lit * .3 ? .88 : lit;                    // whole floors of offices
    vec3 lamp = mix(vec3(1., .66, .32), vec3(1., .9, .72), fract(r * 17.3)); if (fract(r * 5.7) > .92) lamp = vec3(.55, .78, 1.);
    float mx = nearX ? 1. - smoothstep(wsz.x - aa.x, wsz.x + aa.x, f.x) : sqrt(wsz.x) * 1.15 * (1. - smoothstep(.55, 1., f.x));
    float my = nearY ? 1. - smoothstep(wsz.y - aa.y, wsz.y + aa.y, f.y) : sqrt(wsz.y) * 1.15 * (1. - smoothstep(.55, 1., f.y));
    acc += wgt * step(r, share) * lamp * (.35 + 1.25 * fract(r * 31.1) * fract(r * 31.1)) * mx * my;
  }
  return acc;
}
// distance takes everything into the sky at the horizon behind it
vec3 haze(vec3 c, vec3 wp){
  vec3 v = wp - cameraPosition; float d = length(v);
  float f = 1. - exp(-d * uFog * (1. - .45 * smoothstep(0., 600., wp.y)));
  return mix(c, skyCol(normalize(vec3(v.x, d * .025 + max(v.y, 0.) * .2, v.z))), f);
}`;
const WORLD_VERT = /* glsl */`varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

// ---------- a small maker of flat-shaded shapes (landmarks, bridges, the statue) ----------
function mesher() {
  const P = [], C = [], E = [];
  const v = (p, c, e) => { P.push(p[0], p[1], p[2]); C.push(c[0], c[1], c[2]); E.push(e); };
  const tri = (a, b, c, col, e = 0) => { v(a, col, e); v(b, col, e); v(c, col, e); };
  const quad = (a, b, c, d, col, e = 0) => { tri(a, b, c, col, e); tri(a, c, d, col, e); };
  // a six-sided solid from its base corners p and its top corners q, in the same order
  const hexa = (p, q, col, e = 0) => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(p[i], p[j], q[j], q[i], col, e); } quad(q[0], q[1], q[2], q[3], col, e); quad(p[3], p[2], p[1], p[0], col, e); };
  const M = {
    tri, quad, hexa,
    box(cx, cy, cz, sx, sy, sz, yaw, col, e = 0) {
      const c = Math.cos(yaw || 0), s = Math.sin(yaw || 0), hx = sx / 2, hz = sz / 2, y0 = cy - sy / 2, y1 = cy + sy / 2;
      const k = (dx, dz, y) => [cx + dx * c + dz * s, y, cz - dx * s + dz * c];
      hexa([k(-hx, -hz, y0), k(hx, -hz, y0), k(hx, hz, y0), k(-hx, hz, y0)], [k(-hx, -hz, y1), k(hx, -hz, y1), k(hx, hz, y1), k(-hx, hz, y1)], col, e);
    },
    // a tapering block: w0 by d0 at y0, w1 by d1 at y1. twist: the top is a square turned an eighth (eight faces)
    frustum(cx, cz, y0, y1, w0, d0, w1, d1, yaw, col, e = 0, twist = false) {
      const c = Math.cos(yaw || 0), s = Math.sin(yaw || 0), k = (dx, dz, y) => [cx + dx * c + dz * s, y, cz - dx * s + dz * c];
      if (!twist) { hexa([k(-w0 / 2, -d0 / 2, y0), k(w0 / 2, -d0 / 2, y0), k(w0 / 2, d0 / 2, y0), k(-w0 / 2, d0 / 2, y0)], [k(-w1 / 2, -d1 / 2, y1), k(w1 / 2, -d1 / 2, y1), k(w1 / 2, d1 / 2, y1), k(-w1 / 2, d1 / 2, y1)], col, e); return; }
      const rb = w0 / Math.SQRT2, rt = w1 / Math.SQRT2, B = [], T = [];
      for (let i = 0; i < 4; i++) { const ab = Math.PI / 4 + i * Math.PI / 2, at = Math.PI / 2 + i * Math.PI / 2; B.push(k(Math.cos(ab) * rb, Math.sin(ab) * rb, y0)); T.push(k(Math.cos(at) * rt, Math.sin(at) * rt, y1)); }
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; tri(B[i], B[j], T[i], col, e); tri(T[i], B[j], T[j], col, e); }
      quad(T[0], T[1], T[2], T[3], col, e);
    },
    // a bar from a to b, w across and h deep
    beam(a, b, w, h, col, e = 0) {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]) || 1, dir = [d[0] / L, d[1] / L, d[2] / L];
      let sd = [dir[2], 0, -dir[0]]; const sl = Math.hypot(sd[0], sd[2]); sd = sl < 1e-4 ? [1, 0, 0] : [sd[0] / sl, 0, sd[2] / sl];
      const up = [dir[1] * sd[2] - dir[2] * sd[1], dir[2] * sd[0] - dir[0] * sd[2], dir[0] * sd[1] - dir[1] * sd[0]];
      const pt = (o, i, j) => [o[0] + sd[0] * i * w / 2 + up[0] * j * h / 2, o[1] + sd[1] * i * w / 2 + up[1] * j * h / 2, o[2] + sd[2] * i * w / 2 + up[2] * j * h / 2];
      hexa([pt(a, -1, -1), pt(a, 1, -1), pt(a, 1, 1), pt(a, -1, 1)], [pt(b, -1, -1), pt(b, 1, -1), pt(b, 1, 1), pt(b, -1, 1)], col, e);
    },
    // a turned shape about a vertical line: prof is [[radius, y], ...] from the bottom up
    lathe(cx, cz, prof, seg, col, e = 0, sx = 1, sz = 1) {
      for (let i = 0; i < prof.length - 1; i++) for (let k = 0; k < seg; k++) {
        const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2, r0 = prof[i][0], r1 = prof[i + 1][0], y0 = prof[i][1], y1 = prof[i + 1][1];
        const p = (r, a, y) => [cx + Math.cos(a) * r * sx, y, cz + Math.sin(a) * r * sz];
        if (r0 > 1e-4) tri(p(r0, a0, y0), p(r0, a1, y0), p(r1, a1, y1), col, e);
        if (r1 > 1e-4) tri(p(r0, a0, y0), p(r1, a1, y1), p(r1, a0, y1), col, e);
      }
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('aCol', new THREE.Float32BufferAttribute(C, 3));
      g.setAttribute('aEm', new THREE.Float32BufferAttribute(E, 1));
      return g;
    },
    get count() { return P.length / 3; },
  };
  return M;
}

export default {
  id: 'manhattan-at-dusk',
  name: 'Manhattan at Dusk',
  category: 'city',
  weirdness: 0.05,
  media: ['air', 'water', 'open'],
  async build(ctx) {
    const rng = ctx.rng, detail = clamp(ctx.quality?.detail ?? 1, 0.5, 1), vary = ctx.vary || {};
    const R = () => rng();
    const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    const scene = new THREE.Scene();

    // ---------- the hour ----------
    const HOURS = {
      golden: { sun: [-1, 0.07, 0.13], sunCol: [1.75, 0.74, 0.27], zen: [0.022, 0.05, 0.17], hor: [0.3, 0.26, 0.42], warm: [1.55, 0.6, 0.2], amb: [0.085, 0.11, 0.21], night: 0.9, stars: 0.05, fog: 0.00006 },
      night: { sun: [0.5, 0.42, 0.4], sunCol: [0.14, 0.18, 0.28], zen: [0.01, 0.022, 0.07], hor: [0.085, 0.09, 0.15], warm: [0.3, 0.2, 0.15], amb: [0.04, 0.055, 0.105], night: 1, stars: 0.8, fog: 0.00005 },
      day: { sun: [-0.5, 0.65, 0.57], sunCol: [2.5, 2.35, 2.1], zen: [0.15, 0.34, 0.82], hor: [0.62, 0.75, 0.95], warm: [0.9, 0.86, 0.8], amb: [0.42, 0.5, 0.66], night: 0.05, stars: 0, fog: 0.000045 },
      dawn: { sun: [1, 0.06, -0.1], sunCol: [2.3, 1.2, 0.75], zen: [0.08, 0.15, 0.36], hor: [0.42, 0.4, 0.56], warm: [1.6, 0.8, 0.55], amb: [0.19, 0.23, 0.38], night: 0.6, stars: 0.1, fog: 0.00008 },
    };
    const hourName = HOURS[vary.hour] ? vary.hour : (rng.fork ? rng.fork('hour')() : R()) < 0.22 ? 'night' : 'golden';
    const H = HOURS[hourName];
    const sunDir = new THREE.Vector3(...H.sun).normalize();
    const U = {
      uSun: { value: sunDir }, uSunCol: { value: new THREE.Vector3(...H.sunCol) }, uZen: { value: new THREE.Vector3(...H.zen) }, uHor: { value: new THREE.Vector3(...H.hor) },
      uWarm: { value: new THREE.Vector3(...H.warm) }, uAmb: { value: new THREE.Vector3(...H.amb) }, uFog: { value: H.fog }, uNight: { value: H.night }, uTime: { value: 0 }, uStars: { value: H.stars },
    };
    const mat = (o) => new THREE.ShaderMaterial(Object.assign({ uniforms: Object.assign({}, U, o.uniforms || {}) }, o, { uniforms: Object.assign({}, U, o.uniforms || {}) }));

    // lights of three's own, for whatever else stands in this scene (a ride, a companion, the jet's game)
    const sunLight = new THREE.DirectionalLight(new THREE.Color(H.sunCol[0], H.sunCol[1], H.sunCol[2]).multiplyScalar(0.5), 1); sunLight.position.copy(sunDir).multiplyScalar(1000);
    scene.add(sunLight, new THREE.HemisphereLight(new THREE.Color(H.zen[0] * 3, H.zen[1] * 3, H.zen[2] * 3), new THREE.Color(0.08, 0.06, 0.05), 1));
    scene.fog = new THREE.FogExp2(new THREE.Color(H.hor[0], H.hor[1], H.hor[2]), H.fog);

    // ---------- the sky ----------
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat({
      side: THREE.BackSide, depthWrite: false, depthTest: false,
      vertexShader: /* glsl */`varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position * 1000. + cameraPosition, 1.); gl_Position = p.xyww; }`,
      fragmentShader: /* glsl */`varying vec3 vD; ${COMMON}
      void main(){
        vec3 d = normalize(vD); vec3 c = skyCol(d);
        float e = max(d.y, 0.);
        // high streaks of cloud, lit from under by the low sun
        vec2 q = d.xz / (e + .12);
        float cl = smoothstep(.52, .78, fbm(q * vec2(.55, 1.5) + vec2(uTime * .004, 3.))) * smoothstep(.02, .22, e) * (1. - smoothstep(.75, 1., e));
        float sa = max(dot(normalize(d.xz + vec2(1e-5)), normalize(uSun.xz)), 0.);
        vec3 cc = mix(uHor * .5 + uZen * .5, uWarm * 1.05 + uSunCol * .12, pow(sa, 1.5) * (1. - e * 1.4) * .9 + .08);
        c = mix(c, cc, cl * .75);
        // the sun and the glow about it
        float sd = max(dot(d, uSun), 0.);
        c += uSunCol * (pow(sd, 3000.) * 40. + pow(sd, 120.) * .4 + pow(sd, 14.) * .07);
        // stars
        vec3 g = floor(d * 420.); float st = step(.9985, hash21(g.xy + g.z * 13.1)) * smoothstep(.12, .5, d.y);
        c += vec3(.8, .88, 1.) * st * uStars * (.6 + .8 * hash21(g.zy));
        gl_FragColor = vec4(c, 1.);
      }`,
    }));
    sky.frustumCulled = false; sky.renderOrder = -20; scene.add(sky);

    // ---------- where the city's light is, as a small picture (the water's reflections read it) ----------
    const LM = { x0: -9000, x1: 9000, z0: -21000, z1: 13000, w: 256, h: 512 };
    const lmData = new Float32Array(LM.w * LM.h);
    const lmAdd = (x, z, a) => { const i = Math.floor((x - LM.x0) / (LM.x1 - LM.x0) * LM.w), j = Math.floor((z - LM.z0) / (LM.z1 - LM.z0) * LM.h); if (i >= 0 && j >= 0 && i < LM.w && j < LM.h) lmData[j * LM.w + i] += a; };

    // ---------- the route: in over the harbour past the statue, the Battery, the Brooklyn Bridge, up through Midtown, out over the park ----------
    const ROUTE = [[-3350, 150, 7200], [-2700, 135, 6200], [-2180, 118, 5450], [-1500, 150, 4500], [-600, 230, 3500], [-520, 330, 2700], [-250, 310, 2070], [600, 200, 2040], [1500, 135, 2620], [1980, 150, 1900], [1950, 190, 800],
      [1500, 240, -500], [800, 300, -1700], [160, 340, -2600], [40, 320, -3250], [-230, 280, -3800], [-330, 330, -4420], [-370, 210, -5200], [-380, 110, -6100], [-375, 85, -7200], [-375, 105, -8100], [-375, 130, -8750]];
    const path = makePath(ROUTE, { samples: 640 }), LEN = path.length, uAt = (i) => { let best = 0, bd = 1e12; for (let k = 0; k <= 400; k++) { const p = path.pointAt(k / 400, _p), d = (p.x - ROUTE[i][0]) ** 2 + (p.z - ROUTE[i][2]) ** 2; if (d < bd) { bd = d; best = k / 400; } } return best; };
    // the route as a string of places 30 m apart: a lot within reach of it is built no higher than 60 m under it
    const routePts = []; for (let d = 0; d <= LEN; d += 30) { const q = path.posAtDist(d, new THREE.Vector3()); routePts.push(q.x, q.y, q.z); }
    const ceilingAt = (x, z, reach) => { let lim = 1e9; for (let k = 0; k < routePts.length; k += 3) { const dx = routePts[k] - x, dz = routePts[k + 2] - z; if (dx * dx + dz * dz < reach * reach) lim = Math.min(lim, routePts[k + 1] - 60); } return lim; };
    // ---------- the buildings: instances of one box ----------
    const B = { m: [], dim: [], info: [], n: 0 };
    // HOW HIGH THE ROOFS STAND, for whoever asks (roofAt, handed out with the world): the jet's fight keeps its enemies
    // above them and stops shots at them (core/arena.js). Two pictures: a fine one, a cell 20 m, marked only where a
    // cell's middle is inside a building, so the streets stay open; and a wide one, a cell 100 m, the highest in it.
    const RF = { x0: -7000, z0: -19200, c: 20, w: 950, h: 1850 }, RW = { c: 100, w: 190, h: 370 };   // (out to Flushing, Coney Island and the north Bronx)
    const roofFine = new Float32Array(RF.w * RF.h), roofWide = new Float32Array(RW.w * RW.h);
    const roofMark = (x, z, w, d, top) => {
      const i0 = Math.max(0, Math.ceil((x - w / 2 - RF.x0) / RF.c - 0.5)), i1 = Math.min(RF.w - 1, Math.floor((x + w / 2 - RF.x0) / RF.c - 0.5)), j0 = Math.max(0, Math.ceil((z - d / 2 - RF.z0) / RF.c - 0.5)), j1 = Math.min(RF.h - 1, Math.floor((z + d / 2 - RF.z0) / RF.c - 0.5));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * RF.w + i; if (top > roofFine[k]) roofFine[k] = top; }
      const a0 = Math.max(0, Math.floor((x - w / 2 - RF.x0) / RW.c)), a1 = Math.min(RW.w - 1, Math.floor((x + w / 2 - RF.x0) / RW.c)), b0 = Math.max(0, Math.floor((z - d / 2 - RF.z0) / RW.c)), b1 = Math.min(RW.h - 1, Math.floor((z + d / 2 - RF.z0) / RW.c));
      for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) { const k = j * RW.w + i; if (top > roofWide[k]) roofWide[k] = top; }
    };
    const roofAt = (x, z, wide) => { const g = wide ? RW : RF, i = Math.floor((x - RF.x0) / g.c), j = Math.floor((z - RF.z0) / g.c); return i < 0 || j < 0 || i >= g.w || j >= g.h ? 0 : (wide ? roofWide : roofFine)[j * g.w + i]; };
        // style: 0 brick, 1 limestone, 2 glass, 3 pale grid, 4 plain brick slab, 5 a landmark softly floodlit, 6 its lit crown
    const addB = (x, z, w, d, y0, h, yaw, style, lit, shade) => {
      if (w < 3 || d < 3 || h < 3) return;
      _m.compose(_p.set(x, y0, z), _q.setFromAxisAngle(UP, yaw || 0), _s.set(w, h, d));
      for (let i = 0; i < 16; i++) B.m.push(_m.elements[i]);
      B.dim.push(w, h, d); B.info.push(R() * 100, style, lit, shade); B.n++;
      lmAdd(x, z, Math.min(w * d * (y0 + h), 400000) * lit * 0.00002);
      roofMark(x, z, w, d, y0 + h);
    };
    const bump = (v, c, w) => Math.exp(-((v - c) / w) * ((v - c) / w));
    // how tall the city is about a place: its usual height, and how likely a tower is
    const skyline = (x, z) => {
      const mid = bump(z, -3750, 950) * bump(x, -120, 950), fidi = bump(z, 2480, 560) * bump(x, -80, 620), hy = bump(z, -2650, 320) * bump(x, -1380, 260);
      const row = bump(z, -4610, 150) * bump(x, -250, 800), upper = z < zOf(59) && z > zOf(110) ? 1 : 0, chelsea = z < zOf(14) && z > zOf(30) ? 1 : 0, north = z < zOf(110) ? 1 : 0;
      const usual = 19 + 5 * R() + 24 * upper + 12 * chelsea + 115 * mid + 125 * fidi + 70 * hy + 50 * row - 2 * north;
      return { usual, tower: 0.015 + 0.55 * mid + 0.6 * fidi + 0.7 * hy + 0.55 * row + 0.03 * upper, mid, fidi, north };
    };
    const inPark = (x, z, pad = 0) => PARKS.some((p) => x > p[0] - pad && x < p[1] + pad && z > p[2] - pad && z < p[3] + pad);
    const KEEP_OUT = [];   // footprints of the landmarks [x0, x1, z0, z1]: the ordinary city leaves them free
    const taken = (x, z, w, d) => KEEP_OUT.some((k) => x + w / 2 > k[0] && x - w / 2 < k[1] && z + d / 2 > k[2] && z - d / 2 < k[3]);
    const tanks = [];      // roofs that carry a wooden water tank
    // one building on its lot: the ordinary fabric, or a tower with setbacks
    const raise = (x, z, w, d, S, boost = 1) => {
      if (!inside(MANHATTAN, x, z) || !inside(MANHATTAN, x - w / 2, z) || !inside(MANHATTAN, x + w / 2, z) || inPark(x, z, 4) || taken(x, z, w, d)) return;
      const r = R(), tower = R() < S.tower * 0.5 && Math.min(w, d) > 22;
      let h = S.usual * (0.6 + 0.8 * r * r + 0.25 * R()) * boost;
      if (tower) h = Math.min(S.usual * (1.5 + 1.4 * R()), 330);
      if (S.north && R() < 0.035) h = 52 + 14 * R();   // a housing block among the walk-ups
      h = Math.max(10, Math.min(h, ceilingAt(x, z, Math.max(w, d) * 0.5 + 45)));
      const lit = clamp(0.1 + 0.34 * R() * R() * 2 + (h > 100 ? 0.08 : 0), 0.06, 0.6), shade = S.usual * 0.85;
      if (h > 75) {
        const glass = R() < (S.fidi > 0.3 ? 0.5 : 0.62), style = glass ? 2 : R() < 0.75 ? 1 : 3;
        if (glass && R() < 0.55) addB(x, z, w * 0.82, d * 0.82, 0, h, 0, 2, lit * 0.6, shade);   // a plain glass slab on a plaza
        else {   // base, shaft and crown, each stepping in
          const a = 0.2 + 0.2 * R(), b = 0.62 + 0.2 * R();
          const lt = style === 2 ? lit * 0.6 : lit;
          addB(x, z, w, d, 0, h * a, 0, style, lt, shade);
          addB(x, z, w * 0.8, d * 0.8, h * a, h * (b - a), 0, style, lt, shade);
          addB(x, z, w * 0.58, d * 0.58, h * b, h * (1 - b), 0, style, lt, shade);
          if (R() < 0.3) addB(x, z, w * 0.2, d * 0.2, h, h * 0.09, 0, 3, 0.05, shade);
        }
      } else {
        const style = h > 48 ? (R() < 0.5 ? 1 : R() < 0.5 ? 3 : 0) : S.north && h > 45 ? 4 : R() < 0.72 ? 0 : 1;
        addB(x, z, w, d, 0, h, 0, style, lit, shade);
        if (h > 22 && h < 70 && tanks.length < 2600 && z > zOf(125) && R() < 0.16) tanks.push([x + (R() - 0.5) * w * 0.4, h, z + (R() - 0.5) * d * 0.4]);
      }
    };
    // one block of the grid, cut into lots: tall ones at its avenue ends, two rows back to back between them
    const blockOut = (x0, x1, z0, z1) => {
      const W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      if (W < 24 || D < 24) return;
      const S = skyline(cx, cz);
      if (S.mid > 0.25 || S.fidi > 0.25 || S.tower > 0.4) {   // a block of towers: a few large lots right through it
        const n = Math.max(1, Math.round(W / (50 + 40 * R())));
        let x = x0; for (let i = 0; i < n; i++) { const w = i === n - 1 ? x1 - x : (W / n) * (0.8 + 0.4 * R()); if (R() < 0.7) raise(x + w / 2, cz, w - 3, D - 2, S); else { raise(x + w / 2, z0 + D * 0.25, w - 3, D / 2 - 3, S); raise(x + w / 2, z1 - D * 0.25, w - 3, D / 2 - 3, S); } x += w; }
        return;
      }
      const end = Math.min(32, W * 0.22), coarse = cz < zOf(125) || detail < 0.9;
      raise(x0 + end / 2, cz, end, D, S, 1.5); raise(x1 - end / 2, cz, end, D, S, 1.5);
      let x = x0 + end; const stop = x1 - end, rowD = (D - 9) / 2;
      while (x < stop - 6) {
        const w = Math.min(stop - x, (coarse ? 34 : 16) + (coarse ? 30 : 26) * R());
        if (coarse) raise(x + w / 2, cz, w, D - 2, S);
        else { raise(x + w / 2, z0 + rowD / 2, w, rowD, S); raise(x + w / 2, z1 - rowD / 2, w, rowD, S); }
        x += w;
      }
    };

    // ---------- the landmarks ----------
    const lm = mesher();   // their spires, crowns and the tapering towers
    const STEEL = [0.62, 0.64, 0.66], STONE = [0.6, 0.56, 0.48], GLASS = [0.2, 0.32, 0.42], COPPER = [0.3, 0.62, 0.5];
    const keep = (x, z, w, d, pad = 8) => KEEP_OUT.push([x - w / 2 - pad, x + w / 2 + pad, z - d / 2 - pad, z + d / 2 + pad]);
    const beacons = [];   // [x, y, z, r, g, b, size, blink]
    const tiers = (x, z, list, style, lit, top = 6) => { keep(x, z, list[0][0], list[0][1]); let y = 0; list.forEach((t, i) => { addB(x, z, t[0], t[1], y, t[2], 0, i === list.length - 1 && top ? top : style, lit, 0); y += t[2]; }); return y; };
    {
      // the Empire State Building: Fifth Avenue at 34th Street
      const ex = -80, ez = (zOf(34) + zOf(33)) / 2;
      let y = tiers(ex, ez, [[128, 57, 25], [104, 50, 55], [84, 44, 170], [70, 38, 50], [54, 32, 40], [36, 26, 28]], 5, 0.5);
      lm.lathe(ex, ez, [[10, y], [8, y + 22], [5.5, y + 32], [5.5, y + 44], [2.2, y + 52], [0.6, y + 75], [0, y + 76]], 12, [1, 0.93, 0.8], 2.2);
      beacons.push([ex, y + 77, ez, 1, 0.2, 0.15, 9, 1.3]);
      // the Chrysler Building: Lexington Avenue at 42nd Street
      const kx = 470, kz = (zOf(43) + zOf(42)) / 2;
      y = tiers(kx, kz, [[62, 58, 30], [52, 50, 165], [42, 40, 40], [32, 32, 22]], 1, 0.45, 0);
      for (let i = 0; i < 7; i++) { const w0 = 30 - i * 3.8, w1 = 30 - (i + 1) * 3.8; lm.frustum(kx, kz, y + i * 6.2, y + i * 6.2 + 4.6, w0, w0, w1 + 1.4, w1 + 1.4, 0, STEEL, 0.25); lm.frustum(kx, kz, y + i * 6.2 + 4.6, y + (i + 1) * 6.2, w1 + 1.4, w1 + 1.4, w1, w1, 0, [1, 0.97, 0.9], 3.2); }
      lm.lathe(kx, kz, [[1.6, y + 43], [0.5, y + 58], [0, y + 76]], 6, STEEL, 0.4); beacons.push([kx, y + 77, kz, 1, 0.2, 0.15, 6, 1.7]);
      // One World Trade Center: a square that turns an eighth as it rises
      const wx = -930, wz = 2180; keep(wx, wz, 70, 70, 30);
      addB(wx, wz, 62, 62, 0, 56, 0, 2, 0.3, 0);
      lm.frustum(wx, wz, 56, 417, 62, 62, 62, 62, 0, GLASS, -1, true); roofMark(wx, wz, 56, 56, 417);
      lm.lathe(wx, wz, [[14, 417], [14, 422], [3, 424], [1.6, 470], [0.5, 540], [0, 541]], 10, [0.85, 0.9, 1], 1.2); beacons.push([wx, 543, wz, 1, 1, 1, 12, 2.3]);
      KEEP_OUT.push([-1010, -690, 2130, 2470]);   // the memorial plaza
      // the slender towers of 57th Street
      const z57 = (zOf(58) + zOf(57)) / 2;
      tiers(200, (zOf(57) + zOf(56)) / 2, [[29, 29, 426]], 3, 0.4, 0);
      tiers(-565, z57, [[48, 36, 300], [34, 28, 172]], 2, 0.4, 0); tiers(-300, z57, [[19, 26, 300], [19, 19, 80], [12, 12, 55]], 1, 0.4, 0); tiers(-420, z57, [[32, 56, 306]], 2, 0.45, 0);
      // One Vanderbilt and the tower at Sixth Avenue and 42nd Street, both tapering to a spire
      const taper = (x, z, w, d, h, tw, td, spire, col = GLASS) => { keep(x, z, w, d); roofMark(x, z, (w + tw) / 2, (d + td) / 2, h); lm.frustum(x, z, 0, h, w, d, tw, td, 0, col, -1); lm.lathe(x, z, [[tw * 0.16, h], [0.7, h + spire * 0.6], [0, h + spire]], 6, [0.9, 0.93, 1], 1.5); beacons.push([x, h + spire + 2, z, 1, 0.2, 0.15, 7, 1 + R()]); };
      taper(170, (zOf(43) + zOf(42)) / 2, 62, 58, 400, 30, 28, 27); taper(-310, (zOf(43) + zOf(42)) / 2, 72, 56, 290, 42, 34, 76);
      tiers(-125, (zOf(50) + zOf(49)) / 2, [[100, 32, 200], [80, 27, 40], [60, 22, 20]], 1, 0.55, 5);              // the slab at Rockefeller Center
      tiers(285, (zOf(45) + zOf(44)) / 2, [[92, 38, 246]], 3, 0.5, 0); tiers(440, (zOf(54) + zOf(53)) / 2, [[48, 48, 248]], 3, 0.45, 0);
      lm.frustum(440, (zOf(54) + zOf(53)) / 2, 248, 279, 48, 48, 48, 2, 0, STEEL, 0.5);                            // the slanted roof on Lexington
      tiers(1185, (zOf(44) + zOf(43)) / 2 + 30, [[24, 88, 154]], 2, 0.6, 0);                                       // the slab by the East River
      // Hudson Yards
      taper(-1330, -2560, 62, 58, 365, 46, 40, 22); tiers(-1330, -2420, [[52, 48, 270]], 2, 0.5, 0); tiers(-1440, -2700, [[50, 46, 308]], 2, 0.45, 0); tiers(-1385, -2830, [[56, 44, 300]], 2, 0.5, 0);
      // downtown
      y = tiers(250, 2650, [[42, 40, 200], [28, 28, 62]], 1, 0.45, 5); lm.lathe(250, 2650, [[5, y], [1, y + 28], [0, y + 29]], 8, [1, 0.95, 0.85], 2);
      y = tiers(100, 2590, [[46, 40, 220]], 1, 0.45, 0); lm.frustum(100, 2590, y, y + 55, 40, 36, 3, 3, 0, COPPER, 0.5); lm.lathe(100, 2590, [[1.2, y + 55], [0, y + 64]], 6, COPPER, 0.6);
      y = tiers(-420, 2230, [[52, 60, 110], [30, 30, 100]], 1, 0.4, 5); lm.frustum(-420, 2230, y, y + 30, 26, 26, 2, 2, 0, COPPER, 0.7);
      tiers(-50, 2120, [[36, 40, 265]], 3, 0.5, 0); tiers(-760, 2520, [[52, 46, 329]], 2, 0.5, 0); tiers(-740, 2650, [[48, 44, 298]], 2, 0.5, 0); tiers(-900, 2020, [[50, 42, 226]], 2, 0.5, 0); tiers(150, 2470, [[62, 36, 248]], 3, 0.55, 0); tiers(-1000, 2620, [[56, 46, 228]], 2, 0.5, 0);
    }

    // ---------- the grid, north of Houston Street ----------
    for (let s = 0; s < 224; s++) {
      const hw0 = MAJOR.includes(s) ? 15 : 9, hw1 = MAJOR.includes(s + 1) ? 15 : 9, z1 = zOf(s) - hw0, z0 = zOf(s + 1) + hw1;
      const xs = [-1705, ...AVE, 1840];
      for (let i = 0; i < xs.length - 1; i++) blockOut(xs[i] + 15, xs[i + 1] - 15, z0, z1);
      if (s % 40 === 39) await ctx.yield();
    }
    // ---------- below Houston Street: small blocks on no grid ----------
    for (let z = 20; z < 3300;) {
      const d = 62 + 46 * R();
      for (let x = -1700; x < 1850;) {
        const w = 70 + 80 * R(), cx = x + w / 2, cz = z + d / 2, S = skyline(cx, cz);
        if (S.fidi > 0.2) raise(cx, cz, w - 12, d - 12, S);
        else { raise(x + w * 0.27, cz, w * 0.5 - 7, d - 12, S); raise(x + w * 0.76, cz, w * 0.5 - 7, d - 12, S); }
        x += w;
      }
      z += d;
    }
    await ctx.yield();
    const manhattanCount = B.n;

    // ---------- across the water: low streets near the shore, and three clusters of towers ----------
    // where the far city stands tall: [x, z, how wide, how high]. Jersey City, downtown Brooklyn, Long Island City,
    // Williamsburg, Hoboken, Flushing, the Hub in the Bronx, Coney Island, St. George, Fordham, Jamaica
    const HUBS = [[-3080, 2350, 650, 240], [3350, 3350, 620, 190], [2650, -4350, 500, 210], [2980, -350, 380, 110], [-2950, -1500, 380, 70], [10300, -6900, 430, 95],
      [1500, -13700, 420, 60], [4300, 16250, 520, 80], [-2150, 12150, 260, 55], [2600, -16200, 380, 70], [9500, 800, 420, 70]];
    // dens: how much of the ground is built. big: how large a lot is (further out the lots are read from higher up)
    const far = (poly, x0, x1, z0, z1, step, dens = 0.62, big = 1) => {
      for (let z = z0; z < z1; z += step) for (let x = x0; x < x1; x += step) {
        const px = x + (R() - 0.5) * step * 0.7, pz = z + (R() - 0.5) * step * 0.7;
        if (!inside(poly, px, pz) || !inside(poly, px + 40, pz) || !inside(poly, px - 40, pz)) continue;
        let hub = 0, top = 0; for (const h of HUBS) { const k = bump(px, h[0], h[2]) * bump(pz, h[1], h[2]); if (k > hub) { hub = k; top = h[3]; } }
        if (R() > dens + hub || farPark(px, pz) || taken(px, pz, 60, 60)) continue;
        // the projects: a handful of the same brick slab, set out in a row among the low streets
        if (hub < 0.12 && R() < 0.014) { const n = 3 + Math.floor(R() * 4), t = R() < 0.5, hh = 44 + 16 * R(); for (let i = 0; i < n; i++) addB(px + (t ? i * 52 : (i % 2) * 34), pz + (t ? (i % 2) * 34 : i * 52), t ? 22 : 58, t ? 58 : 22, 0, hh, 0, 4, 0.3 + 0.2 * R(), 14); continue; }
        const w = (22 + 30 * R()) * big, d = (22 + 30 * R()) * big, tall = hub > 0.25 && R() < hub * 0.6;
        const h = tall ? top * (0.35 + 0.65 * R()) : 9 + 16 * R() + 30 * hub * R();
        addB(px, pz, tall ? w / big : w, tall ? d / big : d, 0, h, R() * 0.5, tall ? (R() < 0.7 ? 2 : 3) : R() < 0.6 ? 0 : 1, 0.2 + 0.45 * R(), 14);
      }
    };

    // ---------- THE OTHER BOROUGHS: what each is known by ----------
    // (a second pass on this world. Brooklyn, Queens, the Bronx, Staten Island and the Jersey shore were a field of
    // lights with low roofs near the water. They are now built far further out, each stands tall where it does, and
    // each has its places: the ballparks under their lights, Coney Island's wheel and tower and beach, the airport's
    // runways, the globe at Flushing, the red arch at Hell Gate, the cranes of the docks, the striped stacks by the
    // river. What moves is further down: trains on the elevated lines, traffic on the highways, airliners in and out
    // of the airport, an airship, fireworks off the beach.)
    // parks and other dark ground [cx, cz, rx, rz, trees]: Prospect Park, Green-Wood, Flushing Meadows, Liberty State
    // Park, Bronx Park, Van Cortlandt Park, Pelham Bay, Forest Park, the Staten Island greenbelt, the airport's field
    const FARPARKS = [[5000, 6500, 720, 1180, 1500], [2950, 6550, 520, 620, 500], [10150, -5200, 760, 1500, 700], [-3350, 4750, 480, 950, 250], [3900, -16300, 700, 1200, 800],
      [900, -19500, 900, 800, 400], [8200, -15800, 1300, 1000, 500], [7300, -1500, 1100, 600, 500], [-4300, 14800, 1400, 1700, 900], [8350, -9580, 1500, 560, 0]];
    const farPark = (x, z) => FARPARKS.some((k) => ((x - k[0]) / k[2]) ** 2 + ((z - k[1]) / k[3]) ** 2 < 1.08);
    const RED = [0.5, 0.13, 0.1], BRICK = [0.42, 0.22, 0.16], WHITE = [0.92, 0.9, 0.85];
    // a ballpark: an oval bowl of seats about a field that glows under its lights, eight banks of lights on its rim
    const stadium = (x, z, rx, rz, h, wall, field) => {
      keep(x, z, rx * 2, rz * 2, 40); roofMark(x, z, rx * 1.5, rz * 1.5, h);
      lm.lathe(x, z, [[rx, 0], [rx, h], [rx * 0.94, h], [rx * 0.62, h * 0.16], [rx * 0.6, 0]], 28, wall, 0.14, 1, rz / rx);
      lm.lathe(x, z, [[rx * 1.005, h * 0.82], [rx * 1.005, h * 0.9]], 28, WHITE, 1.4, 1, rz / rx);                 // a band of light round the top
      lm.lathe(x, z, [[rx * 0.6, 3.2], [0, 3.2]], 22, field, 2.4, 1, rz / rx);
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + 0.39, px = x + Math.cos(a) * rx * 1.03, pz = z + Math.sin(a) * rz * 1.03; lm.beam([px, h * 0.5, pz], [px, h + 24, pz], 3, 3, [0.3, 0.3, 0.32]); lm.box(px, h + 28, pz, 18, 8, 4, -a + Math.PI / 2, [1, 0.97, 0.9], 3.9); beacons.push([px, h + 28, pz, 1, 0.97, 0.9, 22, 0]); }
    };
    // a dockside crane: four legs, a cab, a boom out over the water
    const crane = (x, z, out, col) => {
      for (const [a, b] of [[-9, -12], [9, -12], [-9, 12], [9, 12]]) lm.beam([x + a, 0, z + b], [x + a, 52, z + b], 2.2, 2.2, col);
      lm.box(x, 55, z, 22, 6, 28, 0, col, 0.1); lm.beam([x - out * 30, 60, z], [x + out * 62, 66, z], 3, 3, col); lm.beam([x, 60, z], [x, 84, z], 2, 2, col); lm.beam([x, 84, z], [x + out * 62, 66, z], 0.8, 0.8, col);
      beacons.push([x, 86, z, 1, 0.2, 0.15, 5, 1.2 + R()]); beacons.push([x + out * 60, 62, z, 1, 0.85, 0.6, 5, 0]);
    };
    {
      // BROOKLYN: the dark tower downtown and the old bank's clock tower, the arena, the arch at the park's gate, the docks
      let y = tiers(3430, 3560, [[42, 42, 205], [32, 32, 90], [20, 20, 30]], 2, 0.3, 0); beacons.push([3430, y + 4, 3560, 1, 0.2, 0.15, 8, 1.6]);
      y = tiers(3950, 4230, [[42, 36, 112], [24, 24, 34]], 1, 0.4, 5); lm.lathe(3950, 4230, [[11, y], [8, y + 9], [0, y + 14]], 8, [0.75, 0.6, 0.25], 0.9);
      for (const s2 of [-1, 1]) beacons.push([3950 + s2 * 12.5, y - 12, 4230, 1, 0.9, 0.7, 7, 0]);                       // its clock faces
      tiers(3250, 3250, [[36, 46, 180]], 2, 0.5, 0); tiers(3560, 3200, [[40, 36, 165]], 3, 0.5, 0); tiers(3150, 3600, [[34, 34, 150]], 2, 0.45, 0);
      keep(3900, 4520, 220, 180, 20); roofMark(3900, 4520, 150, 110, 38);
      lm.lathe(3900, 4520, [[98, 0], [104, 14], [96, 30], [62, 38], [34, 38]], 26, [0.32, 0.19, 0.11], 0.12, 1, 0.74); lm.lathe(3900, 4520, [[34, 37], [30, 33], [0, 33]], 18, [1, 0.9, 0.75], 1.6, 1, 0.74);   // the arena, and the light in its oculus
      lm.box(4520, 13, 5180, 26, 26, 12, 0.5, STONE, 0.9); lm.box(4520, 28, 5180, 14, 5, 8, 0.5, COPPER, 0.8);             // the arch
      for (let i = 0; i < 4; i++) crane(1720 + i * 12, 4250 + i * 190, -1, [0.2, 0.36, 0.56]);                             // Red Hook
      for (let i = 0; i < 3; i++) crane(2330 + i * 150, 1450 - i * 60, -1, [0.5, 0.5, 0.52]);                              // the Navy Yard
      // CONEY ISLAND: the wheel, the red tower with its wide top, the old coaster, the boardwalk's lamps, the lights of the park
      const wx = 4300, wz = 16660, wy = 30, wr = 24, LUNA = [[1, 0.2, 0.35], [0.2, 0.6, 1], [1, 0.8, 0.2], [0.3, 1, 0.5], [1, 0.4, 0.9], [1, 1, 1], [1, 0.45, 0.1]];
      for (const s2 of [-4, 4]) { lm.beam([wx - 14, 0, wz + s2], [wx, wy, wz + s2], 1.6, 1.6, WHITE, 0.5); lm.beam([wx + 14, 0, wz + s2], [wx, wy, wz + s2], 1.6, 1.6, WHITE, 0.5); }
      for (let k = 0; k < 16; k++) {
        const a0 = k / 16 * 6.2832, a1 = (k + 1) / 16 * 6.2832, P0 = [wx + Math.cos(a0) * wr, wy + Math.sin(a0) * wr, wz], P1 = [wx + Math.cos(a1) * wr, wy + Math.sin(a1) * wr, wz];
        lm.beam(P0, P1, 0.9, 0.9, WHITE, 1.2); lm.beam([wx, wy, wz], P0, 0.5, 0.5, WHITE, 0.8); lm.box(P0[0], P0[1] - 2.4, wz, 3, 3, 3, 0, k % 2 ? [1, 0.25, 0.2] : [0.25, 0.5, 1], 2.2);
        beacons.push([P0[0], P0[1], wz, k % 3 === 0 ? 1 : 0.3, k % 3 === 1 ? 1 : 0.4, k % 3 === 2 ? 1 : 0.3, 4.5, -(2 + k * 0.4)]);
      }
      lm.lathe(3880, 16690, [[5, 0], [1.6, 74], [0.9, 78]], 8, RED, 0.9); lm.lathe(3880, 16690, [[17, 77], [17, 79], [2, 81]], 12, RED, 1.2);
      for (let k = 0; k < 12; k++) beacons.push([3880 + Math.cos(k / 12 * 6.283) * 17, 80, 16690 + Math.sin(k / 12 * 6.283) * 17, 1, 0.95, 0.8, 4, -(3 + k * 0.3)]);
      for (let k = 0, prev = null; k <= 40; k++) { const t = k / 40, a = t * 6.2832, P = [4760 + Math.cos(a) * 150, 9 + 9 * (1 + Math.sin(a * 4 + 1)) + 6 * Math.sin(a), 16640 + Math.sin(a) * 34]; if (prev) { lm.beam(prev, P, 1.4, 0.9, WHITE, 0.9); if (k % 2) lm.beam([P[0], 0, P[2]], P, 0.7, 0.7, WHITE, 0.3); } prev = P; }   // the coaster
      for (let x = 2500; x < 6200; x += 42) beacons.push([x, 9, 16790 + (x - 2500) * 0.045, 1, 0.74, 0.44, 3.4, 0]);                                 // the boardwalk
      for (let i = 0; i < 110; i++) { const c = LUNA[Math.floor(R() * LUNA.length)]; beacons.push([3700 + R() * 1300, 5 + R() * 26, 16560 + R() * 190, c[0], c[1], c[2], 3.2, -(2 + 7 * R())]); }
    }
    {
      // QUEENS: the towers at the river, the striped stacks, the ballpark and the tennis bowl, the globe, the airport
      tiers(2720, -4520, [[38, 38, 232]], 2, 0.5, 0); tiers(2560, -4180, [[36, 62, 200]], 2, 0.5, 0); tiers(2840, -4260, [[34, 40, 170]], 2, 0.45, 0);
      for (let i = 0; i < 3; i++) { const sx = 2260 + i * 46, sz = -5640; keep(sx, sz, 20, 20, 6); for (let b = 0; b < 7; b++) lm.lathe(sx, sz, [[7.5 - b * 0.42, b * 19], [7.5 - (b + 1) * 0.42, (b + 1) * 19]], 10, b % 2 ? WHITE : RED, 0.5); beacons.push([sx, 136, sz, 1, 0.2, 0.15, 7, 1.1 + i * 0.3]); }
      stadium(9800, -6350, 150, 132, 38, BRICK, [0.12, 0.5, 0.14]); stadium(10160, -5120, 86, 86, 40, [0.24, 0.3, 0.5], [0.1, 0.3, 0.62]);
      // the globe of steel, in its ring of fountains, and the three round towers beside it
      const gx = 10080, gz = -5640, gr = 19, prof = []; for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i / 8 * Math.PI; prof.push([Math.max(0.01, Math.cos(a) * gr), 31 + Math.sin(a) * gr]); }
      lm.lathe(gx, gz, prof, 14, STEEL, 0.45); lm.lathe(gx, gz, [[5, 0], [3, 12]], 6, STEEL, 0.4);
      for (let k = 0; k < 3; k++) for (let j = 0; j < 20; j++) { const a0 = j / 20 * 6.2832, a1 = (j + 1) / 20 * 6.2832, rr = gr + 5 + k * 4, tl = 0.5 + k * 0.5, q = (a) => [gx + Math.cos(a) * rr, 31 + Math.sin(a) * rr * Math.sin(tl), gz + Math.sin(a) * rr * Math.cos(tl)]; lm.beam(q(a0), q(a1), 0.7, 0.7, STEEL, 1.1); }
      for (let k = 0; k < 24; k++) beacons.push([gx + Math.cos(k / 24 * 6.283) * 44, 4, gz + Math.sin(k / 24 * 6.283) * 44, 0.7, 0.88, 1, 4, 0]);
      for (const [dx, dz, h2] of [[150, 110, 68], [176, 132, 52], [128, 138, 38]]) { lm.lathe(gx + dx, gz + dz, [[3, 0], [3, h2]], 8, STONE, 0.3); lm.lathe(gx + dx, gz + dz, [[13, h2], [14, h2 + 3], [0, h2 + 5]], 12, STONE, 0.5); }
      // the airport: its terminal, its tower, and the lights of two runways
      lm.box(8050, 9, -9210, 520, 18, 60, 0.05, [0.4, 0.42, 0.46], 0.16); lm.box(8050, 5, -9300, 300, 10, 40, 0.05, [0.3, 0.32, 0.36], -1); keep(8050, -9240, 560, 160, 10);
      lm.lathe(8480, -9230, [[5, 0], [4, 52], [9, 58], [9, 64], [0, 66]], 10, [0.6, 0.62, 0.66], 0.5); beacons.push([8480, 68, -9230, 0.4, 1, 0.5, 9, 1.0]);
    }
    {
      // THE BRONX: the ballpark across the Harlem River, the towers of the great housing estate far to the north-east
      stadium(1150, -13060, 152, 132, 42, [0.62, 0.6, 0.55], [0.12, 0.5, 0.14]);
      for (let i = 0; i < 16; i++) { const cx = 7250 + (i % 4) * 150 + Math.floor(i / 4) * 40, cz = -15250 + Math.floor(i / 4) * 170 + (i % 2) * 40; keep(cx, cz, 30, 70, 10); addB(cx, cz, i % 3 ? 24 : 62, i % 3 ? 62 : 24, 0, 78 + 26 * R(), 0, 4, 0.42, 14); }
      // STATEN ISLAND: the ferry's hall, and the wooded hills behind the shore
      lm.box(-1790, 9, 12300, 170, 16, 72, 0.35, [0.3, 0.42, 0.48], 0.7); keep(-1790, 12300, 200, 110, 10);
      lm.lathe(-4300, 14800, [[1500, 2.4], [1050, 42], [520, 96], [150, 122], [0, 126]], 16, [0.035, 0.07, 0.035], 0, 1, 1.25);
      // THE JERSEY SHORE: two tall ones at the water's edge, the port's cranes, the cliffs up the river
      tiers(-3040, 2300, [[44, 44, 272]], 2, 0.5, 0); const gy = tiers(-2930, 2560, [[52, 44, 222]], 2, 0.5, 0); lm.frustum(-2930, 2560, gy, gy + 18, 52, 44, 52, 4, 0, GLASS, -1);
      tiers(-3180, 2040, [[40, 40, 190]], 2, 0.45, 0); tiers(-3000, 2820, [[38, 44, 160]], 3, 0.5, 0);
      for (let i = 0; i < 5; i++) crane(-3420, 6700 + i * 210, 1, [0.55, 0.3, 0.12]);
      for (let i = 0; i < 9; i++) { const z0 = -15300 - i * 1100; lm.frustum(-2760 - i * 18, z0, 2, 82 + 22 * Math.sin(i * 1.7), 430, 1150, 250, 1000, 0.05, [0.07, 0.085, 0.06], 0); }
    }

    const farStep = detail < 0.9 ? 110 : 82, wide = detail < 0.9 ? 190 : 150;
    far(JERSEY, -5600, -2200, -6500, 8200, farStep); far(JERSEY, -9000, -5600, -9000, 9000, wide, 0.5, 1.7); await ctx.yield();
    far(LONG_ISLAND, 1000, 5600, -9400, 8200, farStep); await ctx.yield();
    far(LONG_ISLAND, 5600, 11600, -10600, 8200, wide, 0.52, 1.7); far(LONG_ISLAND, 800, 9000, 8200, 17000, wide * 0.85, 0.55, 1.5); await ctx.yield();
    far(BRONX, -900, 4200, -14500, -9700, farStep * 1.15); far(BRONX, -1200, 9000, -19000, -14500, wide, 0.5, 1.7); far(BRONX, 4200, 9000, -14500, -10900, wide, 0.5, 1.7);
    far(STATEN, -6200, -1500, 10400, 16800, wide, 0.4, 1.5);
    // (closer set where the fight goes: about Coney Island, Flushing and the ballpark in the Bronx)
    far(LONG_ISLAND, 2400, 6400, 14300, 16760, 96, 0.5, 1.1); far(LONG_ISLAND, 8600, 11500, -8300, -4300, 100, 0.45, 1.1); far(BRONX, 300, 2600, -14400, -11900, 100, 0.35, 1.1);
    far(ROOSEVELT, 1650, 1890, -6750, -3700, 60);
    await ctx.yield();

    // the instanced mesh, in two parts (the island, and what is across the water)
    const boxGeo = new THREE.BoxGeometry(1, 1, 1); boxGeo.translate(0, 0.5, 0);
    const buildingMat = mat({
      vertexShader: /* glsl */`attribute vec3 aDim; attribute vec4 aInfo; varying vec3 vW; varying vec3 vL; varying vec3 vN; varying vec3 vDim; varying vec4 vInfo;
      void main(){ vL = position; vDim = aDim; vInfo = aInfo; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`varying vec3 vW; varying vec3 vL; varying vec3 vN; varying vec3 vDim; varying vec4 vInfo; ${COMMON}
      void main(){
        vec3 n = normalize(vN); float seed = vInfo.x, style = vInfo.y, lit = vInfo.z, shade = vInfo.w;
        vec3 V = normalize(vW - cameraPosition);
        float y = vL.y * vDim.y, h1 = fract(seed * 7.13), h2 = fract(seed * 13.7), h3 = fract(seed * 29.3);
        bool glassy = style > 1.5 && style < 2.5, grid = style > 2.5 && style < 3.5;
        vec3 wall = style < .5 ? mix(vec3(.22, .09, .06), vec3(.36, .2, .13), h1) : style < 1.5 ? mix(vec3(.3, .26, .2), vec3(.46, .42, .35), h1)
          : glassy ? mix(vec3(.03, .045, .07), vec3(.08, .1, .13), h1) : grid ? mix(vec3(.3, .31, .33), vec3(.5, .5, .49), h1)
          : style < 4.5 ? mix(vec3(.26, .14, .1), vec3(.33, .22, .15), h1) : vec3(.5, .46, .38);
        // the low sun reaches only what stands above its neighbours
        float sunVis = smoothstep(shade * .7, shade * 1.3 + 10., vW.y);
        vec3 light = uSunCol * max(dot(n, uSun), 0.) * sunVis + uAmb * (.62 + .38 * n.y) + uWarm * .1 * max(dot(normalize(n.xz + vec2(1e-5)), normalize(uSun.xz)), 0.) * (1. - abs(n.y));
        vec3 col, em = vec3(0.);
        if (n.y > .5) {   // the roof
          vec2 ru = vec2(vL.x * vDim.x, vL.z * vDim.z), rh = vDim.xz * .5 - abs(ru);
          float edge = 1. - smoothstep(.5, 1.1, min(rh.x, rh.y));                       // the parapet
          vec2 rc = floor(ru / 7. + seed), rf2 = fract(ru / 7. + seed); float rr = hash21(rc + seed);
          float hut = step(.72, rr) * step(.2, rf2.x) * step(rf2.x, .8) * step(.25, rf2.y) * step(rf2.y, .75) * step(3.5, min(rh.x, rh.y));   // bulkheads, tanks, plant
          vec3 tar = mix(vec3(.05, .05, .055), h2 > .7 ? vec3(.14, .14, .145) : vec3(.1, .08, .068), step(.45, h2)) * (.8 + .4 * vnoise(ru / 9. + seed));
          col = mix(tar, tar * 1.7 + .015, max(edge, hut * .7)) * (uAmb * 1.5 + uSunCol * max(uSun.y, 0.) * .9 + uSunCol * .2 * sunVis);
          em = vec3(1., .75, .45) * step(.965, rr) * hut * uNight * 1.2;
        } else {
          float u = abs(n.x) > .5 ? vL.z * vDim.z : vL.x * vDim.x;
          float fh = (glassy || grid) ? 4.1 : 3.4 + h2 * .7, bw = glassy ? 1.6 + h3 * 1.6 : 2.9 + h3 * 2.4;
          vec2 g = vec2(u / bw, y / fh), cell = floor(g), f = fract(g);
          float face = n.x > .5 ? 1. : n.x < -.5 ? 2. : n.z > .5 ? 3. : 4.;
          float r = hash21(cell + seed);
          vec2 wsz = glassy ? vec2(.9, .86) : grid ? vec2(.76, .7) : vec2(.5, .58);
          vec2 d = abs(f - .5) * 2., aa = fwidth(g) * 1.5;
          float win = (1. - smoothstep(wsz.x - aa.x, wsz.x + aa.x, d.x)) * (1. - smoothstep(wsz.y - aa.y, wsz.y + aa.y, d.y));
          vec3 Rv = reflect(V, n);
          vec3 glass = skyCol(vec3(Rv.x, abs(Rv.y) * .6 + .04, Rv.z)) * (glassy ? .5 : .22) * (.55 + 1.6 * pow(1. - max(dot(-V, n), 0.), 3.));
          glass += uSunCol * pow(max(dot(Rv, uSun), 0.), 40.) * (glassy ? 1.3 : .4) * sunVis;
          vec3 wl = wall * light;
          wl += wall * vec3(1., .55, .25) * uNight * .5 * exp(-y / 14.);            // the street's own light on the lower floors
          wl *= mix(.55, 1., smoothstep(0., 26., y));
          // far off, a floor is finer than a pixel: the wall takes its mean look, so the city does not shimmer
          float area = wsz.x * wsz.y, lod; vec3 rm = rooms(g, vec2(seed * 9.17 + face * 17., seed * 3.71), lit, wsz, glassy ? 1. : 2., lod);
          col = mix(mix(wl, glass, win), mix(wl, glass, area), lod);
          em = rm * uNight;
          em += vec3(1., .68, .36) * uNight * .55 * step(y, 4.6) * (.3 + .7 * hash21(vec2(cell.x, seed))) * (1. - lod * .6);   // shop fronts
          if (style > 4.5) em += wall * vec3(1., .84, .62) * uNight * (style > 5.5 ? 2.1 : .5) * (1. - win * .5);            // floodlit stone
        }
        gl_FragColor = vec4(haze(col + em, vW), 1.);
      }`,
    });
    const instanced = (from, to) => {
      const n = to - from, g = boxGeo.clone(), mesh = new THREE.InstancedMesh(g, buildingMat, n);
      mesh.instanceMatrix.array.set(B.m.slice(from * 16, to * 16)); mesh.instanceMatrix.needsUpdate = true;
      g.setAttribute('aDim', new THREE.InstancedBufferAttribute(new Float32Array(B.dim.slice(from * 3, to * 3)), 3));
      g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(new Float32Array(B.info.slice(from * 4, to * 4)), 4));
      mesh.frustumCulled = false; mesh.raycast = () => {};   // (forty thousand boxes are not asked one by one what a ray hits)
      scene.add(mesh); return mesh;
    };
    instanced(0, manhattanCount); instanced(manhattanCount, B.n);
    await ctx.yield();

    // the picture of the city's light, softened
    { const t = new Float32Array(lmData.length), w = LM.w, h = LM.h;
      for (let pass = 0; pass < 2; pass++) { for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; t[k] = (lmData[k] * 4 + lmData[k - 1] + lmData[k + 1] + lmData[k - w] + lmData[k + w]) / 8; } lmData.set(t); } }
    const lmBytes = new Uint8Array(lmData.length); for (let i = 0; i < lmData.length; i++) lmBytes[i] = Math.min(255, Math.round(255 * (1 - Math.exp(-lmData[i] * 1.4))));
    const lightMap = new THREE.DataTexture(lmBytes, LM.w, LM.h, THREE.RedFormat, THREE.UnsignedByteType); lightMap.magFilter = lightMap.minFilter = THREE.LinearFilter; lightMap.needsUpdate = true;

    // ---------- the water ----------
    const water = new THREE.Mesh(new THREE.PlaneGeometry(2 * FAR, 2 * FAR).rotateX(-Math.PI / 2), mat({
      depthWrite: false, depthTest: false, uniforms: { uLM: { value: lightMap }, uLMBox: { value: new THREE.Vector4(LM.x0, LM.z0, LM.x1 - LM.x0, LM.z1 - LM.z0) } },
      vertexShader: WORLD_VERT,
      fragmentShader: /* glsl */`varying vec3 vW; uniform sampler2D uLM; uniform vec4 uLMBox; ${COMMON}
      void main(){
        vec3 v = vW - cameraPosition; float dist = length(v); vec3 V = v / dist;
        vec2 p = vW.xz; float calm = 1. / (1. + dist * .0006);
        vec2 w1 = p * .011 + vec2(uTime * .03, uTime * .021), w2 = p * .06 + vec2(-uTime * .11, uTime * .09), w3 = p * .27 + vec2(uTime * .3, -uTime * .26);
        vec2 gr = vec2(fbm(w1 + vec2(.6, 0.)) - fbm(w1 - vec2(.6, 0.)), fbm(w1 + vec2(0., .6)) - fbm(w1 - vec2(0., .6))) * .9
                + vec2(vnoise(w2 + vec2(.5, 0.)) - vnoise(w2 - vec2(.5, 0.)), vnoise(w2 + vec2(0., .5)) - vnoise(w2 - vec2(0., .5))) * .5
                + vec2(vnoise(w3 + vec2(.5, 0.)) - vnoise(w3 - vec2(.5, 0.)), vnoise(w3 + vec2(0., .5)) - vnoise(w3 - vec2(0., .5))) * .3 * calm;
        vec3 n = normalize(vec3(gr.x * .16, 1., gr.y * .16));
        vec3 Rv = reflect(V, n); Rv.y = abs(Rv.y);
        float fr = .03 + .97 * pow(1. - max(dot(-V, n), 0.), 5.);
        vec3 c = mix(vec3(.004, .012, .022) + uAmb * .04, skyCol(Rv) * .9, fr);
        c += uSunCol * (pow(max(dot(Rv, uSun), 0.), 700.) * 14. + pow(max(dot(Rv, uSun), 0.), 60.) * .35);
        // the city's lights lie on the water as long shaking streaks toward the eye
        vec2 dir = normalize(v.xz), side = vec2(-dir.y, dir.x); float acc = 0.;
        for (int i = 0; i < 6; i++){ float t = 30. + float(i) * (55. + dist * .035); vec2 q = p + dir * t + gr * 220.; acc += texture2D(uLM, (q - uLMBox.xy) / uLMBox.zw).r * (1. - float(i) * .13); }
        float a1 = dot(p, side), a2 = dot(p, dir);
        float streak = pow(vnoise(vec2(a1 * .11, a2 * .007 + uTime * .2)), 3.) * 2.6 + pow(vnoise(vec2(a1 * .03, a2 * .004 - uTime * .1)), 2.) * .9;
        streak *= .45 + 1.1 * vnoise(vec2(a1 * .5, a2 * .12 + uTime * 1.3));
        c += vec3(1., .62, .3) * pow(acc / 5.2, 1.4) * (.1 + streak) * uNight * (.3 + .7 * fr) * .85;
        gl_FragColor = vec4(haze(c, vW), 1.);
      }`,
    }));
    water.frustumCulled = false; water.renderOrder = -18; scene.add(water);

    // ---------- the far shores: a ground of lights ----------
    const flat = (poly, y) => { const sh = new THREE.Shape(poly.map((p) => new THREE.Vector2(p[0], -p[1]))); const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g; };
    // the highways, as straight runs [ax, az, bx, bz]: the Brooklyn-Queens Expressway, the Long Island Expressway, the Grand
    // Central, the Gowanus and the Belt, the Cross Bronx, the Deegan, the Turnpike
    const HWY = [[2400, 2700, 3000, 300], [3000, 300, 3300, -2600], [3300, -2600, 3900, -5200], [2600, -4250, 6500, -3600], [6500, -3600, 11500, -4200], [4200, -8800, 8000, -8700], [8000, -8700, 10700, -6000],
      [2400, 2700, 1750, 8000], [1750, 8000, 1350, 12500], [1350, 12500, 2650, 16250], [2650, 16250, 8500, 16700], [-900, -14900, 2500, -15200], [2500, -15200, 7000, -13800], [1500, -11000, 600, -13500], [600, -13500, 250, -17500],
      [-4300, 9000, -3900, 0], [-3900, 0, -3500, -9000], [5200, -4620, 9500, 800]];
    const RUNWAYS = [[7300, -9930, 9500, -9480], [8700, -10350, 8480, -8780]];
    const shoreMat = mat({
      depthWrite: false, depthTest: false, side: THREE.DoubleSide, vertexShader: WORLD_VERT,
      uniforms: { uPk: { value: new Float32Array(FARPARKS.flatMap((k) => k.slice(0, 4))) }, uHw: { value: new Float32Array(HWY.flat()) }, uRw: { value: new Float32Array(RUNWAYS.flat()) } },
      fragmentShader: /* glsl */`varying vec3 vW; uniform vec4 uPk[10]; uniform vec4 uHw[18]; uniform vec4 uRw[2]; ${COMMON}
      void main(){
        vec2 p = vW.xz; float px = max(fwidth(p.x), fwidth(p.y));
        float region = vnoise(p / 2600. + 11.), ang = floor(region * 5.) * .37 + .2; mat2 rot = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)); vec2 q = rot * p;
        float dark = smoothstep(.56, .7, fbm(p / 1900. + 3.));                      // parks, yards, marsh: places without light
        // the named parks, and the airport's field: an oval each, ragged at the edge
        float park = 0., air = 0.;
        for (int i = 0; i < 10; i++){ vec4 k = uPk[i]; vec2 e = (p - k.xy) / k.zw; float inn = 1. - smoothstep(.86, 1.04, dot(e, e) * (1. + .25 * (vnoise(p / 170. + float(i)) - .5))); if (i < 9) park = max(park, inn); else air = inn; }
        float sand = smoothstep(16792., 16826., p.y) * step(2250., p.x);         // the beach
        dark = max(dark, max(park, max(air, sand)));
        vec3 c = vec3(.03, .032, .036) * (uAmb * 2.2 + uSunCol * max(uSun.y, 0.) * .5) * (.8 + .4 * vnoise(p / 90.));
        c = mix(c, vec3(.018, .035, .02) * (uAmb * 2.2 + uSunCol * max(uSun.y, 0.) * .5), dark);
        c = mix(c, mix(vec3(.03, .075, .028), vec3(.06, .11, .04), fbm(p / 70.)) * (uAmb * 2.4 + uSunCol * max(uSun.y, 0.) * .6), park);
        c = mix(c, vec3(.024, .025, .03) * (uAmb * 2.2 + .01), air);
        c = mix(c, vec3(.21, .19, .14) * (uAmb * 2.2 + uSunCol * max(uSun.y, 0.) * .6 + vec3(1., .7, .4) * uNight * .04), sand);
        // the lake in the big park
        { vec2 e = (p - vec2(5170., 7080.)) / vec2(230., 330.); float lk = 1. - smoothstep(.85, 1., dot(e, e) * (1. + .3 * (vnoise(p / 60.) - .5)));
          if (lk > 0.) { vec3 V = normalize(vW - cameraPosition); vec3 Rv = reflect(V, vec3(0., 1., 0.)); c = mix(c, mix(vec3(.01, .02, .03), skyCol(vec3(Rv.x, abs(Rv.y), Rv.z)), .1 + .9 * pow(1. - abs(V.y), 4.)), lk); dark = max(dark, lk); } }
        // streets: lines of lamps, a fine grid and a wide one
        vec2 a = abs(fract(q / vec2(84., 240.) + .5) - .5) * vec2(84., 240.), b2 = abs(fract(q / 960. + .5) - .5) * 960.;
        float w1 = max(px * .8, 3.5), fine = max(1. - smoothstep(0., w1, a.x), 1. - smoothstep(0., w1, a.y)) * min(1., 5. / w1), wide = max(1. - smoothstep(0., w1 * 2.2, b2.x), 1. - smoothstep(0., w1 * 2.2, b2.y)) * min(1., 9. / w1);
        vec3 lamps = vec3(1., .62, .28) * (fine * .16 + wide * .2 * (.4 + vnoise(p / 700.)));
        // windows and yard lights, one to a small cell, melting into a glow far off
        vec2 cell = floor(p / 26.), f = fract(p / 26.); float r = hash21(cell);
        float dot1 = (1. - smoothstep(0., .16 + px * .03, length(f - vec2(.25 + .5 * fract(r * 7.), .25 + .5 * fract(r * 13.))))) * step(.5, r);
        vec3 lc = mix(vec3(1., .7, .38), vec3(.7, .85, 1.), step(.86, fract(r * 23.)));
        vec3 pts = mix(lc * dot1 * 2.2, vec3(1., .72, .42) * .1, smoothstep(2., 9., px)) * mix(.3, 1., smoothstep(.25, 1.6, px));   // (flown over low, a yard light is a lamp, not a disc)
        c += (lamps + pts) * uNight * (1. - dark * .9);
        // paths of lamps through the parks
        { vec2 lc = floor(p / 38.), lf = fract(p / 38.); float lr = hash21(lc + 5.); c += vec3(1., .78, .5) * (1. - smoothstep(0., .1 + px * .02, length(lf - vec2(.3 + .4 * fract(lr * 3.), .3 + .4 * fract(lr * 7.))))) * step(.82, lr) * park * uNight * 1.6 * (1. - smoothstep(2., 8., px)); }
        // the highways: a dark road, and on each side of it a stream of lamps, white coming and red going
        for (int i = 0; i < 18; i++){ vec4 sg = uHw[i]; vec2 ab = sg.zw - sg.xy; float L = length(ab); vec2 d = ab / L; float t = clamp(dot(p - sg.xy, d), 0., L), acr = dot(p - sg.xy, vec2(-d.y, d.x)), off = length(p - sg.xy - d * t);
          float on = 1. - smoothstep(15., 18. + px, off); if (on <= 0.) continue;
          c = mix(c, vec3(.03, .03, .036) * (uAmb * 2.2 + .01), on * .85);
          float way = acr > 0. ? 1. : -1., u = t / 32. - way * uTime * .95 + float(i) * 3.3, n = floor(u), f = fract(u);
          float car = step(hash21(vec2(n, float(i) * 2. + way)), .6) * (1. - smoothstep(0., .13, abs(f - .5))) * (1. - smoothstep(2.5, 6. + px, abs(abs(acr) - 7.5)));
          vec3 lampc = way > 0. ? vec3(1., .93, .78) * 2.8 : vec3(1., .07, .03) * 2.;
          c += on * (mix(lampc * car, vec3(1., .5, .28) * .36, smoothstep(.6, 2.6, px)) + vec3(1., .62, .3) * .05) * uNight; }
        // the runways: tarmac with a broken white line, and blue lamps about the field
        for (int i = 0; i < 2; i++){ vec4 sg = uRw[i]; vec2 ab = sg.zw - sg.xy; float L = length(ab); vec2 d = ab / L; float t = dot(p - sg.xy, d), acr = abs(dot(p - sg.xy, vec2(-d.y, d.x)));
          float on = step(0., t) * step(t, L) * (1. - smoothstep(22., 24. + px, acr)); c = mix(c, vec3(.02, .02, .024) * (uAmb * 2.4 + .02), on);
          c += vec3(.9, .9, .85) * step(.5, fract(t / 60.)) * (1. - smoothstep(.7, 1.4 + px, acr)) * on * (.05 + .3 * uNight) * (1. - smoothstep(1., 5., px)); }
        if (air > 0.) { vec2 cell = floor(p / 46.), f = fract(p / 46.); c += vec3(.15, .35, 1.) * (1. - smoothstep(0., .12 + px * .03, length(f - .5))) * step(.6, hash21(cell)) * air * uNight * 1.5 * (1. - smoothstep(2., 8., px)); }
        gl_FragColor = vec4(haze(c, vW), 1.);
      }`,
    });
    for (const poly of [JERSEY, LONG_ISLAND, BRONX, STATEN, ROOSEVELT, GOVERNORS]) { const m = new THREE.Mesh(flat(poly, LAND_Y), shoreMat); m.frustumCulled = false; m.renderOrder = -16; scene.add(m); }

    // ---------- the island's ground: streets, lamps, cars, parks ----------
    const parkU = new Float32Array(32); PARKS.forEach((p, i) => parkU.set(p, i * 4));
    const pondU = new Float32Array(16); PONDS.forEach((p, i) => pondU.set(p, i * 4));
    const island = new THREE.Mesh(flat(MANHATTAN, LAND_Y), mat({
      depthWrite: false, depthTest: false, side: THREE.DoubleSide, vertexShader: WORLD_VERT,
      uniforms: { uAve: { value: new Float32Array(AVE) }, uMajor: { value: new Float32Array(MAJOR) }, uParks: { value: parkU }, uPonds: { value: pondU } },
      fragmentShader: /* glsl */`varying vec3 vW; uniform float uAve[16]; uniform float uMajor[13]; uniform vec4 uParks[8]; uniform vec4 uPonds[4]; ${COMMON}
      // the cars of one roadway: along it, across it, which road, which way they run. Each shows white ahead and red behind
      vec3 cars(float along, float across, float id, float dir, float px){
        vec3 c = vec3(0.);
        for (int l = 0; l < 3; l++){
          float lane = (float(l) - 1.) * 3.6, t = along / 24. + dir * uTime * (.42 + .1 * float(l)) + id * 3.7 + float(l) * .37;
          float n = floor(t), f = fract(t) * 24., on = step(hash21(vec2(n, id * 9.1 + float(l))), .5);
          float inLane = 1. - smoothstep(.7, 1.1 + px * .5, abs(across - lane));
          float head = (1. - smoothstep(0., 1.1, abs(f - (dir > 0. ? 11. : 15.5)))), tail = (1. - smoothstep(0., .8, abs(f - (dir > 0. ? 15.5 : 11.))));
          c += on * inLane * (vec3(1., .93, .78) * head * 3.2 + vec3(1., .06, .03) * tail * 2.2);
        }
        // far off the cars are finer than a pixel: the roadway keeps their mean light, a thread of gold and red
        vec3 mean = vec3(1., .45, .28) * .34 * (1. - smoothstep(4., 9., abs(across)));
        return mix(c, mean, smoothstep(.5, 2.4, px));
      }
      void main(){
        vec2 p = vW.xz; float px = max(fwidth(p.x), fwidth(p.y));
        vec3 skyLight = uAmb * 1.6 + uSunCol * max(uSun.y, 0.) * .5;
        // the nearest avenue and the nearest street
        float dA = 1e5, ai = 0.; for (int i = 0; i < 16; i++){ float d = abs(p.x - uAve[i]); if (d < dA){ dA = d; ai = float(i); } }
        float sf = -p.y / ${ST.toFixed(1)}, sn = floor(sf + .5), dS = abs(sf - sn) * ${ST.toFixed(1)}, hw = 9.;
        for (int i = 0; i < 13; i++) if (abs(sn - uMajor[i]) < .5) hw = 15.;
        float gridPart = 1. - smoothstep(-40., 20., p.y);                              // north of Houston Street the grid; south of it, lanes everywhere
        float onAve = (1. - smoothstep(13., 15., dA)) * gridPart, onSt = (1. - smoothstep(hw - 1.5, hw, dS)) * gridPart;
        float road = max(max(onAve, onSt), 1. - gridPart);
        vec3 c = mix(vec3(.05, .046, .042), vec3(.034, .035, .042), road) * skyLight * (.85 + .3 * vnoise(p / 7.));
        // lamps along the kerbs: pools of sodium light
        float poolA = exp(-pow((fract(p.y / 38.) - .5) * 38., 2.) / 70.) * exp(-pow(dA - 11., 2.) / 18.), poolS = exp(-pow((fract(p.x / 46.) - .5) * 46., 2.) / 70.) * exp(-pow(dS - hw + 3., 2.) / 14.);
        float pools = mix(max(poolA * onAve, poolS * onSt) * 1.6, .34 * road, smoothstep(1., 6., px));
        vec3 em = vec3(1., .66, .36) * (pools * .75 + .04 * road) * uNight;
        em += vec3(1., .6, .28) * uNight * .1 * (1. - gridPart) * (.4 + vnoise(p / 30.));
        // the low sun down the cross streets
        c += vec3(.034, .035, .042) * uSunCol * onSt * .5 * max(-uSun.x * sign(1.), 0.) * (1. - onAve);
        // cars: the avenues run one way, turn about; the streets the same
        em += cars(p.y, p.x - uAve[int(ai)], ai, mod(ai, 2.) < .5 ? 1. : -1., px) * onAve * uNight;
        em += cars(p.x, -(sf - sn) * ${ST.toFixed(1)}, sn + 40., mod(sn, 2.) < .5 ? 1. : -1., px) * onSt * (1. - onAve) * uNight * .8;
        // parks
        for (int i = 0; i < 8; i++){ vec4 k = uParks[i];
          float inP = step(k.x, p.x) * step(p.x, k.y) * step(k.z, p.y) * step(p.y, k.w);
          if (inP > .5){
            float gn = fbm(p / 60.); vec3 grass = mix(vec3(.05, .12, .04), vec3(.1, .17, .06), gn) * skyLight * 1.5;
            float path = 1. - smoothstep(0., 3. + px, abs(fbm(p / 150. + 5.) - .5) * 150.);
            grass = mix(grass, vec3(.09, .085, .075) * skyLight, path * .8);
            vec2 lc = floor(p / 34.), lf = fract(p / 34.); float lr = hash21(lc);
            vec3 lampP = vec3(1., .78, .5) * (1. - smoothstep(0., .1 + px * .02, length(lf - vec2(.3 + .4 * fract(lr * 3.), .3 + .4 * fract(lr * 7.))))) * step(.6, lr) * (.5 + path) * 2.;
            c = grass; em = lampP * uNight;
            for (int j = 0; j < 4; j++){ vec4 w = uPonds[j]; vec2 e = (p - w.xy) / w.zw; float rr = dot(e, e) * (1. + .22 * (vnoise(p / 70. + float(j)) - .5));
              if (rr < 1.){ vec3 V = normalize(vW - cameraPosition); vec3 Rv = reflect(V, vec3(0., 1., 0.)); c = mix(vec3(.01, .02, .03), skyCol(vec3(Rv.x, abs(Rv.y), Rv.z)), .1 + .9 * pow(1. - abs(V.y), 4.)); em = vec3(0.); } }
          }
        }
        gl_FragColor = vec4(haze(c + em, vW), 1.);
      }`,
    }));
    island.frustumCulled = false; island.renderOrder = -15; scene.add(island);
    await ctx.yield();

    // ---------- flat-shaded things: the landmarks' crowns, the bridges, the statue, the piers ----------
    const solidMat = mat({
      side: THREE.DoubleSide,
      vertexShader: /* glsl */`attribute vec3 aCol; attribute float aEm; varying vec3 vW; varying vec3 vC; varying float vE;
      void main(){ vec4 p = vec4(position, 1.);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        vec4 w = modelMatrix * p; vW = w.xyz; vC = aCol; vE = aEm; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`varying vec3 vW; varying vec3 vC; varying float vE; ${COMMON}
      void main(){
        vec3 V = normalize(vW - cameraPosition); vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(n, V) > 0.) n = -n;
        vec3 light = uSunCol * max(dot(n, uSun), 0.) + uAmb * (.62 + .38 * n.y) + uWarm * .1 * max(dot(n.xz, normalize(uSun.xz)), 0.);
        vec3 c = vC * light, em = vec3(0.);
        if (vE < 0.) {   // a wall of glass: floors and mullions by where it stands, the sky in it, rooms lit behind it
          vec2 g = vec2((vW.x + vW.z) / 2.4, vW.y / 4.1), cell = floor(g), f = fract(g), aa = fwidth(g) * 1.5;
          float win = (1. - smoothstep(.9 - aa.x, .9 + aa.x, abs(f.x - .5) * 2.)) * (1. - smoothstep(.84 - aa.y, .84 + aa.y, abs(f.y - .5) * 2.));
          float r = hash21(cell + floor(n.xz * 3.) * 7.), rf = hash21(vec2(cell.y, 3.3));
          vec3 Rv = reflect(V, n); vec3 glass = skyCol(vec3(Rv.x, abs(Rv.y) * .6 + .04, Rv.z)) * (.4 + 1.4 * pow(1. - max(dot(-V, n), 0.), 3.)) + uSunCol * pow(max(dot(Rv, uSun), 0.), 40.) * 1.6;
          float lod; vec3 rm = rooms(g, floor(n.xz * 3.) * 7. + 3.3, .2, vec2(.9, .84), 1., lod);
          c = mix(mix(vC * .3 * light, glass, win), mix(vC * .3 * light, glass, .75), lod);
          em = rm * .85 * uNight;
        } else em = vC * vE * mix(.3, 1., uNight) * (vE > 4. ? .32 * (.75 + .25 * sin(uTime * (1.5 + 3. * hash21(floor(vW.xz / 6.))) + vW.y * .3)) : 1.);
        gl_FragColor = vec4(haze(c + em, vW), 1.);
      }`,
    });
    const points = [];   // lights drawn as soft dots: [x, y, z, r, g, b, size in metres, blink]
    beacons.forEach((b) => points.push(b));

    // a bridge hung from two towers: from a to b [x, z]
    const bridge = (m, a, b, o) => {
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, sx = uz, sz = -ux;
      const at = (t, y, side = 0) => [a[0] + dx * t + sx * side, y, a[1] + dz * t + sz * side];
      const dy = o.deck, th = o.tower, half = o.width / 2, t0 = 0.5 - o.main / 2, t1 = 0.5 + o.main / 2;
      m.beam(at(0, dy), at(1, dy), o.width, 3.2, o.deckCol || [0.2, 0.2, 0.22]);
      for (const t of [t0, t1]) {
        if (o.stone) {   // a wall of granite with two pointed openings
          for (const s of [-half - 3, 0, half + 3]) m.beam(at(t, -4, s), at(t, th * 0.8, s), s ? 9 : 7, 12, o.col);
          m.beam(at(t, th * 0.8, 0), at(t, th, 0), o.width + 15, 12, o.col);
          for (const s of [-1, 1]) for (const k of [-1, 1]) m.beam(at(t, th * 0.62, s * (half * 0.5 + 1.5) + k * (half * 0.5 - 2)), at(t, th * 0.8, s * (half * 0.5 + 1.5)), 2.5, 12, o.col);
        } else {         // two legs of steel, braced
          for (const s of [-half, half]) m.beam(at(t, -4, s), at(t, th, s), 6, 8, o.col);
          m.beam(at(t, th - 3, -half), at(t, th - 3, half), 6, 6, o.col); m.beam(at(t, dy + 8, -half), at(t, dy + 8, half), 4, 5, o.col);
          for (let k = 0; k < 3; k++) { const y0 = dy + 12 + k * (th - dy - 18) / 3, y1 = y0 + (th - dy - 18) / 3; m.beam(at(t, y0, -half), at(t, y1, half), 1.6, 1.6, o.col); m.beam(at(t, y0, half), at(t, y1, -half), 1.6, 1.6, o.col); }
        }
        m.lathe(...[at(t, 0)[0], at(t, 0)[2]], [[o.width * 0.75, -4], [o.width * 0.75, 4], [0, 4]], 8, [0.3, 0.29, 0.27]);   // the pier it stands on
      }
      // the main cables, and what hangs from them
      const cableY = (t) => t < t0 ? dy + 2 + (th - dy - 2) * (t / t0) : t > t1 ? dy + 2 + (th - dy - 2) * ((1 - t) / (1 - t1)) : (o.truss ? th - (th - dy - 14) * (1 - Math.pow((t - 0.5) / (o.main / 2), 2)) * 0.55 : dy + 5 + (th - dy - 5) * Math.pow((t - 0.5) / (o.main / 2), 2));
      const N = Math.max(24, Math.round(L / 22));
      for (const s of [-half + 1, half - 1]) for (let i = 0; i < N; i++) {
        const ta = i / N, tb = (i + 1) / N;
        m.beam(at(ta, cableY(ta), s), at(tb, cableY(tb), s), o.truss ? 2.4 : 1.1, o.truss ? 2.4 : 1.1, o.cableCol || o.col);
        if (cableY(tb) - dy > 3) m.beam(at(tb, dy, s), at(tb, cableY(tb), s), o.truss ? 1.2 : 0.45, o.truss ? 1.2 : 0.45, o.cableCol || o.col);
        if (o.truss && i % 2 === 0) m.beam(at(ta, dy, s), at(tb, cableY(tb), s), 1, 1, o.col);
        points.push([...at(tb, cableY(tb) + 1, s), ...(o.lamp || [0.85, 0.92, 1]), 3.2, 0]);
      }
      for (let i = 0; i <= L / 45; i++) for (const s of [-half, half]) points.push([...at(i * 45 / L, dy + 7, s), 1, 0.7, 0.4, 2.6, 0]);
      for (const t of [t0, t1]) points.push([...at(t, th + 4, 0), 1, 0.2, 0.15, 6, 1.5]);
    };
    const br = mesher();
    bridge(br, [850, 2330], [2420, 2720], { deck: 41, tower: 84, width: 26, main: 0.36, stone: true, col: [0.44, 0.38, 0.31], cableCol: [0.55, 0.52, 0.46] });                       // Brooklyn
    bridge(br, [1150, 1750], [2650, 2350], { deck: 41, tower: 102, width: 36, main: 0.34, col: [0.22, 0.33, 0.5], lamp: [0.75, 0.88, 1] });                                            // Manhattan
    bridge(br, [1700, 760], [2900, 300], { deck: 41, tower: 102, width: 36, main: 0.42, col: [0.5, 0.5, 0.52] });                                                                       // Williamsburg
    bridge(br, [1270, zOf(59.5)], [2250, zOf(59.5) - 340], { deck: 40, tower: 106, width: 30, main: 0.34, truss: true, col: [0.48, 0.44, 0.4], lamp: [1, 0.85, 0.6] });                 // Queensboro
    bridge(br, [-1300, -14700], [-2550, -14900], { deck: 65, tower: 184, width: 36, main: 0.72, col: [0.62, 0.64, 0.66] });                                                             // George Washington
    bridge(br, [-1480, 13200], [780, 13000], { deck: 70, tower: 211, width: 34, main: 0.6, col: [0.5, 0.55, 0.6] });                                                                   // the Narrows
    bridge(br, [2380, -8980], [2560, -10230], { deck: 44, tower: 98, width: 30, main: 0.5, col: [0.5, 0.52, 0.55] });                                                                  // the Triborough
    bridge(br, [8600, -10430], [8760, -11180], { deck: 46, tower: 115, width: 28, main: 0.6, col: [0.55, 0.57, 0.6] });                                                               // the Whitestone
    // Hell Gate: the railway's red arch of steel, between two towers of stone
    { const a = [2760, -9230], b = [3010, -9960], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), dy = 44, N = 18;
      const at = (t, yy, sd = 0) => [a[0] + dx * t + dz / L * sd, yy, a[1] + dz * t - dx / L * sd], low = (t) => 18 + 74 * 4 * t * (1 - t), high = (t) => 52 + 62 * 4 * t * (1 - t);
      br.beam(at(-0.3, dy), at(1.3, dy), 18, 3, RED);
      for (const sd of [-8, 8]) for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N; br.beam(at(t0, low(t0), sd), at(t1, low(t1), sd), 2.6, 2.6, RED); br.beam(at(t0, high(t0), sd), at(t1, high(t1), sd), 2.2, 2.2, RED); br.beam(at(t0, low(t0), sd), at(t1, high(t1), sd), 1, 1, RED); br.beam(at(t1, low(t1), sd), at(t1, high(t1), sd), 1, 1, RED); if (low(t1) > dy + 3) br.beam(at(t1, dy, sd), at(t1, low(t1), sd), 0.7, 0.7, RED); }
      for (const t of [-0.03, 1.03]) { br.box(at(t, 0)[0], 38, at(t, 0)[2], 26, 76, 22, Math.atan2(dx, dz), [0.5, 0.47, 0.4], 0.25); points.push([...at(t, 80), 1, 0.2, 0.15, 6, 1.4]); }
      for (let i = 0; i <= 10; i++) points.push([...at(i / 10, high(i / 10) + 2), 1, 0.75, 0.5, 3, 0]); }
    // three low bridges over the Harlem River
    for (const [x0, x1, z] of [[300, 640, -12500], [240, 480, -13320], [-60, 250, -15420]]) { br.beam([x0, 20, z], [x1, 20, z + 30], 16, 3, [0.3, 0.34, 0.3]); for (let k = 0; k < 6; k++) { const t0 = k / 6, t1 = (k + 1) / 6, hy = (t) => 20 + 26 * 4 * t * (1 - t); br.beam([x0 + (x1 - x0) * t0, hy(t0), z + 30 * t0], [x0 + (x1 - x0) * t1, hy(t1), z + 30 * t1], 1.6, 1.6, [0.3, 0.34, 0.3]); points.push([x0 + (x1 - x0) * t1, 24, z + 30 * t1, 1, 0.7, 0.4, 2.6, 0]); } }
    // THE ELEVATED LINES: the Flushing line, the line over the Williamsburg Bridge, Jerome Avenue, the line to Coney Island,
    // and the railway down the Jersey shore. A dark deck on legs; the trains that run on them are lights (update, below).
    const LINES = [[[2720, 16, -4300], [5200, 16, -4620], [8200, 16, -5600], [10250, 16, -6650]], [[1700, 47, 760], [2900, 47, 300], [4500, 16, 900], [6600, 16, 1900]], [[1210, 16, -12600], [1500, 16, -15000], [1720, 16, -18600]],
      [[3500, 16, 8500], [4000, 16, 12500], [4260, 16, 16480]], [[-3650, 12, -6000], [-3450, 12, 0], [-3750, 12, 6200]]];
    for (const ln of LINES) for (let i = 0; i < ln.length - 1; i++) { const A2 = ln[i], B2 = ln[i + 1]; if (A2[1] > 30 && B2[1] > 30) continue;   // (on the bridge the deck is the bridge's)
      br.beam([A2[0], A2[1] - 2, A2[2]], [B2[0], B2[1] - 2, B2[2]], 9, 1.6, [0.11, 0.12, 0.13]);
      const n = Math.round(Math.hypot(B2[0] - A2[0], B2[2] - A2[2]) / 90); for (let k = 0; k <= n; k++) { const t = k / n, x = A2[0] + (B2[0] - A2[0]) * t, z = A2[2] + (B2[2] - A2[2]) * t, y = A2[1] + (B2[1] - A2[1]) * t - 3; br.beam([x, 0, z], [x, y, z], 1.4, 1.4, [0.11, 0.12, 0.13]); } }
    await ctx.yield();

    // piers on the Hudson, and Times Square's signs
    for (let z = -700; z > -4400; z -= 165) if (R() < 0.8) br.box(-1840, 2.5, z, 250 + 60 * R(), 3, 26, 0, [0.16, 0.15, 0.14]);
    const SIGN = [[1, 0.2, 0.35], [0.2, 0.6, 1], [1, 0.8, 0.2], [0.3, 1, 0.5], [1, 0.4, 0.9], [1, 1, 1], [1, 0.45, 0.1]];
    for (let i = 0; i < 70; i++) { const zz = zOf(42) - R() * (zOf(42) - zOf(48)), side = R() < 0.5 ? -1 : 1, xx = -500 + side * (16 + R() * 3) + (zz - zOf(45)) * 0.06; lm.box(xx, 12 + R() * 45, zz, 1.2, 8 + R() * 16, 10 + R() * 22, 0, SIGN[Math.floor(R() * SIGN.length)], 4.2 + 1.6 * R()); }
    // the Diamond District: 47th Street between Fifth and Sixth, in a glitter of white light
    for (let i = 0; i < 150; i++) points.push([-238 + R() * 226, 4 + R() * 12, zOf(47) + (R() < 0.5 ? -9.5 : 9.5), 0.85 + 0.15 * R(), 0.93, 1, 2.2, -(3 + 6 * R())]);

    // ---------- the harbour: Liberty Island, Ellis Island, Governors Island ----------
    const LIB = [-2350, 5300];
    {
      const [lx, lz] = LIB, m = lm, GRAN = [0.5, 0.47, 0.42];
      m.lathe(lx, lz, [[118, 0], [114, 3], [0, 3]], 22, [0.16, 0.26, 0.12], 0.06, 1, 1.45);                                   // the island
      m.lathe(lx, lz, [[62, 3], [58, 12], [0, 12]], 11, GRAN, 0.3);                                                      // the star fort
      m.frustum(lx, lz, 12, 20, 34, 34, 30, 30, 0, GRAN, 0.45); m.frustum(lx, lz, 20, 44, 22, 22, 17, 17, 0, GRAN, 0.6); m.frustum(lx, lz, 44, 47, 19, 19, 19, 19, 0, GRAN, 0.6);
      const yaw = -2.5, c = Math.cos(yaw), s = Math.sin(yaw), P3 = (dx, y, dz) => [lx + dx * c + dz * s, y, lz - dx * s + dz * c], E = 0.75;   // she faces the harbour's mouth, floodlit
      m.lathe(lx, lz, [[6.6, 47], [5.6, 60], [4.6, 72], [4.3, 78], [3.2, 81], [1.5, 82.5]], 10, COPPER, E);               // the robe
      m.lathe(...[P3(0, 0, 0.4)[0], P3(0, 0, 0.4)[2]], [[0, 82], [1.9, 83], [2.5, 85], [2.1, 87.2], [0.8, 88.2], [0, 88.3]], 8, COPPER, E);   // the head
      for (let i = 0; i < 7; i++) { const a = -1.1 + i * 2.2 / 6; m.beam(P3(Math.sin(a) * 2.2, 87 + Math.cos(a) * 1.2, 0.6), P3(Math.sin(a) * 4.6, 88 + Math.cos(a) * 3.6, 1.6), 0.5, 0.5, COPPER, E); }   // the crown's rays
      m.beam(P3(3, 80.5, 0), P3(6.2, 91.5, 0.6), 2, 2, COPPER, E); m.beam(P3(6.2, 91.5, 0.6), P3(6.5, 94, 0.7), 2.6, 2.6, COPPER, E);       // the raised arm
      m.lathe(...[P3(6.6, 0, 0.7)[0], P3(6.6, 0, 0.7)[2]], [[0.6, 94], [1.5, 95], [0.9, 96], [1.1, 97.4], [0, 99]], 8, [1, 0.78, 0.25], 7);  // the torch
      points.push([...P3(6.6, 97.5, 0.7), 1, 0.8, 0.35, 9, 0]);
      m.beam(P3(-3.4, 74, 1.5), P3(-4.2, 80, 2.6), 2.6, 0.9, COPPER, E);                                                  // the tablet
      // Ellis Island and its hall of red brick
      m.box(-2600, 1.5, 4350, 330, 3, 190, 0.2, [0.08, 0.11, 0.07]); m.box(-2600, 13, 4350, 120, 20, 46, 0.2, [0.45, 0.2, 0.14], 0.18);
      for (const [ex, ez] of [[-56, -20], [56, -20], [-56, 20], [56, 20]]) { const cc = Math.cos(0.2), ss = Math.sin(0.2); m.box(-2600 + ex * cc + ez * ss, 20, 4350 - ex * ss + ez * cc, 11, 40, 11, 0.2, [0.5, 0.24, 0.16], 0.2); m.lathe(-2600 + ex * cc + ez * ss, 4350 - ex * ss + ez * cc, [[6.5, 40], [0, 50]], 8, COPPER, 0.3); }
    }
    for (const g of [lm, br]) { const mesh = new THREE.Mesh(g.geometry(), solidMat); mesh.frustumCulled = false; mesh.raycast = () => {}; scene.add(mesh); }
    await ctx.yield();

    // ---------- trees (the park, the riverside, the islands) and the water tanks on the roofs ----------
    {
      const tree = mesher(); tree.lathe(0, 0, [[0, -0.2], [0.75, 0.15], [1, 0.55], [0.7, 0.95], [0, 1.2]], 6, [1, 1, 1]);
      const tg = tree.geometry(), spots = [], want = Math.round(11000 * detail);
      const cp = PARKS[0], okPark = (x, z) => !PONDS.some((w) => ((x - w[0]) / (w[2] + 12)) ** 2 + ((z - w[1]) / (w[3] + 12)) ** 2 < 1) && !LAWNS.some((w) => ((x - w[0]) / w[2]) ** 2 + ((z - w[1]) / w[3]) ** 2 < 1);
      for (let i = 0; spots.length < want && i < want * 3; i++) { const x = cp[0] + R() * (cp[1] - cp[0]), z = cp[2] + R() * (cp[3] - cp[2]); if (okPark(x, z)) spots.push([x, z]); }
      for (let i = 0; i < 1100 * detail; i++) { const p = PARKS[1 + Math.floor(R() * (PARKS.length - 1))]; spots.push([p[0] + R() * (p[1] - p[0]), p[2] + R() * (p[3] - p[2])]); }
      for (let i = 0; i < 500; i++) { const x = 520 + R() * 600, z = 3720 + R() * 1060; if (inside(GOVERNORS, x, z)) spots.push([x, z]); }
      for (let i = 0; i < 90; i++) { const a = R() * 6.283, r = 72 + R() * 34; spots.push([LIB[0] + Math.cos(a) * r, LIB[1] + Math.sin(a) * r * 1.45]); }
      for (const k of FARPARKS) for (let i = 0; i < k[4] * detail; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 0.94, x = k[0] + Math.cos(a) * r * k[2], z = k[1] + Math.sin(a) * r * k[3]; if (((x - 5170) / 250) ** 2 + ((z - 7080) / 350) ** 2 > 1) spots.push([x, z]); }
      const trees = new THREE.InstancedMesh(tg, solidMat, spots.length), col = new Float32Array(spots.length * 3);
      spots.forEach((sp, i) => { const r = 4.5 + 4.5 * R(); _m.compose(_p.set(sp[0], LAND_Y + r * 0.2, sp[1]), _q.setFromAxisAngle(UP, R() * 6.283), _s.set(r, r * (1.1 + 0.6 * R()), r)); trees.setMatrixAt(i, _m); const k = 0.5 + 0.6 * R(), warm = R() < 0.12 ? R() : 0; col[i * 3] = (0.08 + 0.18 * warm) * k; col[i * 3 + 1] = (0.19 - 0.05 * warm) * k; col[i * 3 + 2] = 0.06 * k; });
      // (each tree's colour is its own: the shape's colour attribute, one value an instance)
      tg.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3)); tg.setAttribute('aEm', new THREE.InstancedBufferAttribute(new Float32Array(spots.length), 1));
      trees.frustumCulled = false; trees.raycast = () => {}; scene.add(trees);
      const tank = mesher(); tank.lathe(0, 0, [[1.9, 2.4], [2.1, 6.2], [0, 7.8]], 8, [0.3, 0.2, 0.13]); for (const [ax, az] of [[-1.4, -1.4], [1.4, -1.4], [1.4, 1.4], [-1.4, 1.4]]) tank.beam([ax, 0, az], [ax, 2.4, az], 0.3, 0.3, [0.12, 0.12, 0.13]);
      const tk = new THREE.InstancedMesh(tank.geometry(), solidMat, tanks.length);
      tanks.forEach((t, i) => { _m.compose(_p.set(t[0], t[1], t[2]), _q.identity(), _s.set(1, 1, 1)); tk.setMatrixAt(i, _m); });
      tk.frustumCulled = false; tk.raycast = () => {}; scene.add(tk);
    }
    await ctx.yield();

    // ---------- the lights that are points: beacons, the bridges' necklaces, the torch, the diamonds ----------
    const air = [];   // helicopters and airliners: [index into the points, from, to, seconds, phase]
    for (let i = 0; i < 7; i++) { const high = i > 3, a = [(-9000 + R() * 18000), high ? 1500 + R() * 1500 : 260 + R() * 260, 9000], b = [(-9000 + R() * 18000), a[1] + (high ? -500 : 60), -19000]; air.push([points.length, i % 2 ? a : b, i % 2 ? b : a, high ? 150 + R() * 60 : 300 + R() * 120, R()]); points.push([0, 0, 0, 1, 1, 1, high ? 14 : 5, 0.9]); points.push([0, 0, 0, 1, 0.15, 0.1, high ? 12 : 4, 0.9]); }
    // airliners in and out of the airport: one down the approach, two away
    for (const [a, b, secs] of [[[17000, 950, -8300], [9500, 12, -9480], 95], [[7300, 12, -9930], [-6000, 2300, -13500], 110], [[8480, 12, -8780], [9900, 2600, 9000], 125]]) { air.push([points.length, a, b, secs, R()]); points.push([0, 0, 0, 1, 1, 1, 9, 0.9]); points.push([0, 0, 0, 1, 0.15, 0.1, 8, 0.9]); }
    // the runways' edge lamps, green at one end and red at the other
    for (const rw of RUNWAYS) { const dx = rw[2] - rw[0], dz = rw[3] - rw[1], L = Math.hypot(dx, dz), n = Math.round(L / 60); for (let k = 0; k <= n; k++) for (const sd of [-24, 24]) points.push([rw[0] + dx * k / n + dz / L * sd, 4, rw[1] + dz * k / n - dx / L * sd, k === 0 ? 0.2 : k === n ? 1 : 1, k === 0 ? 1 : k === n ? 0.15 : 0.97, k === 0 ? 0.3 : k === n ? 0.1 : 0.9, 3.2, 0]); }
    // the trains: eight lit cars each, two or three to a line, running end to end and back
    const trains = [];
    for (const ln of LINES) { const cum = [0]; for (let i = 1; i < ln.length; i++) cum.push(cum[i - 1] + Math.hypot(ln[i][0] - ln[i - 1][0], ln[i][1] - ln[i - 1][1], ln[i][2] - ln[i - 1][2]));
      for (let k = 0; k < (cum[cum.length - 1] > 6000 ? 3 : 2); k++) { trains.push({ ln, cum, L: cum[cum.length - 1], at: points.length, ph: R() * 2, sp: 17 + 5 * R() }); for (let c = 0; c < 8; c++) points.push([0, -500, 0, 1, 0.86, 0.6, 3.6, 0]); } }
    // fireworks off the beach at Coney Island, after dark: three shells in turn, each a rising light and then a burst
    const FW = { at: points.length, n: 36, shells: H.night > 0.5 ? 3 : 0, dir: [] };
    for (let i = 0; i < FW.shells * FW.n; i++) { points.push([0, -500, 0, 1, 1, 1, 7, 0]); const a = R() * 6.283, e = Math.acos(2 * R() - 1), k = 0.75 + 0.25 * R(); FW.dir.push(Math.sin(e) * Math.cos(a) * k, Math.cos(e) * k, Math.sin(e) * Math.sin(a) * k); }
    const pg = new THREE.BufferGeometry(), pPos = new Float32Array(points.length * 3), pCol = new Float32Array(points.length * 3), pInf = new Float32Array(points.length * 2);
    points.forEach((p, i) => { pPos.set([p[0], p[1], p[2]], i * 3); pCol.set([p[3], p[4], p[5]], i * 3); pInf.set([p[6], p[7]], i * 2); });
    pg.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pg.setAttribute('aCol', new THREE.BufferAttribute(pCol, 3)); pg.setAttribute('aInf', new THREE.BufferAttribute(pInf, 2));
    const lights = new THREE.Points(pg, mat({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: { value: 800 } },
      vertexShader: /* glsl */`attribute vec3 aCol; attribute vec2 aInf; uniform float uPx; uniform float uTime; uniform float uFog; uniform float uNight; varying vec3 vC;
      void main(){ vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; float d = -mv.z;
        float sz = aInf.x * uPx / max(d, 1.); gl_PointSize = clamp(sz, 2., 40.);
        float bl = aInf.y > 0. ? smoothstep(.55, .95, sin(uTime * 6.283 / aInf.y + position.x)) : aInf.y < 0. ? .35 + .65 * pow(.5 + .5 * sin(uTime * -aInf.y + position.x * 3.1 + position.y), 6.) * 2. : 1.;
        vC = aCol * bl * exp(-d * uFog * .7) * mix(.35, 1., uNight) * (1.6 + 2.2 * min(1., sz / 2.)); }`,
      fragmentShader: /* glsl */`varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * (1. - smoothstep(.15, 1., r)), 1.); }`,
    }));
    lights.frustumCulled = false; lights.raycast = () => {}; scene.add(lights);

    // ---------- on the water: ferries and a few slow boats ----------
    const boats = [];
    const boat = (len, hull, cabin, glow, from, to, secs) => {
      const m = mesher(); m.frustum(0, 0, 0, 3, len, len * 0.22, len * 0.92, len * 0.2, 0, hull); m.box(0, 5.5, 0, len * 0.72, 5, len * 0.17, 0, cabin, glow); m.box(0, 9, 0, len * 0.3, 2.4, len * 0.12, 0, cabin, glow * 0.6);
      const mesh = new THREE.Mesh(m.geometry(), solidMat); mesh.frustumCulled = false; mesh.raycast = () => {}; scene.add(mesh);
      boats.push({ mesh, from, to, secs, ph: R() });
    };
    boat(94, [0.9, 0.42, 0.08], [1, 0.75, 0.45], 1.6, [80, 3500], [-900, 11500], 420);          // the Staten Island ferry
    boat(94, [0.9, 0.42, 0.08], [1, 0.75, 0.45], 1.6, [-950, 11500], [30, 3500], 420);
    boat(40, [0.85, 0.85, 0.9], [1, 0.85, 0.6], 1.4, [-1900, 2600], [-2300, 5000], 260); boat(40, [0.85, 0.85, 0.9], [1, 0.85, 0.6], 1.4, [1950, -8000], [1600, 2400], 520);
    boat(120, [0.12, 0.13, 0.15], [0.4, 0.4, 0.42], 0.5, [-2300, -16000], [-2350, 800], 900); boat(70, [0.3, 0.1, 0.08], [0.5, 0.5, 0.5], 0.5, [2050, 1400], [1750, -8800], 700);
    boat(260, [0.08, 0.1, 0.18], [0.55, 0.28, 0.16], 0.35, [-700, 12600], [-1450, 6300], 1500); boat(34, [0.5, 0.12, 0.08], [0.6, 0.6, 0.55], 0.9, [-2650, 9600], [-1950, 6900], 600);          // a container ship coming up the bay; a tug
    boat(46, [0.85, 0.85, 0.9], [1, 0.85, 0.6], 1.4, [1960, 1300], [2040, -3700], 300); boat(46, [0.85, 0.85, 0.9], [1, 0.85, 0.6], 1.4, [1500, 14600], [430, 6100], 760); boat(60, [0.9, 0.9, 0.92], [1, 0.8, 0.5], 1.5, [-2080, -9000], [-2180, -1800], 640);
    // an airship, lit, going slowly round over Brooklyn and Queens
    const blimp = (() => { const m = mesher(), prof = []; for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i / 10 * Math.PI; prof.push([Math.max(0.01, Math.cos(a) * 13), Math.sin(a) * 13]); }
      m.lathe(0, 0, prof, 12, [0.75, 0.78, 0.82], 0.55, 3.3, 1); m.box(2, -14.5, 0, 14, 4, 4.5, 0, [0.25, 0.27, 0.3], 0.8); m.box(0, 0, 13.2, 30, 9, 0.4, 0, [1, 0.8, 0.3], 3.2); m.box(0, 0, -13.2, 30, 9, 0.4, 0, [1, 0.8, 0.3], 3.2);
      for (const [w, h, d] of [[11, 0.8, 22], [11, 22, 0.8]]) m.box(-37, 0, 0, w, h, d, 0, [0.6, 0.15, 0.12], 0.4);
      const mesh = new THREE.Mesh(m.geometry(), solidMat); mesh.frustumCulled = false; mesh.raycast = () => {}; scene.add(mesh); return mesh; })();

    const pois = [
      { at: new THREE.Vector3(LIB[0], 80, LIB[1]), from: 0, to: uAt(3), weight: 0.6, fade: 0.35 },
      { at: new THREE.Vector3(-930, 300, 2180), from: uAt(3), to: uAt(6), weight: 0.4, fade: 0.4 },
      { at: new THREE.Vector3(1650, 60, 2530), from: uAt(6), to: uAt(9), weight: 0.4, fade: 0.4 },
      { at: new THREE.Vector3(-80, 330, -2700), from: uAt(11), to: uAt(13), weight: 0.5, fade: 0.4 },
    ];

    const tmpA = new THREE.Vector3();
    return {
      scene, path, duration: 150, roofAt,
      // the places a fight is fought over (core/arena.js: each wave's capital ship stands over one of them)
      sites: [{ name: 'the harbour, by the Statue of Liberty', x: -2350, z: 5300 }, { name: 'downtown Brooklyn', x: 3420, z: 3500 }, { name: 'Long Island City, in Queens', x: 2650, z: -4400 },
        { name: 'the ballpark in the Bronx', x: 1150, z: -13050 }, { name: 'Midtown, at the park\'s edge', x: -380, z: -5300, big: true }, { name: 'Coney Island', x: 4300, z: 16300 }, { name: 'Jersey City', x: -3050, z: 2400 },
        { name: 'Flushing Meadows, in Queens', x: 10050, z: -5650 }, { name: 'Staten Island, at the ferry', x: -1850, z: 12300 }, { name: 'the airport', x: 8300, z: -9500 }],
      camera: { fov: 62, near: 1, far: 90000, sway: 0.6, bank: 0.7 },
      pois,
      portal: { shape: 'circle', radius: 42, color: '#ffc98a', glow: 1, revealDistance: 1300 },
      post: { exposure: 1.05, bloom: { strength: 0.42, radius: 0.7, threshold: 1.0 }, grade: { saturation: 1.1, contrast: 1.08, vignette: 0.3, grain: 0.02 } },
      update(dt, time, camera) {
        U.uTime.value = time;
        lights.material.uniforms.uPx.value = (ctx.renderer.domElement.height || 800) / (2 * Math.tan((camera.fov || 62) * Math.PI / 360));
        for (const b of boats) { const t = ((time / b.secs + b.ph) % 1), x = b.from[0] + (b.to[0] - b.from[0]) * t, z = b.from[1] + (b.to[1] - b.from[1]) * t; b.mesh.position.set(x, 0.4, z); b.mesh.rotation.y = Math.atan2(-(b.to[1] - b.from[1]), b.to[0] - b.from[0]); }
        const pos = pg.attributes.position;
        for (const a of air) { const t = ((time / a[3] + a[4]) % 1); tmpA.set(a[1][0] + (a[2][0] - a[1][0]) * t, a[1][1] + (a[2][1] - a[1][1]) * t, a[1][2] + (a[2][2] - a[1][2]) * t); pos.setXYZ(a[0], tmpA.x, tmpA.y, tmpA.z); pos.setXYZ(a[0] + 1, tmpA.x, tmpA.y - 3, tmpA.z + 6); }
        // the trains, to and fro along their lines
        for (const tr of trains) { const u2 = (time * tr.sp / tr.L + tr.ph) % 2, head = (u2 < 1 ? u2 : 2 - u2) * tr.L, back = u2 < 1 ? -1 : 1;
          for (let c = 0; c < 8; c++) { const d = Math.min(tr.L, Math.max(0, head + back * c * 19)); let i = 1; while (i < tr.cum.length - 1 && tr.cum[i] < d) i++; const A2 = tr.ln[i - 1], B2 = tr.ln[i], t = (d - tr.cum[i - 1]) / Math.max(1e-6, tr.cum[i] - tr.cum[i - 1]); pos.setXYZ(tr.at + c, A2[0] + (B2[0] - A2[0]) * t, A2[1] + (B2[1] - A2[1]) * t + 2.5, A2[2] + (B2[2] - A2[2]) * t); } }
        // the airship
        { const a = time / 700 * 6.2832 + 1; blimp.position.set(5200 + Math.cos(a) * 2700, 540 + 30 * Math.sin(time * 0.05), 1700 + Math.sin(a) * 3400); blimp.rotation.y = Math.atan2(-Math.cos(a) * 3400, -Math.sin(a) * 2700); }
        // the fireworks
        if (FW.shells) { const col = pg.attributes.aCol, PAL = [[1, 0.3, 0.25], [0.3, 1, 0.45], [0.35, 0.55, 1], [1, 0.85, 0.3], [1, 0.4, 0.9], [1, 1, 1]];
          for (let b = 0; b < FW.shells; b++) { const T = 5.4, tt = (time + b * 1.9) % T, n = Math.floor((time + b * 1.9) / T), h1 = Math.abs(Math.sin(n * 12.9898 + b * 78.233) * 43758.5453) % 1, h2 = Math.abs(Math.sin(n * 39.346 + b * 11.135) * 24634.6345) % 1;
            const cx = 3500 + h1 * 1700, cz = 17260 + h2 * 120, top = 230 + 100 * h2, pc = PAL[(n + b * 2) % PAL.length], o = FW.at + b * FW.n;
            for (let i = 0; i < FW.n; i++) { const j = (b * FW.n + i) * 3;
              if (tt < 1) { if (i === 0) { pos.setXYZ(o, cx, 12 + (top - 12) * (1 - (1 - tt) * (1 - tt)), cz); col.setXYZ(o, 1, 0.8, 0.5); } else pos.setXYZ(o + i, 0, -500, 0); }
              else { const t2 = tt - 1, k = 105 * (1 - Math.exp(-t2 * 1.9)), f = Math.max(0, 1 - t2 / 2.6); pos.setXYZ(o + i, cx + FW.dir[j] * k, top + FW.dir[j + 1] * k - 16 * t2 * t2, cz + FW.dir[j + 2] * k); col.setXYZ(o + i, pc[0] * f * f * 1.6, pc[1] * f * f * 1.6, pc[2] * f * f * 1.6); } } }
          col.needsUpdate = true; }
        pos.needsUpdate = true;
      },
      dispose() { lightMap.dispose(); },
    };
  },
};
