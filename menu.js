// ========================
// JumpQuest Menu & Progression System
// Works as an overlay within the existing game scene
// ========================

// Progression data
let completedLevels = JSON.parse(localStorage.getItem('jqCompleted')) || {};
let starData = JSON.parse(localStorage.getItem('jqStars')) || {};
let showingMenu = true;
let showingLevelSelect = false;
let menuObjects = [];

// Target times for star 3 (in ms) per level, from each level's data
const TARGET_TIMES = {};
CAMPAIGN_LEVELS.forEach((lvl, i) => { TARGET_TIMES[i] = lvl.targetTime || 60000; });

function saveCompletion(levelIndex, coinCount, totalCoins, timeMs) {
    const key = 'level' + levelIndex;
    completedLevels[key] = true;
    localStorage.setItem('jqCompleted', JSON.stringify(completedLevels));

    // Calculate stars
    const stars = { completion: true, coins: false, time: false };
    if (totalCoins > 0 && coinCount / totalCoins >= 0.8) stars.coins = true;
    const target = (levels[levelIndex] && levels[levelIndex].targetTime) || 60000;
    if (timeMs <= target) stars.time = true;

    // Only upgrade stars, never downgrade
    const existing = starData[key] || { completion: false, coins: false, time: false };
    starData[key] = {
        completion: existing.completion || stars.completion,
        coins: existing.coins || stars.coins,
        time: existing.time || stars.time
    };
    localStorage.setItem('jqStars', JSON.stringify(starData));

    return starData[key];
}

function getStarCount(levelIndex) {
    const key = 'level' + levelIndex;
    const s = starData[key];
    if (!s) return 0;
    return (s.completion ? 1 : 0) + (s.coins ? 1 : 0) + (s.time ? 1 : 0);
}

function getTotalStars() {
    let total = 0;
    for (let i = 0; i < CAMPAIGN_LEVELS.length; i++) total += getStarCount(i);
    return total;
}

// isLevelUnlocked lives in campaign.js: secret exits can open levels too.

// ========================
// The logo
// ========================
// Drawn from strokes, not a font, so it looks the same everywhere. Each
// letter is its own sprite: they drop in one by one, bob, catch a passing
// shine, and dip when the hero lands on them.

// Centre lines of the letters in a box one unit high; w = width
const LOGO_GLYPHS = {
    J: { w: 0.54, d: c => { c.moveTo(0.2, 0); c.lineTo(0.54, 0); c.lineTo(0.54, 0.66); c.quadraticCurveTo(0.54, 1, 0.26, 1); c.quadraticCurveTo(0, 1, 0, 0.74); } },
    U: { w: 0.62, d: c => { c.moveTo(0, 0); c.lineTo(0, 0.64); c.quadraticCurveTo(0, 1, 0.31, 1); c.quadraticCurveTo(0.62, 1, 0.62, 0.64); c.lineTo(0.62, 0); } },
    M: { w: 0.84, d: c => { c.moveTo(0, 1); c.lineTo(0, 0); c.lineTo(0.42, 0.58); c.lineTo(0.84, 0); c.lineTo(0.84, 1); } },
    P: { w: 0.6, d: c => { c.moveTo(0, 1); c.lineTo(0, 0); c.lineTo(0.28, 0); c.quadraticCurveTo(0.6, 0, 0.6, 0.31); c.quadraticCurveTo(0.6, 0.62, 0.28, 0.62); c.lineTo(0, 0.62); } },
    Q: { w: 0.76, d: c => { c.ellipse(0.38, 0.5, 0.38, 0.5, 0, 0, Math.PI * 2); c.moveTo(0.5, 0.74); c.lineTo(0.8, 1.06); } },
    E: { w: 0.5, d: c => { c.moveTo(0.5, 0); c.lineTo(0, 0); c.lineTo(0, 1); c.lineTo(0.5, 1); c.moveTo(0, 0.5); c.lineTo(0.4, 0.5); } },
    S: { w: 0.56, d: c => { c.moveTo(0.55, 0.14); c.quadraticCurveTo(0.48, 0, 0.27, 0); c.quadraticCurveTo(0, 0, 0, 0.24); c.quadraticCurveTo(0, 0.46, 0.28, 0.5); c.quadraticCurveTo(0.56, 0.54, 0.56, 0.77); c.quadraticCurveTo(0.56, 1, 0.27, 1); c.quadraticCurveTo(0.05, 1, 0, 0.84); } },
    T: { w: 0.64, d: c => { c.moveTo(0, 0); c.lineTo(0.64, 0); c.moveTo(0.32, 0); c.lineTo(0.32, 1); } }
};
const LOGO_INKS = [
    { face: ['#fffbd9', '#ffe066', '#ffb627', '#f57f17'], side: ['#c8620c', '#6e2b04'] },
    { face: ['#ffffff', '#aef0ff', '#46b8ff', '#2272e8'], side: ['#1c4fb8', '#0d2766'] }
];
const LOGO_H = 68, LOGO_LW = 22, LOGO_DEEP = 11;

