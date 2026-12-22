#!/usr/bin/env node
// Screenshots of the game world, for judging art and effects.
//
//   npm start                                             (serves the game on :8000)
//   node tools/shoot-levels.js <outDir> 0:900 8:1200,1500@300 menu map
//
// Each argument is a shot list for one level: index (0-23) : x[@y] , x[@y] ...
// `menu` and `map` shoot the main menu and the world map. Options:
//   --res 2          render scale (hires.js), and the size of the PNG. Default 1
//   --steps 90       frames to run before each shot (default 70)
//   --eval "js"      runs in the page after placing the player; --then N  frames
//                    to run after it (default 6). E.g. --eval "Cinema.shock(player.x, player.y)"
//   --hold right     hold keys while stepping (right,left,up,down,shift)
//   --query "a=1&b"  extra URL parameters, e.g. lowfx=1 or renderer=canvas
//   --keep-tips      leave tips and hints on screen
//
// The game loop is stopped and stepped by hand at a fixed 60 fps, and only the
// frames that are saved get drawn. That makes shots repeatable, and fast even
// on machines without a GPU. Exits 1 if the page logged an error.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const flag = (name, dflt) => { const i = args.indexOf(name); return i === -1 ? dflt : args.splice(i, 2)[1]; };
const bool = (name) => { const i = args.indexOf(name); return i !== -1 && !!args.splice(i, 1); };
const RES = parseFloat(flag('--res', '1'));
const STEPS = parseInt(flag('--steps', '70'), 10);
const EVAL = flag('--eval', '');
const THEN = parseInt(flag('--then', '6'), 10);
const HOLD = flag('--hold', '').split(',').filter(Boolean);
const QUERY = flag('--query', '');
const BASE = flag('--url', 'http://localhost:8000');
const TIPS = bool('--keep-tips');
const OUT = args.shift();
if (!OUT || !args.length) { console.log('usage: node tools/shoot-levels.js <outDir> 0:900 menu ...'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });

function seed(tips) {
  const all = {}; for (let i = 0; i < 24; i++) all['level' + i] = true;
  const set = (k, v) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  set('jqStoryShown', all); set('jqCampaign', '2'); set('jqLayoutVersion', '2');
  set('jqMovesSeen', { dash: true, pound: true, flow: true });
  const done = {}; for (let i = 0; i < 12; i++) done['level' + i] = true;
  set('jqCompleted', done); set('jqWallet', '1840');
  set('jqLastLoginBonus', new Date().toISOString().slice(0, 10));
  if (!tips) window.__noTips = true;
}

// Replaces the game loop with step(n): n updates, drawing only the last one
function takeOver() {
  if (window.__step) return;
  const g = game;
  g.loop.stop();
  let now = performance.now();
  const draw = g.renderer.render;
  window.__step = (n) => {
    for (let i = 0; i < n; i++) {
      now += 1000 / 60;
      g.loop.time = now; g.loop.delta = 1000 / 60; g.loop.rawDelta = 1000 / 60; g.loop.frame++;
      g.renderer.render = i === n - 1 ? draw : function () {};
      g.step(now, 1000 / 60);
    }
    g.renderer.render = draw;
  };
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1066, height: 600 }, deviceScaleFactor: RES });
  const errors = new Set();
  page.on('pageerror', e => errors.add(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) errors.add(m.text()); });
  // The CDN copy of Phaser may be out of reach; the installed one is the same
  await page.route('**/cdn.jsdelivr.net/**', r => r.fulfill({
    path: path.join(__dirname, '../node_modules/phaser/dist/phaser.min.js'), contentType: 'text/javascript' }));
  await page.addInitScript(seed, TIPS);
  await page.goto(`${BASE}/?lowfx=0&res=${RES}&${QUERY}`);
  await page.waitForFunction(() => typeof game !== 'undefined' && typeof player !== 'undefined' && player && player.body, null, { timeout: 60000 });
  await page.evaluate(takeOver);
  const save = async (name) => {
    // toDataURL straight after a draw, before the buffer is cleared
    const url = await page.evaluate(() => { __step(1); return game.canvas.toDataURL('image/png'); });
    fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
  };
  for (const shot of args) {
    const [level, spots] = shot.split(':');
    const menu = level === 'menu', map = level === 'map';
    await page.evaluate(([menu, map, level]) => {
      showingMenu = menu; showingLevelSelect = map;
      currentLevelIndex = menu || map ? 0 : +level;
      game.scene.scenes[0].scene.restart();
      __step(70);
    }, [menu, map, level]);
    if (menu || map) {
      if (EVAL) await page.evaluate(([js, n]) => { (0, eval)(js); __step(n); }, [EVAL, THEN]);
      await save(level);
      continue;
    }
    for (const spot of (spots || '300').split(',')) {
      const [x, y] = spot.split('@');
      await page.evaluate(([x, y, steps, js, then, hold]) => {
        const s = game.scene.scenes[0];
        player.body.reset(x, y);
        deathCount = 0; lives = 3;
        activePowerUps.invincibility = true;
        s.cameras.main.centerOn(x, y);
        if (window.__noTips) UI.toast = () => ({ close() {} });
        hold.forEach(k => { (k === 'shift' ? dashKey : cursors[k]).isDown = true; });
        __step(steps);
        if (js) { (0, eval)(js); __step(then); }
        hold.forEach(k => { (k === 'shift' ? dashKey : cursors[k]).isDown = false; });
      }, [+x, +(y || 520), STEPS, EVAL, THEN, HOLD]);
      await save(`L${level}_${spot.replace('@', '_')}`);
    }
  }
  if (errors.size) { console.log('page errors:', [...errors]); process.exitCode = 1; }
  await browser.close();
})();
