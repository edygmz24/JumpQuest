// ========================
// Juice: particles and moments
// ========================
// `Fx` is the particle system: one fixed pool of sprites, moved by hand in a
// single update, so a big burst costs no new objects and no tweens.
//
//   Fx.emit({ x, y, kind, color, n, speed, angle, spread, gravity, drag, life,
//             size, grow, spin, glow, depth, alpha, area, screen })
//     kind    'dot' soft glow, 'streak' stretched along its flight, 'smoke'
//             puff that swells, 'shard' tumbling chip, 'star' twinkling star,
//             'ring' expanding circle, 'leaf'
//     angle / spread  direction in radians, full circle by default
//     area    random offset around x, y;  glow  additive blending
//     screen  true draws on the HUD camera in 1066x600 screen coordinates
//   Fx.fly(x, y, tx, ty, texture, done)   a world pickup flying to a HUD spot
//
// `Juice` strings particles, light, lens and camera together for the big
// moments (coin, stomp, pound, hit...). game.js calls it right where each one
// happens. Presentation only: nothing here changes physics or score.

const FX_MAX = 260;

const Fx = (() => {
    let scene = null, pool = [], live = [], flights = [];
    const KINDS = { dot: 'hd_mote', streak: 'hd_streak', smoke: 'fx_smoke', shard: 'fx_shard', star: 'fx_star', ring: 'fx_ring', leaf: 'fx_leaf' };
    const TAU = Math.PI * 2;

    function textures(s) {
        hdTexture(s, 'hd_mote', 16, 16, ctx => hdSoftDot(ctx, 8, 8, 8, 0xffffff, 1));
        hdTexture(s, 'hd_streak', 64, 4, ctx => {
            const g = ctx.createLinearGradient(0, 0, 64, 0);
            g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,1)');
            ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 4);
        });
        hdTexture(s, 'fx_smoke', 32, 32, ctx => {
            [[16, 17, 12, 0.55], [10, 19, 8, 0.5], [22, 19, 8, 0.5], [15, 11, 8, 0.6], [21, 12, 6, 0.5]].forEach(p => hdSoftDot(ctx, p[0], p[1], p[2], 0xffffff, p[3]));
        });
        hdTexture(s, 'fx_shard', 12, 12, ctx => {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.moveTo(1, 4); ctx.lineTo(7, 1); ctx.lineTo(11, 6); ctx.lineTo(6, 11); ctx.closePath(); ctx.fill();
            ctx.fillStyle = 'rgba(0,0,0,0.22)';
            ctx.beginPath(); ctx.moveTo(11, 6); ctx.lineTo(6, 11); ctx.lineTo(1, 4); ctx.lineTo(6, 6.5); ctx.closePath(); ctx.fill();
        });
        hdTexture(s, 'fx_star', 24, 24, ctx => {
            hdSoftDot(ctx, 12, 12, 9, 0xffffff, 0.5);
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            for (let i = 0; i < 8; i++) {
                const a = i * Math.PI / 4, r = i % 2 ? 1.8 : 11;
                ctx.lineTo(12 + Math.cos(a) * r, 12 + Math.sin(a) * r);
            }
            ctx.closePath(); ctx.fill();
        });
        hdTexture(s, 'fx_ring', 128, 128, ctx => {
            const g = ctx.createRadialGradient(64, 64, 40, 64, 64, 63);
            g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.72, 'rgba(255,255,255,0.35)');
            g.addColorStop(0.88, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
        });
        hdTexture(s, 'fx_leaf', 12, 7, ctx => {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.moveTo(0, 3.5); ctx.quadraticCurveTo(6, -2, 12, 3.5); ctx.quadraticCurveTo(6, 9, 0, 3.5); ctx.fill();
        });
    }

    function attach(s) {
        scene = s; pool = []; live = []; flights = [];
        textures(s);
        s.events.on('postupdate', update);
        s.events.once('shutdown', () => {
            s.events.off('postupdate', update);
            if (scene === s) { scene = null; pool = []; live = []; flights = []; }
        });
    }

    const between = (v, d) => Array.isArray(v) ? v[0] + Math.random() * (v[1] - v[0]) : (v === undefined ? d : v);

    function emit(o) {
        if (!scene) return;
        let n = o.n === undefined ? 1 : o.n;
        if (typeof lowFxMode !== 'undefined' && lowFxMode) n = Math.min(n, 4);
        const kind = KINDS[o.kind] ? o.kind : 'dot';
        const colors = Array.isArray(o.color) ? o.color : [o.color === undefined ? 0xffffff : o.color];
        for (let i = 0; i < n; i++) {
            if (live.length >= FX_MAX) return;
            // Which camera draws a sprite is settled once, so each keeps to its side
            let at = -1;
            for (let j = pool.length - 1; j >= 0; j--) if (pool[j].screen === !!o.screen) { at = j; break; }
            const p = at >= 0 ? pool.splice(at, 1)[0] : { img: scene.add.image(0, 0, KINDS[kind]), screen: !!o.screen };
            if (at < 0) {
                p.img.setScrollFactor(o.screen ? 0 : 1);
                if (o.screen) wideUI(p.img);
            }
            const a = o.angle === undefined ? Math.random() * TAU : o.angle + (Math.random() - 0.5) * (o.spread === undefined ? 0.6 : o.spread);
            const v = between(o.speed, 0) * (Array.isArray(o.speed) ? 1 : 0.5 + Math.random() * 0.5);
            const area = o.area || 0;
            Object.assign(p, {
                kind, t: 0, life: between(o.life, 0.45), x: o.x + (Math.random() - 0.5) * area * 2, y: o.y + (Math.random() - 0.5) * area,
                vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.gravity || 0, drag: o.drag || 0,
                size: between(o.size, 1), grow: o.grow || 0, spin: (o.spin === undefined ? (kind === 'shard' ? 14 : 0) : o.spin) * (Math.random() - 0.5) * 2,
                alpha: o.alpha === undefined ? 1 : o.alpha, rot: kind === 'shard' || kind === 'smoke' ? Math.random() * TAU : 0
            });
            p.img.setTexture(KINDS[kind]).setTint(colors[Math.floor(Math.random() * colors.length)])
                .setBlendMode(o.glow ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL)
                .setDepth(o.depth === undefined ? (o.screen ? 130 : 12) : o.depth).setVisible(true);
            live.push(p);
            place(p);
        }
    }

    function place(p) {
        const k = p.t / p.life, img = p.img;
        const fade = p.kind === 'smoke' ? 1 - k : (k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4);
        const s = Math.max(0.01, p.size * (p.kind === 'smoke' || p.kind === 'ring' ? 1 + p.grow * (1 - (1 - k) * (1 - k)) : 1 - k * 0.6));
        img.setPosition(p.x, p.y).setAlpha(p.alpha * (p.kind === 'ring' ? (1 - k) * (1 - k) : fade));
        if (p.kind === 'streak') {
            const v = Math.hypot(p.vx, p.vy);
            img.setRotation(Math.atan2(p.vy, p.vx)).setScale(Math.min(1.1, 0.12 + v / 420) * p.size, Math.max(0.2, 1 - k) * p.size);
        } else {
            img.setRotation(p.rot);
            if (p.kind === 'star') img.setScale(s * (0.6 + 0.4 * Math.abs(Math.sin(p.t * 16 + p.life * 40))));
            else if (p.kind === 'leaf') img.setScale(s, s * (0.3 + Math.abs(Math.sin(p.t * 7 + p.life * 9)) * 0.7));
            else img.setScale(s);
        }
    }

    function update() {
        if (!scene) return;
        if (isPaused) return;
        const dt = Math.min(0.05, scene.game.loop.delta / 1000);
        for (let i = live.length - 1; i >= 0; i--) {
            const p = live[i];
            p.t += dt;
            if (p.t >= p.life || !p.img.scene) {
                live[i] = live[live.length - 1]; live.pop();
                if (p.img.scene) { p.img.setVisible(false); pool.push(p); }
                continue;
            }
            p.vy += p.g * dt;
            if (p.drag) { const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; }
            p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt;
            place(p);
        }
        for (let i = flights.length - 1; i >= 0; i--) {
            const f = flights[i];
            f.t += dt / f.time;
            const k = Math.min(1, f.t), e = k * k * (3 - 2 * k), u = 1 - e;
            f.img.setPosition(u * u * f.x + 2 * u * e * f.cx + e * e * f.tx, u * u * f.y + 2 * u * e * f.cy + e * e * f.ty)
                .setScale(f.size * (1 - 0.35 * e));
            if (Math.random() < 0.5) emit({ x: f.img.x, y: f.img.y, kind: 'dot', color: f.color, size: 0.35, life: 0.25, glow: true, screen: true });
            if (k >= 1) { f.img.destroy(); flights.splice(i, 1); if (f.done) f.done(); }
        }
    }

    function fly(x, y, tx, ty, texture, done, color) {
        if (!scene || flights.length > 8) { if (done) done(); return; }
        const cam = scene.cameras.main;
        const sx = (x - cam.scrollX - VIEW_W / 2) * cam.zoom + VIEW_W / 2, sy = (y - cam.scrollY - VIEW_H / 2) * cam.zoom + VIEW_H / 2;
        const img = wideUI(scene.add.image(sx, sy, texture)).setScrollFactor(0).setDepth(125);
        flights.push({ img, x: sx, y: sy, tx, ty, cx: sx + (tx - sx) * 0.15, cy: Math.min(sy, ty) - 40 + (Math.random() - 0.5) * 60,
            t: 0, time: 0.5 + Math.random() * 0.1, size: 1, done, color: color || 0xffd34d });
    }

    return { attach, emit, fly, get count() { return live.length; } };
})();

