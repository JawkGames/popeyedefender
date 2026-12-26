const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const server = spawn('python3', [
  '-u',
  '-m',
  'http.server',
  '0',
  '--bind',
  '127.0.0.1',
]);
(async () => {
  const [line] = await once(server.stdout, 'data');
  const port = String(line).match(/port (\d+)/)[1];
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      locale: 'tr-TR',
      hasTouch: true,
    });
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('response', (r) => {
      if (!r.ok()) errors.push(r.url());
    });
    const state = (expr) =>
      page.evaluate('(()=>{const {w,audio}=defender;return ' + expr + '})()');
    const tap = async (x, y) => {
      await page.touchscreen.tap(x, y);
      await page.waitForTimeout(110);
    };
    await page.goto('http://127.0.0.1:' + port + '/?smoke');
    await page.waitForSelector('#load', { state: 'detached' });
    assert.equal(await state('w.mode'), 'menu');
    for (const m of [1, 2, 0]) {
      await tap(57, 41);
      assert.equal(await state('audio.mode'), m);
    }
    await tap(133, 41);
    await tap(252, 231);
    assert.equal(await state('document.documentElement.lang'), 'en');
    await tap(1053, 521);
    assert.equal(await state('w.mode'), 'play');
    await page.keyboard.down('ArrowLeft');
    await page.keyboard.down('Space');
    await page.waitForFunction(
      () =>
        defender.w.dir === -1 && defender.w.shots.items.some((p) => p.life > 0),
    );
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.up('Space');
    await tap(981, 599);
    assert.equal(await state('w.bombs'), 1);
    await tap(1049, 462);
    assert(await state('w.warp>0'));
    await page.keyboard.press('p');
    assert.equal(await state('w.mode'), 'paused');
    await page.evaluate(() => window.defenderBack());
    assert.equal(await state('w.mode'), 'play');
    await page.evaluate(() => {
      const w = defender.w;
      w.lives = 1;
      w.immune = 0;
      w.hit();
    });
    await page.waitForTimeout(140);
    await tap(640, 357);
    assert(await state("w.continued&&w.lives===1&&w.mode==='play'"));
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    assert.equal(await state('w.mode'), 'paused');
    await page.evaluate(async () => {
      const { World, dx } = await import('./js/game.js'),
        { C } = await import('./js/config.js');
      const verify = (ok, msg) => {
        if (!ok) throw Error(msg);
      };
      const w = new World();
      w.start();
      verify(dx(1, C.width - 2) === 3, 'seam');
      const e = w.enemies[0],
        s = w.crew[0];
      e.x = s.x;
      e.y = C.floor - 50;
      w.seek(e);
      verify(s.state === 'lift', 'pickup');
      for (let i = 0; i < 260; i++) w.seek(e);
      w.destroy(e);
      verify(s.state === 'fall', 'release');
      w.x = s.x;
      w.y = s.y;
      w.rescue();
      verify(w.carried === s, 'catch');
      w.y = C.floor - 25;
      w.rescue();
      verify(s.state === 'safe' && w.score >= C.rescue, 'landing');
      const drone = w.enemies[1];
      drone.x = s.x;
      drone.y = C.floor - 50;
      w.seek(drone);
      drone.y = C.top;
      w.seek(drone);
      verify(s.state === 'lost' && drone.type === 'fang', 'mutation');
      for (const unit of w.enemies) w.destroy(unit);
      for (let i = 0; i < 135; i++) w.step({});
      verify(w.wave === 2, 'advance');
      w.wave = 3;
      w.next();
      verify(
        w.enemies.some((e) => e.type === 'squid'),
        'boss',
      );
    });
    await page.waitForFunction(
      () => Object.keys(defender.audio.clips).length === 7,
    );
    assert.deepEqual(errors, []);
    console.log(
      'PASS menu, 16-language picker, sound, touch, keys, pause, revive, wrap, rescue, mutation, waves, boss',
    );
  } finally {
    await browser.close();
  }
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => server.kill());
