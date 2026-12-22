// ========================
// HUD
// ========================
// Everything the player reads while playing, on the HUD camera (view.js), so
// the world's light and lens never touch it. Other files report numbers; how
// they look and move is decided here.
//
//   Hud.create(scene)        from create(), before the level loads: clean slate
//   Hud.level({ label, name, world, color, dash, flow, gems, startX, goalX,
//               checkpoints, track, card })    from loadLevel, once it is built
//   Hud.setVisible(on)       menus hide the whole HUD
//
//   setLives(n)  setScore(n)  setCoins(n, x, y)   x, y: fly a coin from there
//   setTimer(ms)  setGoalTime(label, ms, strict)
//   setCombo(count, mult, msLeft)  setDash(0..1)  setFlow(0..1, tier)
//   setTitle(text)  setPaused(on)  gem(slot, x, y)  checkpoint(i)
//   setSwitch(0..1)          ghost-block switch running out
//   popup(x, y, text, color)             number floating off a world position
//   card({ caption, name, color, hold }) large title sweeping in and out
//   banner(text, color, size)            short call-out ("PHASE 2")
//   hints([{ key, label, used() }])      key reminders along the ground
//   boss(name, hp, phases)  bossHp(n)  bossGone()
//   endless(best)  setDistance(m)
//   speedrun(pbText)  setRun(text, color)  splits(rows)
//   bonus(seconds)  setBonus(msLeft)  daily(targetMs, names)
//
// Text is drawn with a bitmap font painted once from the UI kit's font stack,
// so numbers can roll every frame without redrawing a canvas. Moves by hand in
// one update; calm and reduced-motion settings drop the bounces.

