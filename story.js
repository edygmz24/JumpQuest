// ========================
// JumpQuest Story Card System
// Illustrated cards shown before some levels: the hero on a ledge, the land
// ahead, and the tower behind it all. Three painted layers slide past each
// other like a slow camera move.
// ========================

const STORY_CARDS = [
    { level: 0, text: "You are a Jumper — a small but determined being at the base of the Infinite Tower.\nEach floor holds new challenges. The tower shifts and changes, but you must climb." },
    { level: 4, text: "The meadows gave way to a canyon of gleaming coins.\nThe tower tempts you with riches, but greed slows the climb." },
    { level: 8, text: "Deeper now. Crystal caves shimmer with an eerie light.\nSomething watches from the shadows..." },
    { level: 12, text: "A fortress blocks your path — built by those who climbed before.\nTheir traps remain active. Their treasure, unclaimed." },
    { level: 15, text: "The Final Trial of the lower tower. Beyond this, the true challenge begins.\nSteel yourself." },
    { level: 16, text: "Above the clouds! The air is thin but the view... incredible.\nThe tower's upper floors feel alive." },
    { level: 20, text: "Gears grind. Pistons pump. The Machine runs endlessly.\nWho built this? And why?" },
    { level: 17, text: "Nature reclaims what the tower forgot. Vines and emerald moss cover ancient platforms.\nSecrets hide in the overgrowth." },
    { level: 21, text: "A long corridor. Speed is your ally here.\nThe tower is testing how fast you've become." },
    { level: 23, text: "The summit. A Guardian waits — the tower's final protector.\nThis is what you've been training for." }
];

let storyShown = JSON.parse(localStorage.getItem('jqStoryShown')) || {};

function shouldShowStory(levelIndex) {
    return !storyShown['level' + levelIndex];
}

// sky: top to horizon; land: far and near silhouettes; light: rim and haze
const STORY_SCENES = {
    meadow: { sky: ['#2f6fc4', '#7fc0ea', '#ffe2a8'], land: [0x6fa870, 0x2f5f3a], light: 0xffe9b0, near: 0x12301f, orb: [430, 170, 46] },
    canyon: { sky: ['#3a5fa8', '#f0a86a', '#ffdf9e'], land: [0xc8704a, 0x7a3428], light: 0xffd08a, near: 0x2c100e, orb: [470, 220, 54] },
    cave: { sky: ['#060a22', '#10285c', '#2b8fc0'], land: [0x27447c, 0x131f48], light: 0x6fe8ff, near: 0x050a1e },
    fortress: { sky: ['#2a1238', '#a8323c', '#ffa04e'], land: [0x7a2c3c, 0x3a1020], light: 0xff9a4a, near: 0x14060e, orb: [420, 292, 62] },
    trial: { sky: ['#0a0a2c', '#33235e', '#8a4a7c'], land: [0x3d2a58, 0x1b1030], light: 0xb9a0ff, near: 0x080414, orb: [400, 120, 34], stars: true },
    sky: { sky: ['#2f7ee0', '#9fd4ff', '#ffffff'], land: [0xd8e8ff, 0xa8c8f0], light: 0xffffff, near: 0x2a5a4c, orb: [400, 130, 50] },
    jungle: { sky: ['#0c4438', '#4fa070', '#f0f2a0'], land: [0x3f8a5c, 0x12402e], light: 0xf0ffa0, near: 0x051a12, orb: [500, 190, 44] },
    machine: { sky: ['#0c1024', '#3a3450', '#d08a48'], land: [0x5a4a58, 0x241c30], light: 0xffb45e, near: 0x0a0812 },
    summit: { sky: ['#04031a', '#2a1660', '#8a4ad0'], land: [0x4a2f8a, 0x1a1040], light: 0xc49aff, near: 0x070316, stars: true }
};
const STORY_KINDS = { 0: 'meadow', 4: 'canyon', 8: 'cave', 12: 'fortress', 15: 'trial', 16: 'sky', 17: 'jungle', 20: 'machine', 21: 'machine', 23: 'summit' };
const STORY_W = VIEW_W + 120;       // room for the layers to slide

