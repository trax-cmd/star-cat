// THE JET ON A PHONE (a local addition, with core/pilot.js): what the keys and the mouse do, for two thumbs.
//
// The left thumb steers: wherever it comes down on the left of the picture a stick appears under it, and the jet
// turns and climbs by how far the thumb is from where it came down. The right thumb has the buttons: FIRE (held),
// the rockets, the afterburner and the brake (each held), and the three moves (a roll, a backflip, a U-turn). The
// lasers also fire by themselves whenever the aiming mark has taken a target (pilot.autoFire): with one thumb on the
// stick and one on a button there is no third to hold the trigger down.
//
// It shows only on a touch screen and only while the jet is flown (ui.css: body.touch.piloting). The small button
// at the top brings up the site's own bar (pause, sound, full screen), which a tap on the picture no longer does
// while flying.
export function setupTouch(pilot, showBar) {
  const mk = (id, text, cls) => { const e = document.createElement('div'); e.id = id; if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const root = mk('touch'), pad = mk('t-pad'), base = mk('t-base'), knob = mk('t-knob');
  pad.appendChild(base); pad.appendChild(knob); root.appendChild(pad);

  // ---------- the stick ----------
  let pid = null, ox = 0, oy = 0;
  const reach = () => Math.max(42, Math.min(window.innerWidth, window.innerHeight) * 0.13);
  // (the stick's two parts are placed inside the pad, which does not start at the picture's corner)
  const put = (e, x, y) => { const r = pad.getBoundingClientRect(); e.style.left = (x - r.left) + 'px'; e.style.top = (y - r.top) + 'px'; };
  const rest = () => { const m = Math.min(window.innerWidth, window.innerHeight), x = m * 0.24, y = window.innerHeight - m * 0.27; put(base, x, y); put(knob, x, y); pad.classList.remove('on'); };
  const at = (ev) => {
    if (ev.pointerId !== pid) return;
    const r = reach(); let dx = (ev.clientX - ox) / r, dy = (ev.clientY - oy) / r; const m = Math.hypot(dx, dy);
    if (m > 1) { dx /= m; dy /= m; }
    put(knob, ox + dx * r, oy + dy * r);
    // a thumb at rest is not a turn; and a small lean turns less than its share, so that a thumb can aim
    const dead = (v) => { if (Math.abs(v) < 0.1) return 0; const s = (v - Math.sign(v) * 0.1) / 0.9; return s * (0.45 + 0.55 * Math.abs(s)); };
    pilot.stick(dead(dx), dead(dy));
  };
  const up = (ev) => { if (ev.pointerId !== pid) return; pid = null; pilot.stick(0, 0); rest(); };
  pad.addEventListener('pointerdown', (ev) => {
    if (pid !== null) return;
    ev.preventDefault(); pid = ev.pointerId; try { pad.setPointerCapture(pid); } catch (err) { /* it is followed on the pad all the same */ }
    ox = ev.clientX; oy = ev.clientY; put(base, ox, oy); pad.classList.add('on'); at(ev);
  });
  pad.addEventListener('pointermove', at); pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);

  // ---------- the buttons ----------
  // held: down and up are told apart. tapped: once, when the thumb comes down.
  const button = (id, text, down, upFn) => {
    const b = mk(id, text, 't-btn'); let mine = null;
    b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); if (mine !== null) return; mine = ev.pointerId; try { b.setPointerCapture(mine); } catch (err) { /* as above */ } b.classList.add('on'); down(); if (!upFn) setTimeout(() => b.classList.remove('on'), 160); });
    const off = (ev) => { if (ev.pointerId !== mine) return; mine = null; b.classList.remove('on'); if (upFn) upFn(); };
    b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off);
    b.addEventListener('contextmenu', (ev) => ev.preventDefault());
    root.appendChild(b); return b;
  };
  button('t-fire', 'Fire', () => pilot.fire(true), () => pilot.fire(false));
  button('t-rocket', 'Rocket', () => pilot.rocket());
  button('t-boost', 'Boost', () => pilot.press('ShiftLeft', true), () => pilot.press('ShiftLeft', false));
  button('t-brake', 'Brake', () => pilot.press('KeyQ', true), () => pilot.press('KeyQ', false));
  button('t-roll', 'Roll', () => pilot.move('roll'));
  button('t-flip', 'Flip', () => pilot.move('flip'));
  button('t-turn', 'Turn', () => pilot.move('turn'));
  button('t-menu', String.fromCharCode(8801), () => showBar());

  document.body.appendChild(root);
  rest(); window.addEventListener('resize', rest); window.addEventListener('orientationchange', () => setTimeout(rest, 250));
  new MutationObserver(() => { if (pid === null) rest(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });   // (placed again when the overlay comes up: hidden, the pad has no size to measure)
  // (a thumb let go while the jet is handed back, or the page put away: nothing stays held)
  document.addEventListener('visibilitychange', () => { pid = null; pilot.stick(0, 0); pilot.fire(false); pilot.press('ShiftLeft', false); pilot.press('KeyQ', false); rest(); });
  return { root };
}