const Hud = (() => {
    const DEPTH = 100;
    const TAU = Math.PI * 2;
    const CX = VIEW_W / 2;
    const INK = '#0a1226';
    const TRACK_W = 300;
    const TIER_COLORS = [0xfff0a0, 0xffd23f, 0xffa040, 0xff7350, 0xff6aa8];
    const FLOW_COLORS = [0xffdd55, 0xffa526, 0xff5a26];
    const TITLE_IN = 0.6, TITLE_OUT = 0.4;

    let scene = null, tinted = true, shown = true, clock = 0, intro = 0;
    let groups = [], left, right, mid, comboBox, buttons, h;
    let v;                          // the values on display
    let pops = [], hintList = [], title = null, call = null, bossBar = null;
    let lastTitled = null;          // survives restarts: a retry skips the title card

    const still = () => !UI.theme.motion;
    const calm = () => still() || Cinema.calm;
    const clamp01 = k => k < 0 ? 0 : (k > 1 ? 1 : k);
    const easeOut = k => 1 - Math.pow(1 - clamp01(k), 3);
    const backOut = k => { k = clamp01(k) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; };
    const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
    const num = c => typeof c === 'number' ? c : (typeof c === 'string' && c.length === 4
        ? parseInt(c[1] + c[1] + c[2] + c[2] + c[3] + c[3], 16) : parseInt(String(c || '#ffffff').slice(1), 16));

    // ---------- the font ----------

    let charset = null;
    function glyphs() {
        if (charset) return charset;
        let s = '·•—–×…←→↑↓';
        for (let i = 32; i < 127; i++) s += String.fromCharCode(i);
        levels.forEach(l => { s += (l.name || '').toUpperCase(); if (l.boss) s += l.boss.name || ''; });
        charset = Array.from(new Set(s.split('')));
        return charset;
    }

    // One atlas per size. Canvas cannot tint, so there it is one per colour too.
    function font(big, color) {
        const key = 'hud_font_' + (big ? 'big' : 'small') + (tinted ? '' : '_' + color.toString(16));
        if (scene.cache.bitmapFont.exists(key)) return key;
        const size = (big ? 48 : 22) * HIRES_BAKE, pad = Math.ceil(size * 0.14), cell = Math.ceil(size * 1.36) + pad;
        const W = big || HIRES_BAKE > 1 ? 1024 : 512;
        const face = 'bold ' + size + 'px ' + UI.theme.font;
        const probe = document.createElement('canvas').getContext('2d');
        probe.font = face;
        const digit = Math.max.apply(null, '0123456789'.split('').map(d => probe.measureText(d).width));
        const spots = [];
        let x = 1, y = 1;
        glyphs().forEach(ch => {
            const own = probe.measureText(ch).width, isDigit = ch >= '0' && ch <= '9';
            const adv = isDigit ? digit : own, w = Math.ceil(adv) + pad * 2;
            if (x + w + 1 > W) { x = 1; y += cell + 1; }
            spots.push({ ch, x, y, w, adv, off: pad + (adv - own) / 2 });
            x += w + 1;
        });
        const H = y + cell + 1;
        const tex = scene.textures.createCanvas(key, W, H), ctx = tex.getContext();
        ctx.font = face; ctx.lineJoin = 'round'; ctx.textBaseline = 'alphabetic';
        const chars = {};
        spots.forEach(s => {
            const base = s.y + pad * 0.5 + size, tx = s.x + s.off;
            ctx.strokeStyle = INK; ctx.lineWidth = size * (big ? 0.15 : 0.2);
            ctx.strokeText(s.ch, tx, base + size * 0.05);
            ctx.strokeText(s.ch, tx, base);
            const g = ctx.createLinearGradient(0, base - size * 0.76, 0, base + size * 0.1);
            const c = tinted ? 0xffffff : color;
            g.addColorStop(0, hdHex(c)); g.addColorStop(0.5, hdHex(hdMix(c, 0x8090b8, 0.06)));
            g.addColorStop(0.56, hdHex(hdMix(c, 0x6070a0, big ? 0.24 : 0.14))); g.addColorStop(1, hdHex(hdMix(c, 0x6070a0, 0.3)));
            ctx.fillStyle = g;
            ctx.fillText(s.ch, tx, base);
            chars[s.ch.charCodeAt(0)] = {
                x: s.x, y: s.y, width: s.w, height: cell, centerX: s.w >> 1, centerY: cell >> 1,
                xOffset: -pad, yOffset: 0, xAdvance: s.adv + size * 0.015, data: {}, kerning: {},
                u0: s.x / W, v0: s.y / H, u1: (s.x + s.w) / W, v1: (s.y + cell) / H
            };
        });
        tex.refresh();
        scene.cache.bitmapFont.add(key, { data: { font: key, size, lineHeight: cell, retroFont: false, chars }, texture: key, frame: null });
        return key;
    }

    function text(box, x, y, str, size, color, ox, big) {
        const t = scene.add.bitmapText(x, y, font(big, color), str, size).setOrigin(ox === undefined ? 0.5 : ox, 0.5);
        t.big = !!big; t.shownStr = str; t.shownColor = null;
        paint(t, color);
        if (box) box.add(t); else wideUI(t).setScrollFactor(0);
        return t;
    }
    function write(t, str) { if (t.shownStr !== str) { t.shownStr = str; t.setText(str); } }
    function writeNum(t, n) { if (t.shownNum !== n) { t.shownNum = n; write(t, String(n)); } }
    function paint(t, color) {
        if (t.shownColor === color) return;
        t.shownColor = color;
        if (tinted) t.setTint(color); else t.setFont(font(t.big, color));
    }

    // ---------- art ----------

    function heartPath(ctx, x, y, r) {
        ctx.beginPath();
        ctx.moveTo(x, y + r * 0.92);
        ctx.bezierCurveTo(x - r * 1.5, y + r * 0.02, x - r * 1.02, y - r * 1.02, x - r * 0.42, y - r * 0.84);
        ctx.bezierCurveTo(x - r * 0.2, y - r * 0.78, x - r * 0.06, y - r * 0.62, x, y - r * 0.42);
        ctx.bezierCurveTo(x + r * 0.06, y - r * 0.62, x + r * 0.2, y - r * 0.78, x + r * 0.42, y - r * 0.84);
        ctx.bezierCurveTo(x + r * 1.02, y - r * 1.02, x + r * 1.5, y + r * 0.02, x, y + r * 0.92);
        ctx.closePath();
    }
    function paintHeart(ctx) {
        heartPath(ctx, 17, 17, 13);
        ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.stroke();
        const g = ctx.createRadialGradient(13, 9, 1, 17, 17, 17);
        g.addColorStop(0, '#ff9aa8'); g.addColorStop(0.35, '#ff4d66'); g.addColorStop(0.75, '#e0213f'); g.addColorStop(1, '#8f0c2c');
        ctx.fillStyle = g; ctx.fill();
        ctx.save(); ctx.clip();
        ctx.strokeStyle = 'rgba(255,190,200,0.5)'; ctx.lineWidth = 1.6;
        heartPath(ctx, 17, 17.8, 12.2); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.ellipse(11.4, 10.6, 3.4, 2.1, -0.6, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath(); ctx.arc(7.6, 14.6, 1.1, 0, TAU); ctx.fill();
        ctx.restore();
    }
    const CRACK = [[17, 0], [19, 11], [14.5, 15], [19, 20], [15.5, 24], [17, 34]];
    function flamePath(ctx, x, y, r) {
        ctx.beginPath();
        ctx.moveTo(x + r * 0.05, y - r);
        ctx.bezierCurveTo(x + r * 0.2, y - r * 0.45, x + r * 0.85, y - r * 0.2, x + r * 0.72, y + r * 0.4);
        ctx.bezierCurveTo(x + r * 0.62, y + r * 0.95, x - r * 0.62, y + r * 0.95, x - r * 0.72, y + r * 0.4);
        ctx.bezierCurveTo(x - r * 0.8, y + r * 0.02, x - r * 0.5, y - r * 0.1, x - r * 0.42, y - r * 0.42);
        ctx.bezierCurveTo(x - r * 0.2, y - r * 0.3, x - r * 0.05, y - r * 0.6, x + r * 0.05, y - r);
        ctx.closePath();
    }
    function boltPath(ctx, x, y, r) {
        ctx.beginPath();
        [[0.3, -1], [-0.62, 0.14], [-0.06, 0.14], [-0.32, 1], [0.64, -0.22], [0.08, -0.22]].forEach((p, i) =>
            i ? ctx.lineTo(x + p[0] * r, y + p[1] * r) : ctx.moveTo(x + p[0] * r, y + p[1] * r));
        ctx.closePath();
    }
    function inked(ctx, w) { ctx.strokeStyle = INK; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.stroke(); }
    function vertical(ctx, y0, y1, a, b) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
    function pill(ctx, x, y, w, hh, r) {
        ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + hh, r); ctx.arcTo(x + w, y + hh, x, y + hh, r);
        ctx.arcTo(x, y + hh, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }

    // Smoked glass behind a readout, sized to fit
    function plate(w, hh) {
        return hdTexture(scene, `hud_plate_${w}_${hh}`, w + 8, hh + 8, ctx => {
            const r = Math.min(hh / 2, 14);
            ctx.fillStyle = 'rgba(5,9,22,0.16)'; pill(ctx, 1, 2, w + 6, hh + 6, r + 3); ctx.fill();
            pill(ctx, 4, 4, w, hh, r);
            ctx.fillStyle = vertical(ctx, 4, hh + 4, 'rgba(30,46,86,0.72)', 'rgba(9,15,34,0.76)'); ctx.fill();
            ctx.save(); ctx.clip();
            ctx.fillStyle = vertical(ctx, 4, 4 + hh * 0.5, 'rgba(255,255,255,0.2)', 'rgba(255,255,255,0.03)');
            pill(ctx, 6, 5, w - 4, hh * 0.42, r * 0.7); ctx.fill();
            ctx.restore();
            pill(ctx, 4.5, 4.5, w - 1, hh - 1, r); ctx.strokeStyle = 'rgba(170,200,255,0.3)'; ctx.lineWidth = 1; ctx.stroke();
        });
    }
    // The coloured liquid in bars; stretched to length
    function liquid(color) {
        return hdTexture(scene, 'hud_liquid_' + color.toString(16), 8, 12, ctx => {
            const g = ctx.createLinearGradient(0, 0, 0, 12);
            g.addColorStop(0, hdHex(hdMix(color, 0xffffff, 0.6))); g.addColorStop(0.35, hdHex(hdMix(color, 0xffffff, 0.15)));
            g.addColorStop(0.6, hdHex(color)); g.addColorStop(1, hdHex(hdMix(color, 0x101830, 0.4)));
            ctx.fillStyle = g; ctx.fillRect(0, 0, 8, 12);
        });
    }

    function textures() {
        const tx = (key, w, hh, fn) => hdTexture(scene, key, w, hh, fn);
        tx('hud_heart', 34, 34, paintHeart);
        tx('hud_heart_white', 34, 34, ctx => { heartPath(ctx, 17, 17, 14); ctx.fillStyle = '#ffffff'; ctx.fill(); });
        tx('hud_heart_socket', 34, 34, ctx => {
            heartPath(ctx, 17, 17, 12.5); ctx.fillStyle = 'rgba(9,14,32,0.62)'; ctx.fill();
            ctx.strokeStyle = 'rgba(9,14,32,0.7)'; ctx.lineWidth = 4; ctx.stroke();
            ctx.strokeStyle = 'rgba(255,150,170,0.45)'; ctx.lineWidth = 1.2; ctx.stroke();
        });
        ['l', 'r'].forEach(side => tx('hud_heart_' + side, 34, 34, ctx => {
            const edge = side === 'l' ? 0 : 34;
            ctx.beginPath(); ctx.moveTo(edge, 0);
            CRACK.forEach(p => ctx.lineTo(p[0], p[1]));
            ctx.lineTo(edge, 34); ctx.closePath(); ctx.clip();
            paintHeart(ctx);
            ctx.beginPath(); CRACK.forEach(p => ctx.lineTo(p[0], p[1])); ctx.strokeStyle = '#ffd8de'; ctx.lineWidth = 1.6; ctx.stroke();
        }));
        tx('hud_coin', 26, 26, ctx => {
            ctx.beginPath(); ctx.arc(13, 13, 10.5, 0, TAU); inked(ctx, 4);
            ctx.fillStyle = vertical(ctx, 2, 24, '#ffe98a', '#e08a12'); ctx.fill();
            ctx.beginPath(); ctx.arc(13, 13, 7.6, 0, TAU); ctx.fillStyle = vertical(ctx, 5, 21, '#f0a01c', '#ffd34d'); ctx.fill();
            ctx.fillStyle = '#fff6c8'; pill(ctx, 11.4, 8, 3.2, 10, 1.6); ctx.fill();
            ctx.beginPath(); ctx.arc(13, 13, 9.4, Math.PI * 1.08, Math.PI * 1.55); ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.stroke();
        });
        tx('hud_star', 26, 26, ctx => {
            ctx.beginPath();
            for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 5.2 : 10.8; ctx.lineTo(13 + Math.cos(a) * r, 13.6 + Math.sin(a) * r); }
            ctx.closePath(); inked(ctx, 4);
            ctx.fillStyle = vertical(ctx, 3, 23, '#fff3b0', '#ff9f2e'); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.ellipse(10.6, 10.6, 2.6, 1.5, -0.7, 0, TAU); ctx.fill();
        });
        tx('hud_clock', 26, 26, ctx => {
            ctx.beginPath(); ctx.arc(13, 13, 10.5, 0, TAU); inked(ctx, 4);
            ctx.fillStyle = vertical(ctx, 2, 24, '#a8efff', '#2b8fd0'); ctx.fill();
            ctx.beginPath(); ctx.arc(13, 13, 7.6, 0, TAU); ctx.fillStyle = '#f4f9ff'; ctx.fill();
            ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(13, 8.4); ctx.lineTo(13, 13); ctx.lineTo(16.4, 14.6); ctx.stroke();
        });
        tx('hud_orb', 56, 56, ctx => {
            hdSoftDot(ctx, 28, 30, 28, 0x050916, 0.5);
            ctx.beginPath(); ctx.arc(28, 28, 22, 0, TAU); ctx.fillStyle = 'rgba(10,16,36,0.88)'; ctx.fill();
            ctx.beginPath(); ctx.arc(28, 28, 19, 0, TAU); ctx.strokeStyle = 'rgba(120,150,210,0.22)'; ctx.lineWidth = 4.6; ctx.stroke();
            ctx.beginPath(); ctx.arc(28, 28, 22.4, 0, TAU); ctx.strokeStyle = 'rgba(180,205,255,0.36)'; ctx.lineWidth = 1; ctx.stroke();
            ctx.beginPath(); ctx.arc(28, 28, 15.4, 0, TAU);
            const g = ctx.createRadialGradient(24, 20, 2, 28, 28, 16);
            g.addColorStop(0, '#35528f'); g.addColorStop(1, '#101a38');
            ctx.fillStyle = g; ctx.fill();
        });
        [['hud_bolt', '#e8fcff', '#3cc4ff'], ['hud_bolt_dim', '#8494b6', '#525f80']].forEach(b => tx(b[0], 28, 28, ctx => {
            boltPath(ctx, 14, 14, 11); inked(ctx, 4); ctx.fillStyle = vertical(ctx, 3, 25, b[1], b[2]); ctx.fill();
        }));
        [['hud_flame0', '#8c9cc0', '#4c5a7e', '#aab8d8'], ['hud_flame1', '#ffb52e', '#f07a10', '#fff0a0'], ['hud_flame2', '#ff6a2a', '#e01f2a', '#ffd84a']].forEach(f => tx(f[0], 30, 32, ctx => {
            flamePath(ctx, 15, 16, 13); inked(ctx, 4);
            ctx.fillStyle = vertical(ctx, 3, 28, f[1], f[2]); ctx.fill();
            flamePath(ctx, 15.4, 20, 6.8); ctx.fillStyle = f[3]; ctx.fill();
        }));
        // Slanted glass tube with notches where the flow tiers start
        tx('hud_flow', 136, 24, ctx => {
            const slant = (e, o) => { ctx.beginPath(); ctx.moveTo(11 - e, 5 - o); ctx.lineTo(131 + e, 5 - o); ctx.lineTo(125 + e, 19 + o); ctx.lineTo(5 - e, 19 + o); ctx.closePath(); };
            slant(1, 1); ctx.fillStyle = 'rgba(9,15,34,0.85)'; ctx.fill(); inked(ctx, 3);
            slant(0.5, 0.5); ctx.strokeStyle = 'rgba(170,200,255,0.35)'; ctx.lineWidth = 1; ctx.stroke();
            ctx.strokeStyle = 'rgba(190,210,255,0.4)';
            [0.4, 0.75].forEach(k => { ctx.beginPath(); ctx.moveTo(10 + k * 118, 6); ctx.lineTo(5 + k * 118, 18); ctx.stroke(); });
        });
        tx('hud_track', TRACK_W + 16, 18, ctx => {
            pill(ctx, 3, 4, TRACK_W + 10, 10, 5); ctx.fillStyle = 'rgba(8,13,30,0.78)'; ctx.fill(); inked(ctx, 2.4);
            ctx.strokeStyle = 'rgba(170,200,255,0.4)'; ctx.lineWidth = 1; pill(ctx, 3.5, 4.5, TRACK_W + 9, 9, 4.5); ctx.stroke();
        });
        [['hud_tick', '#8fa0c4', '#4d5a7c'], ['hud_tick_on', '#c6ffd0', '#2fc75a']].forEach(t => tx(t[0], 16, 16, ctx => {
            ctx.beginPath(); ctx.moveTo(8, 2); ctx.lineTo(14, 8); ctx.lineTo(8, 14); ctx.lineTo(2, 8); ctx.closePath();
            inked(ctx, 3); ctx.fillStyle = vertical(ctx, 2, 14, t[1], t[2]); ctx.fill();
        }));
        tx('hud_goal', 24, 28, ctx => {
            ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(6, 4); ctx.lineTo(6, 24); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(7, 4); ctx.quadraticCurveTo(14, 1, 21, 6); ctx.lineTo(17, 10); ctx.lineTo(21, 15); ctx.quadraticCurveTo(13, 12, 7, 16); ctx.closePath();
            inked(ctx, 3.6); ctx.fillStyle = vertical(ctx, 3, 16, '#ffe680', '#f29a1f'); ctx.fill();
            ctx.strokeStyle = '#e8eefb'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(6, 4); ctx.lineTo(6, 24); ctx.stroke();
        });
        // The hero's face, in two layers so the body can take the equipped colour
        tx('hud_face_body', 30, 30, ctx => {
            ctx.beginPath(); ctx.moveTo(6, 13); ctx.lineTo(6.5, 2.5); ctx.lineTo(14, 8); ctx.lineTo(16, 8); ctx.lineTo(23.5, 2.5); ctx.lineTo(24, 13); ctx.closePath();
            inked(ctx, 4.4); ctx.beginPath(); ctx.arc(15, 17, 10, 0, TAU); inked(ctx, 4.4);
            ctx.fillStyle = vertical(ctx, 4, 28, '#ffffff', '#cfdcf2'); ctx.fill();
            ctx.beginPath(); ctx.moveTo(6, 13); ctx.lineTo(6.5, 2.5); ctx.lineTo(14, 8); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(16, 8); ctx.lineTo(23.5, 2.5); ctx.lineTo(24, 13); ctx.closePath(); ctx.fill();
        });
        tx('hud_face', 30, 30, ctx => {
            ctx.save(); ctx.beginPath(); ctx.arc(15, 17, 10, 0, TAU); ctx.clip();
            ctx.fillStyle = '#e8374a'; ctx.fillRect(4, 10.4, 22, 4); ctx.restore();
            ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(13, 19, 2.8, 3.5, 0, 0, TAU); ctx.ellipse(20, 19, 2.4, 3.4, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(14, 19.4, 1.6, 2.3, 0, 0, TAU); ctx.ellipse(20.8, 19.4, 1.5, 2.2, 0, 0, TAU); ctx.fill();
        });
        tx('hud_glow', 64, 64, ctx => hdSoftDot(ctx, 32, 32, 32, 0xffffff, 1));
        tx('hud_ring', 88, 88, ctx => {
            hdSoftDot(ctx, 44, 46, 43, 0x050916, 0.55);
            ctx.beginPath(); ctx.arc(44, 44, 34, 0, TAU); ctx.fillStyle = 'rgba(10,16,36,0.72)'; ctx.fill();
            ctx.beginPath(); ctx.arc(44, 44, 30, 0, TAU); ctx.strokeStyle = 'rgba(130,160,220,0.24)'; ctx.lineWidth = 5; ctx.stroke();
            ctx.beginPath(); ctx.arc(44, 44, 34, 0, TAU); ctx.strokeStyle = 'rgba(180,205,255,0.32)'; ctx.lineWidth = 1; ctx.stroke();
        });
        tx('hud_key', 38, 38, ctx => {
            hdSoftDot(ctx, 19, 21, 18, 0x050916, 0.45);
            ctx.beginPath(); ctx.arc(19, 19, 15, 0, TAU);
            ctx.fillStyle = vertical(ctx, 4, 34, 'rgba(44,66,118,0.86)', 'rgba(10,17,40,0.86)'); ctx.fill();
            ctx.strokeStyle = 'rgba(180,205,255,0.42)'; ctx.lineWidth = 1.2; ctx.stroke();
        });
        tx('hud_pause', 20, 20, ctx => { ctx.fillStyle = '#f1f5ff'; pill(ctx, 4.4, 3.6, 4, 12.8, 1.6); ctx.fill(); pill(ctx, 11.6, 3.6, 4, 12.8, 1.6); ctx.fill(); });
        tx('hud_play', 20, 20, ctx => { ctx.beginPath(); ctx.moveTo(6, 4); ctx.lineTo(16, 10); ctx.lineTo(6, 16); ctx.closePath(); ctx.fillStyle = '#7dff9b'; ctx.strokeStyle = '#7dff9b'; ctx.lineJoin = 'round'; ctx.lineWidth = 2; ctx.fill(); ctx.stroke(); });
        [['hud_note', false], ['hud_note_off', true]].forEach(n => tx(n[0], 20, 20, ctx => {
            ctx.globalAlpha = n[1] ? 0.55 : 1; ctx.fillStyle = ctx.strokeStyle = '#f1f5ff'; ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.ellipse(6, 15, 2.7, 2.1, -0.3, 0, TAU); ctx.ellipse(14.2, 13.4, 2.7, 2.1, -0.3, 0, TAU); ctx.fill();
            ctx.beginPath(); ctx.moveTo(8, 15); ctx.lineTo(8, 5); ctx.lineTo(16.2, 3.4); ctx.lineTo(16.2, 13.4); ctx.stroke();
            ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(8, 6); ctx.lineTo(16.2, 4.4); ctx.stroke();
            if (n[1]) { ctx.globalAlpha = 1; ctx.strokeStyle = '#ff6b7a'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(3, 3); ctx.lineTo(17, 17); ctx.stroke(); }
        }));
        // A band of shade behind large titles, fading out at both ends
        tx('hud_band', 640, 120, ctx => {
            const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
            for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(8,14,34,${0.46 * Math.pow(Math.cos(i / 8 * Math.PI / 2), 2)})`);
            ctx.translate(320, 60); ctx.scale(320, 60); ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2);
        });
        tx('hud_rule', 300, 4, ctx => {
            const g = ctx.createLinearGradient(0, 0, 300, 0);
            g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g; ctx.fillRect(0, 1.2, 300, 1.6);
        });
        tx('hud_edge', 267, 150, ctx => {
            const g = ctx.createRadialGradient(0, 0, 0.62, 0, 0, 1.36);
            g.addColorStop(0, 'rgba(255,24,48,0)'); g.addColorStop(0.45, 'rgba(240,16,44,0.3)'); g.addColorStop(1, 'rgba(190,0,34,0.95)');
            ctx.translate(133.5, 75); ctx.scale(133.5, 75); ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2);
        });
        tx('hud_bossbar', 436, 32, ctx => {
            const shape = e => { ctx.beginPath(); ctx.moveTo(14 - e, 5 - e); ctx.lineTo(422 + e, 5 - e); ctx.lineTo(432 + e, 16); ctx.lineTo(422 + e, 27 + e); ctx.lineTo(14 - e, 27 + e); ctx.lineTo(4 - e, 16); ctx.closePath(); };
            shape(1.5); ctx.fillStyle = 'rgba(5,8,20,0.95)'; ctx.fill();
            shape(0); ctx.fillStyle = vertical(ctx, 5, 27, '#1a0d1e', '#3a1c30'); ctx.fill();
            shape(0.6); ctx.strokeStyle = '#e9c26a'; ctx.lineWidth = 1.6; ctx.stroke();
        });
        tx('hud_skull', 30, 30, ctx => {
            ctx.beginPath(); ctx.arc(15, 13, 10, Math.PI * 0.8, Math.PI * 0.2); ctx.lineTo(20, 26); ctx.lineTo(10, 26); ctx.closePath(); inked(ctx, 4.4);
            ctx.fillStyle = vertical(ctx, 3, 26, '#ffffff', '#c3cbe0'); ctx.fill();
            ctx.fillStyle = '#c0162e'; ctx.beginPath(); ctx.ellipse(11, 14.6, 2.7, 3.1, 0.2, 0, TAU); ctx.ellipse(19, 14.6, 2.7, 3.1, -0.2, 0, TAU); ctx.fill();
            ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(15, 17.4); ctx.lineTo(16.6, 20.4); ctx.lineTo(13.4, 20.4); ctx.closePath(); ctx.fill();
            ctx.fillRect(12.4, 22.6, 1.1, 3.4); ctx.fillRect(16.4, 22.6, 1.1, 3.4);
        });
        tx('hud_ghostblock', 22, 22, ctx => {
            pill(ctx, 3, 3, 16, 16, 4); inked(ctx, 3.4); ctx.fillStyle = vertical(ctx, 3, 19, '#a6dcff', '#2f78e0'); ctx.fill();
            pill(ctx, 6.4, 6.4, 9.2, 9.2, 2); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.4; ctx.stroke();
        });
        campaignTextures(scene);
    }

    // ---------- groups ----------

    // A block of the HUD: slides in, dims while the hero is under it
    function group(x, y, w, hh, side, delay) {
        const c = wideUI(scene.add.container(0, 0)).setScrollFactor(0).setDepth(DEPTH);
        const g = { c, x, y, w, h: hh, side, delay: delay || 0, dim: 1, away: 0, want: 0, on: true };
        const add = c.add.bind(c);
        // Input tests a child's own scroll factor
        g.add = o => { o.setScrollFactor(0); add(o); return o; };
        g.img = (ix, iy, key, scale) => g.add(scene.add.image(ix, iy, key)).setScale(scale === undefined ? 1 : scale);
        groups.push(g);
        return g;
    }
    function glow(g, x, y, key, color, scale) {
        return g.img(x, y, key, scale).setBlendMode(Phaser.BlendModes.ADD).setTint(color).setAlpha(0);
    }

    function create(s) {
        scene = s; tinted = s.game.renderer.type === Phaser.WEBGL;
        clock = 0; intro = 0; shown = true;
        groups = []; pops = []; hintList = []; title = null; call = null; bossBar = null; h = {};
        v = {
            lives: 0, maxLives: 0, livesSet: false, beat: 0,
            coins: 0, coinsTo: 0, coinsReal: 0, coinsWait: 0, coinBump: 0,
            score: 0, scoreTo: 0, scoreBump: 0, sec: -1, goal: null, goalState: -1,
            combo: 0, comboMult: 1, comboSpan: 1, comboLeft: 0, comboPop: 0, comboShow: 0, comboStep: -1,
            dash: 1, dashStep: -1, dashFlash: 0, flow: 0, flowTier: 0, flowStep: -1, flowPop: 0,
            progress: 0, faceTint: -1, switchLeft: 0
        };
        textures();

        h.edge = wideUI(scene.add.image(CX, VIEW_H / 2, 'hud_edge')).setScrollFactor(0).setDepth(DEPTH - 6)
            .setDisplaySize(VIEW_W + 4, VIEW_H + 4).setAlpha(0).setVisible(false);
        buildLeft();
        buildRight();
        mid = group(CX - 170, 0, 340, 66, 'top', 0.08);
        buildCombo();
        buildButtons();
        for (let i = 0; i < 12; i++) {
            const t = text(null, 0, 0, '', 20, 0xffffff, 0.5).setDepth(DEPTH - 4).setVisible(false);
            pops.push({ t, k: 1, life: 1, x: 0, y: 0 });
        }

        s.events.on('postupdate', frame);
        s.events.once('shutdown', () => {
            s.events.off('postupdate', frame);
            if (scene === s) { scene = null; groups = []; pops = []; hintList = []; title = call = bossBar = null; }
        });
    }
    function frame() { update(scene, Math.min(0.05, scene.game.loop.delta / 1000)); }

    function buildLeft() {
        left = group(0, 0, 250, 74, 'top', 0);
        h.orbGlow = glow(left, 36, 36, 'hud_glow', 0x35c8ff, 1.15);
        h.orb = left.img(36, 36, 'hud_orb');
        h.ring = left.add(scene.add.graphics()).setPosition(36, 36);
        h.bolt = left.img(36, 36, 'hud_bolt', 0.9);
        h.flowGlow = glow(left, 142, 53, 'hud_glow', FLOW_COLORS[2], 1).setScale(3, 0.9);
        h.flowBack = left.img(144, 53, 'hud_flow');
        h.flowFill = left.add(scene.add.graphics()).setPosition(76, 41);
        h.flame = left.img(80, 52, 'hud_flame0', 0.86);
        h.flowText = text(left, 218, 53, '', 14, FLOW_COLORS[1], 0);
        h.hearts = [];
        h.halves = ['l', 'r'].map(side => left.img(0, 0, 'hud_heart_' + side).setVisible(false));
        h.halves.t = 9;
        h.noLives = text(left, 82, 24, '—', 20, 0xff9aa8, 0).setVisible(false);
        left.hx = 84;
    }
    // Without the dash orb the hearts and flow gauge move over to the edge
    function layoutLeft(dash, flow) {
        [h.orbGlow, h.orb, h.ring, h.bolt].forEach(o => o.setVisible(dash));
        [h.flowGlow, h.flowBack, h.flowFill, h.flame, h.flowText].forEach(o => o.setVisible(flow));
        left.hx = dash ? (flow ? 82 : 80) : 28;
        left.hy = flow ? 23 : (dash ? 36 : 28);
        const dx = dash ? 0 : -52;
        [[h.flowGlow, 142], [h.flowBack, 144], [h.flowFill, 76], [h.flame, 80], [h.flowText, 218]].forEach(p => { p[0].x = p[1] + dx; });
        placeHearts();
    }
    function placeHearts() {
        h.hearts.forEach((o, i) => {
            o.x = left.hx + i * 29;
            o.sock.setPosition(o.x, left.hy); o.img.setPosition(o.x, left.hy); o.white.setPosition(o.x, left.hy);
        });
        h.noLives.setPosition(left.hx - 10, left.hy).setVisible(v.livesSet && !h.hearts.length);
    }

    function buildRight() {
        right = group(772, 0, 214, 72, 'top', 0.16);
        const chip = (x, y, w, icon) => {
            right.img(x, y, plate(w, 26));
            const c = { icon: right.img(x - w / 2 + 8, y, icon), text: text(right, x + w / 2 - 8, y, '0', 18, 0xffffff, 1) };
            c.x = c.icon.x; c.y = y;
            return c;
        };
        h.coin = chip(836, 24, 96, 'hud_coin'); paint(h.coin.text, 0xffdf7a);
        h.score = chip(836, 55, 96, 'hud_star'); paint(h.score.text, 0xfff3cf);
        h.coinGlow = glow(right, h.coin.x, h.coin.y, 'hud_glow', 0xffc83d, 0.8);
        h.timer = chip(940, 24, 84, 'hud_clock'); paint(h.timer.text, 0xd8f6ff);
        h.goal = text(right, 976, 53, '', 13, 0x8df0a8, 1);
    }

    function buildCombo() {
        comboBox = group(952, 78, 104, 104, 'right', 0);
        comboBox.c.setPosition(1006, 126).setVisible(false);
        comboBox.hold = true;
        h.comboGlow = glow(comboBox, 0, 0, 'hud_glow', 0xff9a2e, 2.1);
        h.comboBack = comboBox.img(0, 0, 'hud_ring');
        h.comboRing = comboBox.add(scene.add.graphics());
        h.comboNum = text(comboBox, 0, -3, '2', 34, TIER_COLORS[0], 0.5, true);
        h.comboTag = text(comboBox, 0, 38, 'COMBO', 15, TIER_COLORS[0], 0.5);
        h.comboTag.setRotation(-0.07);
        h.comboMult = text(comboBox, -34, 20, '', 17, 0xffffff, 0.5);
        h.comboMult.setRotation(-0.12);
    }

    // The sound and pause keys stay above kit screens, as they always have.
    // uiLabel keeps the names tools/shoot-menus.js lists them under.
    function buildButtons() {
        buttons = group(988, 0, 78, 46, 'top', 0.22);
        buttons.c.setDepth(2100);
        const key = (x, icon, label, act) => {
            const back = buttons.img(x, 24, 'hud_key'), face = buttons.img(x, 24, icon);
            back.uiLabel = label;
            back.setInteractive({ useHandCursor: true });
            back.on('pointerover', () => { back.setScale(1.1); face.setScale(1.1); });
            back.on('pointerout', () => { back.setScale(1); face.setScale(1); });
            back.on('pointerup', act);
            return { back, face };
        };
        const muted = () => typeof audioMuted !== 'undefined' && audioMuted;
        const drawMute = () => { h.mute.face.setTexture(muted() ? 'hud_note_off' : 'hud_note'); h.mute.back.uiLabel = muted() ? '×' : '♫'; };
        h.mute = key(1008, 'hud_note', '♫', () => { if (typeof toggleMute === 'function') toggleMute(); drawMute(); });
        const s = scene;
        h.pause = key(1043, 'hud_pause', 'II', () => togglePause.call(s));
        drawMute();
    }
    function setPaused(on) {
        if (!h.pause) return;
        h.pause.face.setTexture(on ? 'hud_play' : 'hud_pause');
        h.pause.back.uiLabel = on ? 'RESUME' : 'PAUSE';
    }

    // ---------- level start ----------

    function level(o) {
        layoutLeft(o.dash !== false, o.flow !== false);
        v.progress = 0;
        if (o.track !== false) {
            h.name = text(mid, CX, 15, o.name, 14, 0xffffff, 0.5);
            h.badge = text(mid, CX, 15, o.label, 15, hdMix(o.color, 0xffffff, 0.45), 1);
            centreTitle();
            buildTrack(o);
            if (o.gems) h.gems = o.gems.map((got, i) => {
                const g = mid.img(CX + (i - 1) * 22, 57, got ? 'camp_gem' : 'camp_gem_empty', 0.66);
                g.pop = 1;
                return g;
            });
        }
        const inMenu = showingMenu || showingLevelSelect || (typeof showingSpeedrunSelect !== 'undefined' && showingSpeedrunSelect);
        if (inMenu) lastTitled = null;
        else if (o.card) {
            const key = o.card.key;
            if (key !== lastTitled) card(o.card);
            lastTitled = key;
        }
    }
    function centreTitle() {
        const w = h.badge.width + 8 + h.name.width;
        h.badge.x = CX - w / 2 + h.badge.width; h.name.x = h.badge.x + 8 + h.name.width / 2;
    }
    function setTitle(str) { if (h.name) { write(h.name, str); if (h.badge) centreTitle(); } }

    function buildTrack(o) {
        const y = 37, x0 = CX - TRACK_W / 2, span = Math.max(1, o.goalX - o.startX);
        const at = x => clamp01((x - o.startX) / span);
        h.track = { y, x0, at, items: [] };
        const put = obj => { h.track.items.push(obj); return obj; };
        put(mid.img(CX, y, 'hud_track'));
        h.track.fill = put(mid.img(x0 - 2, y, liquid(o.color))).setOrigin(0, 0.5).setDisplaySize(4, 6);
        h.ticks = (o.checkpoints || []).map(x => {
            const t = put(mid.img(x0 + at(x) * TRACK_W, y, 'hud_tick', 0.8));
            t.pop = 1;
            return t;
        });
        put(mid.img(x0 + TRACK_W + 6, y - 7, 'hud_goal', 0.95));
        h.track.ghost = put(mid.img(x0, y, 'hud_face_body', 0.6)).setAlpha(0.45).setVisible(false);
        h.track.face = put(mid.img(x0, y - 2, 'hud_face_body', 0.86));
        h.track.eyes = put(mid.img(x0, y - 2, 'hud_face', 0.86));
    }

    // ---------- values ----------

    function setLives(n) {
        n = Math.max(0, n);
        const first = clock < 0.05;        // modes set their own count while the level is built
        if (first || n > v.maxLives) {
            v.maxLives = first ? n : Math.max(n, v.maxLives);
            const want = Math.min(10, v.maxLives);
            while (h.hearts.length > want) { const o = h.hearts.pop(); o.sock.destroy(); o.img.destroy(); o.white.destroy(); }
            while (h.hearts.length < want) {
                h.hearts.push({ sock: left.img(0, 0, 'hud_heart_socket'), img: left.img(0, 0, 'hud_heart'), white: left.img(0, 0, 'hud_heart_white').setAlpha(0), x: 0, pop: 1, hurt: 1 });
            }
            h.halves.forEach(o => left.c.bringToTop(o));
        }
        const was = v.lives;
        v.lives = n; v.livesSet = true;
        placeHearts();
        h.hearts.forEach((o, i) => {
            const full = i < n;
            if (!first && was > i && !full) { o.hurt = 0; if (still()) o.img.setVisible(false); }
            else if (!first && was <= i && full) {
                o.pop = 0; o.hurt = 1; o.img.setVisible(true);
                Fx.emit({ x: o.x, y: left.hy, kind: 'star', color: [0xff8a9a, 0xffffff], n: 8, speed: 120, drag: 3, life: 0.5, size: 0.5, glow: true, screen: true });
            } else if (o.hurt >= 1) o.img.setVisible(full);
        });
    }
    function breakHeart(o) {
        o.img.setVisible(false);
        h.halves.t = 0;
        h.halves.forEach((half, i) => {
            half.setPosition(o.x, left.hy).setRotation(0).setAlpha(1).setVisible(true);
            half.vx = i ? 46 : -46; half.vy = -50;
        });
        Fx.emit({ x: o.x, y: left.hy, kind: 'shard', color: [0xff4d66, 0xffb0bc, 0xa00f30], n: 12, speed: [60, 190], gravity: 520, life: [0.5, 0.9], size: [0.4, 0.9], screen: true });
        Fx.emit({ x: o.x, y: left.hy, kind: 'ring', color: 0xff5a70, life: 0.35, size: 0.12, grow: 4, glow: true, screen: true });
    }

    // The counter waits for the flying coin, but never for long: whatever
    // happens to the flight, the number shown ends up at the real count.
    function setCoins(n, x, y) {
        const rise = n > v.coinsReal;
        v.coinsReal = n;
        if (clock < 0.05) { v.coins = v.coinsTo = n; writeNum(h.coin.text, n); return; }
        if (rise && x !== undefined && shown) {
            v.coinsWait = 0.9;
            Fx.fly(x, y, h.coin.x, h.coin.y, artKey('tex_coin'), () => { if (scene && n > v.coinsTo) landCoins(n); });
        } else landCoins(n);
    }
    function landCoins(n) { v.coinsTo = n; v.coinBump = 1; }

    function setScore(n) {
        if (n > v.scoreTo && clock > 0.05) v.scoreBump = 1;
        v.scoreTo = n;
        if (clock < 0.05) { v.score = n; writeNum(h.score.text, n); }
    }

    function setGoalTime(label, ms, strict) {
        v.goal = ms ? { ms, strict: !!strict, text: `${label} ${formatTime(ms)}` } : null;
        v.goalState = -1; v.sec = -1;
        write(h.goal, v.goal ? v.goal.text : '');
    }
    function setTimer(ms) {
        const sec = Math.floor(ms / 1000);
        if (sec === v.sec) return;
        v.sec = sec;
        write(h.timer.text, formatTime(ms));
        if (!v.goal) return;
        const leftMs = v.goal.ms - ms;
        const state = leftMs <= 0 ? 2 : (leftMs < 10000 ? 1 : 0);
        if (v.goal.strict && state === 1) v.timerBump = 1;
        if (state === v.goalState) return;
        v.goalState = state;
        paint(h.goal, v.goal.strict ? (state ? 0xff6b6b : 0xffb0b0) : [0x8df0a8, 0xffc85a, 0xb4c0d8][state]);
        if (v.goal.strict) paint(h.timer.text, state ? 0xff7a7a : 0xd8f6ff);
    }

    const tierOf = mult => Math.min(TIER_COLORS.length - 1, Math.max(0, Math.round((mult - 1) * 2)));
    const tierColor = mult => TIER_COLORS[tierOf(mult)];
    function setCombo(count, mult, msLeft) {
        if (count > v.combo || msLeft > v.comboLeft) v.comboSpan = Math.max(1, msLeft);
        v.comboLeft = msLeft;
        if (count === v.combo) return;
        if (count > v.combo && count >= 2) v.comboPop = 1;
        v.combo = count;
        if (count < 2) return;             // the last number stays up while it fades
        v.comboMult = mult;
        writeNum(h.comboNum, count);
        const tier = tierOf(mult), c = TIER_COLORS[tier];
        v.comboTier = tier; v.comboStep = -1;
        paint(h.comboNum, c); paint(h.comboTag, c);
        h.comboGlow.setTint(c);
        write(h.comboMult, mult > 1 ? '×' + mult : '');
        h.comboNum.setFontSize(count > 99 ? 24 : (count > 9 ? 31 : 36));
    }

    function setDash(k) {
        if (k >= 1 && v.dash < 1) v.dashFlash = 1;
        v.dash = k;
        const step = Math.round(k * 48);
        if (step === v.dashStep) return;
        v.dashStep = step;
        const g = h.ring, full = step >= 48;
        g.clear();
        if (step > 0) {
            g.lineStyle(4.6, full ? 0x3fd0ff : 0x6f86b4, 1);
            g.beginPath(); g.arc(0, 0, 19, -Math.PI / 2, -Math.PI / 2 + TAU * step / 48, false, full ? 0.01 : 0); g.strokePath();
            g.lineStyle(1.4, 0xffffff, full ? 0.75 : 0.35);
            g.beginPath(); g.arc(0, 0, 20.2, -Math.PI / 2, -Math.PI / 2 + TAU * step / 48, false, full ? 0.01 : 0); g.strokePath();
        }
        h.bolt.setTexture(full ? 'hud_bolt' : 'hud_bolt_dim');
    }

    const quad = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }];
    function slant(g, x0, x1, y0, y1, color, alpha) {      // a slice of the slanted tube
        const lean = y => (19 - y) * 0.43;
        quad[0].x = x0 + lean(y0); quad[1].x = x1 + lean(y0); quad[2].x = x1 + lean(y1); quad[3].x = x0 + lean(y1);
        quad[0].y = quad[1].y = y0; quad[2].y = quad[3].y = y1;
        g.fillStyle(color, alpha); g.fillPoints(quad, true);
    }
    function setFlow(k, tier) {
        if (tier !== v.flowTier) {
            if (tier > v.flowTier) v.flowPop = 1;
            v.flowTier = tier; v.flowStep = -1;
            h.flame.setTexture('hud_flame' + tier);
            write(h.flowText, tier === 2 ? 'ON FIRE ×2' : (tier === 1 ? 'HOT ×1.5' : ''));
            paint(h.flowText, FLOW_COLORS[tier]);
        }
        v.flow = k;
        const step = Math.round(k * 118);
        if (step === v.flowStep) return;
        v.flowStep = step;
        const g = h.flowFill, c = FLOW_COLORS[tier];
        g.clear();
        if (step < 1) return;
        slant(g, 6, 6 + step, 6, 18, hdMix(c, 0x401020, 0.3), 1);
        slant(g, 6, 6 + step, 6, 13.5, c, 1);
        slant(g, 6, 6 + step, 7, 9.4, hdMix(c, 0xffffff, 0.65), 0.9);
        slant(g, 4 + step, 6 + step, 6, 18, 0xffffff, 0.9);
    }

    function gem(slot, x, y) {
        if (!h.gems || !h.gems[slot]) return;
        const g = h.gems[slot];
        Fx.fly(x, y, g.x, g.y, 'camp_gem', () => {
            if (!scene || !g.scene) return;
            g.setTexture('camp_gem'); g.pop = 0;
            Fx.emit({ x: g.x, y: g.y, kind: 'star', color: [0xff8fd6, 0xffffff], n: 9, speed: 130, drag: 3, life: 0.6, size: 0.5, glow: true, screen: true });
        }, 0xff6fc4);
    }
    function checkpoint(i) {
        const t = h.ticks && h.ticks[i];
        if (!t) return;
        t.setTexture('hud_tick_on'); t.pop = 0;
        Fx.emit({ x: t.x, y: t.y, kind: 'ring', color: 0x7dff9b, life: 0.4, size: 0.1, grow: 3, glow: true, screen: true });
    }

    function setSwitch(k) {
        v.switchLeft = k;
        if (!h.sw) {
            if (k <= 0) return;
            const g = group(CX - 90, 74, 180, 28, 'top', 0);
            g.away = 1;
            g.img(CX, 88, plate(172, 20));
            g.img(CX - 78, 88, 'hud_ghostblock');
            h.sw = { g, bar: g.img(CX - 62, 88, liquid(0x4b9cf0)).setOrigin(0, 0.5) };
        }
        h.sw.g.want = k > 0 ? 0 : 1;
        if (k > 0) h.sw.bar.setDisplaySize(Math.max(1, 138 * k), 8);
    }

    // ---------- floating numbers ----------

    function popup(x, y, str, color) {
        if (!scene) return;
        let p = pops[0];
        for (let i = 1; i < pops.length; i++) if (pops[i].k > p.k) p = pops[i];
        const points = /^\+/.test(str), hot = / x([\d.]+)$/.exec(str);
        write(p.t, hot ? str.replace(' x', ' ×') : String(str));
        // Points take the combo's colour; the rest is lifted a little off the outline
        paint(p.t, hot ? tierColor(+hot[1]) : hdMix(num(color), 0xffffff, 0.22));
        p.t.setFontSize(points ? (hot ? 24 : 20) : 21);
        // Kept on screen from the start, so stacking below sees where it really is
        const view = scene.cameras.main.worldView, half = p.t.width / 2 + 6;
        if (view.width > half * 2) x = Phaser.Math.Clamp(x, view.x + half, view.right - half);
        // One that would meet a fresh one on its way up starts above it
        for (let n = 0; n < 3; n++) for (let i = 0; i < pops.length; i++) {
            const q = pops[i];
            if (q === p || q.k > 0.7 || Math.abs(q.x - x) > (q.t.width + p.t.width) / 2) continue;
            const now = q.y - 46 * easeOut(q.k);
            if (y > now - 21 && y < q.y + 20) y = now - 22;
        }
        p.k = 0; p.x = x; p.y = y; p.life = points ? 0.85 : 1.15;
        p.t.setVisible(true).setRotation(calm() ? 0 : (Math.random() - 0.5) * 0.12);
        placePopup(p, scene.cameras.main);
    }
    function placePopup(p, cam) {
        const k = p.k;
        const s = still() ? 1 : (k < 0.14 ? 0.3 + backOut(k / 0.14) * 0.7 : 1) + (k < 0.3 ? (1 - k / 0.3) * 0.14 : 0);
        const x = (p.x - cam.scrollX - CX) * cam.zoom + CX, y = (p.y - 46 * easeOut(k) - cam.scrollY - VIEW_H / 2) * cam.zoom + VIEW_H / 2;
        const half = p.t.width / 2 + 6;
        p.t.setPosition(Phaser.Math.Clamp(x, half, VIEW_W - half), Math.max(84, y)).setScale(s).setAlpha(k < 0.62 ? 1 : 1 - (k - 0.62) / 0.38);
    }

    // ---------- title card and call-outs ----------

    // Built for one showing, destroyed after. Waits until play is under way,
    // so it never sits on a story card or behind the opening wipe.
    function card(o) {
        dropCard();
        const c = wideUI(scene.add.container(CX, 248)).setScrollFactor(0).setDepth(DEPTH + 5).setAlpha(0);
        const color = o.color === undefined ? 0xffd34d : o.color;
        const fit = t => { if (t.width > 860) t.setFontSize(Math.floor(t.fontSize * 860 / t.width)); return t; };
        const box = { add: x => c.add(x) };
        const band = scene.add.image(0, 4, 'hud_band'); c.add(band);
        const name = fit(text(box, 0, 14, o.name, 58, o.nameColor || 0xffffff, 0.5, true));
        // The world's colour rises into the letters from below
        if (tinted) name.setTint(o.nameColor || 0xffffff, o.nameColor || 0xffffff, hdMix(color, 0xffffff, 0.35), hdMix(color, 0xffffff, 0.35));
        const cap = o.caption ? text(box, 0, -36, o.caption, 19, hdMix(color, 0xffffff, 0.35), 0.5) : null;
        if (cap) cap.setLetterSpacing(3 * HIRES_BAKE);
        band.setDisplaySize(Math.max(560, name.width + 300), 190);
        const y = 52;
        const rules = [-1, 1].map(d => { const r = scene.add.image(d * 12, y, 'hud_rule').setOrigin(0, 0.5).setTint(color); if (d < 0) r.setRotation(Math.PI); c.add(r); return r; });
        const gemImg = scene.add.image(0, y, 'hud_tick').setTint(tinted ? hdMix(color, 0xffffff, 0.5) : 0xffffff); c.add(gemImg);
        title = { c, name, cap, rules, gemImg, band, t: 0, hold: o.hold || 1.1, wait: o.wait === undefined ? 0.35 : o.wait, half: Math.max(150, name.width / 2 + 20) };
        placeCard();
    }
    function dropCard() { if (title) { title.c.destroy(); title = null; } }
    function placeCard() {
        const T = title, t = T.t, out = clamp01((t - TITLE_IN - T.hold) / TITLE_OUT);
        const k = still() ? 1 : easeOut(t / TITLE_IN), k2 = still() ? 1 : easeOut((t - 0.12) / TITLE_IN);
        T.c.setAlpha(t <= 0 ? 0 : clamp01(t / 0.22) * (1 - out));
        T.c.x = CX + (still() ? 0 : out * out * 60);
        T.name.x = (1 - k) * -120; T.name.setScale(still() ? 1 : 1.12 - 0.12 * k + t * 0.012);
        if (T.cap) { T.cap.x = (1 - k2) * 130; T.cap.setAlpha(clamp01((t - 0.1) / 0.25)); }
        T.rules.forEach(r => r.setScale(Math.max(0.001, k2 * T.half / 300), 1));
        T.gemImg.setRotation((1 - k2) * 3).setScale(Math.max(0.01, k2) * 0.8);
    }

    function banner(str, color, size) {
        if (call) call.t.destroy();
        call = { t: text(null, CX, 226, str, size || 48, num(color), 0.5, true).setDepth(DEPTH + 6).setAlpha(0), k: 0 };
    }

    // ---------- key reminders ----------

    // Pills in the ground strip, under the hero's feet. Each leaves once its
    // move has been used.
    function hints(list) {
        const T = UI.theme, C = T.color;
        const made = list.map(o => {
            const key = scene.add.text(0, -1, o.key, { fontFamily: T.font, fontSize: '12px', fontStyle: 'bold', color: T.text.dark, resolution: T.textResolution }).setOrigin(0.5);
            const kw = Math.max(26, Math.ceil(key.width) + 14);
            const c = wideUI(scene.add.container(0, 0)).setScrollFactor(0).setDepth(DEPTH - 2).setAlpha(0);
            const box = { add: x => c.add(x) };
            const label = text(box, 0, 0, o.label, 14, 0xffffff, 0);
            const w = Math.ceil((kw + label.width + 22) / 2) * 2;
            const back = scene.add.image(0, 0, plate(w, 24)), cap = scene.add.graphics();
            const kx = -w / 2 + 7 + kw / 2;
            cap.fillStyle(C.keyCapEdge, 1); cap.fillRoundedRect(kx - kw / 2, -9, kw, 19, 5);
            cap.fillStyle(C.keyCap, 1); cap.fillRoundedRect(kx - kw / 2, -10, kw, 17, 5);
            key.x = kx; label.x = kx + kw / 2 + 5;
            c.add([back, cap, key]); c.bringToTop(label);
            return { c, w, used: o.used, done: 0, age: 0, a: 0, label };
        });
        let x = CX - (made.reduce((s, m) => s + m.w, 0) + 12 * (made.length - 1)) / 2;
        made.forEach(m => { m.x = x + m.w / 2; x += m.w + 12; m.c.setPosition(m.x, 581); });
        hintList = made;
    }
    function updateHints(dt, playing, hx, hy) {
        for (let i = hintList.length - 1; i >= 0; i--) {
            const m = hintList[i];
            if (playing) {
                m.age += dt;
                if (!m.done && m.age > 0.8 && m.used()) { m.done = 0.001; paint(m.label, 0x8dffa8); }
                if (!m.done && m.age > 14) m.done = 0.4;
            }
            if (m.done) m.done += dt;
            const near = Math.abs(hx - m.x) < m.w / 2 + 18 && hy > 556 && hy < 620;
            const want = m.done > 0.4 ? 0 : (near ? 0.2 : clamp01((clock - 0.9) * 2.5));
            m.a = toward(m.a, want, 9, dt);
            m.c.setAlpha(m.a);
            const pop = m.done && m.done < 0.3 && !calm() ? Math.sin(m.done / 0.3 * Math.PI) * 0.12 : 0;
            m.c.setScale(1 + pop); m.c.y = 581 + (m.done > 0.4 && !still() ? (m.done - 0.4) * 40 : 0);
            if (m.done > 1) { m.c.destroy(); hintList.splice(i, 1); }
        }
    }

    // ---------- boss ----------

    function boss(name, hp, phases) {
        const g = group(CX - 220, 576, 440, 24, 'bottom', 0);
        g.away = 1; g.c.setDepth(DEPTH + 2);
        const y = 580;
        g.img(CX, y, 'hud_bossbar');
        const W = 402, x0 = CX - W / 2;
        const trail = g.img(x0, y, liquid(0xfff0c0)).setOrigin(0, 0.5);
        const bar = g.img(x0, y, liquid(0xe02a48)).setOrigin(0, 0.5);
        const marks = g.add(scene.add.graphics());
        marks.fillStyle(0x14060f, 0.75);
        for (let i = 1; i < hp; i++) marks.fillRect(x0 + W * i / hp - 1, y - 9, 2, 18);
        marks.fillStyle(0xffd98a, 1);      // where the next phase starts
        if (phases >= 2) marks.fillRect(x0 + W * Math.ceil(hp * 2 / 3) / hp - 1.5, y - 10, 3, 20);
        if (phases >= 3) marks.fillRect(x0 + W * Math.ceil(hp / 3) / hp - 1.5, y - 10, 3, 20);
        const flash = g.img(x0, y, liquid(0xffffff)).setOrigin(0, 0.5).setAlpha(0);
        g.img(CX - 220, y - 1, 'hud_skull', 1.15);
        const t = text(g, CX, y, name, 17, 0xffe9c4, 0.5);
        bossBar = { g, bar, trail, flash, t, W, max: hp, hp, shown: 0, late: 0, wait: 0, hit: 0, fill: 0 };
        card({ caption: 'BOSS', name, color: 0xff4d5e, nameColor: 0xffd0c8, wait: 0.35, hold: 1.2 });
    }
    function bossHp(n) {
        if (!bossBar) return;
        bossBar.hp = Math.max(0, n); bossBar.wait = 0.45; bossBar.hit = 1;
        const x = bossBar.bar.x + bossBar.W * bossBar.hp / bossBar.max;
        Fx.emit({ x, y: 580, kind: 'shard', color: [0xff5a70, 0xffe0c0], n: 10, speed: [60, 200], angle: -Math.PI / 2, spread: 2.4, gravity: 500, life: 0.6, size: 0.6, screen: true });
    }
    function bossGone() { if (bossBar) bossBar.g.want = 1; }
    function updateBoss(dt) {
        const b = bossBar;
        if (!b) return;
        b.fill = Math.min(1, b.fill + dt / 0.9);
        const to = b.hp / b.max * easeOut(b.fill);
        b.shown = b.fill < 1 ? to : toward(b.shown, to, 22, dt);
        if (b.wait > 0) b.wait -= dt; else b.late = Math.max(b.shown, b.late - dt * 0.5);
        if (b.late < b.shown) b.late = b.shown;
        b.hit = Math.max(0, b.hit - dt * 3);
        b.bar.setDisplaySize(Math.max(0.5, b.W * b.shown), 18).setVisible(b.shown > 0.003);
        b.trail.setDisplaySize(Math.max(0.5, b.W * b.late), 18).setVisible(b.late > 0.003);
        b.flash.setDisplaySize(Math.max(0.5, b.W * b.shown), 18).setAlpha(b.hit * 0.8);
        b.g.c.x = calm() ? 0 : Math.sin(clock * 90) * 5 * b.hit;
    }

    // ---------- modes ----------

    function endless(best) {
        clearMid();
        setGoalTime('', 0);
        h.name = text(mid, CX, 12, 'ENDLESS RUN', 13, 0xbfd4ff, 0.5);
        h.dist = text(mid, CX, 37, '0 m', 29, 0xffffff, 0.5, true);
        mid.img(CX, 59, 'hud_track').setDisplaySize(170, 11);
        h.distBar = mid.img(CX - 79, 59, liquid(0x5fe0ff)).setOrigin(0, 0.5).setDisplaySize(1, 4);
        h.best = text(mid, CX + 94, 59, best > 0 ? `BEST ${best} m` : 'FIRST RUN', 13, 0xffd98a, 0);
        v.best = best; v.dist = 0; v.beaten = false;
    }
    function setDistance(m) {
        if (!h.dist || m === v.dist) return;
        v.dist = m;
        write(h.dist, m + ' m');
        if (v.best > 0) h.distBar.setDisplaySize(Math.max(1, 158 * clamp01(m / v.best)), 4);
        if (v.best > 0 && m > v.best && !v.beaten) {
            v.beaten = true;
            write(h.best, 'NEW BEST!'); paint(h.dist, 0xffe27a);
            banner('NEW BEST!', '#ffd34d');
        }
    }
    function clearMid() {
        mid.c.removeAll(true);
        h.name = h.badge = h.track = h.gems = h.ticks = null;
    }

    // The run clock takes the middle; the track moves down under it
    function speedrun(pbText) {
        if (h.name) { h.name.setVisible(false); h.badge.setVisible(false); }
        if (h.gems) h.gems.forEach(g => g.setVisible(false));
        h.gems = null;
        h.run = text(mid, CX, 24, '0:00.00', 38, 0xffffff, 0.5, true);
        h.pb = text(mid, CX, 73, 'PB ' + pbText, 14, 0x9fe6ff, 0.5);
        if (h.track) { h.track.items.forEach(o => { o.y += 17; }); h.track.y += 17; }
        mid.h = 84;
        hideTimer();
    }
    // Where another clock runs the show: the other two chips take its place
    function hideTimer() {
        setGoalTime('', 0);
        right.c.list.forEach(o => { if (o.x > 890) o.setVisible(false); else o.x += 104; });
        h.coin.x += 104; h.score.x += 104;
        right.x += 104; right.w -= 104;
    }
    function setRun(str, color) { if (h.run) { write(h.run, str); paint(h.run, color); } }

    // rows: [{ text, color }]
    function splits(rows) {
        if (!h.splits) {
            const g = group(8, 82, 220, 90, 'left', 0);
            h.splits = { g, head: null, rows: [] };
            h.splits.back = g.img(120, 130, plate(216, 80));
            h.splits.head = text(g, 24, 103, 'SPLITS', 13, 0x9fe6ff, 0);
            for (let i = 0; i < 3; i++) h.splits.rows.push(text(g, 24, 122 + i * 18, '', 15, 0xffffff, 0));
        }
        h.splits.rows.forEach((t, i) => { write(t, rows[i] ? rows[i].text : ''); if (rows[i]) paint(t, rows[i].color); });
    }

    function bonus(seconds) {
        hideTimer();
        v.bonusMax = seconds * 1000; v.bonusStep = -1;
        h.bonusGlow = glow(mid, CX, 50, 'hud_glow', 0xffd34d, 2.4);
        mid.img(CX, 50, 'hud_ring');
        h.bonusRing = mid.add(scene.add.graphics()).setPosition(CX, 50);
        h.bonusNum = text(mid, CX, 48, String(seconds), 38, 0xffe680, 0.5, true);
        mid.h = 96;
    }
    function setBonus(ms) {
        if (!h.bonusNum) return;
        const sec = Math.max(0, Math.ceil(ms / 1000));
        if (sec !== v.bonusSec) {
            v.bonusSec = sec; v.bonusPop = 1;
            writeNum(h.bonusNum, sec);
            paint(h.bonusNum, sec <= 5 ? 0xff7a5c : 0xffe680);
        }
        const step = Math.ceil(clamp01(ms / v.bonusMax) * 80);
        if (step === v.bonusStep) return;
        v.bonusStep = step;
        arcRing(h.bonusRing, 30, 5, step / 80, sec <= 5 ? 0xff5a46 : 0xffc93c);
    }
    function arcRing(g, r, w, k, color) {
        g.clear();
        if (k <= 0) return;
        const a = -Math.PI / 2, b = a + TAU * k;
        g.lineStyle(w, color, 1); g.beginPath(); g.arc(0, 0, r, a, b, false, k >= 1 ? 0.01 : 0); g.strokePath();
        g.lineStyle(w * 0.3, 0xffffff, 0.6); g.beginPath(); g.arc(0, 0, r + w * 0.22, a, b, false, k >= 1 ? 0.01 : 0); g.strokePath();
    }

    function daily(target, names) {
        if (h.daily) return;
        const t = text(mid, CX + 9, 60, names, 13, 0xffd98a, 0.5);
        const w = Math.ceil((t.width + 46) / 2) * 2;
        const back = mid.img(CX, 60, plate(w, 20));
        mid.c.moveBelow(back, t);
        mid.add(UI.icon(scene, 'sun', 17, UI.theme.color.gold)).setPosition(CX - w / 2 + 14, 60);
        h.daily = t;
        mid.h = 76;
        setGoalTime('GOAL', target);
    }

    // ---------- the frame ----------

    function setVisible(on) {
        shown = on;
        groups.forEach(g => { if (g !== comboBox) g.c.setVisible(on); });
        if (!on) {
            comboBox.c.setVisible(false); h.edge.setVisible(false);
            dropCard();
            hintList.forEach(m => m.c.destroy()); hintList = [];
        }
    }

    function update(s, dt) {
        if (!s || !shown) return;
        const modal = UI.isOpen();
        const playing = !isPaused && !modal && !gameOver && !levelComplete;
        const cam = s.cameras.main;
        clock += dt;
        if (!isPaused && !modal) intro += dt;
        const hx = player ? (player.x - cam.scrollX - CX) * cam.zoom + CX : -999;
        const hy = player ? (player.y - cam.scrollY - VIEW_H / 2) * cam.zoom + VIEW_H / 2 : -999;

        // Blocks slide in one after the other, and out of the way of results
        const over = levelComplete || gameOver;
        for (let i = 0; i < groups.length; i++) {
            const g = groups[i];
            if (g === comboBox) continue;
            const want = over && g !== buttons ? 1 : g.want;
            const ready = intro > 0.12 + g.delay;
            if (g.intro === undefined && ready) { g.intro = 0; }
            if (g.intro !== undefined && g.intro < 1) g.intro = Math.min(1, g.intro + dt / 0.5);
            const start = still() ? (ready ? 1 : 0) : backOut(g.intro || 0);
            g.away = still() ? want : toward(g.away, want, want ? 6 : 10, dt);
            const off = (1 - start) + g.away;
            const reach = g.side === 'left' ? g.x + g.w : (g.side === 'bottom' ? VIEW_H - g.y : g.y + g.h) + 20;
            if (g.side === 'left') g.c.x = -off * reach; else g.c.y = off * reach * (g.side === 'bottom' ? 1 : -1);
            const under = playing && hx > g.x - 14 && hx < g.x + g.w + 14 && hy > g.y - 20 && hy < g.y + g.h + 20;
            g.dim = toward(g.dim, under ? 0.32 : 1, 10, dt);
            g.c.setAlpha(g.dim * clamp01(1.4 - off * 1.4));
            g.c.setVisible(off < 0.98);
        }

        updateHearts(dt, playing);
        updateNumbers(dt);
        updateGauges(dt);
        updateCombo(dt, playing, hx, hy);
        updateTrack(dt);
        updateHints(dt, playing, hx, hy);
        updateBoss(dt);

        if (!isPaused) for (let i = 0; i < pops.length; i++) {
            const p = pops[i];
            if (p.k >= 1) continue;
            p.k = Math.min(1, p.k + dt / p.life);
            if (p.k >= 1) p.t.setVisible(false); else placePopup(p, cam);
        }
        // A screen opening over the card sends it off; before it has shown, it waits
        const covered = isPaused || modal;
        if (title && (!covered || title.t > 0)) {
            if (covered) title.t = Math.max(title.t, TITLE_IN + title.hold) + dt;
            else if (title.wait > 0) title.wait -= dt; else title.t += dt;
            if (title.t > TITLE_IN + title.hold + TITLE_OUT || over) dropCard(); else placeCard();
        }
        if (call) {
            call.k += dt / 1.3;
            const k = call.k;
            call.t.setAlpha(k < 0.65 ? clamp01(k * 14) : 1 - (k - 0.65) / 0.35).setScale(still() ? 1 : (k < 0.16 ? 1.7 - 0.7 * easeOut(k / 0.16) : 1 + (k - 0.16) * 0.05));
            if (k >= 1) { call.t.destroy(); call = null; }
        }
    }

    function updateHearts(dt, playing) {
        const last = v.lives === 1 && playing;
        v.beat = (v.beat + dt * 1.15) % 1;
        // Two quick thumps, then a rest
        const b = v.beat, thump = Math.max(0, Math.sin(b * TAU * 2.4)) * (b < 0.42 ? 1 : 0) * (b < 0.21 ? 1 : 0.65);
        for (let i = 0; i < h.hearts.length; i++) {
            const o = h.hearts[i];
            if (o.hurt < 1) {               // flash and shake, then it breaks
                const was = o.hurt;
                o.hurt = Math.min(1, o.hurt + dt / 0.26);
                o.white.setAlpha(1 - o.hurt * 0.6);
                const j = calm() ? 0 : Math.sin(o.hurt * 60) * 3.4 * (1 - o.hurt * 0.4);
                o.img.setPosition(o.x + j, left.hy).setScale(1.2); o.white.setPosition(o.x + j, left.hy).setScale(1.2);
                if (was < 1 && o.hurt >= 1) { o.white.setAlpha(0).setScale(1); o.img.setPosition(o.x, left.hy); breakHeart(o); }
                continue;
            }
            if (o.pop < 1) o.pop = Math.min(1, o.pop + dt / 0.45);
            const s = (still() ? 1 : backOut(o.pop)) * (last && i === 0 && !still() ? 1 + thump * 0.2 : 1);
            o.img.setScale(s);
        }
        if (h.halves.t < 0.7) {
            h.halves.t += dt;
            for (let i = 0; i < 2; i++) {
                const p = h.halves[i];
                p.vy += 620 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rotation += (i ? 3.4 : -3.4) * dt;
                p.setAlpha(clamp01(2.2 - h.halves.t * 3.2));
                if (h.halves.t >= 0.7) p.setVisible(false);
            }
        }
        // Only where there were more to lose: one-life modes are not a crisis
        const a = last && v.maxLives > 1 ? (calm() ? 0.3 : 0.26 + thump * 0.26) : 0;
        v.edge = toward(v.edge || 0, a, 9, dt);
        h.edge.setVisible(v.edge > 0.01).setAlpha(v.edge);
    }

    function roll(from, to, dt) {
        if (from === to) return to;
        const step = Math.max(1, Math.abs(to - from) * (1 - Math.exp(-9 * dt)));
        return Math.abs(to - from) <= step ? to : from + Math.sign(to - from) * step;
    }
    function bump(c, k) {
        const s = calm() ? 1 : 1 + k * 0.22;
        c.icon.setScale(s * (1 + k * 0.1)); c.text.setScale(s);
    }
    function updateNumbers(dt) {
        if (v.coinsWait > 0) v.coinsWait -= dt;
        else if (v.coinsTo !== v.coinsReal) landCoins(v.coinsReal);
        v.coins = roll(v.coins, v.coinsTo, dt);
        v.score = roll(v.score, v.scoreTo, dt);
        writeNum(h.coin.text, Math.floor(v.coins));
        writeNum(h.score.text, Math.floor(v.score));
        v.coinBump = Math.max(0, v.coinBump - dt * 5);
        v.scoreBump = Math.max(0, v.scoreBump - dt * 5);
        v.timerBump = Math.max(0, (v.timerBump || 0) - dt * 3);
        bump(h.coin, v.coinBump); bump(h.score, v.scoreBump); bump(h.timer, v.timerBump);
        h.coinGlow.setAlpha(v.coinBump * 0.8);
        if (h.bonusNum) {
            v.bonusPop = Math.max(0, (v.bonusPop || 0) - dt * 4);
            h.bonusNum.setScale(calm() ? 1 : 1 + v.bonusPop * 0.25);
            h.bonusGlow.setAlpha(0.12 + v.bonusPop * 0.3);
        }
    }

    function updateGauges(dt) {
        const full = v.dash >= 1;
        v.dashFlash = Math.max(0, v.dashFlash - dt * 3);
        const wave = calm() ? 0.5 : 0.5 + Math.sin(clock * 3.4) * 0.5;
        h.orbGlow.setAlpha(full ? 0.24 + wave * 0.16 + v.dashFlash * 0.6 : 0.02);
        h.bolt.setScale(0.9 * (full ? 1 + (calm() ? 0 : v.dashFlash * 0.4) : 0.92));
        const tier = v.flowTier;
        v.flowPop = Math.max(0, v.flowPop - dt * 2.6);
        h.flowGlow.setAlpha(tier === 2 ? 0.26 + wave * 0.2 : (tier === 1 ? 0.12 : 0) + v.flowPop * 0.4);
        const flick = tier && !calm() ? Math.sin(clock * 17) * 0.05 + Math.sin(clock * 29) * 0.03 : 0;
        h.flame.setScale((0.8 + tier * 0.12 + v.flowPop * 0.4) * (1 - flick * 0.5), (0.8 + tier * 0.12 + v.flowPop * 0.4) * (1 + flick));
        h.flowText.setScale(calm() ? 1 : 1 + v.flowPop * 0.35);
    }

    function updateCombo(dt, playing, hx, hy) {
        const on = v.combo >= 2 && playing;
        v.comboShow = still() ? (on ? 1 : 0) : (on ? Math.min(1, v.comboShow + dt / 0.18) : Math.max(0, v.comboShow - dt / 0.28));
        const c = comboBox.c;
        c.setVisible(v.comboShow > 0.01);
        if (v.comboShow <= 0.01) return;
        v.comboPop = Math.max(0, v.comboPop - dt * 4.5);
        const under = Math.abs(hx - 1006) < 66 && Math.abs(hy - 126) < 66;
        comboBox.dim = toward(comboBox.dim, under ? 0.35 : 1, 10, dt);
        const tier = v.comboTier || 0, pop = calm() ? 0 : v.comboPop;
        c.setAlpha(v.comboShow * comboBox.dim).setScale(on ? 0.5 + 0.5 * backOut(v.comboShow) : 1 + (1 - v.comboShow) * 0.3);
        h.comboNum.setScale(1 + pop * pop * 0.75).setRotation(pop * -0.14);
        h.comboMult.setScale(1 + pop * 0.3);
        h.comboGlow.setAlpha((0.1 + tier * 0.09) + v.comboPop * 0.3);
        const step = on ? Math.ceil(clamp01(v.comboLeft / v.comboSpan) * 60) : 0;
        if (step !== v.comboStep) { v.comboStep = step; arcRing(h.comboRing, 30, 5, step / 60, TIER_COLORS[tier]); }
        if (on && tier >= 3 && !calm() && Math.random() < 0.3) {
            Fx.emit({ x: 1006, y: 146, area: 26, kind: 'dot', color: [TIER_COLORS[tier], 0xffc04a], speed: [40, 90], angle: -Math.PI / 2, spread: 0.6, life: 0.5, size: 0.5, glow: true, screen: true, depth: DEPTH - 1 });
        }
    }

    function updateTrack(dt) {
        const T = h.track;
        if (!T || !player) return;
        v.progress = toward(v.progress, T.at(player.x), 12, dt);
        const x = T.x0 + v.progress * TRACK_W;
        T.fill.setDisplaySize(4 + v.progress * TRACK_W, 6);
        const hop = calm() || !player.body || Math.abs(player.body.velocity.x) < 40 ? 0 : Math.abs(Math.sin(clock * 11)) * 2;
        T.face.setPosition(x, T.y - 2 - hop); T.eyes.setPosition(x, T.y - 2 - hop);
        const flip = lastFacingDir < 0;
        if (T.eyes.flipX !== flip) { T.eyes.setFlipX(flip); T.face.setFlipX(flip); }
        const tint = playerRect ? playerRect.tintTopLeft : 0xffffff;
        if (tint !== v.faceTint) { v.faceTint = tint; T.face.setTint(tint); }
        if (h.run && ghostSprite && ghostEnabled) T.ghost.setVisible(ghostSprite.alpha > 0).setX(T.x0 + T.at(ghostSprite.x) * TRACK_W);
        for (let i = 0; i < h.ticks.length; i++) popIn(h.ticks[i], 0.8, dt);
        if (h.gems) for (let i = 0; i < h.gems.length; i++) popIn(h.gems[i], 0.66, dt);
    }
    function popIn(o, size, dt) {
        if (o.pop >= 1) return;
        o.pop = Math.min(1, o.pop + dt / 0.5);
        o.setScale(size * (still() ? 1 : 1 + Math.sin(o.pop * Math.PI) * 0.9));
    }

    return {
        create, level, update, setVisible, setPaused, setTitle, setLives, setCoins, setScore, setTimer, setGoalTime,
        setCombo, setDash, setFlow, setSwitch, gem, checkpoint, popup, card, banner, hints, boss, bossHp, bossGone,
        endless, setDistance, speedrun, setRun, splits, bonus, setBonus, daily
    };
})();
