// STAR CAT's pages (a local addition): the title page the game opens on, and the page a run ends on.
//
// The title page is drawn over the game's own title scene (pilot.js, stageBegin: the jet on the floor of the
// antechamber, Cat McSky beside it, the first portal ahead). It carries what a pilot needs before flying and nothing
// while flying: how to play, the controls, the board. It replaced a paragraph that used to come up over the flight
// itself, where nobody could read it and fly.
//
// The end page: the run's score and how many worlds it reached, a name for the board, the board, and two ways on.
//
// Everything a visitor types is shown as text, never as markup, and the board is kept in this browser only (starcat.js).
import { GAME, scores, addScore, cleanName, lastName } from '../core/starcat.js';

const el = (tag, id, text) => { const e = document.createElement(tag); if (id) e.id = id; if (text != null) e.textContent = text; return e; };
const num = (n) => Number(n).toLocaleString('en-US');

const HOW = [
  'Fly through each world and into the glowing portal at its end.',
  'Shoot the targets for points. Every five hits in a row raise the multiplier, up to five times.',
  'Enemies shoot back. A barrel roll knocks a shot aside, and scenery stops their fire.',
  'Health comes back only from a white crate with a green cross: shoot it open and fly through what falls out.',
  'When your health is gone the run is over, and your score and worlds go on the board.',
];
const KEYS = [
  ['Mouse, or W A S D', 'Steer'],
  ['Left click, or Space', 'Lasers'],
  ['Right click, or F', 'Homing rockets'],
  ['Shift', 'Afterburner'],
  ['Q', 'Air brake'],
  ['A A, or D D', 'Barrel roll'],
  ['S S', 'Backflip'],
  ['W W', 'U-turn'],
  ['M', 'Sound on or off'],
  ['Esc', 'Free the mouse'],
];

// what the same controls are on a touch screen (ui/touch.js)
const TOUCH = [
  ['Left thumb', 'Steer: a stick comes up under it'],
  ['Fire', 'Lasers. They also fire by themselves on a target the mark has taken'],
  ['Rocket', 'Homing rockets'],
  ['Boost', 'Afterburner, while held'],
  ['Brake', 'Air brake, while held'],
  ['Roll, Flip, Turn', 'Barrel roll, backflip, U-turn'],
  [String.fromCharCode(8801), 'Pause, sound, full screen'],
];
const onTouch = () => { try { return matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)); } catch (err) { return false; } };

function board(into, rows, mark, battle) {
  into.textContent = '';
  if (!rows.length) { into.appendChild(el('div', null, 'No runs on the board yet. Yours could be the first.')).className = 'sc-none'; return; }
  const t = el('table');
  const head = el('tr'); for (const h of ['', 'Pilot', 'Score', battle ? 'Wave' : 'Worlds']) head.appendChild(el('th', null, h)); t.appendChild(head);
  rows.forEach((r, i) => {
    const tr = el('tr'); if (i === mark) tr.className = 'sc-you';
    tr.appendChild(el('td', null, String(i + 1))); tr.appendChild(el('td', null, r.name)); tr.appendChild(el('td', null, num(r.score))); tr.appendChild(el('td', null, String(r.worlds)));
    t.appendChild(tr);
  });
  into.appendChild(t);
}

