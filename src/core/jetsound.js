// The jet's own sound (a local addition, with pilot.js): its engine, its guns, what it hits and what hits it.
//
// WHY IT IS NOT THE SITE'S SOUND. The site's sound (audio.js) is each world's ambient music, off until the viewer turns
// it on. The game's few tones used to play only while that was on, so a pilot who had not found the button flew a
// silent jet: no engine, no guns, no hits. A jet is half sound. This has its own way out to the speakers and is ON
// when the jet is taken (taking it is a key press or a click, which is what a browser asks for before it lets a page
// make a sound). M turns it off and on again, and that is remembered in this browser. It never touches the site's
// sound: with both on, they are heard together.
//
// The engine is four voices that follow the flight every frame (set()): a low rumble, a turbine's whine, the roar of
// the jet's wash, and the afterburner; with them the rush of air (the brake, a hard turn). Everything else is a short
// sound made when it happens. All of it is made here from oscillators and noise: there are no sound files.
//
// build(ac) makes the whole graph on any audio context, so a test can make it on an offline one and measure it.
const KEY = 'portals.jet.mute';

function noise(ac, secs, brown) {
  const n = Math.floor(ac.sampleRate * secs), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  let s = 1234567, last = 0;
  for (let i = 0; i < n; i++) {
    s = (s * 1664525 + 1013904223) >>> 0; const w = s / 2147483648 - 1;
    if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
  }
  return b;
}

