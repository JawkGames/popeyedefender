import { C, foes, waves } from './config.js';
import { read, save } from './save.js';
export const wrap = (x) => ((x % C.width) + C.width) % C.width;
export const dx = (x, origin) => wrap(x - origin + C.width / 2) - C.width / 2;
const dt = 1 / C.fps;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const near = (a, b, x, y) =>
  Math.abs(dx(a.x, b.x)) < x && Math.abs(a.y - b.y) < y;

// Reuse every projectile and particle. Inactive slots have zero lifetime.
class Pool {
  constructor(count) {
    this.items = Array.from({ length: count }, () => ({ life: 0 }));
    this.index = 0;
  }
  clear() {
    for (const p of this.items) p.life = 0;
  }
  emit(kind, x, y, vx, vy, life) {
    const p = this.items[this.index++ % this.items.length];
    p.kind = kind;
    p.x = wrap(x);
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.life = p.total = life;
  }
  advance() {
    for (const p of this.items)
      if (p.life > 0) {
        p.x = wrap(p.x + p.vx * dt);
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.y < 60 || p.y > 640) p.life = 0;
      }
  }
}
export class World {
  constructor(sound = () => {}) {
    this.sound = sound;
    this.mode = 'menu';
    this.best = +read('best', 0);
    this.score = 0;
    this.shots = new Pool(32);
    this.hazards = new Pool(160);
    this.fx = new Pool(48);
    this.islands = Array.from(
      { length: C.islands },
      (_, i) => (i * C.width) / C.islands,
    );
  }
  start() {
    Object.assign(this, {
      mode: 'play',
      x: 0,
      y: 310,
      dir: 1,
      tilt: 0,
      time: 0,
      score: 0,
      lives: C.lives,
      bombs: C.bombs,
      wave: 0,
      continued: false,
      fire: 0,
      warp: 0,
      flash: 0,
    });
    this.crew = this.islands.map((x) => ({ x, y: C.floor, state: 'safe' }));
    this.fx.clear();
    this.next();
  }
  next() {
    this.wave++;
    this.clear = 0;
    this.banner = 1.65;
    this.immune = C.immune;
    this.hazards.clear();
    this.shots.clear();
    if (this.wave > 1) this.bombs = Math.min(C.bombs, this.bombs + 1);
    if (this.empty)
      this.crew = this.islands.map((x) => ({ x, y: C.floor, state: 'safe' }));
    this.scale = Math.min(waves.maxScale, 1 + (this.wave - 1) * waves.growth);
    const roster = waves.roster[Math.min(this.wave, waves.roster.length) - 1];
    this.enemies = [];
    const extra = Math.min(
      waves.maxExtra,
      Math.floor(this.wave / waves.extraEvery),
    );
    const count = Object.values(roster).reduce((s, n) => s + n, extra);
    for (const [type, n] of Object.entries(roster)) {
      for (let j = 0; j < n + (type === 'crab' ? extra : 0); j++) {
        const i = this.enemies.length;
        this.spawn(
          type,
          wrap(this.x + 420 + (C.width * i) / count),
          145 + ((i * 83 + this.wave * 43) % 245),
        );
      }
    }
    if (this.wave % waves.bossEvery === 0)
      this.spawn('squid', wrap(this.x - 550), 230);
  }
  spawn(type, x, y) {
    const hp =
      foes[type].hp +
      (type === 'squid'
        ? (this.wave / waves.bossEvery - 1) * waves.bossHpStep
        : 0);
    this.enemies.push({
      type,
      x,
      y,
      hp,
      max: hp,
      phase: x / 300,
      cool: 1 + (x % 213) / 100,
      dir: -1,
      target: null,
    });
  }
  get empty() {
    return !this.crew.some((s) => s.state !== 'lost');
  }
  get carried() {
    return this.crew.find((s) => s.state === 'aboard');
  }
  award(n) {
    this.score += n;
    if (this.score > this.best) {
      this.best = this.score;
      save('best', this.best);
    }
  }
  destroy(e) {
    if (e.hp <= 0) return;
    e.hp = 0;
    if (e.target?.state === 'lift') e.target.state = 'fall';
    this.award(foes[e.type].points);
    this.fx.emit('burst', e.x, e.y, 0, 0, 0.46);
    this.sound('squash');
  }
  bomb() {
    if (this.mode !== 'play' || !this.bombs || this.clear) return;
    this.bombs--;
    this.flash = 0.32;
    this.sound('clear');
    for (const e of this.enemies)
      if (Math.abs(dx(e.x, this.x)) <= 640 + foes[e.type].size / 2)
        this.destroy(e);
    this.hazards.clear();
  }
  teleport() {
    if (this.mode !== 'play' || this.warp > 0 || this.clear) return;
    this.warp = C.warpDelay;
    this.sound('shield');
    this.fx.emit('warp', this.x, this.y, 0, 0, 0.4);
    this.x = wrap(this.x + 800 + Math.random() * (C.width - 1600));
    this.y = 140 + Math.random() * 300;
    this.fx.emit('warp', this.x, this.y, 0, 0, 0.45);
    // A misjump leaves the aircraft vulnerable beside a hostile.
    const threat = this.enemies.find((e) => e.hp > 0);
    if (threat && Math.random() < C.warpRisk) {
      this.x = wrap(threat.x - 125 * this.dir);
      this.y = threat.y;
      this.immune = 0;
    } else this.immune = 0.65;
  }
  hit() {
    if (this.immune > 0 || this.mode !== 'play') return;
    const s = this.carried;
    if (s) s.state = 'fall';
    this.fx.emit('burst', this.x, this.y, 0, 0, 0.5);
    this.sound('die');
    this.immune = C.immune;
    if (--this.lives === 0) this.mode = 'over';
  }
  revive() {
    if (this.mode === 'over' && !this.continued) {
      this.continued = true;
      this.lives = 1;
      this.immune = C.immune;
      this.mode = 'play';
      this.hazards.clear();
    }
  }
  // Each drone reserves a different sailor, even across the world seam.
  seek(e) {
    if (!e.target) {
      let best = Infinity;
      for (const s of this.crew) {
        if (
          s.state !== 'safe' ||
          this.enemies.some((other) => other.hp > 0 && other.target === s)
        )
          continue;
        const dist = Math.abs(dx(s.x, e.x));
        if (dist < best) {
          best = dist;
          e.target = s;
        }
      }
    }
    const s = e.target;
    if (!s) return false;
    if (s.state === 'lift') {
      e.y -= C.liftSpeed * this.scale * dt;
      s.y = e.y + 50;
      if (e.y <= C.top) {
        s.state = 'lost';
        e.target = null;
        e.type = 'fang';
        e.hp = e.max = foes.fang.hp;
        this.fx.emit('warp', e.x, e.y, 0, 0, 0.4);
        this.sound('die');
      }
    } else {
      const delta = dx(s.x, e.x),
        step = foes.drone.speed * this.scale * dt;
      if (Math.abs(delta) > 1) e.dir = Math.sign(delta);
      e.x = wrap(e.x + clamp(delta, -step, step));
      if (Math.abs(delta) < 55) e.y += step * 0.52;
      if (e.y >= C.floor - 50 && Math.abs(delta) < 2) {
        e.y = C.floor - 50;
        s.state = 'lift';
      }
    }
    return true;
  }
  enemy(e, scale) {
    const f = foes[e.type],
      d = dx(this.x, e.x);
    if (e.type === 'drone' && this.seek(e)) return;
    const boss = e.type === 'squid',
      mine = f.attack === 'mine';
    e.dir = d < 0 ? -1 : 1;
    const distance = boss ? 335 : e.type === 'crab' ? 200 : 0;
    const step = f.speed * scale * dt;
    e.x = wrap(e.x + e.dir * clamp(Math.abs(d) - distance, -step, step));
    const aim = mine ? 185 : boss ? 272 : this.y;
    const target = clamp(
      aim + Math.sin(this.time * 2 + e.phase) * (boss ? 122 : 58),
      C.top + 18,
      C.floor - 36,
    );
    e.y += clamp(target - e.y, -step * 0.65, step * 0.65);
    if ((e.cool -= dt) > 0 || Math.abs(d) > 760) return;
    e.cool = f.period / scale;
    if (mine) this.hazards.emit('mine', e.x, e.y + 20, 0, 69, 6);
    else {
      const angle = Math.atan2(this.y - e.y, d),
        speed = C.enemyShot * Math.sqrt(scale);
      for (const offset of f.attack)
        this.hazards.emit(
          'orb',
          e.x,
          e.y,
          Math.cos(angle + offset) * speed,
          Math.sin(angle + offset) * speed,
          3.6,
        );
    }
  }
  rescue() {
    for (const s of this.crew) {
      if (s.state === 'fall') {
        s.y += C.fallSpeed * dt;
        if (!this.carried && near(s, this, 70, 55)) {
          s.state = 'aboard';
          this.sound('pickup');
        } else if (s.y >= C.floor) {
          s.state = 'lost';
          this.sound('die');
        }
      }
      if (s.state === 'aboard') {
        s.x = this.x;
        s.y = this.y + 43;
        if (this.y < C.floor - 86) continue;
        const island = this.islands.find((x) => Math.abs(dx(x, this.x)) < 96);
        if (island === undefined) continue;
        s.x = island;
        s.y = C.floor;
        s.state = 'safe';
        this.award(C.rescue);
        this.fx.emit('bonus', s.x, s.y, 0, -85, 1);
        this.sound('pickup');
      }
    }
  }
  step(input) {
    if (this.mode !== 'play') return;
    this.time += dt;
    this.fx.advance();
    this.immune -= dt;
    this.warp -= dt;
    this.flash -= dt;
    this.banner -= dt;
    this.fire -= dt;
    if (this.clear) {
      if ((this.clear -= dt) <= 0) this.next();
      return;
    }
    if (input.turn) this.dir = Math.sign(input.turn);
    this.tilt = input.vertical || 0;
    this.x = wrap(this.x + this.dir * C.speed * dt);
    this.y = clamp(this.y + this.tilt * C.vertical * dt, C.top, C.floor - 25);
    if (input.fire && this.fire <= 0) {
      this.fire = C.fireDelay;
      this.shots.emit(
        'shot',
        this.x + this.dir * 46,
        this.y,
        C.shotSpeed * this.dir,
        0,
        1.15,
      );
      this.sound('pop');
    }
    this.shots.advance();
    this.hazards.advance();
    const scale = this.scale * (this.empty ? C.frenzy : 1);
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      this.enemy(e, scale);
      const r = foes[e.type].size * 0.36;
      for (const p of this.shots.items)
        if (p.life > 0 && near(e, p, r + 12, r)) {
          p.life = 0;
          if (e.hp === 1) {
            this.destroy(e);
            break;
          }
          e.hp--;
          this.fx.emit('spark', p.x, p.y, 0, 0, 0.16);
          this.sound('shield');
        }
      if (e.hp > 0 && near(this, e, r + 32, r + 17)) this.hit();
    }
    for (const p of this.hazards.items)
      if (p.life > 0 && near(p, this, 46, 28)) {
        p.life = 0;
        this.hit();
      }
    if (this.mode !== 'play') return;
    this.rescue();
    if (
      !this.enemies.some((e) => e.hp > 0) &&
      !this.crew.some((s) => ['fall', 'aboard'].includes(s.state))
    ) {
      this.clear = C.clearDelay;
      this.hazards.clear();
      this.sound('clear');
    }
  }
}