const Juice = (() => {
    let scene = null, wasGround = true, fallSpeed = 0, stepAt = 0, dashing = false;

    // What the ground throws up, per world
    const DUST = {
        meadow: [0xd8cfae, 0x9cc45a], canyon: [0xf0cf98, 0xd9a868], canyonNight: [0x8a90aa, 0x6a7090], cave: [0x7f93b8, 0x5a6c90],
        fortress: [0xc9a488, 0x9a7458], castleNight: [0x9c92bc, 0x6e6690], sky: [0xffffff, 0xe4eefb], machine: [0xb4bcc6, 0x8a949f], jungle: [0xb4b890, 0x6aa84a]
    };
    const dust = () => DUST[typeof hdBiomeName !== 'undefined' && hdBiomeName] || DUST.meadow;
    const feet = () => player.y + 16;

    function attach(s) {
        scene = s; wasGround = true; fallSpeed = 0; stepAt = 0; dashing = false;
        Fx.attach(s);
        s.events.on('postupdate', update);
        s.events.once('shutdown', () => s.events.off('postupdate', update));
    }

    // Footsteps, take-offs, landings and dashes, read off the player's body
    function update() {
        if (!player || !player.body || isPaused || gameOver || levelComplete) return;
        const b = player.body, ground = b.touching.down || b.blocked.down;
        const dt = scene.game.loop.delta;
        if (ground && !wasGround && fallSpeed > 140) land(fallSpeed);
        if (!ground && wasGround && b.velocity.y < -200) {
            Fx.emit({ x: player.x, y: feet(), kind: 'smoke', color: dust(), n: 5, speed: 70, angle: Math.PI / 2, spread: 3, drag: 5, life: [0.25, 0.45], size: 0.35, grow: 1.2, alpha: 0.6, depth: 9 });
        }
        if (ground && Math.abs(b.velocity.x) > 90) {
            stepAt -= dt * Math.abs(b.velocity.x) / 220;
            if (stepAt <= 0) {
                stepAt = 150;
                Fx.emit({ x: player.x - lastFacingDir * 10, y: feet() - 1, kind: 'smoke', color: dust()[0], n: 1, speed: 26, angle: lastFacingDir > 0 ? Math.PI * 1.12 : -Math.PI * 0.12, drag: 2, life: 0.4, size: 0.24, grow: 1.6, alpha: 0.5, depth: 9 });
                Fx.emit({ x: player.x - lastFacingDir * 8, y: feet(), kind: hdBiomeName === 'meadow' || hdBiomeName === 'jungle' ? 'leaf' : 'shard', color: dust()[1], n: 1, speed: [40, 90], angle: lastFacingDir > 0 ? -2.3 : -0.84, spread: 0.7, gravity: 420, life: 0.4, size: 0.35 });
            }
        }
        if (isDashing) {
            if (!dashing) {
                Fx.emit({ x: player.x, y: player.y, kind: 'ring', color: 0x9fe8ff, life: 0.3, size: 0.2, grow: 2.6, glow: true, alpha: 0.8 });
                Cinema.spark(player.x, player.y, 200, 0x66d8ff, 260);
            }
            Fx.emit({ x: player.x - dashDirection * 16, y: player.y, area: 14, kind: 'streak', color: [0x9fe8ff, 0xffffff], n: 2, speed: [120, 260], angle: dashDirection > 0 ? Math.PI : 0, spread: 0.15, life: 0.22, size: 0.9, glow: true, depth: 9 });
        }
        dashing = isDashing;
        fallSpeed = ground ? 0 : Math.max(fallSpeed * 0.9, b.velocity.y);
        wasGround = ground;
    }

    function land(v) {
        const k = Phaser.Math.Clamp((v - 140) / 500, 0, 1), n = 3 + Math.round(k * 5);
        [-1, 1].forEach(d => Fx.emit({ x: player.x + d * 8, y: feet() - 2, kind: 'smoke', color: dust(), n, speed: 60 + k * 130, angle: d > 0 ? -0.18 : Math.PI + 0.18, spread: 0.5, drag: 4, life: [0.3, 0.6], size: 0.3 + k * 0.2, grow: 1.5, alpha: 0.6, depth: 9 }));
        if (typeof Alive !== 'undefined') Alive.gust(player.x, feet(), 40 + k * 90, 0.5 + k);
    }

    function coin(x, y, combo) {
        const hot = combo >= 10;
        Fx.emit({ x, y, kind: 'ring', color: hot ? 0xff9a3a : 0xffe07a, life: 0.32, size: 0.12, grow: 3, glow: true });
        Fx.emit({ x, y, kind: 'star', color: [0xfff2b0, 0xffd34d], n: 4 + Math.min(5, combo >> 1), speed: 110, drag: 3, gravity: 120, life: [0.35, 0.6], size: [0.35, 0.7], glow: true });
        Cinema.spark(x, y, 130, 0xffcf4a, 320);
    }

    function stomp(x, y, color) {
        Cinema.hold(55);
        Cinema.shock(x, y, 0.55, 170);
        Cinema.punch(0.45);
        Cinema.kick(0.025, 220);
        Cinema.spark(x, y, 170, 0xffffff, 240);
        Fx.emit({ x, y, kind: 'shard', color: [color, hdMix(color, 0xffffff, 0.4), hdMix(color, 0x000000, 0.3)], n: 12, speed: [90, 260], angle: -Math.PI / 2, spread: 3.6, gravity: 720, life: [0.45, 0.8], size: [0.5, 1.1] });
        Fx.emit({ x, y: y + 8, kind: 'smoke', color: 0xffffff, n: 7, speed: 110, drag: 5, life: [0.3, 0.5], size: 0.4, grow: 1.4, alpha: 0.7 });
        Fx.emit({ x, y, kind: 'streak', color: 0xffffff, n: 8, speed: [220, 380], drag: 6, life: 0.24, size: 1.1, glow: true });
    }

    function pound(x, y) {
        Cinema.hold(70);
        Cinema.shock(x, y, 1, 300);
        Cinema.punch(0.8);
        Cinema.kick(0.05, 320);
        Cinema.spark(x, y, 260, 0x9fdcff, 360);
        [-1, 1].forEach(d => {
            Fx.emit({ x: x + d * 10, y: y - 3, kind: 'smoke', color: dust(), n: 11, speed: [120, 330], angle: d > 0 ? -0.12 : Math.PI + 0.12, spread: 0.35, drag: 4.5, life: [0.4, 0.8], size: 0.5, grow: 1.6, alpha: 0.75, depth: 11 });
        });
        Fx.emit({ x, y, kind: 'shard', color: dust(), n: 14, speed: [140, 340], angle: -Math.PI / 2, spread: 2.2, gravity: 900, life: [0.5, 0.9], size: [0.5, 1.2] });
        Fx.emit({ x, y, kind: 'ring', color: 0xbfe8ff, life: 0.4, size: 0.3, grow: 3.2, glow: true });
        crack(x, y);
        if (typeof Alive !== 'undefined') Alive.gust(x, y, 170, 2);
    }

    // Glowing cracks where a pound lands, cooling off
    function crack(x, y) {
        const g = scene.add.graphics().setDepth(11);
        g.lineStyle(2, 0xdff4ff, 1);
        for (let i = 0; i < 7; i++) {
            const d = i % 2 ? 1 : -1;
            let px = x, py = y + 1;
            g.beginPath(); g.moveTo(px, py);
            for (let k = 0; k < 3; k++) {
                px += d * (5 + Math.random() * 13); py += (Math.random() - 0.35) * 5;
                g.lineTo(px, Math.max(y - 1, py));
            }
            g.strokePath();
        }
        scene.tweens.add({ targets: g, alpha: 0, duration: 900, ease: 'Quad.easeIn', onComplete: () => g.destroy() });
    }

    function hurt(x, y) {
        Cinema.hold(110);
        Cinema.flash(0xff2030, 0.5, 420);
        Cinema.punch(1.6);
        Cinema.shock(x, y, 0.8, 240);
        Fx.emit({ x, y, kind: 'star', color: [0xffffff, 0xff8a8a], n: 9, speed: 190, drag: 2, gravity: 300, life: [0.4, 0.8], size: [0.5, 1], glow: true });
        Fx.emit({ x, y, kind: 'smoke', color: 0xffffff, n: 8, speed: 90, drag: 4, life: 0.5, size: 0.5, grow: 1.4, alpha: 0.7 });
    }

    function checkpoint(x, y) {
        Cinema.flash(0x8dffb0, 0.2, 500);
        Cinema.spark(x, y, 260, 0x7dff9a, 700);
        Fx.emit({ x, y: y + 30, area: 16, kind: 'streak', color: [0x9cffb4, 0xffffff], n: 14, speed: [120, 320], angle: -Math.PI / 2, spread: 0.2, life: [0.5, 0.9], size: 1, glow: true });
        Fx.emit({ x, y, kind: 'ring', color: 0x9cffb4, life: 0.5, size: 0.2, grow: 4, glow: true });
    }

    function pickup(x, y, color) {
        Cinema.flash(color, 0.22, 420);
        Cinema.spark(x, y, 240, color, 600);
        Cinema.kick(0.03, 340);
        Fx.emit({ x, y, kind: 'ring', color, life: 0.5, size: 0.2, grow: 4.5, glow: true });
        Fx.emit({ x, y, kind: 'star', color: [color, 0xffffff], n: 16, speed: 200, drag: 3, life: [0.5, 0.9], size: [0.4, 1], glow: true });
    }

    function spring(x, y, big) {
        Cinema.kick(big ? 0.05 : 0.025, 300);
        if (big) Cinema.shock(x, y, 0.6, 180);
        Fx.emit({ x, y, kind: 'ring', color: 0xffe07a, life: 0.35, size: 0.2, grow: 2.4, glow: true });
        Fx.emit({ x, y, area: 12, kind: 'streak', color: 0xfff2b0, n: big ? 14 : 8, speed: [180, 420], angle: -Math.PI / 2, spread: 0.35, life: 0.35, size: 1, glow: true });
    }

    function smash(x, y) {
        Cinema.punch(0.35);
        Fx.emit({ x, y, area: 14, kind: 'shard', color: [0xc4915a, 0x8a5f34, 0xe0b880], n: 16, speed: [80, 280], angle: -Math.PI / 2, spread: 4, gravity: 800, life: [0.5, 1], size: [0.7, 1.9] });
        Fx.emit({ x, y, area: 10, kind: 'smoke', color: 0xe8d4b4, n: 8, speed: 60, drag: 3, life: [0.4, 0.7], size: 0.5, grow: 1.4, alpha: 0.6 });
    }

    function bossArrives(x, y) {
        Cinema.letterbox(true);
        Cinema.zoomTo(1.08, 700);
        Cinema.shock(x, y, 1.2, 520);
        Cinema.punch(1.4);
        scene.time.delayedCall(2200, () => { Cinema.letterbox(false); Cinema.zoomTo(1, 900); });
    }
    function bossHit(x, y, last) {
        Cinema.hold(last ? 220 : 100);
        Cinema.shock(x, y, 1, 320);
        Cinema.punch(1.2);
        Cinema.kick(0.06, 380);
        Cinema.flash(0xffffff, last ? 0.75 : 0.28, last ? 700 : 240);
        Fx.emit({ x, y: y - 20, kind: 'streak', color: [0xffffff, 0xff8aff], n: 18, speed: [260, 560], drag: 4, life: [0.25, 0.45], size: 1.6, glow: true });
        Fx.emit({ x, y: y - 20, kind: 'shard', color: [bossConfig ? bossConfig.color : 0x440066, 0xffffff], n: 14, speed: [120, 380], angle: -Math.PI / 2, spread: 4, gravity: 700, life: [0.6, 1.1], size: [0.8, 1.7] });
    }
    function bossFalls(x, y) {
        for (let i = 0; i < 5; i++) {
            scene.time.delayedCall(i * 280, () => {
                const bx = x + (Math.random() - 0.5) * 70, by = y + (Math.random() - 0.5) * 60;
                Cinema.shock(bx, by, 0.7, 260);
                Cinema.spark(bx, by, 280, 0xffb050, 420);
                Fx.emit({ x: bx, y: by, kind: 'dot', color: [0xffffff, 0xffc04a, 0xff6a2a], n: 14, speed: [80, 300], drag: 3, life: [0.3, 0.7], size: [0.8, 1.8], glow: true });
                Fx.emit({ x: bx, y: by, kind: 'smoke', color: [0x3a3040, 0x6a5a70], n: 6, speed: 80, drag: 2, life: [0.6, 1.1], size: 0.8, grow: 1.6, alpha: 0.7 });
            });
        }
        scene.time.delayedCall(1500, () => {
            Cinema.flash(0xffffff, 0.8, 900);
            Cinema.shock(x, y, 1.6, 700);
            Fx.emit({ x, y, kind: 'ring', color: 0xffe0a0, life: 0.8, size: 0.4, grow: 7, glow: true });
            Fx.emit({ x, y, kind: 'star', color: [0xffd34d, 0xff6fae, 0x5fe0ff, 0xffffff], n: 34, speed: [120, 460], drag: 1.6, gravity: 160, life: [0.9, 1.8], size: [0.5, 1.3], glow: true });
        });
    }

    function goal(x, y, great) {
        Cinema.zoomTo(1.14, 900);
        Cinema.flash(0xffe680, great ? 0.4 : 0.22, 600);
        Cinema.spark(x, y, 320, 0xffe07a, 900);
        Fx.emit({ x, y, kind: 'star', color: [0xffe680, 0xffffff, 0x5fe0ff, 0xff6fae], n: great ? 34 : 16, speed: [100, 380], drag: 2, gravity: 220, life: [0.7, 1.4], size: [0.4, 1.1], glow: true });
        if (great) Cinema.shock(x, y, 0.9, 360);
    }

    // The all-purpose burst behind spawnParticles(): greys become dust, the
    // rest becomes light
    function burst(x, y, color, count, speed) {
        const r = (color >> 16) & 255, g = (color >> 8) & 255, b = color & 255;
        const grey = Math.max(r, g, b) - Math.min(r, g, b) < 26;
        if (grey) {
            Fx.emit({ x, y, kind: 'smoke', color: hdMix(color, 0xffffff, 0.35), n: count, speed: speed * 2.2, drag: 4, life: [0.3, 0.55], size: 0.3, grow: 1.3, alpha: 0.6 });
        } else {
            Fx.emit({ x, y, kind: 'dot', color: [color, hdMix(color, 0xffffff, 0.45)], n: Math.ceil(count * 0.65), speed: speed * 3, drag: 3.4, gravity: 140, life: [0.3, 0.6], size: [0.35, 0.8], glow: true });
            if (count > 3) Fx.emit({ x, y, kind: 'streak', color, n: Math.ceil(count * 0.4), speed: speed * 4.2, drag: 5, life: [0.2, 0.35], size: 0.8, glow: true });
        }
    }

    return { attach, coin, stomp, pound, hurt, checkpoint, pickup, spring, smash, bossArrives, bossHit, bossFalls, goal, burst };
})();