// Paints the sky, the middle distance and the ledge; returns the three keys
function storyLayers(scene, kind) {
    const P = STORY_SCENES[kind], W = STORY_W, H = VIEW_H, TX = 790;
    const rgb = P.light, grad = (ctx, y0, y1, cols) => mapGrad(ctx, 0, y0, 0, y1, cols);
    const sky = hdTexture(scene, 'story_sky_' + kind, W, H, ctx => {
        const r = hdRandom(kind.length * 31 + 5);
        ctx.fillStyle = grad(ctx, 0, 400, P.sky); ctx.fillRect(0, 0, W, H);
        if (P.stars) for (let i = 0; i < 160; i++) { ctx.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.7})`; ctx.beginPath(); ctx.arc(r() * W, r() * 330, 0.5 + r() * 1.1, 0, 7); ctx.fill(); }
        if (P.orb) {
            const [x, y, R] = P.orb;
            hdSoftDot(ctx, x, y, R * 6, rgb, 0.5); hdSoftDot(ctx, x, y, R * 2.2, 0xffffff, 0.6);
            ctx.fillStyle = hdHex(hdMix(rgb, 0xffffff, 0.75)); ctx.beginPath(); ctx.arc(x, y, R * 0.72, 0, 7); ctx.fill();
        }
        // the infinite tower: up out of the frame, windows alight
        hdSoftDot(ctx, TX, 200, 330, rgb, 0.34);
        const haze = parseInt(P.sky[1].slice(1), 16), body = hdMix(P.land[1], haze, 0.35);
        for (let k = 0; k < 9; k++) {
            const y = 420 - k * 56, w = 74 - k * 4.6;
            ctx.fillStyle = mapGrad(ctx, TX - w, 0, TX + w, 0, [hdMix(body, rgb, 0.5), body, hdMix(body, 0x04040f, 0.35)]);
            ctx.fillRect(TX - w, y - 56, w * 2, 57);
            ctx.fillStyle = hdHex(hdMix(body, rgb, 0.28)); ctx.fillRect(TX - w - 7, y - 58, w * 2 + 14, 7);
            ctx.fillStyle = 'rgba(0,0,16,0.25)'; ctx.fillRect(TX - w, y - 51, w * 2, 4);
            for (let q = -2; q <= 2; q++) { if (r() < 0.35) continue; const x = TX + q * w * 0.36; hdSoftDot(ctx, x, y - 26, 12, 0xffd27a, 0.45); ctx.fillStyle = '#fff0bc'; ctx.beginPath(); ctx.arc(x, y - 30, 2.6, Math.PI, 0); ctx.lineTo(x + 2.6, y - 21); ctx.lineTo(x - 2.6, y - 21); ctx.fill(); }
        }
        if (kind === 'summit') [-1, 1].forEach(sx => {      // the Guardian is watching
            const x = TX + sx * 34, y = 150;
            hdSoftDot(ctx, x, y, 62, 0xff4a6a, 0.7); ctx.fillStyle = '#ffe3b0'; ctx.beginPath(); ctx.moveTo(x - sx * 20, y + 7); ctx.quadraticCurveTo(x, y - 9, x + sx * 22, y - 11); ctx.quadraticCurveTo(x + sx * 8, y + 13, x - sx * 20, y + 7); ctx.fill();
        });
        // bands of cloud wrap its foot
        if (kind !== 'cave') for (let i = 0; i < 46; i++) hdSoftDot(ctx, r() * W, 250 + r() * 130, 34 + r() * 66, hdMix(haze, 0xffffff, 0.45), 0.13);
    }, 1.5);
    const mid = hdTexture(scene, 'story_mid_' + kind, W, H, ctx => {
        const r = hdRandom(kind.length * 7 + 2), far = P.land[0], deep = P.land[1];
        const ridge = (seed, base, amp, c, sharp) => {
            const n = hdRidge(seed, W, sharp);
            ctx.fillStyle = grad(ctx, base - amp, base + 150, [hdMix(c, rgb, 0.3), c, hdMix(c, 0x04040f, 0.35)]);
            ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W; x += 3) ctx.lineTo(x, base + n(x) * amp); ctx.lineTo(W, H); ctx.fill();
            return x => base + n(x) * amp;
        };
        const lit = hdMix(deep, rgb, 0.35);
        if (kind === 'sky') {
            [0, 1, 2].forEach(k => { for (let i = 0; i < 60; i++) { const x = r() * W, R = 26 + r() * 46; const g = ctx.createRadialGradient(x + R * 0.2, 372 + k * 34 - R * 0.4, 0, x, 372 + k * 34, R); g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, k ? '#e2eeff' : '#cfe2ff'); g.addColorStop(1, 'rgba(190,214,250,0)'); ctx.fillStyle = g; ctx.fillRect(x - R, 372 + k * 34 - R, R * 2, R * 2); } ctx.fillStyle = k ? '#e2eeff' : '#cfe2ff'; ctx.fillRect(0, 382 + k * 34, W, H); });
            [[560, 250, 1.3], [980, 200, 1], [660, 150, 0.7], [1080, 320, 1.5]].forEach(([x, y, k]) => { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.drawImage(scene.textures.get('map_islet').getSourceImage(), -48, -42, 96, 84); ctx.restore(); });
        } else if (kind === 'cave') {
            ctx.fillStyle = grad(ctx, 0, 170, [hdMix(deep, 0, 0.55), deep]); ctx.beginPath(); ctx.moveTo(0, 0);
            for (let x = 0; x <= W; x += 26) { ctx.lineTo(x, 46 + r() * 22); ctx.lineTo(x + 13, 70 + r() * (Math.abs(x - TX) < 140 ? 20 : 100)); } ctx.lineTo(W, 0); ctx.fill();
            const g = ridge(4, 372, 26, far, true);
            for (let i = 0; i < 20; i++) { const x = 330 + i * 44; hdCrystalCluster(ctx, x, g(x) + 8, 14 + r() * 32, [0x5fe0ff, 0xb48cff, 0x7ff0d8][i % 3], 1, r); }
            ridge(9, 420, 18, deep, true);
        } else if (kind === 'machine') {
            [[520, 330, 92], [660, 392, 60], [950, 300, 108], [1100, 390, 76], [410, 400, 54]].forEach(([x, y, R]) => { const k = hdGearTexture(scene, 'story_gear_' + R, R, 0x9a6a3c); const c = scene.textures.get(k).getSourceImage(), z = R * 2 + 12; ctx.globalAlpha = 0.9; ctx.drawImage(c, x - z / 2, y - z / 2, z, z); ctx.globalAlpha = 1; });
            ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = grad(ctx, 180, 460, [hdRgba(rgb, 0.1), hdRgba(deep, 0.75)]); ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
            [[480, 150], [880, 190], [1040, 120]].forEach(([x, h]) => { ctx.fillStyle = mapGrad(ctx, x - 14, 0, x + 14, 0, [0x3a2c3c, 0x8a6048, 0x241a2a]); ctx.fillRect(x - 13, 420 - h, 26, h); ctx.fillRect(x - 17, 416 - h, 34, 8); });
            ridge(12, 414, 10, deep, false);
        } else {
            const g = ridge(kind.length, 346, 30, far, kind === 'fortress' || kind === 'trial' || kind === 'summit');
            if (kind === 'meadow') { for (let i = 0; i < 26; i++) { const x = 300 + i * 34 + r() * 16; hdTree(ctx, x, g(x) + 5, 16 + r() * 16, hdMix(far, rgb, 0.45), far, 0x5a4030, r); } }
            if (kind === 'canyon') { [[470, 78, 110], [610, 116, 150], [950, 96, 170], [1090, 80, 100]].forEach(m => mapMesa(ctx, m[0], 390, m[1], m[2], r)); }
            if (kind === 'fortress' || kind === 'trial') {
                const S = hdMix(deep, rgb, 0.22), R = hdMix(0x8a2030, deep, 0.4);
                [[560, 100, 30], [640, 140, 40], [720, 90, 30], [930, 120, 36], [1010, 84, 28]].forEach(([x, h, w]) => mapTurret(ctx, x, 392, w, h, S, R, 0xffc060)); mapWall(ctx, 640, 400, 210, 56, S); mapWall(ctx, 970, 400, 130, 46, S);
            }
            if (kind === 'jungle') {
                for (let i = 0; i < 9; i++) { const x = 330 + i * 98 + r() * 40, w = 13 + r() * 16; ctx.fillStyle = mapGrad(ctx, x - w, 0, x + w, 0, [lit, deep]); ctx.fillRect(x - w / 2, 0, w, 430); hdCanopy(ctx, x, 24, 62 + r() * 26, hdMix(far, rgb, 0.3), deep, r); }
                for (let i = 0; i < 26; i++) { const x = 280 + i * 36; for (let k = 0; k < 5; k++) hdFrond(ctx, x, 392, 34 + r() * 20, -2.8 + k * 0.6, k % 2 ? far : lit, r); }
            }
            ridge(kind.length + 6, kind === 'fortress' || kind === 'trial' ? 384 : 412, 14, deep, false);
        }
        // haze pools where the land meets the text
        ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = grad(ctx, 300, 430, [hdRgba(rgb, 0), hdRgba(rgb, 0.2)]); ctx.fillRect(0, 0, W, H);
    });
    const near = hdTexture(scene, 'story_near_' + kind, W, H, ctx => {
        const r = hdRandom(66), c = P.near;
        const edge = [[0, 330], [60, 326], [130, 334], [210, 330], [268, 332], [306, 340], [330, 356], [336, 380], [370, 404], [430, 424], [560, 446], [W, 470]];
        const path = () => { ctx.beginPath(); ctx.moveTo(0, H); edge.forEach(p => ctx.lineTo(p[0], p[1])); ctx.lineTo(W, H); ctx.closePath(); };
        path(); ctx.fillStyle = grad(ctx, 320, 520, [hdMix(c, rgb, 0.16), c, hdMix(c, 0, 0.5)]); ctx.fill();
        // rim light on the lip, and what grows there
        ctx.strokeStyle = hdRgba(rgb, 0.75); ctx.lineWidth = 2.4; ctx.beginPath(); edge.slice(0, 9).forEach(p => ctx.lineTo(p[0], p[1] + 1)); ctx.stroke();
        ctx.lineCap = 'round';
        for (let i = 0; i < 150; i++) { const x = r() * 326, y = 331 + (x > 268 ? (x - 268) * 0.3 : 0); ctx.strokeStyle = i % 4 ? hdHex(hdMix(c, rgb, 0.12)) : hdRgba(rgb, 0.6); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.quadraticCurveTo(x + 1, y - 4, x + 3 + r() * 6, y - 5 - r() * 9); ctx.stroke(); }
        if (kind === 'canyon') hdCactus(ctx, 92, 332, 92, hdMix(c, rgb, 0.3), c);
        else if (kind === 'cave') hdCrystalCluster(ctx, 92, 338, 54, 0x5fe0ff, 1, r);
        else if (kind === 'meadow' || kind === 'jungle' || kind === 'sky') hdTree(ctx, 84, 336, 96, hdMix(c, rgb, 0.3), c, hdMix(c, 0, 0.3), r);
        else if (kind === 'machine') { ctx.fillStyle = hdHex(hdMix(c, rgb, 0.14)); ctx.fillRect(70, 190, 16, 146); ctx.fillRect(62, 184, 32, 10); hdSoftDot(ctx, 78, 172, 40, 0xffc060, 0.8); ctx.fillStyle = '#fff0c0'; ctx.beginPath(); ctx.arc(78, 172, 8, 0, 7); ctx.fill(); }
        else hdDeadTree(ctx, 88, 336, 150, hdMix(c, rgb, 0.1), r);
    });
    return [sky, mid, near];
}

function showStoryCard(scene, levelIndex, callback) {
    var card = null;
    for (var i = 0; i < STORY_CARDS.length; i++) {
        if (STORY_CARDS[i].level === levelIndex) {
            card = STORY_CARDS[i];
            break;
        }
    }
    if (!card) {
        if (callback) callback();
        return;
    }

    // Mark as shown
    storyShown['level' + levelIndex] = true;
    localStorage.setItem('jqStoryShown', JSON.stringify(storyShown));

    // Continue (button, Space / Enter on it, or Esc) closes the card, then
    // runs the callback exactly once. It only works once the button is shown.
    var continueShown = false;
    var finished = false;
    var finish = function() {
        if (!continueShown || finished) return;
        finished = true;
        s.close(function() {
            if (callback) callback();
        });
    };

    var s = UI.screen(scene, {
        id: 'story-card',
        depth: 3000,
        backdrop: false,
        enter: 'fade',
        onBack: finish
    });
    s.opaque = true;

    var cx = VIEW_W / 2;
    var levelName = 'LEVEL ' + (typeof window.levelLabel === 'function' ? window.levelLabel(levelIndex) : levelIndex + 1);
    var kind = STORY_KINDS[levelIndex] || 'meadow';
    var still = UI.quiet();

    // ---- The picture ----
    mapTextures(scene);
    var keys = storyLayers(scene, kind);
    var layers = keys.map(function(key) {
        return s.add(scene.add.image(0, 0, key).setOrigin(0, 0), 0, { backdrop: true });
    });
    var light = STORY_SCENES[kind].light;
    var halo = s.add(scene.add.image(262, 300, 'ui_glow').setBlendMode(Phaser.BlendModes.ADD).setTint(light).setScale(1.5).setAlpha(0.35), 0, { backdrop: true });
    var hero = s.add(menuHero(scene).setPosition(262, 333), 0, { backdrop: true });
    var motes = [];
    for (var m = 0; m < (still ? 0 : 22); m++) {
        motes.push(s.add(scene.add.image(-20, 0, 'ui_glow').setBlendMode(Phaser.BlendModes.ADD).setTint(light).setScale(0.05 + (m % 4) * 0.025), 0, { noAnim: true }));
    }
    // Text sits on a dark lower third, between film bars
    s.add(scene.add.image(0, 0, hdTexture(scene, 'story_shade', VIEW_W, VIEW_H, function(ctx) {
        ctx.fillStyle = mapGrad(ctx, 0, 300, 0, 440, ['rgba(4,7,22,0)', 'rgba(4,7,22,0.86)']); ctx.fillRect(0, 300, VIEW_W, 300);
        var v = ctx.createRadialGradient(cx, 230, 260, cx, 260, 680);
        v.addColorStop(0, 'rgba(4,7,22,0)'); v.addColorStop(1, 'rgba(4,7,22,0.7)');
        ctx.fillStyle = v; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }, 2)).setOrigin(0, 0), 1, { backdrop: true });
    var bar = s.add(scene.add.rectangle(0, 0, VIEW_W, 38, 0x000000).setOrigin(0, 0), 1, { backdrop: true });

    // ---- The words: one sentence block after the other ----
    var head = s.label(cx, 386, levelName, { style: 'caps', size: UI.theme.size.header, color: 'gold', outline: true });
    var rules = [-1, 1].map(function(side) {
        return s.add(scene.add.rectangle(cx + side * (head.width / 2 + 70), 386, 100, 1.5, UI.theme.color.gold, 0.7));
    });
    var y = 408;
    var lines = card.text.split('\n').map(function(text) {
        var t = s.label(cx, 0, text, { style: 'body', size: 19, wrap: 860, align: 'center' });
        t.setShadow(0, 2, '#000000', 4, true, true);
        t.setLineSpacing(5);
        t.y = Math.round(y + t.height / 2);
        y += t.height + 5;
        if (!still) t._ui.noAnim = true;
        return t;
    });
    var buttonY = 530;

    s.onUpdate(function(ms) {
        var t = still ? 0 : ms / 1000, pan = 1 - Math.exp(-t * 0.16);
        layers[0].x = -26 - pan * 18; layers[1].x = -20 - pan * 44; layers[2].x = -pan * 84;
        hero.x = 262 + layers[2].x; halo.x = hero.x;
        hero.setScale(1.35, 1.35 * (1 + Math.sin(t * 3) * 0.02));
        for (var i = 0; i < motes.length; i++) {
            var p = (i * 0.618 + t * (0.022 + (i % 5) * 0.006)) % 1;
            motes[i].setPosition((i * 173 + t * 12) % VIEW_W, 420 - p * 390).setAlpha(Math.min(1, t) * Math.sin(p * Math.PI) * 0.7);
        }
        if (!still && s.state !== 'closing') lines.forEach(function(l, k) { l.setAlpha(Math.max(0, Math.min(1, (t - 0.3 - k * 0.45) / 0.5))); });
    });

    s.hintBar([['ENTER', 'Continue']]);
    s.open();

    // The Continue button appears after the text, as before (on the tween
    // clock, like the old fade-in)
    scene.tweens.addCounter({
        from: 0, to: 1, duration: 1200,
        onComplete: function() {
            if (s.state === 'closed' || s.state === 'closing') return;
            s.button(cx, buttonY, 'Continue', {
                role: 'go', size: 'md', icon: 'play', default: true, onClick: finish
            });
            continueShown = true;
        }
    });
    // Each card is seen once: hand its large pictures back
    layers[0].once('destroy', function() {
        keys.forEach(function(key) { if (scene.textures.exists(key)) scene.textures.remove(key); });
    });
}

function resetStoryProgress() {
    storyShown = {};
    localStorage.removeItem('jqStoryShown');
}