export function build(ac) {
  const now = () => ac.currentTime;
  // the way out: everything -> the jet's own level -> a limiter (two bursts and the afterburner at once stay whole) -> speakers
  const out = ac.createGain(), lim = ac.createDynamicsCompressor(), master = ac.createGain();
  out.gain.value = 0.8; master.gain.value = 0;
  lim.threshold.value = -10; lim.knee.value = 6; lim.ratio.value = 10; lim.attack.value = 0.004; lim.release.value = 0.2;
  out.connect(lim); lim.connect(master); master.connect(ac.destination);
  const white = noise(ac, 2, false), brown = noise(ac, 3, true);
  const G = (v) => { const g = ac.createGain(); g.gain.value = v; return g; };
  const F = (type, f, q) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; if (q != null) x.Q.value = q; return x; };
  const P = (v) => { if (!ac.createStereoPanner) return G(1); const p = ac.createStereoPanner(); p.pan.value = v; return p; };
  const loop = (buf) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; };
  const chain = (...n) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; };

  // ---------- the engine ----------
  // (measured on an offline context: at cruise the engine sits about 27 dB under full, with the afterburner about 19,
  // so that a laser, a hit and a burst are all heard over it. engLv is the one number that moves the whole engine.)
  const eng = G(0), engLv = G(0.4); eng.connect(engLv); engLv.connect(out);   // (eng: nought until the jet is taken)
  const rumbleF = F('lowpass', 160, 0.7), rumbleG = G(0.5); chain(loop(brown), rumbleF, rumbleG, eng);
  const whineA = ac.createOscillator(), whineB = ac.createOscillator(), whineF = F('lowpass', 900, 0.5), whineG = G(0.02);
  whineA.type = whineB.type = 'sawtooth'; whineA.frequency.value = 96; whineB.frequency.value = 96.7; whineA.start(); whineB.start();
  whineA.connect(whineF); whineB.connect(whineF); chain(whineF, whineG, eng);
  const washF = F('bandpass', 1100, 0.6), washG = G(0.05); chain(loop(white), washF, washG, eng);
  // the afterburner: a deep roar that shakes (a slow tremor on its level), and a crackle above it
  const burnF = F('lowpass', 420, 0.9), burnG = G(0), burnSub = ac.createOscillator(), burnSubG = G(0), trem = ac.createOscillator(), tremG = G(0);
  burnSub.type = 'sine'; burnSub.frequency.value = 52; burnSub.start(); trem.type = 'sine'; trem.frequency.value = 27; trem.start();
  chain(loop(brown), burnF, burnG, eng); chain(burnSub, burnSubG, eng); chain(trem, tremG); tremG.connect(burnG.gain);
  const crackF = F('bandpass', 2600, 1.4), crackG = G(0); chain(loop(white), crackF, crackG, eng);
  // air: the brake's panels in the stream, and the air torn in a hard turn
  const airF = F('highpass', 1800, 0.5), airG = G(0); chain(loop(white), airF, airG, eng);

  const to = (param, v, tc) => param.setTargetAtTime(v, now(), tc || 0.07);
  // push: the speed against this world's cruise (1 at cruise, 2.4 boosting). boost, brake, turn: 0 to 1.
  function set(push, boost, brake, turn) {
    const p = Math.max(0.15, Math.min(3.2, push));
    to(rumbleF.frequency, 110 + 150 * p); to(rumbleG.gain, 0.34 + 0.12 * p);
    to(whineA.frequency, 62 + 46 * p, 0.12); to(whineB.frequency, (62 + 46 * p) * 1.007 + 0.4, 0.12); to(whineF.frequency, 500 + 700 * p); to(whineG.gain, 0.014 + 0.008 * p);
    to(washF.frequency, 600 + 900 * p); to(washG.gain, 0.025 + 0.035 * p);
    to(burnG.gain, 0.5 * boost, 0.05); to(tremG.gain, 0.18 * boost, 0.05); to(burnSubG.gain, 0.16 * boost, 0.05); to(crackG.gain, 0.03 * boost, 0.04);
    to(airG.gain, 0.05 * brake + 0.035 * turn, 0.06); to(airF.frequency, 1500 + 1500 * turn);
  }

  // ---------- one sound, when it happens ----------
  const fx = G(1); fx.connect(out);
  // a tone sliding from f0 to f1 (what the game has always called for: targets.js)
  function tone(type, f0, f1, secs, vol, pan) {
    const t = now(), o = ac.createOscillator(), g = G(0);
    o.type = type; o.frequency.setValueAtTime(Math.max(1, f0), t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + secs);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0006, t + secs + 0.02);
    if (pan) chain(o, g, P(pan), fx); else chain(o, g, fx);
    o.start(t); o.stop(t + secs + 0.04);
  }
  // a burst of noise through a filter that slides: f0 to f1 hertz over secs, peaking after `rise` of them
  function hiss(buf, type, f0, f1, q, secs, vol, rise, pan) {
    const t = now(), s = ac.createBufferSource(), f = F(type, f0, q), g = G(0);
    s.buffer = buf; s.loop = true; s.loopStart = 0; s.start(t, Math.random() * 1.5); s.stop(t + secs + 0.06);
    f.frequency.setValueAtTime(Math.max(20, f0), t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + secs);
    g.gain.setValueAtTime(0.0006, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.max(0.004, secs * (rise || 0.02))); g.gain.exponentialRampToValueAtTime(0.0006, t + secs + 0.04);
    if (pan) chain(s, f, g, P(pan), fx); else chain(s, f, g, fx);
  }
  const say = {
    // a laser leaves a cannon (side: 1 right, -1 left): a hard edge, then the falling zap
    shot(side) { hiss(white, 'highpass', 3200, 1800, 0.7, 0.035, 0.11, 0.05, side * 0.35); tone('square', 1750, 260, 0.1, 0.06, side * 0.35); tone('sawtooth', 880, 130, 0.08, 0.045, side * 0.35); },
    // a bolt lands on something that is still there
    hit() { tone('triangle', 1500, 2100, 0.045, 0.1); hiss(white, 'bandpass', 2400, 1200, 2, 0.05, 0.08); },
    // a shot strikes scenery: a small bright crack
    spark(near) { const k = 0.35 + 0.65 * (near == null ? 0.6 : near); hiss(white, 'bandpass', 5200, 2400, 3, 0.05, 0.1 * k, 0.05); tone('triangle', 2700, 900, 0.05, 0.035 * k); },
    // something bursts. size: 1 a target, 2 an enemy, 3 the jet itself. near: 0 far off to 1 beside the jet
    boom(size, near) {
      const k = (0.5 + 0.5 * (near == null ? 0.6 : near)) * (0.55 + 0.25 * size), d = 0.28 + 0.2 * size;
      hiss(brown, 'lowpass', 2200, 140, 0.8, d, 0.75 * k, 0.03); hiss(white, 'bandpass', 3000, 500, 0.9, d * 0.5, 0.1 * k, 0.03);
      tone('sine', 120, 34, d * 0.9, 0.22 * k);
    },
    // a shot lands on the jet: a crunch and a low knock
    hurt() { hiss(white, 'lowpass', 2600, 300, 1.2, 0.22, 0.2, 0.02); tone('sawtooth', 170, 40, 0.3, 0.1); tone('sine', 90, 38, 0.28, 0.25); },
    // a low-health warning: two short notes
    alarm(fast) { tone('square', 880, 880, 0.07, 0.07); setTimeout(() => { try { tone('square', fast ? 1175 : 660, fast ? 1175 : 660, 0.07, 0.07); } catch (e) { /* the sound has gone */ } }, 110); },
    // the afterburner lights
    kick() { tone('sine', 86, 40, 0.3, 0.3); hiss(brown, 'lowpass', 900, 220, 0.8, 0.35, 0.5, 0.04); hiss(white, 'bandpass', 900, 3200, 0.8, 0.25, 0.05, 0.5); },
    // the brake's panels come out
    brake() { hiss(white, 'highpass', 900, 2600, 0.6, 0.22, 0.15, 0.3); tone('square', 210, 140, 0.05, 0.04); },
    // a rocket leaves the rail
    rocket() { hiss(white, 'bandpass', 500, 2600, 0.9, 0.45, 0.24, 0.15); tone('sawtooth', 220, 760, 0.25, 0.08); tone('sine', 110, 55, 0.2, 0.2); },
    // the jet turns over in the air: way 1 or -1 pans it across; long: a backflip or a U-turn
    whoosh(way, long) { const d = long ? 0.95 : 0.5; hiss(white, 'bandpass', 380, 2100, 1.1, d, 0.3, 0.55, (way || 0) * 0.5); hiss(brown, 'lowpass', 300, 900, 0.7, d, 0.45, 0.5); },
    // through a portal: the air of one world shut behind the jet and another opening
    portal() { hiss(white, 'bandpass', 2600, 260, 0.8, 0.7, 0.16, 0.12); tone('sine', 62, 31, 0.8, 0.3); tone('triangle', 330, 660, 0.5, 0.03); },
    // the jet is taken: the turbine comes up
    spool() { tone('sawtooth', 70, 190, 0.7, 0.07); hiss(white, 'bandpass', 500, 1700, 0.9, 0.8, 0.15, 0.8); },
  };
  return { ac, master, eng, out, set, tone, say };
}

