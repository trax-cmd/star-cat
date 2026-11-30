// Targets: things for the pilot's lasers to hit, a score, a chain and a tally for each world.
// A local addition to this copy (with pilot.js), not part of the published site.
//
// How a world gets its course. Nothing in the 471 worlds knows about targets, so the course is worked out from what
// every world does have: its route, its pace and the set pieces it asks the camera to look at.
//   - the route is cut into slots, one for about every 2.6 seconds of the world's own flight;
//   - where the route bends, the slot is a row of targets strung along the inside of the bend;
//   - where it runs straight, the slot is a formation (a ring to fly through, a wall, a column, stairs, a diamond),
//     picked by a random number seeded with the world's name, so a world has the same course on every visit;
//   - where the world points the camera at a set piece, a gold target hangs off the route toward it;
//   - some formations are swapped for moving targets, more of them with every world cleared in this run.
//   - some slots hold enemies instead, more of them with every world cleared; any world long enough has one wing
//     of fighters and one nest of gun posts whatever else it holds.
//
// WHERE ALL OF IT IS DRAWN: IN THE WORLD. The targets, the enemies, their shots and the jet's own bolts are added to
// the scene of the world on screen (attach(), each frame) and drawn with it. So a wall between the camera and a
// fighter hides the fighter, the world's fog fades it with distance, and it goes through the world's own glow, tone
// curve and colour grade like everything else there. Three things keep that fair and readable in 471 worlds built
// with no knowledge of any of this:
//   - the look (paint(), below) is this file's own small shader, not three's lit materials: a world may have no
//     lights at all, or lights of any strength. It is shaded by the direction of the world's sun where there is one,
//     and its brightness is divided by the world's exposure, so a red fighter is red in a dim cave and at noon;
//   - a thing hidden behind something is still drawn as a faint flat shape (the 'ghost' materials: the same mesh
//     again, drawn only where something nearer has already been drawn), so nothing shoots at the jet unseen and no
//     target is lost for being inside a wall;
//   - the fog never takes more than four fifths of a thing's colour.
// And each thing looks before it takes its place (_reach: a ray through the world's own shapes, a few a second):
// a target or a gun post whose place is inside a wall is pulled in toward the route until it is clear of it; a wing
// of fighters whose entrance is blocked (a dive in a tunnel) takes another, and in a narrow place it flies tighter
// and smaller. The route itself is the one line known to be clear in every world: the camera flies it.
// What is still not there: nothing collides. A fighter can still clip a cliff, and a bolt is stopped by nothing.
//
// How the enemies behave. A fighter is a thing in the world with a place, a heading and a speed of its own: each
// frame it turns toward where it wants to go, no faster than its turn rate, and moves along its heading (_steer).
// Its entrance is tied to the route, not to the jet: it comes down the route from far ahead, or dives onto the route
// from above it, or crosses the route from one side, or comes past the jet from behind and pulls ahead. Then it makes
// an attack run at the jet, firing only while it is ahead of the jet with its nose on it, peels past, and (from the
// second world of a run on) comes round once more. Out-turned, it overshoots. A gun post flies in to its place beside
// the route, then works a cycle the viewer can read: a thin sight line follows the jet, the line thickens and stops
// moving, and a burst goes down the line. Move off the line while it is thick and the burst misses.
// All sizes are in jet units (pilot.js), so a course fits a room and an orbit alike.
//
// THE KINDS OF ENEMY, each with its own way of fighting (so that no two fights ask the same thing of the pilot):
//   - fighters (red): the wing above. A wing also has a tactic: in line, as a pincer (half the wing on each side of
//     the jet), or weaving on its attack run (from the second world).
//   - gun posts (dark, red ring): the sight line and the burst, above. Read the line, step off it.
//   - drones (pink, three turning blades, many): a swarm comes down the route in a turning ring and does not shoot.
//     The ring holds its distance ahead of the jet and its drones leave it one at a time to ram the jet. One bolt
//     each: spray them, jink, or roll through one.
//   - a bomber (blue, big, fourteen bolts): comes over the jet from behind, holds station ahead of it and lays mines
//     across the route. Chase it down; shoot the mines or steer between them. A mine is not stopped by a roll.
//   - a missile boat (teal, yellow ring): sits beside the route like a post and launches seekers that turn after
//     the jet. A seeker can be shot, rolled aside, or made to overshoot: one that ends up behind the jet is spent.
//     (From the second world.)
//   - an ace (dark, white wings): one fighter that weaves the whole time, fires three-shot bursts, takes seven bolts
//     and comes round three times. (From the third world.)
// A world long enough has a wing of fighters and one to three fights of other kinds, each kind different, spread
// along the route one at a time; more are rolled into the spare slots with every world cleared.
//
// THE JET'S ROCKETS. Beside its lasers the jet carries homing rockets (the right mouse button, or F): three in the
// clip, and one comes back each second. They go for what is marked. A mark (a red diamond on the page) sits on each
// of up to three enemies near the aiming line, as many as there are rockets in the clip: enemies of every kind,
// mines, seekers and health crates, but not the world's plain targets. One press sends a rocket at every mark at
// once; with nothing marked it sends one straight ahead, and that one takes the first thing that comes in front of
// it. A rocket turns after its mark faster than anything flies, and does the work of four bolts.
//
// THE TRAIL. A pilot who leaves the route (to chase a health crate, or to look about) has to be able to find it again.
// So the route is marked like a runway: two rows of small pale lights run along it, one each side, from where the jet
// is to the portal, with a ripple running forward along them to show the way. (Lights, not flat arrows: the chase
// camera looks along the route from just above it, and anything lying flat is edge-on and cannot be seen.) On the
// route they are small and soft. The further the jet is from the route the brighter and larger they get, and they
// then show through whatever is in the way. Well off the
// route a row of dots also runs from the jet to a place on the route ahead (the way back in), and where that place is
// not in the picture at all an arrow at the edge of the screen points to it (_guide).
//
// HEALTH, AND WHAT A RUN IS. The enemies shoot back, and the jet has health (100): a shot that lands takes some of
// it and a barrel roll knocks a shot aside. NOTHING GIVES HEALTH BACK BUT A HEALTH CRATE: not a portal, not a gold
// target. A health crate (white, a green cross, a rotor on top) flies across the route ahead of the jet, or down the
// route toward it where the sides are closed. Shot open (two bolts) it lets go of the health it carries, which
// settles into the route ahead; the jet that flies through it gets 25 back. A crate that is missed, or health that
// is not picked up, is gone. And the crates thin out: two a world for the first two worlds of a run, one a world for
// the next two, then one in a world or none, less likely with every world after (down to one world in four). So the
// damage a pilot takes is carried from world to world, and how far a run gets is the measure of the pilot: the page
// shows the world the run is in and the furthest world reached on this computer. With the health gone the jet is
// shot down: the run is over and a new one starts where the jet was, from world 1, health full, score at zero.
import * as THREE from 'three';
import { Sight } from './sight.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const Y = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _t = new THREE.Vector3(), _t2 = new THREE.Vector3(), _p = new THREE.Vector3();
const _d = new THREE.Vector3(), _ax = new THREE.Vector3(), _r = new THREE.Vector3(), _g = new THREE.Vector3(), _q = new THREE.Quaternion();
const _o = new THREE.Vector3(), _e = new THREE.Vector3(), _rd = new THREE.Vector3(), _lens = new THREE.Vector3(), _back = new THREE.Vector3();
const CLIP = 3;          // rockets in the jet's clip
const ROCKET = 4;        // bolts' worth of harm in one rocket
const TRAIL = 30;        // pairs of lights on the trail at once
const TRAIL_GAP = 7;     // units of route between two pairs

const BEST_KEY = 'portals.jet.best';
const AHEAD = 135;      // a target appears when the route has this many units left to it
const BEHIND = 14;      // and is lost (the chain with it) when it is this far behind
const LOCK = 0.045;     // radians off the jet's nose inside which the lasers bend to a target
export const KINDS = {
  disc: { pts: 100, r: 1.2, body: 0xff5a2a, ring: 0xfff1e0, spin: 1.1 },
  dart: { pts: 250, r: 0.95, body: 0x2fd4ff, ring: 0xeaffff, spin: 3.2 },
  gold: { pts: 500, r: 0.9, body: 0xffc21f, ring: 0xfff6c9, spin: 2.0 },
  post: { pts: 300, r: 1.9, body: 0x8a2be2, ring: 0xff3b30, hp: 3, every: 2.3, dmg: 12, foe: true },
  raid: { pts: 400, r: 1.7, body: 0xe0263a, ring: 0xffb199, hp: 2, every: 1.7, dmg: 10, foe: true, mover: true, flies: true },
  ace: { pts: 1500, r: 1.8, body: 0xf4f4f4, hp: 7, dmg: 10, foe: true, mover: true, flies: true },
  drone: { pts: 150, r: 1.15, body: 0xff4fd8, hp: 1, dmg: 8, foe: true, mover: true },
  heavy: { pts: 1200, r: 2.6, body: 0x2a55d8, hp: 14, dmg: 14, foe: true, mover: true },
  crate: { pts: 200, r: 1.5, body: 0x35e06a, hp: 2, mover: true },   // a health crate: not an enemy, and not one of the world's targets
  boat: { pts: 600, r: 2.3, body: 0x15b8a6, ring: 0xffd23a, hp: 9, dmg: 16, foe: true },
  cap: { pts: 6000, r: 7.5, body: 0x4a5670, hp: 90, dmg: 12, foe: true, mover: true },   // a capital ship: a wave's objective in the arena (arena.js)
};
const MINE = { pts: 100, r: 1.25, dmg: 14, body: 0xff7a3a };     // what a bomber lays
const HEALTH = { r: 1.35, heal: 25 };                           // what a health crate lets go of: its size, and what it gives back
const FAR_KEY = 'portals.jet.far';                               // the furthest world a run has reached, kept on this computer
const SEEKER = { pts: 75, r: 0.85, dmg: 16, body: 0xffd23a };    // what a missile boat launches
const SHOTS = 64;       // the enemies' shots in flight at once, at most
const HULL = 1.25;      // how near a shot must pass the jet's middle to land, in units
const _z = new THREE.Vector3(0, 0, 1), _sr = new THREE.Vector3(), _su = new THREE.Vector3(), _hp = new THREE.Vector3();

// The four ways a wing of fighters arrives. near: how close (in units of route) the jet comes to the wing's slot
// before it starts. say: what the page calls out. The flight itself is in _launch and _fly.
const ENTRANCES = {
  overtake: { near: 70, say: 'Fighters coming past you' },
  dive: { near: 125, say: 'Fighters diving from above' },
  headon: { near: 85, say: 'Fighters dead ahead' },
  cross: { near: 88, say: 'Fighters crossing ahead' },
};
const ENTRANCE_NAMES = ['overtake', 'dive', 'headon', 'cross'];