function logoLetter(scene, ch, ink) {
    const gl = LOGO_GLYPHS[ch], look = LOGO_INKS[ink], H = LOGO_H, W = gl.w * H, LW = LOGO_LW;
    const trace = (ctx, width, style, dx, dy) => {
        ctx.save();
        ctx.translate(dx - W / 2, dy - H / 2);
        ctx.beginPath();
        ctx.save(); ctx.scale(H, H); gl.d(ctx); ctx.restore();
        ctx.lineJoin = ctx.lineCap = 'round'; ctx.lineWidth = width; ctx.strokeStyle = style; ctx.stroke();
        ctx.restore();
    };
    const w = W + 72, h = H + 112;
    const body = UI.paint(scene, 'logo_' + ch + ink, w, h, ctx => {
        ctx.save();
        ctx.shadowColor = 'rgba(3,7,22,0.65)'; ctx.shadowBlur = 12 * HIRES_BAKE; ctx.shadowOffsetY = 6 * HIRES_BAKE;
        trace(ctx, LW + 13, '#0a1226', 0, LOGO_DEEP);
        ctx.restore();
        for (let d = LOGO_DEEP; d >= 0; d -= 1) trace(ctx, LW + 13, '#0a1226', 0, d);
        const side = ctx.createLinearGradient(0, 0, 0, H + LOGO_DEEP);
        side.addColorStop(0, look.side[0]); side.addColorStop(1, look.side[1]);
        for (let d = LOGO_DEEP; d >= 1; d -= 1) trace(ctx, LW + 3, side, 0, d);
        const g = ctx.createLinearGradient(0, -LW / 2, 0, H + LW / 2);
        [0, 0.36, 0.7, 1].forEach((t, i) => g.addColorStop(t, look.face[i]));
        trace(ctx, LW + 3, look.face[0], 0, 0);           // bright bevel
        trace(ctx, LW, g, 0, 0.8);
        ctx.globalAlpha = 0.6;
        trace(ctx, 3.4, '#ffffff', -LW * 0.17, -LW * 0.25);   // wet highlight
        ctx.globalAlpha = 1;
    });
    const shine = UI.paint(scene, 'logo_shine_' + ch, w, h, ctx => trace(ctx, LW + 2, '#ffffff', 0, 0));
    return { body, shine, w: W };
}

// The player, as shown in menus: current colour and hat, feet at 0,0
function menuHero(scene) {
    const c = scene.add.container(0, 0);
    const img = scene.add.image(0, 0, scene.textures.exists('hd_menu_body') ? 'hd_menu_body' : 'tex_player');
    img.setOrigin(0.5, 1);
    if (typeof applyPlayerColor === 'function') applyPlayerColor(img, 0);
    c.add(img);
    if (img.texture.key === 'hd_menu_body') c.add(scene.add.image(0, 0, 'hd_menu_face').setOrigin(0.5, 1));
    if (typeof drawPlayerHat === 'function') {
        drawPlayerHat(scene, { x: 0, y: 16 - img.displayHeight + (img.texture.key === 'tex_player' ? 0 : 8) }, false).forEach(o => c.add(o));
    }
    return c;
}