export class JetSound {
  constructor() {
    this.g = null; this.live = false;
    this.muted = false; try { this.muted = localStorage.getItem(KEY) === '1'; } catch (err) { /* no storage here */ }
  }
  // the jet is taken (a key press or a click: a browser lets a page begin its sound from one of those)
  start() {
    this.live = true;
    try {
      if (!this.g) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; this.g = build(new AC()); }
      this.wake();
      const g = this.g, t = g.ac.currentTime;
      g.master.gain.cancelScheduledValues(t); g.master.gain.setTargetAtTime(this.muted ? 0 : 1, t, 0.05);
      g.eng.gain.cancelScheduledValues(t); g.eng.gain.setTargetAtTime(1, t, 0.25);
    } catch (err) { this.g = null; }
  }
  // (a page opened straight into flight has had no key press yet: its sound begins with the first one)
  wake() { const g = this.g; if (g && this.live && g.ac.state === 'suspended') { try { const p = g.ac.resume(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* later, then */ } } }
  // the jet is handed back: the engine dies away and the sound sleeps
  stop() {
    this.live = false; const g = this.g; if (!g) return;
    try { const t = g.ac.currentTime; g.eng.gain.cancelScheduledValues(t); g.eng.gain.setTargetAtTime(0, t, 0.12); } catch (err) { /* gone */ }
    clearTimeout(this.sleep); this.sleep = setTimeout(() => { if (!this.live && this.g) { try { const p = this.g.ac.suspend(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* asleep */ } } }, 900);
  }
  toggle() {
    this.muted = !this.muted; try { localStorage.setItem(KEY, this.muted ? '1' : '0'); } catch (err) { /* not kept */ }
    const g = this.g; if (g) { try { g.master.gain.setTargetAtTime(this.muted ? 0 : 1, g.ac.currentTime, 0.04); } catch (err) { /* gone */ } }
    return !this.muted;
  }
  get on() { return !!this.g && this.live && !this.muted && this.g.ac.state === 'running'; }
  set(push, boost, brake, turn) { if (this.on) { try { this.g.set(push, boost, brake, turn); } catch (err) { /* this frame goes unheard */ } } }
  tone(type, f0, f1, secs, vol) { if (this.on) { try { this.g.tone(type, f0, f1, secs, vol); } catch (err) { /* unheard */ } } }
  play(name, a, b) { if (this.on) { try { this.g.say[name](a, b); } catch (err) { /* unheard */ } } }
}