function seeded(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  let s = h >>> 0;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- the look of everything this file and the pilot draw inside a world ----------
// One small shader for all of it, so nothing here depends on what lights, fog or exposure a world happens to have.
// What every material shares (set once a frame in _look): uGain (one over the world's exposure), uCap (how bright a
// solid colour may be before the world's glow pass would pick it up), uLight (toward the world's sun, in the lens's
// space), and the world's fog.
const LOOK = { uGain: { value: 1 }, uCap: { value: 10 }, uLight: { value: new THREE.Vector3(0.3, 0.85, 0.42) }, uFogColor: { value: new THREE.Color(0, 0, 0) }, uFog: { value: new THREE.Vector4(0, 0, 0, 1) } };
const VERT = /* glsl */`varying vec3 vView; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vView = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const FRAG = /* glsl */`precision highp float;
  uniform vec3 uColor, uLight, uFogColor; uniform vec4 uFog; uniform float uGlow, uShade, uOpacity, uGain, uCap, uFogMax, uAdd;
  varying vec3 vView;
  void main(){
    float lit = 1.;
    if (uShade > 0.) {   // flat faces: the face's own normal, from how the surface runs across the screen
      vec3 n = normalize(cross(dFdx(vView), dFdy(vView))); float d = dot(n, uLight);
      lit = mix(1., .34 + .66 * clamp(d * .5 + .5, 0., 1.) + .3 * pow(max(d, 0.), 4.), uShade);
    }
    vec3 col = uColor * lit * uGain;
    float l = dot(col, vec3(.2126, .7152, .0722));
    col *= min(1., uCap / max(l, 1e-5));     // a solid colour stays under the glow pass's threshold
    col += uColor * uGlow * uGain;           // what is meant to glow goes over it
    float f = 0.;
    if (uFog.x > 1.5) f = smoothstep(uFog.z, uFog.w, vView.z);
    else if (uFog.x > .5) { float q = uFog.y * vView.z; f = 1. - exp(-q * q); }
    col = mix(col, uFogColor * (1. - uAdd), min(f, uFogMax));
    gl_FragColor = vec4(col, uOpacity);
  }`;
// hex: the colour. o.shade: 1 lit by the sun, 0 flat. o.glow: light of its own, on top. o.add: added to the picture
// (a beam, a flame). o.opacity: see-through. o.ghost: drawn only where something nearer is already drawn.
export const PAINTS = [];   // every material made here (pilot.js gives each its first use before the jet is taken: _warmStart)
export function paint(hex, o = {}) {
  const clear = !!(o.add || o.ghost || o.opacity != null);
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: {
      uColor: { value: new THREE.Color(hex) }, uGlow: { value: o.glow || 0 }, uShade: { value: o.shade ?? 1 }, uOpacity: { value: o.opacity ?? 1 },
      uFogMax: { value: o.fogMax ?? 0.8 }, uAdd: { value: o.add ? 1 : 0 },
      uGain: LOOK.uGain, uCap: LOOK.uCap, uLight: LOOK.uLight, uFogColor: LOOK.uFogColor, uFog: LOOK.uFog,
    },
    side: o.side ?? THREE.FrontSide, transparent: clear, depthWrite: !clear, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  if (o.ghost) { m.depthFunc = THREE.GreaterDepth; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; }   // (pulled a hair nearer, so a thing is never its own ghost)
  // (a flame seen from both sides is added to the picture: one pass draws it the same. Left to itself three draws its
  // back and then its front, changing the material each time, and asks for its program anew every frame: in a world
  // with other lights than the last that was a program built in the middle of a fight)
  if (m.side === THREE.DoubleSide) m.forceSinglePass = true;
  PAINTS.push(m);
  return m;
}
const ghostOf = (hex, opacity) => paint(hex, { ghost: true, shade: 0, opacity: opacity ?? 0.3, fogMax: 0.4 });

export class Targets {
  // say(msg, ms): the site's toast. tone(type, f0, f1, seconds, volume): the pilot's sound.
  constructor(say, tone) {
    this.say = say || (() => {}); this.tone = tone || (() => {});
    this.solidOff = null; this.touchMs = 0; this.touchAvg = 0; this.tick = 0;   // (touch, below)
    this.fx = () => {};   // what the pilot is told as it happens, to make it felt (pilot.js, _fx): 'boom' (size, where), 'hit', 'hurt', 'rocket'
    // everything drawn in the world hangs from this one group: attach() puts it in the scene of the world on screen
    this.root = new THREE.Group(); this.root.name = 'pilot-game';
    this.world = null; this.list = []; this.group = new THREE.Group(); this.root.add(this.group);
    this.score = 0; this.chain = 0; this.bestChain = 0; this.level = 0;
    this.hits = 0; this.total = 0; this.name = '';
    this.best = 0; try { this.best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch (err) { /* no storage here */ }
    this.locked = null; this.pops = []; this.time = 0;
    this.sf = new THREE.Vector3();   // the jet's heading, eased (so a twitch of the stick does not swing what is placed by it)
    this.shield = 100; this.safe = 0; this.jolt = 0; this.runs = 0;   // the jet's health; seconds no shot can land; the knock the camera takes; runs ended
    this.far = 1; try { this.far = Math.max(1, Number(localStorage.getItem(FAR_KEY)) || 1); } catch (err) { /* no storage here */ }   // the furthest world reached
    this.track = 0;   // the route's distance nearest the camera, as last told
    this.sun = new THREE.Vector3(0.3, 0.85, 0.42).normalize();        // toward the world's sun
    this.vref = 1; this.cruise = 1; this.callAt = -9;                 // the pace the fighters fly by; the world's own; when the last callout was made
    this.sight = new Sight(); this.blind = false; this.probeMs = 0; this.probes = 0; this.cam = null;   // looking for what is in the way (_reach)
    this.tick = 0;       // frames counted (a swarm moves its middle once a frame, whichever drone asks first)
    this.force = null;   // a test aid: the name of a fight ('drones', 'heavy', 'boat', 'ace', 'nest') every world then has
    this.root.raycast = () => false;                                   // (a ray through the world skips everything of ours)

    // one shape for each kind of target, shared by every target of that kind
    const edge = paint(0x0b0d13, { shade: 0, side: THREE.BackSide });
    const ringGeo = new THREE.TorusGeometry(1.42, 0.085, 4, 20);
    const part = (kind, geo, glow) => ({ geo, mat: paint(KINDS[kind].body, { glow }), ring: paint(KINDS[kind].ring, { shade: 0, glow: 0.1 }), ghost: ghostOf(KINDS[kind].body) });
    this.parts = {
      disc: part('disc', new THREE.OctahedronGeometry(1, 0), 0.3),
      dart: part('dart', new THREE.OctahedronGeometry(1, 0).scale(1.55, 0.6, 0.6), 0.35),
      gold: part('gold', new THREE.IcosahedronGeometry(1, 0), 0.5),
    };
    this.edge = edge; this.ringGeo = ringGeo;
    // the enemies: built nose toward +z, so that lookAt turns them where they are going
    const hot = paint(0xff4a2e, { shade: 0, glow: 1.5, fogMax: 0.5 });
    this.foe = {
      post: { body: new THREE.IcosahedronGeometry(1, 0), bodyMat: paint(0x4a5062), eye: new THREE.ConeGeometry(0.5, 1.2, 6).rotateX(Math.PI / 2).translate(0, 0, 0.95), eyeMat: hot,
        ring: paint(KINDS.post.ring, { shade: 0, glow: 0.6, fogMax: 0.5 }), ghost: ghostOf(0xa06cff, 0.34) },
      raid: { body: new THREE.ConeGeometry(0.8, 2.8, 4).rotateX(Math.PI / 2).scale(1, 0.6, 1), bodyMat: paint(KINDS.raid.body, { glow: 0.25 }), wing: new THREE.BoxGeometry(2.3, 0.16, 0.9), wingMat: paint(0xb3122a, { glow: 0.2 }),
        fin: new THREE.BoxGeometry(0.14, 1.0, 0.8), jet: new THREE.ConeGeometry(0.3, 1.6, 6, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -2.1),
        jetMat: paint(0xffa040, { add: true, shade: 0, opacity: 0.85, glow: 1.6, side: THREE.DoubleSide, fogMax: 0.5 }), eye: new THREE.SphereGeometry(0.26, 6, 5).translate(0, 0.16, 0.5), eyeMat: hot, ghost: ghostOf(0xff5068, 0.36) },
    };
    // the other kinds (their ways of fighting are at the top of the file)
    this.foe.ace = Object.assign({}, this.foe.raid, { bodyMat: paint(0x2a2d36, { glow: 0.05 }), wingMat: paint(0xf4f4f4, { glow: 0.12 }), canard: new THREE.BoxGeometry(1.5, 0.1, 0.4), ghost: ghostOf(0xffffff, 0.4) });
    // (a drone is seen nose-on nearly all the time: a small core with three blades turning about its nose, so that it reads from the front)
    this.foe.drone = { body: new THREE.OctahedronGeometry(0.5, 0).scale(1, 1, 1.5), bodyMat: paint(0x3a2440, { glow: 0.05 }), blade: new THREE.BoxGeometry(0.34, 1.15, 0.14).translate(0, 0.78, 0), bladeMat: paint(KINDS.drone.body, { glow: 0.6 }),
      eye: new THREE.SphereGeometry(0.26, 6, 5).translate(0, 0, 0.62), eyeMat: hot, ghost: ghostOf(KINDS.drone.body, 0.4) };
    this.foe.heavy = { hull: new THREE.CylinderGeometry(0.72, 0.95, 3.4, 6).rotateX(Math.PI / 2), hullMat: paint(KINDS.heavy.body, { glow: 0.15 }), wing: new THREE.BoxGeometry(4.6, 0.18, 1.2), wingMat: paint(0x6f93ff, { glow: 0.12 }),
      pod: new THREE.BoxGeometry(0.7, 0.62, 1.8), podMat: paint(0x1b2f7a), fin: new THREE.BoxGeometry(0.16, 1.1, 0.9), bay: new THREE.BoxGeometry(0.9, 0.14, 1.5), bayMat: paint(0xffa23a, { shade: 0, glow: 1.3, fogMax: 0.5 }), ghost: ghostOf(0x7f9bff, 0.36) };
    this.foe.boat = { deck: new THREE.CylinderGeometry(1.25, 1.0, 0.46, 6), deckMat: paint(KINDS.boat.body, { glow: 0.15 }), rack: new THREE.BoxGeometry(0.5, 0.5, 1.7), rackMat: paint(0xe9eef2, { glow: 0.1 }), tip: new THREE.BoxGeometry(0.36, 0.36, 0.2),
      ring: paint(KINDS.boat.ring, { shade: 0, glow: 0.8, fogMax: 0.5 }), ghost: ghostOf(0x3fe0cf, 0.36) };
    // a capital ship (arena.js): a long tapering hull, a bridge, stub wings, three engines, a lit bay under it, lines of lit ports
    this.foe.cap = { hull: new THREE.CylinderGeometry(0.55, 1.5, 9, 6).rotateX(Math.PI / 2).scale(1, 0.5, 1), hullMat: paint(0x3d4656, { glow: 0.1 }), tower: new THREE.BoxGeometry(0.9, 0.8, 1.5), wing: new THREE.BoxGeometry(5.6, 0.2, 2.6),
      trimMat: paint(0x9aa6ba, { glow: 0.1 }), bay: new THREE.BoxGeometry(1.3, 0.08, 3.2), ports: new THREE.BoxGeometry(0.05, 0.1, 5.2), bridge: new THREE.BoxGeometry(0.94, 0.14, 0.24), winMat: paint(0xffe2a0, { shade: 0, glow: 1.5, fogMax: 0.5 }),
      turret: new THREE.IcosahedronGeometry(0.24, 0), ghost: ghostOf(0xb9c6ff, 0.34) };
    // the health crate: a white box with a green cross on each side, a rotor on top
    this.foe.crate = { box: new THREE.BoxGeometry(1.5, 1.5, 1.5), boxMat: paint(0xf4f6f8, { glow: 0.3 }), bar: new THREE.BoxGeometry(1.05, 0.36, 0.08), barMat: paint(0x1fd45a, { shade: 0, glow: 1.1, fogMax: 0.4 }),
      blade: new THREE.BoxGeometry(2.9, 0.07, 0.32), bladeMat: paint(0xdfe5ea, { glow: 0.2 }), mast: new THREE.BoxGeometry(0.14, 0.5, 0.14), ghost: ghostOf(0x35e06a, 0.5) };
    // a gun post's sight line: thin while it follows the jet, thick once it has stopped and the burst is coming
    this.lineGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5);
    this.aimMat = paint(0xff5a4a, { add: true, shade: 0, opacity: 0.5, glow: 1.0, fogMax: 0.4 });
    this.lockMat = paint(0xff2a1a, { shade: 0, opacity: 0.92, glow: 2.2, fogMax: 0.3 });
    this.lineGhost = ghostOf(0xff2a1a, 0.22);
    // their shots: a pool
    const sGlow = new THREE.BoxGeometry(0.62, 0.62, 3), sCore = new THREE.BoxGeometry(0.24, 0.24, 2.4);
    const sGlowMat = paint(0xff3b1f, { add: true, shade: 0, opacity: 0.7, glow: 1.4, fogMax: 0.4 }), sCoreMat = paint(0xffa860, { shade: 0, glow: 1.7, fogMax: 0.4 }), sGhost = ghostOf(0xff3b1f, 0.4);
    this.shots = [];
    for (let i = 0; i < SHOTS; i++) {
      const g = new THREE.Group(); g.add(new THREE.Mesh(sGlow, sGlowMat), new THREE.Mesh(sCore, sCoreMat), new THREE.Mesh(sGlow, sGhost)); g.visible = false; g.traverse((o) => { o.frustumCulled = false; });
      this.root.add(g); this.shots.push({ g, vel: new THREE.Vector3(), life: 0, dmg: 10 });
    }

    // the bomber's mines (a dark spiked ball in a blinking red ring) and the missile boat's seekers: two small pools
    const noCull = (g) => g.traverse((o) => { o.frustumCulled = false; });
    const mk = { ball: new THREE.IcosahedronGeometry(0.72, 0), spike: new THREE.OctahedronGeometry(1, 0).scale(0.2, 1.3, 0.2), ballMat: paint(0x2b2f38), spikeMat: paint(0x5a6070),
      lampMat: paint(0xff3020, { shade: 0, glow: 1.8, fogMax: 0.4 }), ghost: ghostOf(0xff5a4a, 0.4) };
    this.mines = [];
    for (let i = 0; i < 12; i++) {
      const g = new THREE.Group(), ring = new THREE.Mesh(ringGeo, mk.lampMat), s1 = new THREE.Mesh(mk.spike, mk.spikeMat), s2 = new THREE.Mesh(mk.spike, mk.spikeMat), s3 = new THREE.Mesh(mk.spike, mk.spikeMat);
      ring.scale.setScalar(0.7); s2.rotation.z = Math.PI / 2; s3.rotation.x = Math.PI / 2;
      g.add(new THREE.Mesh(mk.ball, mk.ballMat), s1, s2, s3, ring, new THREE.Mesh(mk.ball, mk.ghost)); g.visible = false; noCull(g);
      this.root.add(g); this.mines.push({ pool: 'mine', k: MINE, g, ring, pos: new THREE.Vector3(), rest: new THREE.Vector3(), live: false, born: 0, ph: 0 });
    }
    const sk = { body: new THREE.ConeGeometry(0.3, 1.9, 6).rotateX(Math.PI / 2), bodyMat: paint(0xffd23a, { glow: 0.9, fogMax: 0.5 }), fin: new THREE.BoxGeometry(1.0, 0.08, 0.4), ghost: ghostOf(0xffd23a, 0.5),
      halo: new THREE.SphereGeometry(1, 10, 8), haloMat: paint(0xffc21f, { add: true, shade: 0, opacity: 0.5, glow: 1.1, fogMax: 0.3 }) };   // (it comes nose-on, a dot: the halo is what the pilot sees coming)
    this.seekers = [];
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group(), f1 = new THREE.Mesh(sk.fin, hot), f2 = new THREE.Mesh(sk.fin, hot), flame = new THREE.Mesh(this.foe.raid.jet, this.foe.raid.jetMat);
      f1.position.z = -0.7; f2.position.z = -0.7; f2.rotation.z = Math.PI / 2; flame.scale.setScalar(0.62); flame.position.z = 0.35;
      const halo = new THREE.Mesh(sk.halo, sk.haloMat);
      g.add(new THREE.Mesh(sk.body, sk.bodyMat), f1, f2, flame, halo, new THREE.Mesh(sk.body, sk.ghost), new THREE.Mesh(sk.halo, sk.ghost)); g.visible = false; noCull(g);
      this.root.add(g); this.seekers.push({ pool: 'seeker', k: SEEKER, g, halo, pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), upv: new THREE.Vector3(0, 1, 0), spd: 0, bank: 0, side: 1, rate: 1.4, life: 0, live: false });
    }

    // the jet's rockets (see the top of the file): white, a pale blue flame and glow; a pool of six
    this.clip = CLIP; this.reload = 0; this.marks = []; this.rkKey = -1;
    const rkBody = paint(0xf4f6f8, { glow: 0.45, fogMax: 0.4 }), rkGlow = paint(0x7de8ff, { add: true, shade: 0, opacity: 0.5, glow: 1.1, fogMax: 0.3 }),
      rkFlame = paint(0x7de8ff, { add: true, shade: 0, opacity: 0.85, glow: 1.7, side: THREE.DoubleSide, fogMax: 0.4 });
    this.rk = [];
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group(), flame = new THREE.Mesh(this.foe.raid.jet, rkFlame), halo = new THREE.Mesh(sk.halo, rkGlow);
      flame.scale.setScalar(0.7); flame.position.z = 0.5;
      g.add(new THREE.Mesh(sk.body, rkBody), flame, halo); g.visible = false; noCull(g);
      this.root.add(g); this.rk.push({ g, halo, pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), upv: new THREE.Vector3(0, 1, 0), spd: 0, bank: 0, side: 1, life: 0, t: 0, tgt: null, live: false });
    }
    // the health a crate lets go of: a green cross in a green glow, turned to the lens; a pool of two
    const ak = { arm: new THREE.BoxGeometry(1.6, 0.52, 0.3), armMat: paint(0x35e06a, { shade: 0, glow: 1.5, fogMax: 0.3 }), halo: new THREE.SphereGeometry(1.25, 12, 8),
      haloMat: paint(0x35e06a, { add: true, shade: 0, opacity: 0.38, glow: 0.9, fogMax: 0.3 }), ghost: ghostOf(0x5dff8f, 0.5) };
    this.aid = [];
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group(), up = new THREE.Mesh(ak.arm, ak.armMat), halo = new THREE.Mesh(ak.halo, ak.haloMat); up.rotation.z = Math.PI / 2;
      g.add(new THREE.Mesh(ak.arm, ak.armMat), up, halo, new THREE.Mesh(ak.halo, ak.ghost)); g.visible = false; noCull(g);
      this.root.add(g); this.aid.push({ g, halo, pos: new THREE.Vector3(), rest: new THREE.Vector3(), live: false, born: 0 });
    }

    // the trail along the route (see the top of the file): flat arrowheads, the dots of the way back
    this.lost = 0; this.lostAt = -99;   // how far off the route the jet is, 0 to 1, eased; when the page last said so
    const dot = new THREE.SphereGeometry(0.34, 8, 6);
    this.trailMat = paint(0xcfe8ff, { shade: 0, opacity: 0.45, glow: 0.45, fogMax: 0.5 });
    this.trailGhost = paint(0xcfe8ff, { ghost: true, shade: 0, opacity: 0, fogMax: 0.3 });
    this.trail = []; this.dots = [];
    for (let i = 0; i < TRAIL * 2; i++) { const g = new THREE.Group(); g.add(new THREE.Mesh(dot, this.trailMat), new THREE.Mesh(dot, this.trailGhost)); g.visible = false; noCull(g); this.root.add(g); this.trail.push(g); }
    for (let i = 0; i < 7; i++) { const g = new THREE.Group(); g.add(new THREE.Mesh(dot, this.trailMat), new THREE.Mesh(dot, this.trailGhost)); g.visible = false; noCull(g); this.root.add(g); this.dots.push(g); }

    // the bursts: a flash and a spray of shards, a small pool of them
    const shard = new THREE.TetrahedronGeometry(0.42, 0), flash = new THREE.SphereGeometry(1, 10, 8);
    this.bursts = [];
    for (let i = 0; i < 28; i++) {   // (enough for the sparks of shots on scenery as well: touch)
      const g = new THREE.Group(); g.visible = false;
      const fm = paint(0xffffff, { add: true, shade: 0, opacity: 0, glow: 1.6, fogMax: 0.4 });
      const sm = paint(0xffffff, { shade: 0.5, glow: 0.9 });
      const f = new THREE.Mesh(flash, fm); g.add(f);
      const bits = [];
      for (let k = 0; k < 9; k++) { const m = new THREE.Mesh(shard, sm); g.add(m); bits.push({ m, v: new THREE.Vector3(), w: new THREE.Vector3() }); }
      g.traverse((o) => { o.frustumCulled = false; });
      this.root.add(g); this.bursts.push({ g, f, fm, sm, bits, life: 0, u: 1 });
    }

    // the score on the page (shown only while the viewer has the jet: ui.css, body.piloting)
    const box = this.box = document.createElement('div'); box.id = 'score';
    const row = document.createElement('div'); row.id = 'score-row';
    this.elN = document.createElement('span'); this.elN.id = 'score-n';
    this.elX = document.createElement('span'); this.elX.id = 'score-x';
    row.append(this.elN, this.elX);
    this.elS = document.createElement('div'); this.elS.id = 'score-s';
    this.elB = document.createElement('div'); this.elB.id = 'score-b';
    const bar = document.createElement('div'); bar.id = 'shield';
    const lab = document.createElement('span'); lab.id = 'shield-l'; lab.textContent = 'Health';
    const track = document.createElement('span'); track.id = 'shield-t';
    this.elSh = document.createElement('span'); this.elSh.id = 'shield-f'; track.appendChild(this.elSh);
    bar.append(lab, track);
    // the rockets in the clip: three pips, the one that is coming back filling as it comes
    const rkRow = document.createElement('div'); rkRow.id = 'rockets';
    const rkLab = document.createElement('span'); rkLab.textContent = 'Rockets'; rkRow.appendChild(rkLab);
    this.elRk = [];
    for (let i = 0; i < CLIP; i++) { const pip = document.createElement('span'); pip.className = 'pip'; const fill = document.createElement('i'); pip.appendChild(fill); rkRow.appendChild(pip); this.elRk.push(fill); }
    box.append(row, bar, rkRow, this.elS, this.elB); document.body.appendChild(box);
    // the marks: a red diamond on each thing a rocket would go for
    this.elMarks = [];
    for (let i = 0; i < CLIP; i++) { const el = document.createElement('div'); el.className = 'lockon'; document.body.appendChild(el); this.elMarks.push(el); }
    this.elHurt = document.createElement('div'); this.elHurt.id = 'hurt'; document.body.appendChild(this.elHurt);
    this.elCall = document.createElement('div'); this.elCall.id = 'callout'; document.body.appendChild(this.elCall);
    // the arrow at the edge of the screen that points back to the route when the route is out of the picture
    this.elGuide = document.createElement('div'); this.elGuide.id = 'guide';
    this.elArrow = document.createElement('span'); this.elArrow.id = 'guide-a';
    const word = document.createElement('span'); word.id = 'guide-w'; word.textContent = 'route';
    this.elGuide.append(this.elArrow, word); document.body.appendChild(this.elGuide);
    this._hud();
  }

  // ---------- in the world's own scene ----------
  // Into the scene of the world on screen (each frame: a no-op once it is there).
  attach(A) { if (A && A.scene && this.root.parent !== A.scene) A.scene.add(this.root); }
  // Out of it: when the viewer hands the jet back, and before a world that has been left is cleared away. The engine
  // frees the shapes and materials of everything in a scene it clears, and these are kept for the next world.
  detach() { this.root.removeFromParent(); }

  // What every material here shares, for this frame: the world's exposure, glow threshold, fog and sun.
  // quat: the camera's turn. post: the engine's picture settings as they stand (exposure, tint, bloomThreshold).
  _look(A, quat, post) {
    const e = post ? post.exposure * Math.max(post.tint.r, post.tint.g, post.tint.b, 0.05) : 1, gain = 1 / clamp(e, 0.06, 16);
    LOOK.uGain.value = gain * 1.15;
    LOOK.uCap.value = Math.max((post ? post.bloomThreshold : 0.9) * 0.8, 0.5 * gain);
    const fog = A.scene.fog;
    if (fog && fog.isFogExp2) { LOOK.uFog.value.set(1, fog.density, 0, 1); LOOK.uFogColor.value.copy(fog.color); }
    else if (fog && fog.isFog) { LOOK.uFog.value.set(2, 0, fog.near, Math.max(fog.far, fog.near + 1e-3)); LOOK.uFogColor.value.copy(fog.color); }
    else LOOK.uFog.value.set(0, 0, 0, 1);
    if (quat) LOOK.uLight.value.copy(this.sun).applyQuaternion(_q.copy(quat).invert());
  }

  // a point of the route at distance d along it, moved x to the route's right and y up (metres)
  _at(path, d, x, y, out) {
    path.posAtDist(d, out); path.tangentAtDist(d, _t);
    _r.crossVectors(_t, Y); if (_r.lengthSq() < 1e-6) _r.set(1, 0, 0); _r.normalize(); _p.crossVectors(_r, _t).normalize();
    return out.addScaledVector(_r, x).addScaledVector(_p, y);
  }

  // ---------- the trail ----------
  // One frame of the trail (see the top of the file). The lights keep their places on the route (they do not
  // slide along with the jet): the ones behind the jet drop out and new ones come in at the far end.
  _guide(A, dt, ship, track, u, cam, lens) {
    const path = A.path, L = path.length, gap = TRAIL_GAP * u, at = clamp(track, 0, L - 1);
    path.posAtDist(at, _o);
    const off = ship.distanceTo(_o) / u, lost = clamp((off - 8) / 20, 0, 1);   // on the route within 8 units of it, lost at 28
    this.lost += (lost - this.lost) * (1 - Math.exp(-dt * 4));
    const k = this.lost;
    this.trailMat.uniforms.uOpacity.value = 0.45 + 0.5 * k; this.trailMat.uniforms.uGlow.value = 0.45 + 1.3 * k; this.trailGhost.uniforms.uOpacity.value = 0.5 * k;
    const d0 = Math.floor(at / gap) * gap;
    for (let i = 0; i < this.trail.length; i++) {
      const g = this.trail[i], d = d0 + ((i >> 1) + 1) * gap;
      if (d > L - 0.5) { g.visible = false; continue; }
      this._at(path, d, (i & 1 ? 2.6 : -2.6) * u, -0.9 * u, g.position);   // either side of the line the jet flies, and a little under it
      const near = clamp((g.position.distanceTo(lens) - 5 * u) / (8 * u), 0, 1), wave = 0.5 + 0.5 * Math.sin(this.time * 6 - (d / gap) * 0.8);
      g.visible = near > 0.02;
      g.scale.setScalar(u * (0.75 + 1.3 * k) * (0.7 + 0.9 * wave * wave * wave) * near);
    }
    // the way back in: a place on the route some way ahead of the nearest point, so that the jet joins it at a slant
    this._at(path, clamp(at + 55 * u, 0, L - 1), 0, 0, _back);
    for (let i = 0; i < this.dots.length; i++) {
      const g = this.dots[i], f = 0.16 + 0.12 * i, beat = 0.5 + 0.5 * Math.sin(this.time * 7 - i * 0.9);
      g.visible = k > 0.08; if (!g.visible) continue;
      g.position.lerpVectors(ship, _back, f); g.scale.setScalar(u * k * (0.7 + 0.7 * beat));
    }
    // the arrow at the edge of the screen: only when the jet is off the route and the way back is not in the picture
    let show = false;
    if (cam && k > 0.3) {
      _a.copy(_back).applyMatrix4(cam.matrixWorldInverse);   // in the lens's own space: x right, y up, -z ahead
      _b.copy(_back).project(cam);
      const seen = _a.z < 0 && Math.abs(_b.x) < 0.72 && Math.abs(_b.y) < 0.66;
      if (!seen) {
        const ang = Math.atan2(_a.x, _a.y || 1e-6), w = window.innerWidth, h = window.innerHeight, r = Math.min(w * 0.36, h * 0.34);
        this.elGuide.style.left = (w / 2 + Math.sin(ang) * r) + 'px'; this.elGuide.style.top = (h / 2 - Math.cos(ang) * r) + 'px';
        this.elArrow.style.transform = 'rotate(' + ang.toFixed(3) + 'rad)';
        show = true;
      }
    }
    if (show !== this.guideOn) { this.guideOn = show; this.elGuide.classList.toggle('on', show); }
    if (k > 0.85 && this.time - this.lostAt > 30) { this.lostAt = this.time; this._call('Off the route: follow the dots back to the trail'); }
  }

  // ---------- what is in the way ----------
  // How far a straight line from a to b gets before it meets something solid in the world, as a part of the whole
  // (1: it gets there). The world's solid shapes, by the indexes of sight.js (which says what counts as solid and how
  // exact it is). It is given up for a world where it is slow all the same (one with tens of thousands of separate
  // shapes): nothing then looks first, and the faint shapes behind walls are what is left.
  _reach(A, a, b) {
    if (this.blind) return 1;
    const t0 = performance.now(); let k = 1;
    try { k = this.sight.reach(a, b); } catch (err) { this.blind = true; }
    const ms = performance.now() - t0; this.probeMs += (ms - this.probeMs) * 0.2; this.probes++;
    if (this.probeMs > 5) this.blind = true;
    return k;
  }
  // THE SCENERY ANSWERS A SHOT. The same looks, used for what flies: an enemy's shot or seeker that meets something
  // solid ends there (so scenery is cover, in every world, as the buildings of the one world that knew its roofs
  // already were), a laser throws sparks where it strikes, and the jet raises spray from a surface it skims
  // (pilot.js). The pilot's own lasers and rockets are NOT stopped: a look takes a leaf drawn on a square card for
  // the whole square, and a shape a shader moves for where its points are, so now and then it finds a wall where
  // none is seen. A spark in the air or an enemy's shot lost costs the pilot nothing; a laser that stops at
  // nothing would. As a part of the way from a to b (1: nothing met). These looks are counted apart from the
  // enemies' own (touchFrame): where they cost over a millisecond and a half a frame they are off for that world.
  touch(A, a, b) {
    if (this.blind || this.solidOff === A || this.sight.scene !== A.scene) return 1;
    const t0 = performance.now(); let k = 1;
    try { k = this.sight.reach(a, b); } catch (err) { this.solidOff = A; }
    this.touchMs += performance.now() - t0;
    return k;
  }
  touchFrame(A) { this.touchAvg += (this.touchMs - this.touchAvg) * 0.04; this.touchMs = 0; if (this.touchAvg > 1.5) this.solidOff = A; }
  // this world's shapes, for the looks (and the list is taken again every few seconds while the jet is flown: update)
  _watch(A) { this.sight.watch(A.scene, [this.root, A.portal && A.portal.group].filter(Boolean)); }
  // BEFORE THE JET IS TAKEN (pilot.js, idle), and for the world behind the portal: the indexes the looks go by are
  // built a little a frame, so that the first course can look at once. A: the world on screen. B: the next, if ready.
  ahead(A, B, ms) {
    const S = this.sight;
    if (S.scene !== A.scene) this._watch(A);
    if (B && B.scene) S.ahead(B.scene);
    S.work(ms);
  }
  // how much room there is about the route at distance d, in units: to the right, to the left and above (12 at the most)
  _room(A, d, u, only) {
    const path = A.path, c = [12, 12, 12];
    for (let i = 0; i < 3; i++) {
      if (only != null && only !== i) continue;
      this._at(path, d, 0, 0, _o); this._at(path, d, (i === 0 ? 12 : i === 1 ? -12 : 0) * u, (i === 2 ? 12 : 0) * u, _e);
      c[i] = 12 * this._reach(A, _o, _e);
    }
    return c;
  }
  // a target or a gun post looks at its place before it appears there: inside something, it comes in toward the route
  _fitIn(A, t, u) {
    t.seen = true;
    A.path.posAtDist(t.d, _o); _e.subVectors(t.at, _o); const need = _e.length(), pad = (t.k.r + 0.6) * u;
    if (need > 0.4 * u) {
      _e.multiplyScalar((need + pad) / need).add(_o);   // a little past its place: it wants room for itself too
      const k = this._reach(A, _o, _e);
      if (k < 1) {
        const room = Math.max(0, k * (need + pad) - pad);
        t.at.sub(_o).multiplyScalar(room / need).add(_o); t.pos.copy(t.at);
        if (t.sway) t.sway *= room / need;
        t.pulled = true;
      }
    }
    if (t.from) {
      // its way in: from out to the side and above if that is open, else down the route from further along
      t.aim.copy(t.at);
      t.from.copy(t.at).addScaledVector(t.right, t.side * 30 * u).addScaledVector(t.up, 24 * u);
      if (this._reach(A, t.at, t.from) < 1) { _e.subVectors(t.at, _o); A.path.posAtDist(clamp(t.d + 70 * u, 0, A.path.length - 1), t.from); t.from.add(_e); }
    }
  }
  // a wing looks at its entrance before it sets out: blocked, it takes another; and it measures the room it has
  _scout(A, t, u) {
    const W = t.wing, path = A.path, L = path.length;
    const sides = W.tactic === 'pincer' ? [1, -1] : [t.side];   // a pincer comes in on both sides: both must be open
    const on = (dz, x, y, sd) => this._at(path, clamp(t.d + dz * u, 0, L - 1), x * sd * u, y * u, new THREE.Vector3());
    const free = (a, b) => this._reach(A, a, b) >= 1;
    const open = {
      dive: () => free(on(48, 0, 1.5, 1), on(48, 3, 68, 1)) && free(on(48, 3, 62, 1), on(30, 0.5, 5.5, 1)),
      cross: () => sides.every((sd) => free(on(4, 0, 2, sd), on(4, -78, 9, sd)) && free(on(14, 0, 2, sd), on(14, 40, 8, sd))),
    };
    let s = W.script; W.asked = s;
    if (t.kind === 'crate') s = open.cross() ? 'cross' : 'headon';
    else if (open[s] && !open[s]()) { const other = s === 'dive' ? 'cross' : 'dive'; s = open[other]() ? other : (t.d + 95 * u < L - 20 * u ? 'headon' : 'overtake'); }
    W.script = s; W.c = this._room(A, t.d, u); W.fit = clamp((Math.min(W.c[0], W.c[1], W.c[2]) - 1.5) / 8, 0.15, 1); W.ready = true;
  }

  // ---------- the course of one world ----------
  _lay(A, u, from) {
    this._drop();
    this.world = A; this.name = (A.def && (A.def.name || A.def.id)) || '';
    this.hits = 0; this.total = 0; this.bestChain = 0;
    const path = A.path, L = path.length, cruise = L / Math.max(1, A.duration);
    this.cruise = cruise; this.vref = cruise * 1.5; this.blind = false; this.probeMs = 0; this.probes = 0; this._watch(A);
    // toward the world's sun, if it has one: the strongest light that shines from a direction
    this.sun.set(0.3, 0.85, 0.42).normalize();
    try {
      let best = 0;
      A.scene.traverse((o) => {
        if (!o.isDirectionalLight || !o.visible || !(o.intensity > best)) return;
        o.getWorldPosition(_a); o.target.getWorldPosition(_b); _c.subVectors(_a, _b);
        if (_c.lengthSq() > 1e-8) { best = o.intensity; this.sun.copy(_c).normalize(); }
      });
    } catch (err) { /* the default sun, from above */ }
    // (the antechamber is the hall a run takes off from, not a world of the run: no course is laid in it, so it is not
    // counted and gives no tally. A run's first world is the one behind its portal.)
    if (A.def && A.def.antechamber) { this._hud(); return; }
    const rnd = seeded(String((A.def && A.def.id) || this.name || 'world'));
    const span = L * 0.8, gap = Math.max(cruise * 2.6, 26 * u);
    const n = clamp(Math.round(span / gap), 2, 26), step = span / n;
    const movers = Math.min(0.24 + 0.06 * this.level, 0.56);
    const hostile = Math.min(0.22 + 0.06 * this.level, 0.5);
    // THE FIGHTS. long: how much route a fight wants clear after it starts, in seconds of the world's own flight.
    // late: it may start in the last third of the route (the others need time before the portal).
    const band = (script, more) => Object.assign({ script, fit: 1, ready: false, c: [12, 12, 12], ci: 0, at: 0, lead: null }, more);   // what the members of a fight share
    const early = (d) => Math.min(d, L * 0.6);
    const FIGHTS = {
      wing: { long: this.level > 0 ? 12 : 9, go: (d, r2, r3) => {
        const script = ENTRANCE_NAMES[Math.min(3, Math.floor(r2 * 4))], side = r3 < 0.5 ? -1 : 1, m = this.level > 1 ? 3 : 2, q = rnd();
        const tactic = q < 0.4 ? 'line' : (q < 0.75 || this.level < 1) ? 'pincer' : 'weave', two = tactic === 'pincer';
        const W = band(script, { tactic });
        for (let k = 0; k < m; k++) put('raid', early(d), 0, 0, 0, { wing: W, side: two && k % 2 ? -side : side, idx: k, ox: two ? 0 : [0, 6, -6][k], oy: two ? [0, 0.8, 2.8][k] : [0, 1.4, 2.8][k], delay: k * 0.32, passes: this.level > 0 ? 2 : 1 });
      } },
      ace: { long: 15, go: (d, r2, r3) => { put('ace', early(d), 0, 0, 0, { wing: band(ENTRANCE_NAMES[Math.min(3, Math.floor(r2 * 4))], { tactic: 'ace' }), side: r3 < 0.5 ? -1 : 1, idx: 0, ox: 0, oy: 0, delay: 0, passes: 3 }); } },
      heavy: { long: 14, go: (d, r2, r3) => { put('heavy', early(d), 0, 0, 0, { wing: band('overtake'), side: r3 < 0.5 ? -1 : 1, idx: 0, ox: 0, oy: 0, delay: 0, near: 60 }); } },
      drones: { long: 6, late: true, go: (d, r2, r3) => {
        const m = this.level > 2 ? 9 : this.level > 0 ? 7 : 5, W = band('headon', { s: 0, stamp: -1, started: false });
        for (let k = 0; k < m; k++) put('drone', d, 0, 0, 0, { wing: W, side: r3 < 0.5 ? -1 : 1, idx: k, n: m, ox: 0, oy: 0, delay: k * 0.07, near: 115 });
      } },
      nest: { long: 6, late: true, go: (d, r2, r3) => {
        const sd = r3 < 0.5 ? -1 : 1;
        put('post', d, sd * 7, 2.4, 0, { lead: true }); put('post', d + 6, -sd * 7, 3.4); if (this.level > 1) put('post', d + 3, sd * 1.5, 7.5);
      } },
      boat: { long: 8, late: true, go: (d, r2, r3) => {
        const sd = r3 < 0.5 ? -1 : 1;
        put('boat', d, sd * 8, 3.6, 0, { lead: true, near: 200 }); if (this.level > 2) put('post', d + 6, -sd * 7, 3);
      } },
    };
    // who can turn up beside the fighters: more kinds with every world cleared
    const roster = ['drones', 'nest', 'heavy']; if (this.level > 0) roster.push('boat'); if (this.level > 1) roster.push('ace');
    // the fights a world has whatever else it holds: a wing of fighters and one to three of the others, each a different
    // kind, one after another along the route with a slot's breath between them; the long ones first, while there is
    // route enough left for them
    const sure = new Map();
    if (n > 3) {
      const mix = (list) => { for (let k = list.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)), x = list[k]; list[k] = list[j]; list[j] = x; } return list; };
      const others = mix(roster.slice());
      if (this.force && FIGHTS[this.force]) { const at = others.indexOf(this.force); if (at >= 0) others.splice(at, 1); others.unshift(this.force); }
      const picked = others.slice(0, n > 15 ? 3 : n > 10 ? 2 : n > 6 ? 1 : 0);
      // (the wing first, or second after a short fight: it and the long fights need the first part of the route)
      const short = mix(picked.filter((x) => FIGHTS[x].late)), opener = short.length && rnd() < 0.4 ? [short.shift()] : [];
      let order = opener.concat(['wing'], mix(picked.filter((x) => !FIGHTS[x].late)), short);
      if (this.force && FIGHTS[this.force]) order = [this.force].concat(order.filter((x) => x !== this.force));
      let at = Math.floor(rnd() * 2) + 1;
      for (const name of order) { if (at >= n - 1) break; sure.set(at, name); at += Math.ceil(FIGHTS[name].long * cruise / step) + 1; }
    }
    const sureAt = [...sure.keys()].map((i) => L * 0.1 + step * (i + 0.5));
    let busy = -1e9, last = -1e9;
    const crowd = this.level > 1;   // from the third world a short fight may start while a long one is still going, three slots after it at the least
    // puts a fight at d if there is room for it there (a sure one always goes in; late in the route a long fight gives way to a short one)
    const stage = (name, d, r2, r3, must) => {
      let f = FIGHTS[name];
      if (d > L * 0.62 && !f.late) { if (!must) return false; f = FIGHTS[['drones', 'nest'].find((x) => ![...sure.values()].includes(x)) || 'drones']; }
      const need = f.long * cruise;
      if (!must) {
        if (crowd && f.late) { if (d - last < step * 3 || sureAt.some((at) => Math.abs(at - d) < step * 2.5)) return false; }
        else if (d < busy || sureAt.some((at) => at > d - step && at - d < need)) return false;
      }
      busy = Math.max(busy, d + need); last = d; f.go(d, r2, r3);
      return true;
    };
    this.sf.set(0, 0, 0);
    const pois = (A.pois || []).map((p) => ({ p, used: false }));
    const right = new THREE.Vector3(), up = new THREE.Vector3(), o = new THREE.Vector3();

    const put = (kind, d, x, y, sway, more) => {
      const dd = clamp(d, 0, L - 1);
      path.posAtDist(dd, o); path.tangentAtDist(dd, _t);
      right.crossVectors(_t, Y); if (right.lengthSq() < 1e-6) right.set(1, 0, 0); right.normalize(); up.crossVectors(right, _t).normalize();
      const at = o.clone().addScaledVector(right, x * u).addScaledVector(up, y * u);
      const k = KINDS[kind], { g, ring, spin } = this._model(kind); this.group.add(g);
      const skip = dd < from + 22 * u;   // already behind the jet, or too near to be fair, when the viewer took the controls
      const t = { kind, k, d: dd, at, pos: at.clone(), right: right.clone(), up: up.clone(), sway: sway || 0, ph: rnd() * 6.283, g, ring, state: skip ? 4 : 0, born: 0,
        hp: k.hp || 1, mode: 'rest', since: 0, flinch: 0, side: x < 0 ? -1 : 1, shot: 0, pass: 0 };
      if (more) Object.assign(t, more);
      if (spin) t.spin = spin;
      if (kind === 'post' || kind === 'boat') {
        // it flies in to its place from out to the side and above
        t.from = at.clone().addScaledVector(right, t.side * 30 * u).addScaledVector(up, 24 * u); t.aim = at.clone();
      }
      if (kind === 'post') {
        // its sight line is drawn apart from it
        t.line = new THREE.Group(); t.lineM = new THREE.Mesh(this.lineGeo, this.aimMat); t.line.add(t.lineM, new THREE.Mesh(this.lineGeo, this.lineGhost));
        t.line.visible = false; t.line.traverse((m) => { m.frustumCulled = false; }); this.group.add(t.line);
      }
      if (k.mover) {
        // its own flight: where it is heading, how fast, which way is up for it, how far it leans; what it is doing
        t.dir = new THREE.Vector3(0, 0, 1); t.upv = new THREE.Vector3(0, 1, 0); t.spd = 0; t.bank = 0; t.phase = 'wait'; t.flying = false;
        t.wps = []; t.wi = 0; t.away = new THREE.Vector3(); t.shots = 0; t.next = 0; t.swell = 0; t.vin = 1; t.vol = 0; t.volAt = 0;
        t.ram = false; t.ph2 = (t.idx || 0) / (t.n || 1) * 6.283;   // (a drone: has it turned in on the jet; its place in the swarm's ring)
        t.maxShots = kind === 'ace' ? 2 : this.level > 0 ? 3 : (t.idx % 2 ? 1 : 2);   // in the first world of a run a wing shares its shots out; an ace's are bursts
      }
      this.list.push(t);
      if (!skip && kind !== 'crate') this.total++;
    };

    for (let i = 0; i < n; i++) {
      const r1 = rnd(), r2 = rnd(), r3 = rnd(), r4 = rnd(), r5 = rnd();
      const d = L * 0.1 + step * (i + 0.25 + 0.5 * r4), uAt = d / L;
      path.tangentAtDist(d, _t); path.tangentAtDist(Math.min(L - 1, d + step * 0.6), _t2);
      const bend = Math.acos(clamp(_t.dot(_t2), -1, 1)), left = _c.crossVectors(_t, _t2).y > 0;
      if (sure.has(i)) { stage(sure.get(i), d, r2, r3, true); continue; }
      // a set piece the world looks at here: a gold target hangs off the route toward it, with a guard either side
      const look = pois.find((q) => !q.used && uAt > (q.p.from ?? 0) + 0.03 && uAt < (q.p.to ?? 1) - 0.03 && (q.p.weight ?? 0.5) > 0.15);
      if (look) {
        look.used = true;
        let at = null; try { at = typeof look.p.at === 'function' ? look.p.at(0, uAt) : look.p.at; } catch (err) { at = null; }
        if (at) {
          if (at.isVector3) _a.copy(at); else _a.set(at[0], at[1], at[2]);
          path.posAtDist(d, _p); _a.sub(_p); path.tangentAtDist(d, _t);
          right.crossVectors(_t, Y); if (right.lengthSq() < 1e-6) right.set(1, 0, 0); right.normalize(); up.crossVectors(right, _t).normalize();
          const len = Math.hypot(_a.dot(right), _a.dot(up)) || 1;
          const gx = clamp(_a.dot(right) / len, -1, 1) * 8, gy = clamp(_a.dot(up) / len * 5, -0.8, 5);
          put('gold', d, gx, gy, 0.6);
          put('disc', d - 7, gx * 0.45, gy * 0.45 + 0.6); put('disc', d + 7, gx * 0.45, gy * 0.45 + 0.6);
          continue;
        }
      }
      if (r5 < hostile && stage(r1 < 0.35 ? 'wing' : roster[Math.min(roster.length - 1, Math.floor(r2 * roster.length))], d, r3, r4, false)) continue;   // enemies in place of whatever targets this slot would have held
      if (bend > 0.34) {   // a bend: a row along its inside, which is where the nose is already swinging
        const side = left ? -1 : 1;
        for (let k = 0; k < 4; k++) put('disc', d + k * 7.5, side * (3 + k * 0.9), 0.6 + k * 0.5);
        continue;
      }
      if (r1 < movers) {   // moving targets: two or three that weave across the route
        const m = r2 < 0.5 ? 2 : 3;
        for (let k = 0; k < m; k++) put('dart', d + k * 9, (k - (m - 1) / 2) * 3.2, 1 + (r3 - 0.5) * 2, 3.4);
        continue;
      }
      const pick = Math.floor(r2 * 5), ox = (r3 - 0.5) * 7;
      if (pick === 0) { for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 + 1.571; put('disc', d, Math.cos(a) * 4.4, 1 + Math.sin(a) * 4.4); } }   // a ring to fly through
      else if (pick === 1) { for (let k = -1; k <= 1; k++) put('disc', d, k * 5.6, 1.2); }                                                           // a wall
      else if (pick === 2) { for (let k = 0; k < 4; k++) put('disc', d + k * 7, ox, 1.2); }                                                          // a column
      else if (pick === 3) { const s = r3 < 0.5 ? -1 : 1; for (let k = 0; k < 4; k++) put('disc', d + k * 6, s * (k * 2.4 - 3.6), k * 1.4 - 0.6); }  // stairs
      else { put('disc', d, ox, 4.4); put('disc', d, ox, -1); put('disc', d, ox - 3.6, 1.7); put('disc', d, ox + 3.6, 1.7); }                        // a diamond
    }
    // HEALTH CRATES: fewer the further a run has come (see the top of the file). Two a world, then one, then one or none.
    const lv = this.level, crates = lv < 2 ? 2 : lv < 4 ? 1 : (rnd() < Math.max(0.25, 1 - 0.15 * (lv - 3)) ? 1 : 0);
    for (let c = 0; c < crates; c++) put('crate', L * ((crates > 1 ? [0.3, 0.7][c] : 0.5) + (rnd() - 0.5) * 0.12), 0, 0, 0, { wing: band('cross'), side: rnd() < 0.5 ? -1 : 1, idx: 0, ox: 0, oy: 0, delay: 0, near: 110 });
    this._hud();
  }

  // One of a kind's shape, not yet in the world. (The course's targets and enemies are made here, and the arena's: arena.js.)
  _model(kind) {
    const also = (g, geo, mat, like) => { const m = new THREE.Mesh(geo, mat); if (like) { m.position.copy(like.position); m.rotation.copy(like.rotation); } g.add(m); return m; };
    const g = new THREE.Group();
    let ring = null, spin = null;
    if (kind === 'post') {
      const f = this.foe.post, rim = new THREE.Mesh(f.body, this.edge); rim.scale.setScalar(1.12);
      ring = new THREE.Mesh(this.ringGeo, f.ring); g.add(rim, new THREE.Mesh(f.body, f.bodyMat), new THREE.Mesh(f.eye, f.eyeMat), ring);
      also(g, f.body, f.ghost);
    } else if (kind === 'raid' || kind === 'ace') {
      const f = this.foe[kind], rim = new THREE.Mesh(f.body, this.edge); rim.scale.setScalar(1.12);
      const wl = new THREE.Mesh(f.wing, f.wingMat), wr = new THREE.Mesh(f.wing, f.wingMat);
      wl.position.set(-1.3, 0, -0.75); wl.rotation.set(0, 0.5, 0.3); wr.position.set(1.3, 0, -0.75); wr.rotation.set(0, -0.5, -0.3);
      const fin = new THREE.Mesh(f.fin, f.wingMat); fin.position.set(0, 0.6, -0.9);
      g.add(rim, new THREE.Mesh(f.body, f.bodyMat), wl, wr, fin, new THREE.Mesh(f.eye, f.eyeMat), new THREE.Mesh(f.jet, f.jetMat));
      if (f.canard) { const c = new THREE.Mesh(f.canard, f.wingMat); c.position.set(0, 0.05, 0.75); g.add(c); }
      also(g, f.body, f.ghost); also(g, f.wing, f.ghost, wl); also(g, f.wing, f.ghost, wr);
    } else if (kind === 'drone') {
      const f = this.foe.drone, rim = new THREE.Mesh(f.body, this.edge); rim.scale.setScalar(1.16);
      spin = new THREE.Group();
      for (let b = 0; b < 3; b++) { const bl = new THREE.Mesh(f.blade, f.bladeMat); bl.rotation.z = b * 2.094; spin.add(bl); also(spin, f.blade, f.ghost, bl); }
      g.add(rim, new THREE.Mesh(f.body, f.bodyMat), new THREE.Mesh(f.eye, f.eyeMat), spin);
    } else if (kind === 'cap') {
      const f = this.foe.cap, h = this.foe.heavy, rim = new THREE.Mesh(f.hull, this.edge); rim.scale.setScalar(1.04);
      const tower = new THREE.Mesh(f.tower, f.trimMat); tower.position.set(0, 0.72, -2.4);
      const wing = new THREE.Mesh(f.wing, f.trimMat); wing.position.set(0, 0, -1.7);
      const bay = new THREE.Mesh(f.bay, h.bayMat); bay.position.set(0, -0.44, 0.7);
      const br = new THREE.Mesh(f.bridge, f.winMat); br.position.set(0, 0.86, -1.66);
      g.add(rim, new THREE.Mesh(f.hull, f.hullMat), tower, wing, bay, br, new THREE.Mesh(this.foe.raid.eye, this.foe.raid.eyeMat));
      g.children[g.children.length - 1].position.set(0, -0.1, 4.1); g.children[g.children.length - 1].scale.setScalar(0.75);   // (a red lamp under its nose)
      for (const sx of [-1, 1]) { const p = new THREE.Mesh(f.ports, f.winMat); p.position.set(sx * 1.04, 0.06, -1.4); p.rotation.y = sx * -0.105; g.add(p); const p2 = new THREE.Mesh(f.ports, f.winMat); p2.position.set(sx * 2.78, 0.02, -1.7); p2.scale.set(1, 1, 0.42); g.add(p2); }
      for (const [tx, tz] of [[0, 1.6], [0.5, -0.2], [-0.5, -0.2], [0, -3.5]]) { const t2 = new THREE.Mesh(f.turret, this.foe.post.bodyMat); t2.position.set(tx, 0.45 * (1.025 - 0.1056 * tz), tz); g.add(t2); }
      for (const ex of [-0.8, 0, 0.8]) { const fl = new THREE.Mesh(this.foe.raid.jet, this.foe.raid.jetMat); fl.scale.setScalar(2.1); fl.position.set(ex, 0, -0.4); g.add(fl); }
      also(g, f.hull, f.ghost); also(g, f.wing, f.ghost, wing);
    } else if (kind === 'heavy') {
      const f = this.foe.heavy, rim = new THREE.Mesh(f.hull, this.edge); rim.scale.setScalar(1.08);
      const wing = new THREE.Mesh(f.wing, f.wingMat); wing.position.set(0, 0.2, -0.3);
      const fin = new THREE.Mesh(f.fin, f.wingMat); fin.position.set(0, 1.0, -1.25);
      const bay = new THREE.Mesh(f.bay, f.bayMat); bay.position.set(0, -0.86, 0);
      g.add(rim, new THREE.Mesh(f.hull, f.hullMat), wing, fin, bay);
      for (const sx of [-1, 1]) {
        const pod = new THREE.Mesh(f.pod, f.podMat); pod.position.set(sx * 1.75, 0.05, -0.35);
        const fl = new THREE.Mesh(this.foe.raid.jet, this.foe.raid.jetMat); fl.position.set(sx * 1.75, 0.05, 0.25); g.add(pod, fl);
      }
      also(g, f.hull, f.ghost); also(g, f.wing, f.ghost, wing);
    } else if (kind === 'boat') {
      const f = this.foe.boat, rim = new THREE.Mesh(f.deck, this.edge); rim.scale.setScalar(1.1);
      ring = new THREE.Mesh(this.ringGeo, f.ring); ring.rotation.x = Math.PI / 2; ring.position.y = 0.8; ring.scale.setScalar(0.6);
      g.add(rim, new THREE.Mesh(f.deck, f.deckMat), ring);
      for (const sx of [-1, 1]) {
        const rack = new THREE.Mesh(f.rack, f.rackMat); rack.position.set(sx * 0.55, 0.55, 0.15); rack.rotation.x = -0.65;
        const tip = new THREE.Mesh(f.tip, this.foe.post.eyeMat); tip.position.set(0, 0, 0.9); rack.add(tip); g.add(rack);
      }
      also(g, f.deck, f.ghost);
    } else if (kind === 'crate') {
      const f = this.foe.crate, rim = new THREE.Mesh(f.box, this.edge); rim.scale.setScalar(1.08);
      g.add(rim, new THREE.Mesh(f.box, f.boxMat));
      for (let q = 0; q < 4; q++) {   // a green cross on each of its four sides
        const face = new THREE.Group(), across = new THREE.Mesh(f.bar, f.barMat), down = new THREE.Mesh(f.bar, f.barMat);
        down.rotation.z = Math.PI / 2; across.position.z = down.position.z = 0.78; face.add(across, down); face.rotation.y = q * Math.PI / 2; g.add(face);
      }
      const mast = new THREE.Mesh(f.mast, f.bladeMat); mast.position.y = 1.0;
      spin = new THREE.Group(); spin.position.y = 1.28;
      const b1 = new THREE.Mesh(f.blade, f.bladeMat), b2 = new THREE.Mesh(f.blade, f.bladeMat); b2.rotation.y = Math.PI / 2; spin.add(b1, b2);
      g.add(mast, spin); also(g, f.box, f.ghost);
    } else {
      const part = this.parts[kind], rim = new THREE.Mesh(part.geo, this.edge); rim.scale.setScalar(1.14);
      ring = new THREE.Mesh(this.ringGeo, part.ring); g.add(rim, new THREE.Mesh(part.geo, part.mat), ring);
      also(g, part.geo, part.ghost);
    }
    g.visible = false; g.traverse((m) => { m.frustumCulled = false; });
    return { g, ring, spin };
  }

  _drop() {
    for (const t of this.list) { this.group.remove(t.g); if (t.line) this.group.remove(t.line); }
    this.list.length = 0; this.locked = null;
    for (const b of this.bursts) { b.life = 0; b.g.visible = false; }
    for (const s of this.shots) { s.life = 0; s.g.visible = false; }
    for (const m of this.mines) { m.live = false; m.g.visible = false; }
    for (const m of this.seekers) { m.live = false; m.g.visible = false; }
    for (const h of this.aid) { h.live = false; h.g.visible = false; }
    for (const r of this.rk) { r.live = false; r.g.visible = false; r.tgt = null; }
    this.marks.length = 0;
  }

  // The jet has crossed into the next world: the tally of the one it left, and a harder course from here.
  cleared() {
    this.detach();   // out of the scene of the world just left, before the engine clears that world away
    if (!this.world || !this.total) { this.world = null; return; }
    const sweep = this.hits === this.total;
    if (sweep) this._add(1000);
    this.level++;   // (a portal gives no health back: only a health crate does)
    if (this.level + 1 > this.far) { this.far = this.level + 1; try { localStorage.setItem(FAR_KEY, String(this.far)); } catch (err) { /* no storage here */ } }
    this.say((this.name ? this.name + ': ' : '') + this.hits + ' of ' + this.total + ' targets' + (this.bestChain > 1 ? ', best chain ' + this.bestChain : '') + (sweep ? '. Clean sweep, 1,000 more' : '') + '. Into world ' + (this.level + 1) + ' with ' + Math.max(0, Math.round(this.shield)) + ' health', 5200);
    if (sweep) { this.tone('triangle', 660, 1320, 0.3, 0.07); }
    this.world = null;
  }

  // ---------- one frame ----------
  // A: the world on screen. ship: where the jet is. track: the route's distance nearest the camera. u: the jet unit.
  // speed: the jet's, metres a second. rolling: it is in a barrel roll (a shot that would land is knocked aside).
  // cam: the engine's camera. post: the engine's picture settings as they stand. uWorld: the unit this world settles
  // at (just through a portal the jet is still growing or shrinking to it: the course is laid out by the settled one).
  update(A, dt, ship, fwd, track, u, speed, rolling, cam, post, uWorld) {
    this.attach(A); this.cam = cam || null; this.jet = ship; this.track = track;
    this.roof = A.world && typeof A.world.roofAt === 'function' ? A.world.roofAt : null; this.unitNow = u;
    this.sites = A.world && Array.isArray(A.world.sites) && A.world.sites.length ? A.world.sites : null;   // (a world that names its places: each wave's objective stands over one; arena.js)   // (a world that knows how high its buildings stand: they stop shots; arena.js)
    if (this.world !== A) { if (this.arena) this._arenaBegin(A, uWorld || u); else this._lay(A, uWorld || u, track); }
    this._look(A, cam ? cam.quaternion : null, post);
    this.time += dt;
    if (this.safe > 0) this.safe -= dt;
    this.tick++;
    this.jolt *= Math.exp(-dt * 7);
    this.vref += (Math.max(speed, this.cruise * 0.9) - this.vref) * (1 - Math.exp(-dt * 0.9));   // the fighters keep to the jet's pace, a little late
    if (this.sf.lengthSq() < 0.5) this.sf.copy(fwd); else this.sf.lerp(fwd, 1 - Math.exp(-dt * 3.2)).normalize();
    _sr.crossVectors(this.sf, Y); if (_sr.lengthSq() < 1e-6) _sr.set(1, 0, 0); _sr.normalize(); _su.crossVectors(_sr, this.sf).normalize();
    // one look a frame, ahead of need: the next thing that is about to appear looks at its place (see _reach)
    this.tick++;
    // (the indexes the looks go by: sight.js. What is left of this world's is built three thousandths of a second a
    // frame, and until they are done nothing looks ahead of need; the list of its shapes is taken again every few seconds)
    const S = this.sight; let sure = true;
    if (!this.blind && !this.arena) { if (performance.now() - S.at > 3000) this._watch(A); S.work(S.ready ? 1 : 3); sure = S.ready; }
    const nearOf = (t) => t.near ?? (t.k.flies ? ENTRANCES[t.wing.script].near : AHEAD);   // how close the jet comes before it appears or sets out, in units of route
    if (sure) for (const t of this.list) {
      if (t.state !== 0) continue;
      const gapTo = t.d - track;
      if (t.wing) { if (!t.wing.ready && gapTo < (nearOf(t) + 60) * u) { this._scout(A, t, u); break; } }
      else if (!t.seen && gapTo < (AHEAD + 70) * u) { this._fitIn(A, t, u); break; }
    }
    const lens = cam ? _lens.copy(cam.position) : _lens.copy(ship);   // where the lens is
    if (!this.arena) this._guide(A, dt, ship, track, u, cam, lens);
    let lock = null, lockAng = LOCK * (this.aim || 1);   // (aim: wider for a thumb on a phone's stick, pilot.js)
    // (in the arena the enemies fly by arena.js: nothing of theirs is a place on the route)
    if (this.arena) { const r = this._arena(A, dt, ship, fwd, u, speed, rolling, lens); lock = r.lock; lockAng = r.ang; }
    else for (const t of this.list) {
      if (t.state > 1) continue;
      const gapTo = t.d - track;
      if (t.state === 0) {
        if (t.wing && !t.wing.ready && gapTo < (nearOf(t) + 25) * u) this._scout(A, t, u);
        if (gapTo >= nearOf(t) * u) continue;
        if (!t.wing && !t.seen) this._fitIn(A, t, u);
        t.state = 1; t.born = this.time;
        if (t.k.mover) { t.t0 = this.time + (t.delay || 0); if (!t.idx) this._call(this._hail(t)); }   // it sets out as the jet nears its slot
        else { t.g.visible = true; if (t.lead) this._call(t.kind === 'boat' ? 'Missile boat ahead' : 'Gun posts ahead'); }
      }
      if (!t.k.mover && gapTo < -BEHIND * u) { this._lost(t); continue; }
      if (t.k.foe || t.k.mover) {
        if (t.flinch > 0) t.flinch -= dt;
        let charge = 0;
        if (t.k.mover) {
          // it flies by itself: a fighter or an ace, a drone of a swarm, a bomber
          if (this.time < t.t0) { t.g.visible = false; continue; }
          if (!t.flying) this._launch(t, A, ship, track, u);
          if (t.k.flies) this._fly(t, A, dt, ship, fwd, track, u, speed);
          else if (t.kind === 'drone') this._swarm(t, A, dt, ship, fwd, track, u, speed, rolling);
          else if (t.kind === 'crate') this._crate(t, A, dt, ship, fwd, track, u);
          else this._bomber(t, A, dt, ship, fwd, track, u);
          if (t.state !== 1) continue;
          this._pose(t, u);
        } else if (t.kind === 'post') {
          // a gun post: in to its place, then the cycle: rest, the sight line follows, the line stops, the burst
          const k = clamp((this.time - t.born) / 1.1, 0, 1), back = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
          t.pos.lerpVectors(t.from, t.at, back);
          if (k >= 1) t.pos.addScaledVector(t.up, Math.sin(this.time * 1.7 + t.ph) * 0.35 * u);
          const far = t.pos.distanceTo(ship), pace = 34 * u + 0.4 * speed, burst = this.level > 1 ? 3 : 2;
          _b.copy(ship).addScaledVector(fwd, speed * (far / (pace + speed * 0.7)) * 0.9);   // where the jet will be when a shot from here arrives, if it holds its heading
          let line = 0;
          if (!(k >= 1 && far < 115 * u && far > 14 * u && gapTo > -2 * u)) { t.mode = 'rest'; t.since = this.time - 1.0; }
          else if (t.mode === 'rest') { if (this.time - t.since > 1.5) { t.mode = 'aim'; t.since = this.time; t.aim.copy(_b); } }
          else if (t.mode === 'aim') { line = 1; t.aim.lerp(_b, 1 - Math.exp(-dt * 7)); if (this.time - t.since > 0.9) { t.mode = 'lock'; t.since = this.time; } }
          else if (t.mode === 'lock') { line = 2; charge = clamp((this.time - t.since) / 0.34, 0, 1); if (this.time - t.since > 0.34) { t.mode = 'burst'; t.since = this.time; t.shot = 0; } }
          else { line = 2; charge = 1; if (this.time - t.since >= t.shot * 0.16) { t.shot++; this._volley(t, pace, u); if (t.shot >= burst) { t.mode = 'rest'; t.since = this.time; } } }
          t.line.visible = line > 0;
          if (line) {
            _c.subVectors(t.aim, t.pos); const len = _c.length() || 1; _c.multiplyScalar(1 / len);
            const w = (line > 1 ? 0.22 : 0.07 * (0.7 + 0.3 * Math.sin(this.time * 40))) * u;
            t.line.position.copy(t.pos); t.line.quaternion.setFromUnitVectors(_z, _c); t.line.scale.set(w, w, len * 1.12); t.lineM.material = line > 1 ? this.lockMat : this.aimMat;
          }
          const close = clamp((t.pos.distanceTo(lens) - 5 * u) / (9 * u), 0.05, 1);   // passed at arm's length, it does not fill the lens
          t.g.position.copy(t.pos); t.g.scale.setScalar(t.k.r * u * close * Math.max(0.05, k * (2 - k)) * (1 + 0.2 * charge + (t.flinch > 0 ? 0.3 : 0)));
          t.g.lookAt(line ? t.aim : ship);
          t.ring.rotation.z = this.time * (line ? 6 : 2.2); t.ring.scale.setScalar(1 + 0.35 * charge);
        } else {
          // a missile boat: in to its place like a post, then its own cycle: rest, arm (its ring swells), launch
          const k = clamp((this.time - t.born) / 1.1, 0, 1), back = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
          t.pos.lerpVectors(t.from, t.at, back);
          if (k >= 1) t.pos.addScaledVector(t.up, Math.sin(this.time * 1.3 + t.ph) * 0.3 * u);
          const far = t.pos.distanceTo(ship), salvo = this.level > 1 ? 2 : 1;
          if (!(k >= 1 && far < 175 * u && far > 45 * u && gapTo > -2 * u)) { t.mode = 'rest'; t.since = this.time - 2; }   // (in range the moment it has settled, it arms at once: its first seeker is away before the jet's bolts can reach it)
          else if (t.mode === 'rest') { if (this.time - t.since > 2) { t.mode = 'arm'; t.since = this.time; this.tone('square', 440, 880, 0.25, 0.04); } }
          else if (t.mode === 'arm') { charge = clamp((this.time - t.since) / 0.8, 0, 1); if (charge >= 1) { t.mode = 'fire'; t.since = this.time; t.shot = 0; } }
          else { charge = 1; if (this.time - t.since >= t.shot * 0.35) { t.shot++; this._seek(t, ship, u); if (t.shot >= salvo) { t.mode = 'rest'; t.since = this.time + 0.4; } } }
          const close = clamp((t.pos.distanceTo(lens) - 5 * u) / (9 * u), 0.05, 1);
          t.g.position.copy(t.pos); t.g.scale.setScalar(t.k.r * u * close * Math.max(0.05, k * (2 - k)) * (1 + 0.12 * charge + (t.flinch > 0 ? 0.25 : 0)));
          _c.set(ship.x, t.pos.y, ship.z); if (_c.distanceToSquared(t.pos) > 1e-6) t.g.lookAt(_c);   // it keeps level and turns its racks toward the jet
          t.ring.scale.setScalar(0.6 * (1 + 0.7 * charge));
        }
        _a.subVectors(t.pos, ship); const reach = _a.length();
        if (reach > 3 * u && reach < 150 * u) { const ang = Math.acos(clamp(_a.dot(fwd) / reach, -1, 1)); if (ang < lockAng) { lockAng = ang; lock = t; } }
        continue;
      }
      // where it is now: its place, plus the weave of a moving one
      t.pos.copy(t.at);
      if (t.sway) { const w = this.time * (t.kind === 'dart' ? 1.5 : 0.9) + t.ph; t.pos.addScaledVector(t.right, Math.sin(w) * t.sway * u).addScaledVector(t.up, Math.cos(w * 0.7) * t.sway * 0.35 * u); }
      const grow = clamp((this.time - t.born) / 0.35, 0, 1), pulse = 1 + 0.06 * Math.sin(this.time * 5 + t.ph);
      const close = clamp((t.pos.distanceTo(lens) - 4 * u) / (7 * u), 0.02, 1);   // one that was missed shrinks away as it passes the lens, not across it
      t.g.position.copy(t.pos); t.g.scale.setScalar(t.k.r * u * (grow * (2 - grow)) * pulse * close);
      t.g.rotation.set(0.35 * Math.sin(this.time * 0.9 + t.ph), this.time * t.k.spin + t.ph, 0);
      t.ring.rotation.set(Math.PI / 2 + 0.5 * Math.sin(this.time * 1.7 + t.ph), 0, this.time * 0.8);
      // is it under the nose? (the lasers bend to the one nearest the aiming line)
      _a.subVectors(t.pos, ship); const dist = _a.length();
      if (dist > 3 * u && dist < 150 * u) { const ang = Math.acos(clamp(_a.dot(fwd) / dist, -1, 1)); if (ang < lockAng) { lockAng = ang; lock = t; } }
    }
    // the enemies' shots: each flies straight; one that passes the jet's middle lands, unless the jet is rolling
    for (const s of this.shots) {
      if (s.life <= 0) continue;
      s.life -= dt; _a.copy(s.g.position); s.g.position.addScaledVector(s.vel, dt);
      _b.subVectors(s.g.position, _a); const len2 = _b.lengthSq() || 1e-9;
      _c.subVectors(ship, _a); const k = clamp(_c.dot(_b) / len2, 0, 1);
      _c.copy(_a).addScaledVector(_b, k);
      if (_c.distanceToSquared(ship) < HULL * HULL * u * u) {
        if (rolling) { s.life = 0; this._add(50); this.pops.push({ at: ship.clone(), text: 'knocked aside +50', gold: false }); this._burst(_c, u * 0.5, 0x9fe8ff); this.tone('triangle', 1200, 2400, 0.09, 0.05); }
        else if (this.safe <= 0) { s.life = 0; this._hurt(s.dmg, ship, u); }
      }
      if (s.life > 0 && this.roof && s.g.position.y < this.roof(s.g.position.x, s.g.position.z)) s.life = 0;   // a building in the way
      // scenery in the way (touch): looked for every other frame, from where the shot last was looked from. Not in its
      // first frames: a gun post stands on the scenery it would otherwise be shooting into.
      if (!s.from) s.from = new THREE.Vector3();
      if (!(s.seen >= s.life + dt - 1e-6) || s.from.distanceToSquared(_a) > 2500 * u * u) { s.from.copy(_a); s.skip = 4; }   // a new shot
      if (s.life > 0) {
        if (s.skip > 0) { s.skip--; s.from.copy(s.g.position); }
        else if ((this.tick & 1) === 0) {
          const w = this.touch(A, s.from, s.g.position);
          if (w < 1) { _c.copy(s.from).lerp(s.g.position, w); s.life = 0; this._burst(_c, u * 0.4, 0xff9a50); this.fx('spark', 0, _c); } else s.from.copy(s.g.position);
        }
      }
      s.seen = s.life;
      if (s.life <= 0) s.g.visible = false;
    }
    // the bomber's mines: each settles into the route where it was dropped and waits; the jet that touches one is hurt, roll or no roll
    for (const m of this.mines) {
      if (!m.live) continue;
      m.pos.lerp(m.rest, 1 - Math.exp(-dt * 2.5));
      const k = clamp((this.time - m.born) / 0.4, 0, 1), blink = Math.sin(this.time * 9 + m.ph) > 0 ? 1 : 0;
      m.g.position.copy(m.pos); m.g.scale.setScalar(m.k.r * u * (0.3 + 0.7 * k)); m.g.rotation.y += dt * 0.8; m.g.rotation.x += dt * 0.5; m.ring.scale.setScalar(0.62 + 0.14 * blink);
      _a.subVectors(m.pos, ship); const d = _a.length();
      if (d < 2.3 * u + speed * dt * 0.5) { m.live = false; m.g.visible = false; this._burst(m.pos, u * 1.6, MINE.body); if (this.safe <= 0) this._hurt(m.k.dmg, ship, u); else this.tone('square', 160, 40, 0.3, 0.07); continue; }
      if ((!this.arena && _a.dot(fwd) < -12 * u) || this.time - m.born > 25) { m.live = false; m.g.visible = false; continue; }
      if (d > 3 * u && d < 150 * u) { const ang = Math.acos(clamp(_a.dot(fwd) / d, -1, 1)); if (ang < lockAng) { lockAng = ang; lock = m; } }
    }
    // the missile boat's seekers: each turns after the jet, no faster than its turn rate. One that touches the jet lands
    // (unless the jet is rolling); one that ends up behind the jet has lost it and is spent.
    for (const m of this.seekers) {
      if (!m.live) continue;
      m.life -= dt; _a.subVectors(m.pos, ship); const d = _a.length() || 1e-6, behind = _a.dot(fwd) < (this.arena ? -45 : -8) * u;
      if (m.life <= 0 || behind) { m.live = false; m.g.visible = false; this._burst(m.pos, u * 0.5, 0xb8bcc6); continue; }
      if (this.roof && m.pos.y < this.roof(m.pos.x, m.pos.z)) { m.live = false; m.g.visible = false; this._burst(m.pos, u * 0.9, 0xffa23a); this.tone('square', 160, 40, 0.2, 0.05); continue; }   // into a building
      if (!m.from) m.from = new THREE.Vector3();
      if (!(m.seen >= m.life) || m.from.distanceToSquared(m.pos) > 2500 * u * u) { m.from.copy(m.pos); m.skip = 6; }   // a new seeker
      m.seen = m.life;
      if (m.skip > 0) { m.skip--; m.from.copy(m.pos); }
      else if ((this.tick & 1) === 1) {   // into scenery (touch)
        const w = this.touch(A, m.from, m.pos);
        if (w < 1) { m.live = false; m.g.visible = false; _c.copy(m.from).lerp(m.pos, w); this._burst(_c, u * 0.9, 0xffa23a); this.tone('square', 160, 40, 0.2, 0.05); this.fx('boom', 1, _c); continue; }
        m.from.copy(m.pos);
      }
      if (d < 1.5 * u + (m.spd + speed) * dt * 0.5) {   // (the reach grows with how far the two close in one frame: a slow frame cannot step one through the other)
        m.live = false; m.g.visible = false;
        if (rolling) { this._add(50); this.pops.push({ at: ship.clone(), text: 'knocked aside +50', gold: false }); this._burst(m.pos, u * 0.6, 0x9fe8ff); this.tone('triangle', 1200, 2400, 0.09, 0.05); }
        else { this._burst(m.pos, u, 0xffa23a); if (this.safe <= 0) this._hurt(m.k.dmg, ship, u); }
        continue;
      }
      this._steer(m, _b.copy(ship).addScaledVector(fwd, speed * 0.1), m.rate, this.vref * 1.2, dt);
      m.g.position.copy(m.pos); m.g.scale.setScalar(m.k.r * u * 2); m.g.up.copy(m.upv); m.g.lookAt(_b.copy(m.pos).add(m.dir));
      m.halo.scale.setScalar(0.75 + 0.3 * Math.sin(this.time * 18));
      _a.subVectors(m.pos, ship); const d2 = _a.length();
      if (d2 > 3 * u && d2 < 150 * u) { const ang = Math.acos(clamp(_a.dot(fwd) / d2, -1, 1)); if (ang < lockAng) { lockAng = ang; lock = m; } }
    }
    // the health a crate let go of: it settles into the route ahead and waits to be flown through
    for (const h of this.aid) {
      if (!h.live) continue;
      if (this.arena && h.pos.distanceTo(ship) < 32 * u) h.rest.copy(ship);   // (in the arena it comes to a jet that passes near)
      h.pos.lerp(h.rest, 1 - Math.exp(-dt * (this.arena ? 3.2 : 2.2)));
      const k = clamp((this.time - h.born) / 0.4, 0, 1);
      h.g.position.copy(h.pos); h.g.scale.setScalar(HEALTH.r * u * (0.4 + 0.6 * k)); if (cam) h.g.quaternion.copy(cam.quaternion);
      h.halo.scale.setScalar(1 + 0.18 * Math.sin(this.time * 6));
      _a.subVectors(h.pos, ship); const d = _a.length();
      if (d < 3 * u + speed * dt * 0.5) {
        h.live = false; h.g.visible = false;
        const was = this.shield; this.shield = Math.min(100, this.shield + HEALTH.heal);
        this.pops.push({ at: ship.clone(), text: this.shield > was ? '+' + Math.round(this.shield - was) + ' health' : 'health full', aid: true });
        this._burst(h.pos, u, 0x5dff8f); this.tone('triangle', 520, 1040, 0.25, 0.09); this.tone('triangle', 780, 1560, 0.32, 0.07);
        this.elHurt.classList.remove('on', 'good'); void this.elHurt.offsetWidth; this.elHurt.classList.add('good');
        this._hud(); continue;
      }
      if ((!this.arena && _a.dot(fwd) < -12 * u) || this.time - h.born > (this.arena ? 40 : 22)) { h.live = false; h.g.visible = false; }
    }
    // THE ROCKETS. The clip: one comes back each second.
    if (this.clip < CLIP) { this.reload += dt; if (this.reload >= 1) { this.reload = 0; this.clip++; this.tone('triangle', 700, 900, 0.05, 0.025); } } else this.reload = 0;
    const full = this.clip + (this.clip < CLIP ? this.reload : 0), key = Math.round(full * 25);
    if (key !== this.rkKey) { this.rkKey = key; for (let i = 0; i < CLIP; i++) this.elRk[i].style.width = (clamp(full - i, 0, 1) * 100) + '%'; }
    // the marks: the things nearest the aiming line that a rocket would go for, one for each rocket in the clip
    this.marks.length = 0;
    if (this.clip > 0) {
      this._each((c) => {
        _a.subVectors(c.pos, ship); const d = _a.length(); if (d < 6 * u || d > 150 * u) return;
        const ang = Math.acos(clamp(_a.dot(fwd) / d, -1, 1)); if (ang > 0.26) return;
        c.markAt = ang + (c.kind === 'crate' ? 0.05 : 0); this.marks.push(c);
      });
      this.marks.sort((a, b) => a.markAt - b.markAt); if (this.marks.length > this.clip) this.marks.length = this.clip;
    }
    // the rockets in flight: each turns after its mark; one whose mark is gone, or that never had one, takes the nearest thing ahead of it
    for (const r of this.rk) {
      if (!r.live) continue;
      r.life -= dt; r.t += dt;
      let tg = r.tgt;
      if (tg && !(tg.pool ? tg.live : (tg.state === 1 && tg.g.visible))) tg = r.tgt = null;
      if (!tg && r.t > 0.15) {
        let best = 0.5;
        this._each((c) => { _a.subVectors(c.pos, r.pos); const d = _a.length(); if (d > 90 * u || d < 1e-6) return; const ang = Math.acos(clamp(_a.dot(r.dir) / d, -1, 1)); if (ang < best) { best = ang; tg = c; } });
        r.tgt = tg;
      }
      if (tg) _b.copy(tg.pos); else _b.copy(r.pos).addScaledVector(r.dir, 60 * u);
      this._steer(r, _b, r.t < 0.2 ? 0.8 : 5, speed + 85 * u, dt);
      r.g.position.copy(r.pos); r.g.scale.setScalar(u * 1.5); r.g.up.copy(r.upv); r.g.lookAt(_b.copy(r.pos).add(r.dir)); r.halo.scale.setScalar(0.36 + 0.1 * Math.sin(this.time * 30));
      if (this.roof && r.pos.y < this.roof(r.pos.x, r.pos.z)) { r.live = false; r.g.visible = false; this._burst(r.pos, u, 0x7de8ff); this.tone('square', 180, 45, 0.2, 0.05); continue; }   // into a building
      if (tg && r.pos.distanceTo(tg.pos) < (tg.k.r + 1.3) * u + r.spd * dt * 0.6) {
        r.live = false; r.g.visible = false; this._burst(r.pos, u * 1.3, 0x7de8ff); this.tone('square', 180, 45, 0.25, 0.08);
        this._damage(tg, ROCKET, u); continue;
      }
      if (r.life <= 0) { r.live = false; r.g.visible = false; this._burst(r.pos, u * 0.5, 0xb8bcc6); }
    }
    this.locked = lock;
    for (const b of this.bursts) {
      if (b.life <= 0) continue;
      b.life -= dt; const k = 1 - b.life / 0.6;
      if (b.life <= 0) { b.g.visible = false; continue; }
      b.f.scale.setScalar(b.u * (0.5 + 2.5 * k)); b.fm.uniforms.uOpacity.value = 0.6 * (1 - k) * (1 - k);
      for (const s of b.bits) { s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += s.w.x * dt; s.m.rotation.y += s.w.y * dt; s.m.scale.setScalar(b.u * (1 - k)); }
    }
  }

  // ---------- a fighter's own flight ----------
  // It sets out. Where from depends on its entrance, and every place but one is a place on the route (in the world),
  // so the fight is somewhere the jet flies into. The one that comes from behind starts behind the jet, wherever it is.
  _launch(t, A, ship, track, u) {
    if (t.kind === 'crate') {   // the health crate: across the route ahead of the jet, or down the route toward it where the sides are closed
      const path = A.path, L = path.length, W = t.wing, f = W.fit;
      const on = (dz, x, y) => this._at(path, clamp(t.d + dz * u, 0, L - 1), x * t.side * u, y * u, new THREE.Vector3());
      t.flying = true; t.wps.length = 0; t.wi = 0; t.since = this.time; t.bank = 0; t.upv.copy(Y);
      if (W.script === 'cross') { t.pos.copy(on(10, -78, 11)); t.wps.push(on(12, -22, 6), on(16, 22, 5), on(22, 80, 11)); t.vin = 1.2; }
      else { t.pos.copy(on(95, 5 * f, 5 * f)); t.wps.push(on(60, -4 * f, 4 * f), on(25, 4 * f, 3.5 * f), on(-15, -3 * f, 3 * f)); t.vin = 0.5; }
      t.spd = this.vref * t.vin; t.dir.subVectors(t.wps[0], t.pos).normalize();
      return;
    }
    if (t.kind === 'drone') {   // the swarm: on the route ahead, in a ring about its middle, heading for the jet
      const S = t.wing, path = A.path, L = path.length;
      if (!S.started) { S.started = true; S.s = clamp(t.d + 30 * u, 0, L - 2); }
      t.flying = true; t.since = this.time; t.spd = this.vref * 0.75; t.bank = 0; t.upv.copy(Y); t.ram = false;
      const R = (1.2 + 3.6 * S.fit) * u;
      this._at(path, clamp(S.s + 8 * u, 0, L - 1), Math.cos(t.ph2) * R, 2.2 * u + Math.sin(t.ph2) * R * 0.7, t.pos);
      path.tangentAtDist(S.s, t.dir); t.dir.multiplyScalar(-1);
      return;
    }
    if (t.kind === 'heavy') {   // the bomber: from behind the jet and over it
      const fit = t.wing.fit, hi = Math.max(fit, 0.4);
      t.flying = true; t.since = this.time; t.spd = this.vref * 1.9; t.bank = 0; t.upv.copy(Y); t.phase = 'pass'; t.shots = 0; t.swell = 0;
      t.pos.copy(ship).addScaledVector(this.sf, -26 * u).addScaledVector(_sr, 4 * t.side * fit * u).addScaledVector(_su, 10 * hi * u);
      t.dir.copy(this.sf);
      return;
    }
    const path = A.path, L = path.length, sd = t.side, W = t.wing, fit = W.fit, close = W.script === 'headon' ? fit : 1;
    const on = (dz, x, y) => this._at(path, clamp(t.d + dz * u, 0, L - 1), (x * sd * close + t.ox * fit) * u, (y * close + t.oy * fit) * u, new THREE.Vector3());
    t.flying = true; t.wps.length = 0; t.wi = 0; t.pass = 0; t.shots = 0; t.swell = 0; t.since = this.time; t.spd = this.vref; t.bank = 0; t.upv.copy(Y);
    if (W.script === 'headon') {        // down the route toward the jet, from far ahead
      t.pos.copy(on(95, 6, 5)); t.wps.push(on(62, 4, 4), on(30, 2, 3.5)); t.vin = 0.75; t.phase = 'in';
    } else if (W.script === 'dive') {   // from high over the route, down onto it
      t.pos.copy(on(48, 3, 62)); t.wps.push(on(40, 2, 24), on(30, 0.5, 5.5)); t.vin = 1.7; t.phase = 'in';
    } else if (W.script === 'cross') {  // across the route from one side, low, then out ahead
      t.pos.copy(on(4, -72, 9)); t.wps.push(on(2, -14, 4.5), on(4, 14, 3.5), on(14, 34, 8)); t.vin = 2.3; t.phase = 'in';
    } else {                            // from behind the jet, past its wing, and on ahead of it
      t.pos.copy(ship).addScaledVector(this.sf, -18 * u).addScaledVector(_sr, (7 * sd + t.ox) * fit * u).addScaledVector(_su, (4.5 + t.oy) * fit * u);
      t.phase = 'pull'; t.spd = this.vref * 2.2;
    }
    if (t.wps.length) t.dir.subVectors(t.wps[0], t.pos).normalize(); else t.dir.copy(this.sf);
    if (t.dir.lengthSq() < 0.5) t.dir.copy(this.sf);
  }

  // what a fighter does next: named, timed from now
  _phase(t, name, u) {
    t.phase = name; t.since = this.time; t.vol = 0;
    if (name === 'attack') { t.next = this.time + 0.5 + t.idx * 0.3; t.shots = 0; t.swell = 0; }
    else if (name === 'break') { _g.crossVectors(t.dir, Y); if (_g.lengthSq() < 1e-6) _g.set(1, 0, 0); _g.normalize(); t.away.copy(t.pos).addScaledVector(t.dir, 45 * u).addScaledVector(_g, -t.side * 22 * u * t.wing.fit).addScaledVector(Y, 10 * u * t.wing.fit); }   // past the jet and off to one side
    else if (name === 'out') t.away.copy(t.pos).addScaledVector(t.dir, 160 * u).addScaledVector(Y, (t.wing.fit > 0.7 ? 80 : 0) * u);                                                                                                            // up and away
    else if (name === 'pull' && t.pass > 0 && this.time - this.callAt > 2.5) this._call('Fighters coming round again');
  }

  // One frame of a fighter's flight. It picks where it wants to go by what it is doing, then turns and moves (_steer).
  _fly(t, A, dt, ship, fwd, track, u, speed) {
    const V = this.vref, path = A.path, L = path.length, W = t.wing;
    const fit = this._roomNow(t, A, track, u, dt), ace = t.kind === 'ace';
    _a.subVectors(t.pos, ship); const dist = _a.length() || 1e-6, ahead = _a.dot(fwd) / dist, lead = _a.dot(this.sf);
    let rate = 2.2, want = V; const tgt = _b;
    t.swell = Math.max(0, t.swell - dt * 4);
    if (t.phase === 'in') {
      // along its entrance, point by point
      const w = t.wps[t.wi]; tgt.copy(w); want = V * t.vin; rate = 2.8;
      if (t.pos.distanceTo(w) < Math.max(7 * u, want * dt * 2)) { if (++t.wi >= t.wps.length) this._phase(t, W.script === 'cross' ? 'pull' : 'attack', u); }
      else if (W.script === 'headon' && dist < 105 * u) this._phase(t, 'attack', u);
    }
    if (t.phase === 'pull') {
      // along the route to a place well ahead of the jet, fast (it passes the jet on the way if it started behind);
      // far enough ahead, it comes round to face the jet
      this._at(path, clamp(track + 150 * u, 0, L - 1), (4 * t.side + t.ox) * fit * u, (3.5 + t.oy) * fit * u, tgt); want = V * 2.2; rate = 1.9;
      const late = this.time - t.since > 11;
      if (late || lead > (t.pass > 0 ? 90 : 105) * u || t.pos.distanceTo(tgt) < 12 * u) this._phase(t, late ? 'out' : 'attack', u);
    }
    if (t.phase === 'attack') {
      // at a place beside the jet (it passes close, it does not ram), slowing; it fires while it is ahead of the jet,
      // in range and with its nose on it: each shot is given away by a swell
      tgt.copy(ship).addScaledVector(fwd, speed * 0.25).addScaledVector(_sr, (3.2 * t.side + t.ox) * Math.max(fit, 0.45) * u).addScaledVector(_su, (2.2 + t.oy) * Math.max(fit, 0.45) * u); want = V * (ace ? 0.3 : 0.35); rate = dist > 40 * u ? (ace ? 3 : 2.6) : (ace ? 1.5 : 1.2);
      // a weaving wing, and an ace all the time: side to side across its line as it comes
      if (ace) tgt.addScaledVector(_sr, Math.sin(this.time * 4.2 + t.ph) * 5 * fit * u).addScaledVector(_su, Math.cos(this.time * 3.1 + t.ph) * 2 * fit * u);
      else if (W.tactic === 'weave') tgt.addScaledVector(_sr, Math.sin(this.time * 3 + t.idx * 2.1) * 4 * fit * u);
      _c.subVectors(ship, t.pos).multiplyScalar(1 / dist);
      if (t.shots < t.maxShots && ahead > 0.3 && dist > 18 * u && dist < 100 * u && t.dir.dot(_c) > 0.95 && this.time > t.next - 0.4) {
        t.swell = Math.min(1, t.swell + dt * 4 + dt / 0.4);
        if (t.swell >= 1 && this.time >= t.next) {
          t.shots++; t.next = this.time + (ace ? 1.5 : this.level > 0 ? 0.8 : 1.3); t.swell = 0; this._shoot(t, ship, fwd, speed, u);
          if (ace) { t.vol = 2; t.volAt = this.time + 0.17; }   // an ace's shot is the first of three
        }
      }
      if (t.vol > 0 && this.time >= t.volAt) { t.vol--; t.volAt += 0.17; this._shoot(t, ship, fwd, speed, u); }
      if (dist < 14 * u || (ahead < 0.05 && dist < 60 * u)) this._phase(t, 'break', u);
      else if (this.time - t.since > 10) this._phase(t, 'out', u);
    }
    if (t.phase === 'break') {
      tgt.copy(t.away); want = V * 1.5; rate = 2.4;
      if (this.time - t.since > 1.3) { if (t.pass + 1 < t.passes && L - track > 150 * u) { t.pass++; this._phase(t, 'pull', u); } else this._phase(t, 'out', u); }
    }
    if (t.phase === 'out') {
      tgt.copy(t.away); want = V * 2.2; rate = 1.6;
      if (this.time - t.since > 1.8) { this._lost(t); return; }
    }
    this._steer(t, tgt, rate, want, dt);
  }

  // what the page calls out as a fight begins
  _hail(t) {
    if (t.kind === 'crate') return 'Health crate: shoot it open, then fly through the health';
    if (t.kind === 'ace') return 'Ace incoming';
    if (t.kind === 'drone') return 'Drone swarm ahead';
    if (t.kind === 'heavy') return 'Bomber coming over you';
    const W = t.wing;
    return W.tactic === 'pincer' && (W.script === 'cross' || W.script === 'overtake') ? 'Fighters on both sides' : ENTRANCES[W.script].say;
  }

  // The room about the route where the jet is, looked at again as a fight moves along: one ray every quarter second
  // for the whole fight (its first member still flying asks). Returns the fight's fit: 1 in the open, less in a narrow place.
  _roomNow(t, A, track, u, dt) {
    const W = t.wing;
    if (!W.lead || W.lead.state !== 1) W.lead = t;
    if (W.lead === t) {
      if (this.time - W.at > 0.25) { W.at = this.time; const i = W.ci = (W.ci + 1) % 3; W.c[i] = this._room(A, clamp(track + 25 * u, 0, A.path.length - 1), u, i)[i]; }
      W.fit += (clamp((Math.min(W.c[0], W.c[1], W.c[2]) - 1.5) / 8, 0.15, 1) - W.fit) * (1 - Math.exp(-dt * 1.5));
    }
    return W.fit;
  }

  // puts a flier where its flight has it: at its place, nose along its heading, leaning with its turn
  _pose(t, u) {
    const big = t.kind === 'heavy' || t.kind === 'cap', fit = t.wing.fit, size = big ? 0.45 + 0.55 * fit : 0.6 + 0.4 * fit;
    t.g.visible = true; t.g.position.copy(t.pos); t.g.scale.setScalar(t.k.r * u * size * (1 + (big ? 0.05 : 0.22) * t.swell + (t.flinch > 0 ? (big ? 0.08 : 0.3) : 0)));
    _g.crossVectors(t.dir, t.upv);
    t.g.up.copy(t.upv).multiplyScalar(Math.cos(t.bank)).addScaledVector(_g, Math.sin(t.bank));
    if (t.face && this.jet) t.g.lookAt(this.jet); else t.g.lookAt(_b.copy(t.pos).add(t.dir));
  }

  // One frame of a drone. The swarm's middle comes down the route toward the jet and the drones turn in a ring about
  // it. Some way ahead of the jet the swarm stops coming and keeps its distance, and its drones leave the ring one at
  // a time, turn about and fly at the jet to ram it. Once its nose is on the jet a drone turns only so fast: a jink
  // leaves it behind, and behind the jet it is gone.
  _swarm(t, A, dt, ship, fwd, track, u, speed, rolling) {
    const S = t.wing, V = this.vref, path = A.path, L = path.length, fit = this._roomNow(t, A, track, u, dt);
    if (S.stamp !== this.tick) {
      S.stamp = this.tick; S.s = Math.max(S.s - V * 0.55 * dt, Math.min(track + 62 * u, L - 2));
      if (!S.hold && S.s <= track + 63 * u) { S.hold = true; S.ramAt = this.time; }
    }
    _a.subVectors(t.pos, ship); const dist = _a.length() || 1e-6, ahead = _a.dot(fwd) / dist, tgt = _b;
    let rate, want;
    t.swell = Math.max(0, t.swell - dt * 2);
    if (!t.ram && ((S.hold && this.time > S.ramAt + 0.6 + t.idx * 0.7) || dist < 10 * u || L - track < 55 * u)) {
      t.ram = true; t.spd = V * 0.1; t.swell = 1; this.tone('square', 900, 500, 0.08, 0.03);   // it stops dead, swells, and comes
    }
    t.face = !t.ram;   // in the ring it hovers facing the jet, whichever way it is drifting
    if (!t.ram) {
      const a = t.ph2 + this.time * 2.4, R = (1.2 + 3.6 * fit) * u;
      this._at(path, S.s, Math.cos(a) * R, 2.2 * u * Math.max(fit, 0.4) + Math.sin(a) * R * 0.7, tgt);
      want = V * clamp(0.55 + t.pos.distanceTo(tgt) / (9 * u), 0.55, 1.9); rate = 3.6;
    } else {
      tgt.copy(ship).addScaledVector(fwd, speed * 0.12);
      _c.subVectors(ship, t.pos).multiplyScalar(1 / dist);
      const on = t.dir.dot(_c) > 0.85;
      want = V * (on ? 0.95 : 0.25); rate = on ? (this.level > 1 ? 1.9 : 1.5) : 8;   // about on the spot; then at the jet, no faster than it can be dodged
      if (dist < 1.7 * u + (t.spd + speed) * dt * 0.5) {
        if (rolling) { this._pop(t, u); return; }   // rolled through: it is knocked to pieces
        if (this.safe <= 0) { this._burst(t.pos, u * t.k.r, t.k.body); this._hurt(t.k.dmg, ship, u); this._lost(t); return; }
      }
      if (ahead < -0.2 && dist > 5 * u) { this._lost(t); return; }
    }
    if (this.time - t.t0 > 22) { this._lost(t); return; }
    this._steer(t, tgt, rate, want, dt);
    t.bank = 0; t.spin.rotation.z = this.time * (t.ram ? 16 : 7) + t.ph2;   // its blades turn, faster once it is coming
  }

  // One frame of a health crate: along its way, point by point, its rotor turning; at the end of its way, or behind the
  // jet, it is gone (and that breaks no chain: it was never a target).
  _crate(t, A, dt, ship, fwd, track, u) {
    this._roomNow(t, A, track, u, dt);
    _a.subVectors(t.pos, ship); const dist = _a.length() || 1e-6;
    if (t.pos.distanceTo(t.wps[t.wi]) < Math.max(6 * u, t.spd * dt * 2) && ++t.wi >= t.wps.length) { this._gone(t); return; }
    if (_a.dot(fwd) / dist < -0.2 && dist > 8 * u) { this._gone(t); return; }
    this._steer(t, t.wps[t.wi], 2.4, this.vref * t.vin, dt);
    t.spin.rotation.y = this.time * 14;
  }
  _gone(t) { t.state = 3; t.g.visible = false; if (this.locked === t) this.locked = null; }

  // A health crate is shot open: points, and the health it carried comes out and settles into the route ahead of the
  // jet, a little to one side, to be flown through.
  _open(t, u) {
    t.state = 2; t.g.visible = false; if (this.locked === t) this.locked = null;
    this.chain++; if (this.chain > this.bestChain) this.bestChain = this.chain;
    const got = t.k.pts * Math.min(1 + Math.floor(this.chain / 5), 5);
    this._add(got); this.pops.push({ at: t.pos.clone(), text: '+' + got.toLocaleString('en-US'), gold: false });
    this._burst(t.pos, u * t.k.r, t.k.body); this.tone('square', 260, 520, 0.2, 0.07);
    const h = this.aid.find((x) => !x.live) || this.aid[0], A = this.world; if (!A) return;
    h.live = true; h.born = this.time; h.pos.copy(t.pos); h.g.visible = true;
    const lead = this.jet ? clamp(_a.subVectors(t.pos, this.jet).dot(this.sf), 32 * u, 78 * u) : 45 * u;
    if (this.arena) h.rest.copy(t.pos); else this._at(A.path, clamp(this.track + lead, 0, A.path.length - 1), t.side * 2.5 * t.wing.fit * u, 1.2 * u, h.rest);
  }

  // One frame of a bomber. It comes over the jet from behind (pass), then holds its place ahead of the jet, swinging
  // slowly from side to side of the route and laying a mine every second or two (lead), then climbs away (out).
  _bomber(t, A, dt, ship, fwd, track, u) {
    const V = this.vref, path = A.path, L = path.length, fit = this._roomNow(t, A, track, u, dt), hi = Math.max(fit, 0.4);
    _a.subVectors(t.pos, ship); const lead = _a.dot(this.sf), tgt = _b;
    let rate = 1.5, want = V;
    t.swell = Math.max(0, t.swell - dt * 3);
    if (t.phase === 'pass') {
      this._at(path, clamp(track + 150 * u, 0, L - 1), 3 * t.side * fit * u, 6 * hi * u, tgt); want = V * 1.9; rate = 1.6;
      if (lead > 52 * u) { t.phase = 'lead'; t.since = this.time; t.next = this.time + 1; }
      else if (this.time - t.since > 9) { t.phase = 'lead'; t.since = this.time - 9; }
    }
    if (t.phase === 'lead') {
      const wx = Math.sin(this.time * 0.8 + t.ph) * 6 * fit * u, at = clamp(track + lead, 0, L - 1);
      this._at(path, clamp(at + 45 * u, 0, L - 1), wx, (4.5 + 1.5 * Math.sin(this.time * 0.5 + t.ph)) * hi * u, tgt);
      want = V * clamp(1 + (56 * u - lead) / (28 * u), 0.55, 1.6);
      if (t.shots < 7 && this.time > t.next - 0.5) t.swell = Math.min(1, t.swell + dt * 3 + dt / 0.5);
      if (t.shots < 7 && this.time >= t.next) { t.shots++; t.next = this.time + (this.level > 0 ? 1.25 : 1.7); t.swell = 0; this._mine(A, t, at, wx, u); }
      if (this.time - t.since > 11 || L - track < 70 * u) { t.phase = 'out'; t.since = this.time; t.away.copy(t.pos).addScaledVector(t.dir, 160 * u).addScaledVector(Y, (fit > 0.7 ? 70 : 0) * u); }
    }
    if (t.phase === 'out') { tgt.copy(t.away); want = V * 2.6; rate = 1.4; if (this.time - t.since > 2) { this._lost(t); return; } }
    this._steer(t, tgt, rate, want, dt);
  }

  // a bomber lays a mine: it leaves the bay and settles into the route below, at the jet's own height
  _mine(A, t, d, wx, u) {
    const m = this.mines.find((x) => !x.live); if (!m) return;
    m.live = true; m.born = this.time; m.ph = Math.random() * 6.283; m.g.visible = true;
    m.pos.copy(t.pos).addScaledVector(t.upv, -0.9 * t.k.r * u * 0.5);
    this._at(A.path, d, wx, 1.4 * u, m.rest);
    this.tone('square', 300, 150, 0.12, 0.04);
  }

  // a missile boat launches a seeker: up off its rack, then over toward the jet
  _seek(t, ship, u) {
    const m = this.seekers.find((x) => !x.live); if (!m) return;
    m.live = true; m.life = 8; m.rate = this.level > 1 ? 1.8 : 1.45; m.spd = this.vref * 0.8; m.bank = 0; m.upv.copy(Y); m.g.visible = true;
    m.pos.copy(t.pos).addScaledVector(Y, 1.2 * u);
    m.dir.subVectors(ship, m.pos).normalize().multiplyScalar(0.75).addScaledVector(Y, 0.6).normalize();
    this.tone('sawtooth', 220, 660, 0.3, 0.05);
    if (this.time - this.callAt > 1.5) this._call('Seeker coming: shoot it, roll, or turn hard');
  }

  // It turns toward a place, no faster than rate (radians a second), eases to a speed, and moves along its heading.
  // A full turn-about is flown as a loop over the top; its lean follows how fast it is turning left or right.
  _steer(t, tgt, rate, want, dt) {
    _d.subVectors(tgt, t.pos); if (_d.lengthSq() < 1e-12) _d.copy(t.dir); _d.normalize();
    const ang = Math.acos(clamp(t.dir.dot(_d), -1, 1));
    let yaw = 0;
    if (ang > 1e-3) {
      _ax.crossVectors(t.dir, _d);
      if (ang > 2.5 || _ax.lengthSq() < 1e-8) { _ax.crossVectors(t.dir, t.upv); if (_ax.lengthSq() < 1e-8) _ax.set(1, 0, 0); }   // straight behind it: up and over
      _ax.normalize();
      const step = Math.min(ang, rate * dt);
      t.dir.applyAxisAngle(_ax, step).normalize();
      yaw = _ax.y * step / dt;
    }
    // which way is up for it: carried through the turn (so it can be on its back at the top of a loop), then righted
    t.upv.addScaledVector(t.dir, -t.upv.dot(t.dir));
    if (t.upv.lengthSq() < 1e-6) t.upv.copy(Y).addScaledVector(t.dir, -t.dir.y);
    t.upv.normalize();
    _g.copy(Y).addScaledVector(t.dir, -t.dir.y);
    if (_g.lengthSq() > 0.04) {
      _g.normalize();
      if (t.upv.dot(_g) < -0.94) t.upv.addScaledVector(_ax.crossVectors(t.dir, t.upv), 0.12 * t.side);   // flat on its back: it rolls out to one side
      t.upv.lerp(_g, 1 - Math.exp(-dt * 2.2)).normalize();
    }
    t.bank += (clamp(-yaw * 0.55, -1.2, 1.2) - t.bank) * (1 - Math.exp(-dt * 5));
    t.spd += (want - t.spd) * (1 - Math.exp(-dt * 2.4));
    t.pos.addScaledVector(t.dir, t.spd * dt);
  }

  // A bolt has moved from p0 to p1 this frame: true if it struck a target on the way (the bolt is then spent).
  strike(p0, p1, ship, u) {
    let hit = null, best = Infinity;
    _b.subVectors(p1, p0); const len2 = _b.lengthSq() || 1e-9;
    const at = (t, c, reach) => { _a.subVectors(c, p0); const s = clamp(_a.dot(_b) / len2, 0, 1); _c.copy(p0).addScaledVector(_b, s); if (_c.distanceToSquared(c) < reach * reach && s < best) { best = s; hit = t; } };
    const test = (t) => {
      // (a capital ship is far longer than it is wide: its hull is a row of spheres along its heading)
      if (t.long) { const r = t.k.r * u; for (let i = -t.long; i <= t.long; i++) at(t, _hp.copy(t.pos).addScaledVector(t.dir, i * r * 1.25), r * 0.95 + 0.9 * u); return; }
      // generous, and more so far off, where the two cannons' bolts have crossed and spread
      at(t, t.pos, t.k.r * u + 0.9 * u + 0.012 * t.pos.distanceTo(ship));
    };
    for (const t of this.list) if (t.state === 1 && t.g.visible) test(t);
    for (const m of this.mines) if (m.live) test(m);
    for (const m of this.seekers) if (m.live) test(m);
    if (!hit) return false;
    this._damage(hit, 1, u);
    return true;
  }

  // Something is hit: by a bolt (harm 1) or by a rocket (harm 4).
  _damage(hit, harm, u) {
    if (hit.pool) {   // a mine or a seeker: one bolt does it; points, and the chain goes on
      hit.live = false; hit.g.visible = false; if (this.locked === hit) this.locked = null;
      this.chain++; if (this.chain > this.bestChain) this.bestChain = this.chain;
      const got = hit.k.pts * Math.min(1 + Math.floor(this.chain / 5), 5);
      this._add(got); this.pops.push({ at: hit.pos.clone(), text: '+' + got.toLocaleString('en-US'), gold: false });
      this._burst(hit.pos, u * (hit.pool === 'mine' ? 1.6 : 0.8), hit.k.body); this.tone('square', 200, 50, 0.22, 0.07); this.fx('boom', 1.5, hit.pos);
      return;
    }
    hit.hp -= harm;
    if (hit.hp > 0) { hit.flinch = 0.12; this.tone('square', 520, 260, 0.06, 0.04); this.fx('hit'); return; }   // an enemy takes more than one bolt
    if (hit.kind === 'crate') this._open(hit, u); else this._pop(hit, u);
  }

  // every thing a rocket may go for: the enemies, the health crates, the mines and the seekers (not the plain targets)
  _each(fn) {
    for (const t of this.list) if (t.state === 1 && t.g.visible && (t.k.foe || t.kind === 'crate')) fn(t);
    for (const m of this.mines) if (m.live) fn(m);
    for (const m of this.seekers) if (m.live) fn(m);
  }

  // The pilot fires the rockets: one at every mark, all at once; with nothing marked, one straight ahead.
  // ship: where the jet is. fwd: its nose. speed: the jet's, metres a second.
  launch(ship, fwd, u, speed) {
    if (this.clip <= 0) { this.tone('square', 150, 120, 0.06, 0.035); return 0; }   // (an empty clip: a dull click)
    const at = this.marks.length ? this.marks.slice(0, this.clip) : [null];
    let sent = 0;
    for (let i = 0; i < at.length; i++) {
      const r = this.rk.find((x) => !x.live); if (!r) break;
      const sx = [0, 1, -1][i % 3];   // off the middle, then off each wing
      this.clip--; sent++;
      r.live = true; r.life = 3.6; r.t = 0; r.tgt = at[i]; r.spd = speed + 30 * u; r.bank = 0; r.upv.copy(Y); r.g.visible = true;
      r.pos.copy(ship).addScaledVector(_sr, sx * 1.1 * u).addScaledVector(_su, -0.35 * u).addScaledVector(fwd, 0.6 * u);
      r.dir.copy(fwd).addScaledVector(_sr, sx * 0.2).addScaledVector(_su, sx ? 0.1 : -0.08).normalize();
    }
    if (sent) { this.tone('sawtooth', 260, 900, 0.22, 0.06); this.tone('square', 120, 60, 0.18, 0.05); this.fx('rocket', sent); }
    return sent;
  }

  // a target or an enemy has got past the jet: it is gone, and the chain with it
  _lost(t) { t.state = 3; t.g.visible = false; if (t.line) t.line.visible = false; if (this.locked === t) this.locked = null; if (this.chain) { this.chain = 0; this._hud(); } }

  // an enemy fires: one shot at where the jet will be if it holds its heading, a little off
  _shoot(t, ship, fwd, speed, u) {
    const s = this.shots.find((x) => x.life <= 0); if (!s) return;
    const pace = (this.arena ? 42 : 27) * u + (this.arena ? 0.6 : 0.4) * speed, far = t.pos.distanceTo(ship), secs = far / (pace + speed * 0.7);   // (in the arena a shot may have to catch the jet from behind)
    _c.copy(ship).addScaledVector(fwd, speed * secs * 0.9);
    _c.x += (Math.random() - 0.5) * 2 * u; _c.y += (Math.random() - 0.5) * 2 * u; _c.z += (Math.random() - 0.5) * 2 * u;
    _c.sub(t.pos).normalize();
    s.g.position.copy(t.pos).addScaledVector(_c, t.k.r * u); s.vel.copy(_c).multiplyScalar(pace);
    s.g.quaternion.setFromUnitVectors(_z, _c); s.g.scale.setScalar(u); s.g.visible = true; s.life = 4.5; s.dmg = t.k.dmg;
    this.tone('sawtooth', 300, 110, 0.16, 0.035);
  }

  // a gun post's burst: one shot down its sight line, as it stood when it stopped
  _volley(t, pace, u) {
    const s = this.shots.find((x) => x.life <= 0); if (!s) return;
    _c.subVectors(t.aim, t.pos).normalize();
    s.g.position.copy(t.pos).addScaledVector(_c, t.k.r * u); s.vel.copy(_c).multiplyScalar(pace);
    s.g.quaternion.setFromUnitVectors(_z, _c); s.g.scale.setScalar(u); s.g.visible = true; s.life = 4.5; s.dmg = t.k.dmg;
    this.tone('sawtooth', 360, 120, 0.12, 0.035);
  }

  // a line called out on the page as enemies arrive
  _call(text) { this.callAt = this.time; this.elCall.textContent = text; this.elCall.classList.remove('on'); void this.elCall.offsetWidth; this.elCall.classList.add('on'); this.tone('square', 660, 660, 0.07, 0.03); }

  // a shot has landed on the jet
  _hurt(dmg, ship, u) {
    this.shield -= dmg; this.safe = 0.55; this.jolt = 1;
    this._burst(ship, u * 0.8, 0xff5a3a);
    this.tone('sawtooth', 150, 38, 0.3, 0.1); this.fx('hurt', dmg);
    this.elHurt.classList.remove('on', 'good'); void this.elHurt.offsetWidth; this.elHurt.classList.add('on');
    if (this.shield <= 0) this._down(ship, u); else this._hud();
  }

  // the health is gone: the run is over, and a new one starts where the jet was
  _down(ship, u) {
    if (this.arena) return this._arenaDown(ship, u);   // (arena.js: the fight starts again from its first wave)
    const was = this.score, world = this.level + 1;
    this._burst(ship, u * 2.6, 0xffa23a);
    this.tone('sawtooth', 420, 30, 0.9, 0.12); this.fx('boom', 3, ship);
    for (const s of this.shots) { s.life = 0; s.g.visible = false; }
    for (const m of this.seekers) { m.live = false; m.g.visible = false; }
    this.runs++; this.score = 0; this.chain = 0; this.level = 0; this.shield = 100; this.safe = 3.2; this.clip = CLIP; this.reload = 0;
    this.fx('down', { score: was, worlds: world });   // (pilot.js hands the flight back and main.js brings up the board: the run's score and how many worlds it reached)
    this._hud();
  }

  _burst(at, size, hex) {
    const b = this.bursts.find((x) => x.life <= 0) || this.bursts[0];
    b.life = 0.6; b.u = size; b.g.visible = true; b.g.position.copy(at); b.fm.uniforms.uColor.value.setHex(hex); b.sm.uniforms.uColor.value.setHex(hex);
    for (const s of b.bits) { s.m.position.set(0, 0, 0); s.v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(size * (9 + Math.random() * 12)); s.w.set(Math.random() * 14 - 7, Math.random() * 14 - 7, 0); }
  }

  _pop(t, u) {
    t.state = 2; t.g.visible = false; if (t.line) t.line.visible = false; if (this.locked === t) this.locked = null;
    this.hits++; this.chain++; if (this.chain > this.bestChain) this.bestChain = this.chain;
    const mult = Math.min(1 + Math.floor(this.chain / 5), 5), got = t.k.pts * mult;
    this._add(got);
    this.pops.push({ at: t.pos.clone(), text: '+' + got.toLocaleString('en-US'), gold: t.kind === 'gold' });
    this._burst(t.pos, u * t.k.r * (t.k.foe ? 1.5 : 1), t.k.body); this.fx('boom', t.k.foe ? 2 : 1, t.pos);
    if (t.kind === 'gold') this.tone('triangle', 880, 1760, 0.22, 0.08);   // (a gold target is points only: nothing gives health back but a health crate)
    else this.tone('square', t.k.foe ? 160 : t.kind === 'dart' ? 320 : 230, t.k.foe ? 36 : 55, t.k.foe ? 0.34 : 0.2, t.k.foe ? 0.09 : 0.06);
  }

  _add(n) {
    this.score += n;
    if (this.score > this.best) { this.best = this.score; try { localStorage.setItem(BEST_KEY, String(this.best)); } catch (err) { /* no storage here */ } }
    this._hud(true);
  }

  // the score on the page: the points, the chain's multiplier, the health, the count in this world, the world the run is in,
  // and the best score and the furthest world kept on this computer
  _hud(bump) {
    const mult = Math.min(1 + Math.floor(this.chain / 5), 5);
    this.elN.textContent = this.score.toLocaleString('en-US');
    this.elX.textContent = mult > 1 ? String.fromCharCode(215) + mult : '';
    const S = this.arena ? this.ar : null;
    if (S) {
      const dot = ' ' + String.fromCharCode(183) + ' ', goal = S.goals && S.goals.length && S.phase !== 'rest' ? dot + S.goalName + ' ' + S.hull + '%' + (S.km > 1 ? dot + S.km.toFixed(1) + ' km' : '') : '';
      this.elS.textContent = (S.wave ? 'wave ' + S.wave + (S.phase === 'rest' ? ' cleared' : goal + dot + S.live + (S.pending.length ? '+' : '') + ' hostile' + (S.live === 1 ? '' : 's')) : 'get ready') + (this.chain > 1 ? dot + 'chain ' + this.chain : '');
      this.elB.textContent = 'best wave ' + S.best + ' ' + String.fromCharCode(183) + ' best ' + this.best.toLocaleString('en-US');
    } else {
    this.elS.textContent = (this.total ? this.hits + ' of ' + this.total + ' targets' : 'no targets on this stretch') + (this.chain > 1 ? ' ' + String.fromCharCode(183) + ' chain ' + this.chain : '');
    this.elB.textContent = 'world ' + (this.level + 1) + ' ' + String.fromCharCode(183) + ' best ' + this.best.toLocaleString('en-US') + (this.far > 1 ? ' ' + String.fromCharCode(183) + ' furthest world ' + this.far : '');
    }
    const sh = clamp(this.shield, 0, 100); this.elSh.style.width = sh + '%'; this.elSh.className = sh <= 30 ? 'low' : sh <= 60 ? 'mid' : '';
    if (bump) { this.elN.classList.remove('bump'); void this.elN.offsetWidth; this.elN.classList.add('bump'); }
  }

  // Called once the frame is drawn: the points won this frame rise from where each target was, on the page.
  overlay(camera, canvas) {
    // the marks on what the rockets would go for
    const box = canvas.getBoundingClientRect();
    for (let i = 0; i < this.elMarks.length; i++) {
      const el = this.elMarks[i], c = this.marks[i]; let on = false;
      if (c) { _a.copy(c.pos).project(camera); if (_a.z < 1 && Math.abs(_a.x) < 1.05 && Math.abs(_a.y) < 1.05) { el.style.left = (box.left + (_a.x * 0.5 + 0.5) * box.width) + 'px'; el.style.top = (box.top + (-_a.y * 0.5 + 0.5) * box.height) + 'px'; on = true; } }
      if (on !== el._on) { el._on = on; el.classList.toggle('on', on); }
    }
    if (this.arena) this._arenaArrows(camera, box);
    if (!this.pops.length) return;
    const r = canvas.getBoundingClientRect();
    for (const p of this.pops) {
      _a.copy(p.at).project(camera);
      if (_a.z > 1 || Math.abs(_a.x) > 1.1 || Math.abs(_a.y) > 1.1) continue;
      const el = document.createElement('div'); el.className = 'score-pop' + (p.gold ? ' gold' : '') + (p.aid ? ' aid' : ''); el.textContent = p.text;
      el.style.left = (r.left + (_a.x * 0.5 + 0.5) * r.width) + 'px'; el.style.top = (r.top + (-_a.y * 0.5 + 0.5) * r.height) + 'px';
      el.addEventListener('animationend', () => el.remove()); setTimeout(() => el.remove(), 1500);
      document.body.appendChild(el);
    }
    this.pops.length = 0;
  }
}