function buildLogo(scene, s, cx, cy) {
    const words = ['JUMP', 'QUEST'], gap = LOGO_LW + 8, space = 34;
    const letters = [];
    let total = -gap;
    words.forEach((word, wi) => {
        if (wi) total += space;
        word.split('').forEach(ch => { const L = logoLetter(scene, ch, wi); letters.push(L); L.x = total + gap + L.w / 2; total += gap + L.w; });
    });
    const still = UI.quiet();
    const sun = s.add(scene.add.image(cx, cy + 6, 'ui_glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffc862).setScale(6.4, 2).setAlpha(0.34), 1);
    letters.forEach((L, i) => {
        const k = (L.x - total / 2) / (total / 2);         // -1 .. 1 across the logo
        L.x = cx + L.x - total / 2;
        L.y = cy + k * k * 13;
        L.rot = k * 0.075;
        L.dip = 0; L.v = 0; L.landed = still;
        L.img = scene.add.image(L.x, L.y, L.body).setRotation(L.rot);
        L.glow = scene.add.image(L.x, L.y, L.shine).setRotation(L.rot).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
        s.add(L.img, 3, { noAnim: !still }); s.add(L.glow, 3, { noAnim: true });
    });
    const topOf = L => L.y - (LOGO_H + LOGO_LW) / 2 + 1;
    const hero = menuHero(scene);
    s.add(hero, 3, { noAnim: !still });
    const last = letters.length - 1;
    hero.setPosition(letters[3].x, topOf(letters[3]));
    if (still) return;

    hero.setVisible(false);
    const tinted = scene.game.renderer.type === Phaser.WEBGL;     // per-corner tints need WebGL
    const tone = v => { const b = Math.max(0, Math.min(255, v * 255)) | 0; return (b << 16) | (b << 8) | b; };
    const hop = { from: 0, to: 0, t: 0, dir: 1, rest: 0.4, started: false };
    s.onUpdate((ms, dt) => {
        const t = ms / 1000;
        sun.setAlpha(0.3 + Math.sin(t * 0.9) * 0.06);
        const sweep = ((t - 1.3) % 4.6) / 1.15;            // 0..1 while the shine crosses
        const sx = cx - total / 2 - 120 + sweep * (total + 240);
        for (let i = 0; i <= last; i++) {
            const L = letters[i];
            // drop in, one after the other
            const e = Math.max(0, Math.min(1, (t - 0.1 - i * 0.06) / 0.42));
            if (e >= 1 && !L.landed) {
                L.landed = true; L.v = 95;
                if (typeof Fx !== 'undefined') Fx.emit({ x: L.x, y: L.y + 40, kind: 'star', color: i < 4 ? 0xffe08a : 0xa6ecff, n: 4, speed: [40, 130], angle: -Math.PI / 2, spread: 2.6, gravity: 160, life: [0.4, 0.8], size: [0.4, 0.8], glow: true, screen: true, depth: s.depth + 2 });
            }
            // a damped spring takes the landings
            L.v += (-L.dip * 260 - L.v * 11) * dt;
            L.dip += L.v * dt;
            const y = L.y - (1 - e * e) * 190 + L.dip + Math.sin(t * 1.7 - i * 0.5) * 2.4 * e;
            const sq = Math.max(-0.1, Math.min(0.1, L.dip * 0.008));
            L.img.setPosition(L.x, y).setAlpha(Math.min(1, e * 3)).setScale(1 + sq, 1 - sq);
            L.nowY = y;
            let lit = 0;
            if (tinted && sweep > 0 && sweep < 1) {
                const near = (dx, dy) => { const d = (L.x + dx - (sx - dy * 0.5)) / 46; return Math.exp(-d * d) * 0.85; };
                const a = near(-L.w / 2 - 14, -45), b = near(L.w / 2 + 14, -45), c = near(-L.w / 2 - 14, 45), d = near(L.w / 2 + 14, 45);
                lit = Math.max(a, b, c, d);
                if (lit > 0.02) L.glow.setTint(tone(a), tone(b), tone(c), tone(d)).setPosition(L.x, y).setScale(1 + sq, 1 - sq);
            }
            L.glow.setAlpha(lit > 0.02 ? 1 : 0);
        }
        // The hero hops along the letters and back
        if (t < 1.05) return;
        if (!hop.started) { hop.started = true; hop.from = 0; hop.to = 0; hop.t = 0; hero.setVisible(true); }
        const A = letters[hop.from], B = letters[hop.to];
        if (hop.rest > 0) {
            hop.rest -= dt;
            const br = Math.sin(t * 6) * 0.02;
            hero.setPosition(B.x, topOf(B) + B.nowY - B.y).setScale((hop.dir) * (1 - br), 1 + br);
            if (hop.rest <= 0) {
                if (hop.to === last && hop.dir > 0) { hop.dir = -1; hop.rest = 1.6; return; }
                if (hop.to === 0 && hop.dir < 0) { hop.dir = 1; hop.rest = 1.6; return; }
                hop.from = hop.to; hop.to += hop.dir; hop.t = 0;
            }
            return;
        }
        hop.t += dt / 0.42;
        const k = Math.min(1, hop.t), ya = topOf(A), yb = topOf(B) + B.nowY - B.y;
        hero.setPosition(A.x + (B.x - A.x) * k, ya + (yb - ya) * k - Math.sin(k * Math.PI) * 12);
        hero.setScale(hop.dir * (1 - Math.sin(k * Math.PI) * 0.08), 1 + Math.sin(k * Math.PI) * 0.1);
        if (k >= 1) { hop.rest = 0.2; B.v += 62; }
    });
}

// Behind the menu the camera glides over the level that is loaded
function driftMenuCamera(scene, s) {
    const cam = scene.cameras.main;
    const range = Math.min(3200, (currentLevel ? currentLevel.worldWidth : VIEW_W) - VIEW_W);
    if (UI.quiet() || range < 100) return;
    cam.stopFollow();
    const speed = Math.PI * 16 / range;                    // about 25 px/s in mid-glide
    s.onUpdate((ms, dt) => {
        scene._menuDrift = (scene._menuDrift || 0) + dt;
        cam.scrollX = (1 - Math.cos(scene._menuDrift * speed)) / 2 * range;
    });
}

function showMainMenu(scene) {
    showingMenu = true;
    showingLevelSelect = false;
    if (typeof showingSpeedrunSelect !== 'undefined') showingSpeedrunSelect = false;
    if (typeof speedrunMode !== 'undefined') speedrunMode = false;
    clearMenuObjects();
    if (typeof setGameplayHUDVisible === 'function') setGameplayHUDVisible(false);

    const T = UI.theme, CX = VIEW_W / 2;
    // Up / Down go row by row (hero, modes, collection) to the nearest button
    // in x. The kit's own nearest-in-direction rule would skip the modes row,
    // since none of its four buttons sits right under Play.
    // Left / Right use the kit's default (along the row, wrapping).
    const rows = [[], [], []];
    const onKey = (e) => {
        const dir = { ArrowUp: -1, ArrowDown: 1 }[e.key];
        const cur = s.focused;
        if (!dir || !cur) return false;
        const r = rows.findIndex(row => row.some(b => b.record === cur));
        if (r === -1) return false;
        const next = rows[(r + dir + rows.length) % rows.length];
        let best = null;
        next.forEach(b => { if (!best || Math.abs(b.x - cur.x) < Math.abs(best.x - cur.x)) best = b; });
        if (e.preventDefault) e.preventDefault();
        if (best) s.setFocus(best);
        return true;
    };
    // No onBack: the main menu is the root, Esc does nothing here.
    const s = UI.screen(scene, { id: 'main-menu', depth: T.depth.menu, backdrop: false, onKey: onKey });
    s.cinemaBlur = false;       // the live world is the backdrop
    driftMenuCamera(scene, s);
    // Shade only where text sits: behind the logo and along the bottom
    s.add(scene.add.image(CX, VIEW_H / 2, hdTexture(scene, 'menu_shade', VIEW_W, VIEW_H, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        [[0, 0.62], [0.17, 0.3], [0.33, 0.04], [0.52, 0.05], [0.7, 0.42], [1, 0.8]].forEach(([k, a]) => g.addColorStop(k, `rgba(8,14,38,${a})`));
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.5, w / 2, h / 2, w * 0.62);
        v.addColorStop(0, 'rgba(6,10,30,0)'); v.addColorStop(1, 'rgba(6,10,30,0.5)');
        ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
    }, 4)), 0, { backdrop: true });

    buildLogo(scene, s, CX, 110);

    // ---- Progress and wallet, in the top corners ----
    const totalStars = getTotalStars();
    const statY = 32;
    s.stat(22, statY, 'star', `${totalStars}/${CAMPAIGN_LEVELS.length * 3}`, { color: 'gold', align: 'left' });

    // Coin wallet, plus the once-a-day login bonus
    if (typeof walletCoins !== 'undefined') {
        let loginBonus = 0;
        if (typeof claimDailyLoginBonus === 'function') {
            loginBonus = claimDailyLoginBonus();
        }
        s.stat(VIEW_W - 22, statY, 'coin', `${walletCoins}`, { color: 'gold', align: 'right' });

        if (loginBonus > 0) {
            const popY = statY + 32;
            const bonusText = s.label(VIEW_W - 30, popY + 4, `+${loginBonus} today`, { style: 'small', color: 'go', outline: true, align: 'right' });
            if (T.motion) {
                bonusText.setAlpha(0);
                scene.tweens.add({
                    targets: bonusText, alpha: 1, y: popY,
                    duration: 400, delay: T.time.enter + 300, ease: 'Back.easeOut'
                });
            } else {
                bonusText.y = popY;
            }
        }
    }

    // ---- Big PLAY button: the hero action ----
    let startLevel = 0;
    for (let i = 0; i < levels.length; i++) {
        if (!completedLevels['level' + i]) { startLevel = i; break; }
        startLevel = i;
    }
    const PLAY_Y = 262;
    const halo = s.add(scene.add.image(CX, PLAY_Y + 4, 'ui_glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0x59f07a).setScale(4.4, 1.7).setAlpha(0.3), 1);
    if (!UI.quiet()) s.onUpdate(ms => {
        const b = 0.5 + 0.5 * Math.sin(ms * 0.003);
        halo.setScale(4.2 + b * 0.5, 1.6 + b * 0.25);
    });
    rows[0].push(s.button(CX, PLAY_Y, 'PLAY', { role: 'go', size: 'xl', icon: 'play', width: 320, default: true, onClick: () => {
        clearMenuObjects();
        if (typeof setGameplayHUDVisible === 'function') setGameplayHUDVisible(true);
        showingMenu = false;
        if (typeof speedrunMode !== 'undefined') speedrunMode = false;
        if (typeof showingSpeedrunSelect !== 'undefined') showingSpeedrunSelect = false;
        if (typeof endlessMode !== 'undefined') endlessMode = false;
        if (typeof dailyChallengeMode !== 'undefined') dailyChallengeMode = false;
        currentLevelIndex = startLevel;
        if (typeof restartWithTransition === 'function') restartWithTransition(scene);
        else scene.scene.restart();
    } }));
    // Where Play leads
    const nextName = CAMPAIGN_LEVELS[startLevel].name.replace(/^Level\s+\d+\s*[-–]\s*/i, '');
    s.label(CX, PLAY_Y + 62, `${levelLabel(startLevel)}   ${nextName}`, { style: 'caps', size: 15, color: 'white', outline: true });

    // ---- Dock: ways to play above, collection below, one 4-column grid ----
    const MODE_Y = 416, COL_Y = 484, MODE_W = 200, MODE_GAP = 212;
    s.panel(CX, 447, 880, 158);
    const modeX = i => CX + (i - 1.5) * MODE_GAP;
    rows[1].push(s.button(modeX(0), MODE_Y, 'MAP', { role: 'nav', size: 'lg', icon: 'map', width: MODE_W, onClick: () => {
        clearMenuObjects();
        showLevelSelect(scene);
    } }));
    rows[1].push(s.button(modeX(1), MODE_Y, 'SPEEDRUN', { role: 'mode', size: 'lg', icon: 'bolt', width: MODE_W, onClick: () => {
        clearMenuObjects();
        if (typeof showSpeedrunLevelSelect === 'function') showSpeedrunLevelSelect(scene);
        else showMainMenu(scene);
    } }));
    rows[1].push(s.button(modeX(2), MODE_Y, 'ENDLESS', { role: 'mode', size: 'lg', icon: 'infinity', width: MODE_W, onClick: () => {
        clearMenuObjects();
        showingMenu = false;
        if (typeof speedrunMode !== 'undefined') speedrunMode = false;
        if (typeof showingSpeedrunSelect !== 'undefined') showingSpeedrunSelect = false;
        if (typeof endlessMode !== 'undefined') endlessMode = true;
        currentLevelIndex = 0;
        if (typeof restartWithTransition === 'function') restartWithTransition(scene);
        else scene.scene.restart();
    } }));
    rows[1].push(s.button(modeX(3), MODE_Y, 'DAILY', { role: 'mode', size: 'lg', icon: 'sun', width: MODE_W, onClick: () => {
        clearMenuObjects();
        if (typeof showDailyChallengeScreen === 'function') showDailyChallengeScreen(scene);
        else showMainMenu(scene);
    } }));

    // Daily streak badge, pinned to the Daily button's top right corner
    const ds = typeof dailyStreak !== 'undefined' && dailyStreak > 0 ? dailyStreak : 0;
    if (ds > 0) {
        const badge = s.stat(modeX(3) + MODE_W / 2 + 12, MODE_Y - 38, 'bolt', `${ds}`, { color: 'mode', align: 'right' });
        badge.setDepth(s.depth + 5);     // above the button it sits on
    }

    rows[2].push(s.button(modeX(0), COL_Y, 'ACHIEVEMENTS', { role: 'neutral', size: 'sm', icon: 'trophy', iconColor: T.color.gold, width: MODE_W, onClick: () => {
        clearMenuObjects();
        if (typeof showAchievementGallery === 'function') showAchievementGallery(scene);
    } }));
    rows[2].push(s.button(modeX(1), COL_Y, 'SHOP', { role: 'neutral', size: 'sm', icon: 'brush', width: MODE_W, onClick: () => {
        clearMenuObjects();
        if (typeof showCosmeticScreen === 'function') showCosmeticScreen(scene);
    } }));
    rows[2].push(s.button(modeX(2), COL_Y, 'MODIFIERS', { role: 'neutral', size: 'sm', icon: 'gear', width: MODE_W, onClick: () => {
        clearMenuObjects();
        if (typeof showModifierScreen === 'function') showModifierScreen(scene);
    } }));
    rows[2].push(s.button(modeX(3), COL_Y, 'CONTROLS', { role: 'neutral', size: 'sm', width: MODE_W, onClick: () => {
        if (typeof toggleControlsPopup === 'function') toggleControlsPopup(scene);
    } }));

    s.hintBar([['ENTER', 'Select'], ['\u2190 \u2192', 'Move'], ['SPACE', 'Jump'], ['SHIFT', 'Dash'], ['R', 'Retry'], ['ESC', 'Pause']]);

    s.open();
    menuObjects.push({ destroy: () => s.destroy() });
}

// ========================
// Local Leaderboard System
// ========================

let leaderboardData = JSON.parse(localStorage.getItem('jqLeaderboard')) || {};

function saveLeaderboardEntry(levelIndex, score, time) {
    const key = 'level' + levelIndex;
    if (!leaderboardData[key]) {
        leaderboardData[key] = { scores: [], times: [] };
    }
    const lb = leaderboardData[key];

    // Add score entry
    lb.scores.push({ score: score, date: Date.now() });
    lb.scores.sort((a, b) => b.score - a.score);
    lb.scores = lb.scores.slice(0, 5);

    // Add time entry
    lb.times.push({ time: time, date: Date.now() });
    lb.times.sort((a, b) => a.time - b.time);
    lb.times = lb.times.slice(0, 5);

    localStorage.setItem('jqLeaderboard', JSON.stringify(leaderboardData));

    // Return ranks (1-based, 0 = not in top 5)
    const scoreRank = lb.scores.findIndex(e => e.score === score && e.date === lb.scores.find(s => s.score === score)?.date) + 1;
    const timeRank = lb.times.findIndex(e => e.time === time && e.date === lb.times.find(s => s.time === time)?.date) + 1;
    return { scoreRank: scoreRank || 0, timeRank: timeRank || 0 };
}

function getLeaderboard(levelIndex) {
    const key = 'level' + levelIndex;
    return leaderboardData[key] || { scores: [], times: [] };
}

function clearMenuObjects() {
    if (typeof closeControlsPopup === 'function') closeControlsPopup();
    menuObjects.forEach(obj => obj.destroy());
    menuObjects = [];
}