// onStart: the visitor asks to fly. onAgain: another run, from where the journey is. Returns what main.js calls.
// battle: this page is the Battle for New York itself (it has no title page; its runs go on their own board)
export function setupStarCat({ onStart, onAgain, battle }) {
  const touch = onTouch();   // a phone or a tablet: its own controls are listed, and nothing is said about keys
  // ---------- the title page ----------
  const title = el('div', 'sc-title'); title.hidden = true;
  const logo = el('div', 'sc-logo'); logo.appendChild(el('span', null, 'Star')); logo.appendChild(el('span', 'sc-logo-b', 'Cat'));
  const left = el('div', 'sc-left'); left.appendChild(logo); left.appendChild(el('div', 'sc-tag', GAME.tag));
  const start = el('button', 'sc-start', 'Start'); start.type = 'button';
  // the second way in, smaller and off to the side: the air battle over New York (its own page: main.js, ?battle=)
  const fight = el('button', 'sc-battle', 'The Battle for New York'); fight.type = 'button';
  const toBattle = () => { location.href = location.pathname + '?battle=manhattan-at-dusk'; };
  fight.onclick = toBattle;
  const row0 = el('div', 'sc-row'); row0.appendChild(start); row0.appendChild(fight);
  const foot = el('div', 'sc-foot'); foot.appendChild(row0); foot.appendChild(el('div', 'sc-hint', touch ? 'Best with the phone held sideways' : 'Enter to start  ' + String.fromCharCode(183) + '  B for the battle'));
  const right = el('div', 'sc-right');
  const how = el('div', null); how.className = 'sc-card'; how.appendChild(el('h3', null, 'How to play'));
  const ul = el('ul'); for (const h of HOW) ul.appendChild(el('li', null, h)); how.appendChild(ul);
  const keys = el('div', null); keys.className = 'sc-card'; keys.appendChild(el('h3', null, 'Controls'));
  const dl = el('dl'); for (const [k, v] of touch ? TOUCH : KEYS) { dl.appendChild(el('dt', null, k)); dl.appendChild(el('dd', null, v)); } keys.appendChild(dl);
  const best = el('div', null); best.className = 'sc-card'; best.appendChild(el('h3', null, 'Best runs')); const bestRows = el('div', 'sc-best'); best.appendChild(bestRows);
  right.appendChild(how); right.appendChild(keys); right.appendChild(best);
  // the credit the licence asks for: what this is built on, by whom, under what terms, and that it was changed
  const credit = el('div', 'sc-credit');
  credit.appendChild(document.createTextNode(GAME.title + ' is a non-commercial modification of '));
  const a1 = el('a', null, 'Portals'); a1.href = 'https://github.com/emollick/ai-portals'; a1.target = '_blank'; a1.rel = 'noopener noreferrer'; credit.appendChild(a1);
  credit.appendChild(document.createTextNode(' by Ethan Mollick and his AI agents (the worlds and the engine that flies them), shared under the same licence, '));
  const a2 = el('a', null, 'CC BY-NC-SA 4.0'); a2.href = 'https://creativecommons.org/licenses/by-nc-sa/4.0/'; a2.target = '_blank'; a2.rel = 'noopener noreferrer'; credit.appendChild(a2);
  credit.appendChild(document.createTextNode('. The jet, the game and ' + GAME.pilot + ' were added.'));
  title.appendChild(left); title.appendChild(right); title.appendChild(foot); title.appendChild(credit);
  document.body.appendChild(title);

  // ---------- the end of a run ----------
  const over = el('div', 'sc-over'); over.hidden = true;
  const box = el('div', 'sc-over-box');
  const oh = el('h2', null, GAME.pilot + ' is down'), tally = el('div', 'sc-tally');
  const form = el('form', 'sc-form'), label = el('label', null, 'Your name for the board'), input = el('input', 'sc-name'), save = el('button', 'sc-save', 'Save');
  input.type = 'text'; input.maxLength = 12; input.autocomplete = 'off'; input.spellcheck = false; input.setAttribute('aria-label', 'Your name for the board'); label.htmlFor = 'sc-name'; save.type = 'submit';
  form.appendChild(label); form.appendChild(input); form.appendChild(save);
  const note = el('div', 'sc-note'), overRows = el('div', 'sc-over-rows');
  const again = el('button', 'sc-again', 'Fly again'), home = el('button', 'sc-home', 'Title page'); again.type = home.type = 'button';
  const row = el('div', 'sc-over-foot'); row.appendChild(again); row.appendChild(home);
  box.appendChild(oh); box.appendChild(tally); box.appendChild(form); box.appendChild(note); box.appendChild(overRows); box.appendChild(row); over.appendChild(box);
  document.body.appendChild(over);

  let run = null, saved = false;
  const go = () => { if (title.hidden) return; title.hidden = true; document.body.classList.remove('sc-titled'); onStart(); };
  start.onclick = go;
  const keep = () => {
    if (!run || saved) return;
    saved = true; const r = addScore(input.value, run.score, run.worlds, run.battle);
    form.hidden = true; note.textContent = r.place < 0 ? 'Not on the board this time. The tenth place is the one to beat.' : r.place === 0 ? 'The best run on the board.' : 'Place ' + (r.place + 1) + ' on the board.';
    board(overRows, r.board, r.place, run.battle); again.focus();
  };
  form.onsubmit = (ev) => { ev.preventDefault(); keep(); };
  input.oninput = () => { const c = cleanName(input.value); if (c !== input.value.toUpperCase().slice(0, 12)) input.value = c; };
  const fly = () => { if (over.hidden) return; keep(); over.hidden = true; document.body.classList.remove('sc-ended'); run = null; onAgain(); };
  again.onclick = fly;
  home.onclick = () => { keep(); location.href = location.pathname; };

  return {
    // the title page comes up (over the title scene, once it is on screen)
    title() { board(bestRows, scores().slice(0, 5), -1); title.hidden = false; document.body.classList.add('sc-titled'); start.focus(); },
    // a run has ended. info: { score, worlds }
    over(info) {
      run = { score: Math.max(0, Math.floor(info && info.score) || 0), worlds: Math.max(1, Math.floor(info && info.worlds) || 1), battle: !!(battle || (info && info.battle)) }; saved = false;
      tally.textContent = num(run.score) + ' points  ·  ' + (run.battle ? 'wave ' + run.worlds : run.worlds + (run.worlds === 1 ? ' world' : ' worlds'));
      form.hidden = false; input.value = lastName(); note.textContent = ''; board(overRows, scores(run.battle), -1, run.battle);
      over.hidden = false; document.body.classList.add('sc-ended'); input.focus(); input.select();
    },
    get open() { return !title.hidden || !over.hidden; },
    // a key pressed while one of the pages is up: true if it is the page's (and none of the game's or the site's)
    key(ev) {
      if (!title.hidden) { if (ev.code === 'Enter' || ev.code === 'NumpadEnter' || ev.code === 'Space') { ev.preventDefault(); go(); } else if (ev.code === 'KeyB') { ev.preventDefault(); toBattle(); } return ev.code !== 'KeyF'; }   // (F, the full screen, is still the site's)
      if (!over.hidden) {
        if (ev.target === input) return true;   // typing a name (Enter is the form's own)
        if (ev.code === 'Enter' || ev.code === 'NumpadEnter') { ev.preventDefault(); if (!saved) keep(); else fly(); }
        return true;
      }
      return false;
    },
  };
}
