import { C, AD_CONFIG, foes } from './config.js';
import { World, dx } from './game.js';
import { audio } from './audio.js';
import { ads } from './ads.js';
import { platform } from './platform.js';
import { LANGUAGES, t, select, gameTitle } from './i18n.js';
import atlas from './atlas.js';
const w = new World((k) => audio.play(k)),
  native = platform.isNativeApp(),
  keys = new Set(),
  pads = new Map(),
  images = {};
if (location.search === '?smoke' && !native)
  window.defender = { w, audio, ads, tick, paint };
document.title = gameTitle;
platform.applyBodyClass();
let c,
  canvas,
  buttons = [],
  popup = '',
  busy = false,
  acc = 0,
  slow = 0,
  unavailable = 0;
const ink = '#090f28',
  cream = '#fff3cd',
  red = '#df4229',
  teal = '#234c89',
  gold = '#ffbf32',
  aqua = '#58f6ef';
const input = { turn: 0, vertical: 0, fire: false };
function rect(x, y, a, b, r, col, line = 0, edge = ink) {
  c.beginPath();
  c.roundRect(x, y, a, b, r);
  c.fillStyle = col;
  c.fill();
  if (line) {
    c.lineWidth = line;
    c.strokeStyle = edge;
    c.stroke();
  }
}
function text(v, x, y, size, color = cream, max = 1000, stroke = 0) {
  c.font = size + 'px Lilita, "Noto Color Emoji", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  if (stroke) {
    c.lineWidth = stroke;
    c.strokeStyle = ink;
    c.strokeText(v, x, y, max);
  }
  c.fillStyle = color;
  c.fillText(v, x, y, max);
}
function art(key, x, y, size, flip = 1, angle = 0) {
  const [sx, sy, sw, sh] = atlas[key],
    s = size / Math.max(sw, sh);
  c.save();
  c.translate(x, y);
  if (angle) c.rotate(angle);
  c.scale(flip, 1);
  c.drawImage(
    images.atlas,
    sx,
    sy,
    sw,
    sh,
    (-sw * s) / 2,
    (-sh * s) / 2,
    sw * s,
    sh * s,
  );
  c.restore();
}
function hot(x, y, width, height, action) {
  buttons.push({ x, y, width, height, action });
}
function icon(key, x, y, size, action) {
  art(key, x, y, size);
  hot(x, y, size + 8, size + 8, action);
}
function button(label, x, y, width, action, bright = false) {
  rect(x - width / 2, y - 29, width, 66, 29, ink, 4, ink);
  rect(
    x - width / 2,
    y - 33,
    width,
    61,
    29,
    bright ? '#0e8755' : '#105277',
    4,
    gold,
  );
  text(label, x, y, 31, cream, width - 30, 3);
  hot(x, y, width, 66, action);
}
function menu() {
  c.drawImage(images.cover, 0, 0);
  rect(889, 356, 328, 74, 36, '#07233ce8', 3, gold);
  art('cup', 932, 393, 55);
  text(t(8), 1011, 393, 23, cream, 92);
  text(w.best, 1128, 393, 34, gold, 115);
  icon('play', 1053, 521, 143, start);
  text(t(0), 1053, 625, 41, cream, 240, 6);
  text('v' + C.surum, 1214, 691, 23, cream, 105, 4);
  if (!native)
    text(
      '← ↑ ↓ →    •    SPACE    •    B    •    T    •    P    •    O',
      319,
      689,
      21,
      cream,
      570,
      4,
    );
}
function language() {
  rect(0, 0, 1280, 720, 0, '#04172bd0');
  rect(105, 68, 1070, 585, 38, '#082b46', 5, gold);
  text(t(10), 640, 132, 44, gold);
  icon('close', 1109, 130, 63, () => (popup = false));
  LANGUAGES.forEach(({ code, name, flag }, i) => {
    const x = 252 + (i % 4) * 258,
      y = 231 + Math.floor(i / 4) * 110;
    button(
      name,
      x,
      y,
      236,
      () => {
        select(code);
        popup = false;
      },
      document.documentElement.lang === code,
    );
    text(flag, x, y - 48, 25);
  });
}
const screenX = (x) => 640 + dx(x, w.x);
function coast(img, offset, y, h, width) {
  // Mirrored pairs tile continuously through the seam.
  for (let i = 0; i <= 3; i++) {
    const x = i * width - offset;
    if (x >= 1280 || x + width <= 0) continue;
    c.save();
    c.translate(x + (i % 2 ? width : 0), y);
    if (i % 2) c.scale(-1, 1);
    c.drawImage(img, 0, 0, width + 1, h);
    c.restore();
  }
}
function scenery() {
  c.drawImage(images.sky, 0, 0, 1280, 466);
  coast(images.sea, w.x % 2240, 463, 257, 1120);
  coast(images.shore, w.x * 0.5, 288, 181, 1120);
  w.islands.forEach((x, i) => {
    const X = screenX(x);
    if (X >= -130 && X < 1410) {
      const index = i % 3;
      art('isle' + index, X, [557, 594, 560][index], 250);
      if (w.carried)
        text('▼', X, 499 + 6 * Math.sin(w.time * 6), 42, aqua, 50, 6);
    }
  });
}
function radar() {
  rect(364, 6, 552, 72, 17, '#052335ed', 3, '#d7ac62');
  const scale = 526 / C.width;
  rect(640 - 640 * scale, 11, 1280 * scale, 62, 5, '#84f3e52b', 1, aqua);
  const mark = (o, color, size) => {
    const x = 640 + dx(o.x, w.x) * scale,
      y = 16 + (o.y - 80) * 0.105;
    rect(x - size / 2, y - size / 2, size, size, 2, color);
  };
  for (const e of w.enemies)
    if (e.hp > 0)
      mark(
        e,
        e.type === 'squid' ? gold : '#ff535d',
        e.type === 'squid' ? 13 : 8,
      );
  for (const s of w.crew)
    if (s.state !== 'lost') mark(s, s.state === 'safe' ? aqua : gold, 7);
  mark(w, 'white', 10);
}
function hud() {
  radar();
  rect(938, 8, 315, 62, 28, '#07233ce6', 2, gold);
  art('cup', 973, 39, 46);
  text(String(w.score).padStart(6, '0'), 1068, 40, 33, gold, 136);
  text(t(1) + ' ' + w.wave, 1194, 40, 23, cream, 99);
  rect(166, 8, 180, 62, 28, '#07233ce6', 2, gold);
  art('heart', 199, 39, 43);
  text(w.lives, 238, 41, 30);
  art('cap', 277, 39, 43);
  text(
    w.crew.filter((s) => s.state !== 'lost').length,
    316,
    41,
    30,
    w.empty ? red : aqua,
  );
  if (w.banner > 0 || w.clear)
    text(w.clear ? t(7) : t(1) + ' ' + w.wave, 640, 158, 54, gold, 500, 8);
  if (w.empty) text('⚠ ×' + C.frenzy, 640, 103, 26, '#ff8059', 240, 5);
  if (w.carried) {
    art('fall', 600, 111, 40);
    text('↓ +' + C.rescue, 672, 111, 26, aqua, 120, 4);
  }
  if (w.wave === 1 && w.time < 9 && !w.carried) {
    rect(425, 625, 430, 70, 33, '#06243ad9', 2, gold);
    art('fall', 472, 660, 55);
    text('→', 525, 660, 30);
    art('pilot0', 600, 660, 107);
    text('→', 681, 660, 30);
    art('isle1', 744, 660, 88);
    text('+' + C.rescue, 814, 660, 24, gold);
  }
  const stick = [...pads.values()].find((p) => p.kind === 'stick');
  c.globalAlpha = 0.8;
  art('wheel', 146, 569, 202, 1, (stick?.turn || 0) * 0.45);
  art(
    'cap',
    146 + (stick?.turn || 0) * 55,
    569 + (stick?.vertical || 0) * 55,
    78,
  );
  c.globalAlpha = 1;
  hot(146, 569, 270, 277, 'stick');
  icon('fire', 1155, 580, 167, 'fire');
  icon('bomb', 981, 599, 111, () => w.bomb());
  text(w.bombs, 1021, 636, 34, gold, 55, 6);
  c.globalAlpha = w.warp > 0 ? 0.55 : 1;
  icon('warp', 1049, 462, 105, () => w.teleport());
  c.globalAlpha = 1;
  if (w.warp > 0) text(Math.ceil(w.warp), 1049, 463, 40, cream, 65, 6);
  if (!native)
    for (const [k, x, y] of [
      ['B', 980, 677],
      ['T', 1049, 392],
      ['SPACE', 1155, 684],
    ])
      text(k, x, y, 20, cream, 120, 4);
}
function battle() {
  scenery();
  for (const s of w.crew)
    if (s.state !== 'lost') {
      const x = screenX(s.x);
      if (x < -50 || x > 1330) continue;
      art(s.state === 'safe' ? 'safe' : 'fall', x, s.y, 58);
      if (s.state === 'fall' || s.state === 'lift')
        text('!', x + 39, s.y, 36, gold, 40, 6);
    }
  for (const e of w.enemies)
    if (e.hp > 0) {
      const x = screenX(e.x),
        size = foes[e.type].size;
      if (x < -size || x > 1280 + size) continue;
      art(e.type, x, e.y, size, -e.dir, Math.sin(w.time * 4 + e.phase) * 0.055);
      if (e.max > 1) {
        const y = e.y + size * 0.36 + 7;
        rect(x - size * 0.36, y, size * 0.72, 7, 3, ink);
        rect(x - size * 0.36, y, (size * 0.72 * e.hp) / e.max, 7, 3, '#ff6e46');
      }
    }
  for (const pool of [w.shots, w.hazards, w.fx])
    for (const p of pool.items) {
      if (p.life <= 0) continue;
      const x = screenX(p.x);
      if (x < -115 || x > 1395) continue;
      const k = p.kind;
      if (k === 'bonus') text('+' + C.rescue, x, p.y, 34, gold, 133, 6);
      else if (pool === w.fx) {
        const age = 1 - p.life / p.total;
        c.globalAlpha = 1 - age * age;
        art(
          k === 'burst' && age < 0.21 ? 'spark' : k,
          x,
          p.y,
          45 + age * 123,
          1,
          age * 1.4,
        );
        c.globalAlpha = 1;
      } else
        art(
          k,
          x,
          p.y,
          k === 'shot' ? 55 : k === 'mine' ? 45 : 31,
          p.vx < 0 ? -1 : 1,
        );
    }
  if (w.immune > 0 && Math.floor(w.time * 10) % 2) c.globalAlpha = 0.58;
  art(
    w.tilt < -0.2 ? 'pilot1' : w.tilt > 0.2 ? 'pilot2' : 'pilot0',
    640,
    w.y,
    152,
    w.dir,
  );
  c.globalAlpha = 1;
  if (w.flash > 0)
    rect(0, 0, 1280, 720, 0, 'rgba(180,255,179,' + w.flash * 2 + ')');
  hud();
}
function overlay() {
  const over = w.mode === 'over';
  rect(0, 0, 1280, 720, 0, '#02162da6');
  rect(370, 77, 540, 567, 41, '#082a44f7', 5, gold);
  text(over ? t(5) : t(2), 640, 153, 54, gold, 457, 6);
  text(t(1) + ' ' + w.wave + '   •   ' + w.score, 640, 226, 35);
  text(t(8) + '   ' + w.best, 640, 274, 27, aqua);
  if (!over) button(t(3), 640, 357, 360, pause, true);
  else if (!w.continued)
    button((native ? '▶  ' : '') + t(6), 640, 357, 400, revive, true);
  if (over) button(t(11), 640, 448, 360, () => finish(true));
  else icon('globe', 640, 449, 69, () => (popup = true));
  button(t(4), 640, 545, 360, () => finish(false));
  if (unavailable > performance.now()) text('⚠  ' + t(11), 640, 608, 24, gold);
}
function paint() {
  buttons.length = 0;
  if (w.mode === 'menu') menu();
  else battle();
  if (['paused', 'over'].includes(w.mode)) {
    buttons.length = 0;
    overlay();
  }
  icon(['loud', 'quiet', 'mute'][audio.mode], 57, 41, 63, () => audio.cycle());
  if (w.mode === 'menu') icon('globe', 133, 41, 63, () => (popup = true));
  else if (w.mode === 'play') icon('pause', 133, 41, 63, pause);
  if (!native) icon('full', 1212, w.mode === 'menu' ? 474 : 115, 58, full);
  if (popup) {
    buttons.length = 0;
    language();
  }
  if (busy) {
    buttons.length = 0;
    rect(0, 0, 1280, 720, 0, '#04112499');
    text('…', 640, 360, 64);
  }
}
import { read, save } from './save.js';
function reset() {
  keys.clear();
  pads.clear();
  buttons.length = 0;
}
function start() {
  reset();
  w.start();
}
function pause() {
  reset();
  if (w.mode === 'play') w.mode = 'paused';
  else if (w.mode === 'paused') w.mode = 'play';
}
async function finish(retry) {
  if (busy) return;
  reset();
  if (w.mode === 'over') {
    const count = +read('games', 0) + 1;
    save('games', count);
    if (count % AD_CONFIG.every === 0) {
      busy = true;
      await ads.maybeInterstitial();
      busy = false;
    }
  }
  if (retry) start();
  else w.mode = 'menu';
}
async function revive() {
  if (busy || w.continued) return;
  busy = true;
  reset();
  if (await ads.showRewarded()) w.revive();
  else unavailable = performance.now() + 2300;
  busy = false;
}
async function full() {
  if (native) return;
  try {
    if (document.fullscreenElement) {
      screen.orientation?.unlock?.();
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen();
      await screen.orientation?.lock?.('landscape');
    }
  } catch {}
}
window.defenderBack = () => {
  if (busy) return true;
  if (popup) popup = false;
  else if (w.mode === 'menu') return false;
  else if (w.mode === 'over') finish(false);
  else pause();
  return true;
};
function pointer(e) {
  if (busy) return;
  const r = canvas.getBoundingClientRect(),
    x = ((e.clientX - r.left) * 1280) / r.width,
    y = ((e.clientY - r.top) * 720) / r.height;
  if (e.type === 'pointerdown') {
    audio.init();
    canvas.setPointerCapture(e.pointerId);
    const target = buttons.findLast(
      (b) =>
        Math.abs(b.x - x) <= b.width / 2 && Math.abs(b.y - y) <= b.height / 2,
    );
    if (!target) return;
    const action = target.action;
    if (typeof action === 'function') {
      action();
      audio.play('click');
      return;
    }
    pads.set(e.pointerId, { kind: action });
  }
  const pad = pads.get(e.pointerId);
  if (pad?.kind === 'stick') {
    pad.turn = Math.abs(x - 146) < 28 ? 0 : Math.sign(x - 146);
    pad.vertical =
      Math.abs(y - 569) < 14 ? 0 : Math.max(-1, Math.min(1, (y - 569) / 63));
  }
}
window.addEventListener('keydown', (e) => {
  if (busy || e.repeat) return;
  audio.init();
  keys.add(e.code);
  if (e.code === 'KeyO') full();
  if (e.code === 'Escape') window.defenderBack();
  if (popup) return;
  if (e.code === 'KeyP') pause();
  if (e.code === 'KeyB') w.bomb();
  if (e.code === 'KeyT') w.teleport();
  if (e.code === 'Enter') {
    if (w.mode === 'menu') start();
    else if (w.mode === 'paused') pause();
    else if (w.mode === 'over') finish(true);
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
function background() {
  reset();
  if (w.mode === 'play') pause();
  audio.ctx?.suspend();
}
function foreground() {
  if (!busy && !document.hidden) audio.ctx?.resume();
}
window.addEventListener('blur', background);
window.addEventListener('focus', foreground);
document.addEventListener('visibilitychange', () =>
  document.hidden ? background() : foreground(),
);
function tick() {
  if (busy || document.hidden || w.mode !== 'play') return;
  input.turn =
    Number(keys.has('ArrowRight') || keys.has('KeyD')) -
    Number(keys.has('ArrowLeft') || keys.has('KeyA'));
  input.vertical =
    Number(keys.has('ArrowDown') || keys.has('KeyS')) -
    Number(keys.has('ArrowUp') || keys.has('KeyW'));
  input.fire = keys.has('Space');
  for (const p of pads.values()) {
    if (p.kind === 'fire') input.fire = true;
    else {
      input.turn = p.turn;
      input.vertical = p.vertical;
    }
  }
  w.step(input);
}
class Defender extends Phaser.Scene {
  create() {
    canvas = this.game.canvas;
    canvas.onpointerdown = canvas.onpointermove = pointer;
    canvas.onlostpointercapture =
      canvas.onpointerup =
      canvas.onpointercancel =
        (e) => pads.delete(e.pointerId);
    const surface = this.textures.createCanvas('ocean', 1280, 720);
    c = surface.context;
    this.add.image(0, 0, 'ocean').setOrigin(0);
    paint();
    this.game.events.once('postrender', () =>
      document.querySelector('#load')?.remove(),
    );
    ads.init(audio);
  }
  update(time, delta) {
    acc += Math.min(120, delta);
    while (acc >= 1000 / C.fps) {
      tick();
      acc -= 1000 / C.fps;
    }
    slow = Math.max(0, slow + (delta > 1000 / C.lowFPS ? 1 : -1));
    if (slow > 70) c.imageSmoothingQuality = 'low';
    paint();
  }
}
const files = ['cover', 'sky', 'sea', 'shore', 'atlas'];
let loaded = 0;
await Promise.all([
  document.fonts.load('32px Lilita'),
  document.fonts.load('32px Lilita', 'Ş'),
]);
for (const name of files) {
  const img = (images[name] = new Image());
  img.src = 'assets/' + name + '.webp';
  await img.decode();
  if (!loaded)
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
  document.querySelector('#color').style.clipPath =
    'inset(0 ' + (100 - (++loaded * 100) / files.length) + '% 0 0)';
  await new Promise((resolve) => setTimeout(resolve, 100));
}
new Phaser.Game({
  type: Phaser.CANVAS,
  width: 1280,
  height: 720,
  scene: Defender,
  banner: false,
  audio: { noAudio: true },
  input: { mouse: false, touch: false, keyboard: false },
  scale: { mode: Phaser.Scale.NONE },
});
