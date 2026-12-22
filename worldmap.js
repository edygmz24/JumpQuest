// ========================
// World map — the level select, as a place
// ========================
// Six painted islands in one sea, four levels each, joined by a paved path the
// hero hops along. Morning over the meadows, night by the time the tower is
// reached; worlds not reached yet lie under fog. (showLevelSelect keeps its
// name from the old grid so every caller still works.)
//
// Keys: LEFT / RIGHT walk the path, UP / DOWN take a secret path once it has
// been found, SPACE or ENTER plays, ESC goes back. Everything is clickable.
//
// The land is painted once into MAP_CHUNKS textures and never depends on the
// save. Path, nodes, fog and everything that moves are sprites on top.

const MAP_WORLD_W = 500;
const MAP_NODE_DY = [45, -40, 35, -55];
const MAP_W = 150 + 6 * MAP_WORLD_W;
const MAP_H = 600;
const MAP_CHUNKS = 6;
const MAP_CHUNK_W = MAP_W / MAP_CHUNKS;
const MAP_LAND = { cx: 318, cy: 300, rx: 214, ry: 118, cliff: 24 };

// sea: water colour there; wash: light over the whole view, [colour, strength]
const MAP_LOOKS = [
    { sea: 0x2ba6d6, shallow: 0x9ff3e6, rim: 0xf6e6ae, ground: [0xa9dc5c, 0x5aa53c], cliff: [0xb98550, 0x5b3a24], wash: [0xfff2c8, 0.05], glint: 0xffffff },
    { sea: 0x2f97b8, shallow: 0xb5efd0, rim: 0xffe9b4, ground: [0xf6c676, 0xd58a48], cliff: [0xc96f42, 0x6a2c20], wash: [0xffb45a, 0.09], glint: 0xfff0c0 },
    { sea: 0x1b5590, shallow: 0x58c8ee, rim: 0x9cbfe6, ground: [0x6d8cc0, 0x37497c], cliff: [0x435288, 0x171d40], wash: [0x2a5cff, 0.09], glint: 0xa8f0ff },
    { sea: 0x74406f, shallow: 0xffa06a, rim: 0xeba271, ground: [0xb8694e, 0x6c2f3a], cliff: [0x7a343a, 0x2a0f1c], wash: [0xff5a2a, 0.1], glint: 0xffc08a },
    { sea: 0x5b9be2, shallow: 0xffffff, rim: 0xe9f7d0, ground: [0x7fdb8b, 0x2c9468], cliff: [0x8d8a78, 0x4a4a58], wash: [0xffffff, 0.03], glint: 0xffffff },
    { sea: 0x211c4e, shallow: 0x7a66e0, rim: 0xd2ac62, ground: [0x6b63a4, 0x352f62], cliff: [0x3c3568, 0x120d2c], wash: [0x5a35d8, 0.13], glint: 0xc9b8ff }
];

let mapSelected = 0;
let mapSeen = null;          // levels that were open on the last visit, to celebrate new ones

function mapNodePos(i) {
    const w = levelWorld(i), s = i % 4;
    return {
        x: 150 + w * MAP_WORLD_W + s * 112,
        y: 300 + MAP_NODE_DY[s] + (w % 2 ? -18 : 18)
    };
}

// ---------- coastline ----------

// Radius of world w's coast at angle a, as a share of the plain ellipse
function mapCoast(w, a) {
    return 1 + 0.045 * Math.sin(a * 3 + w * 2.1) + 0.035 * Math.sin(a * 5 + w * 4.7) + 0.02 * Math.sin(a * 9 + w * 1.3) + 0.012 * Math.sin(a * 17 + w);
}
function mapLandPath(ctx, w, grow, dy) {
    const L = MAP_LAND, cx = w * MAP_WORLD_W + L.cx;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
        const a = i / 120 * Math.PI * 2, k = mapCoast(w, a);
        ctx.lineTo(cx + Math.cos(a) * (L.rx * k + grow), L.cy + Math.sin(a) * (L.ry * k + grow) + dy);
    }
    ctx.closePath();
}
function mapOnLand(x, y, grow) {
    const L = MAP_LAND, w = Math.max(0, Math.min(5, Math.floor((x - 68) / MAP_WORLD_W)));
    const dx = (x - w * MAP_WORLD_W - L.cx) / (L.rx + grow), dy = (y - L.cy - L.cliff / 2) / (L.ry + grow + L.cliff / 2);
    return dx * dx + dy * dy < 1.06;
}

// ---------- landmark painters ----------

function mapShade(ctx, x, y, rx, a) {
    ctx.fillStyle = `rgba(10,14,40,${a || 0.26})`;
    ctx.beginPath(); ctx.ellipse(x + rx * 0.16, y, rx, rx * 0.3, 0, 0, 7); ctx.fill();
}
function mapGrad(ctx, x0, y0, x1, y1, cols) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    cols.forEach((c, i) => g.addColorStop(i / (cols.length - 1), typeof c === 'number' ? hdHex(c) : c));
    return g;
}
function mapTree(ctx, x, y, size, lit, shade, rnd) {
    mapShade(ctx, x, y, size * 0.75);
    hdTree(ctx, x, y, size, lit, shade, 0x6b4a2f, rnd);
}
function mapPine(ctx, x, y, h, lit, shade) {
    mapShade(ctx, x, y, h * 0.32);
    ctx.fillStyle = '#4a3324'; ctx.fillRect(x - 1.5, y - h * 0.2, 3, h * 0.2);
    for (let i = 0; i < 3; i++) {
        const w = h * (0.34 - i * 0.08), b = y - h * (0.14 + i * 0.25), t = b - h * 0.42;
        ctx.fillStyle = hdHex(shade); ctx.beginPath(); ctx.moveTo(x - w, b); ctx.lineTo(x, t); ctx.lineTo(x + w, b); ctx.fill();
        ctx.fillStyle = hdHex(lit); ctx.beginPath(); ctx.moveTo(x - w * 0.1, b); ctx.lineTo(x, t); ctx.lineTo(x + w, b); ctx.fill();
    }
}
function mapHill(ctx, x, y, w, h, lit, shade) {
    mapShade(ctx, x, y + 2, w * 1.02, 0.2);
    const g = ctx.createRadialGradient(x + w * 0.3, y - h * 0.8, 4, x, y - h * 0.2, w * 1.1);
    g.addColorStop(0, hdHex(hdMix(lit, 0xffffff, 0.25))); g.addColorStop(0.45, hdHex(lit)); g.addColorStop(1, hdHex(shade));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x - w, y); ctx.bezierCurveTo(x - w * 0.7, y - h * 1.3, x + w * 0.6, y - h * 1.35, x + w, y);
    ctx.quadraticCurveTo(x, y + h * 0.16, x - w, y); ctx.fill();
}
// Flat-topped rock with bands, a lit right face and a crumbled foot
function mapMesa(ctx, x, y, w, h, rnd) {
    mapShade(ctx, x, y + 2, w * 0.72, 0.3);
    const edge = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8; edge.push([w * (0.5 + 0.2 * t * t) * (0.94 + rnd() * 0.1), y - h + h * t]); }
    const shape = () => {
        ctx.beginPath();
        edge.forEach(([e, py]) => ctx.lineTo(x - e, py)); edge.slice().reverse().forEach(([e, py]) => ctx.lineTo(x + e, py));
        ctx.closePath();
    };
    ctx.fillStyle = mapGrad(ctx, x - w * 0.6, 0, x + w * 0.6, 0, [0x7d3426, 0xb9552f, 0xe88a4a, 0xf3a45c]); shape(); ctx.fill();
    ctx.save(); shape(); ctx.clip();
    for (let k = 0; k < 7; k++) {
        const by = y - h + 9 + k * h / 7;
        ctx.fillStyle = k % 2 ? 'rgba(255,214,150,0.22)' : 'rgba(92,28,22,0.24)';
        ctx.beginPath(); ctx.moveTo(x - w, by);
        for (let q = -1; q <= 1.01; q += 0.2) ctx.lineTo(x + q * w, by + Math.sin(q * 7 + k) * 1.6);
        ctx.lineTo(x + w, by + 5); ctx.lineTo(x - w, by + 5); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(80,22,20,0.35)'; ctx.lineWidth = 1.2;
    for (let k = 0; k < 7; k++) { const cx = x + (rnd() - 0.5) * w; ctx.beginPath(); ctx.moveTo(cx, y - h * (0.5 + rnd() * 0.5)); ctx.lineTo(cx + (rnd() - 0.5) * 5, y - h * rnd() * 0.4); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = mapGrad(ctx, x - w / 2, 0, x + w / 2, 0, [0xd98a50, 0xffdca0]);
    ctx.beginPath(); ctx.ellipse(x, y - h, w * 0.49, w * 0.12, 0, 0, 7); ctx.fill();
}
function mapPeak(ctx, x, y, w, h, lit, shade, snow, rnd) {
    const left = [], right = [];
    for (let i = 0; i <= 7; i++) { const t = i / 7; left.push([x - w * t * (0.92 + rnd() * 0.16), y - h * (1 - t)]); right.push([x + w * t * (0.92 + rnd() * 0.16), y - h * (1 - t)]); }
    ctx.fillStyle = mapGrad(ctx, 0, y - h, 0, y, [hdMix(shade, 0xffffff, 0.12), shade]);
    ctx.beginPath(); left.forEach(p => ctx.lineTo(p[0], p[1])); ctx.lineTo(x + w * 0.2, y); ctx.lineTo(x + w * 0.06, y - h * 0.45); ctx.closePath(); ctx.fill();
    ctx.fillStyle = mapGrad(ctx, 0, y - h, 0, y, [hdMix(lit, 0xffffff, 0.2), lit]);
    ctx.beginPath(); right.forEach(p => ctx.lineTo(p[0], p[1])); ctx.lineTo(x + w * 0.2, y); ctx.lineTo(x + w * 0.02, y - h * 0.42); ctx.lineTo(x - w * 0.05, y - h * 0.7); ctx.closePath(); ctx.fill();
    if (snow) {
        ctx.fillStyle = hdHex(snow);
        ctx.beginPath(); ctx.moveTo(x, y - h - 1); ctx.lineTo(left[2][0], left[2][1]); ctx.lineTo(x - w * 0.12, y - h * 0.66); ctx.lineTo(x - w * 0.02, y - h * 0.76);
        ctx.lineTo(x + w * 0.1, y - h * 0.62); ctx.lineTo(right[2][0], right[2][1] - 2); ctx.closePath(); ctx.fill();
    }
}
// A round tower: shaded cylinder, crenels or a cone roof, lit windows
function mapTurret(ctx, x, y, w, h, stone, roof, glow) {
    ctx.fillStyle = mapGrad(ctx, x - w / 2, 0, x + w / 2, 0, [hdMix(stone, 0x000010, 0.45), stone, hdMix(stone, 0xffffff, 0.28), hdMix(stone, 0x000010, 0.12)]);
    ctx.fillRect(x - w / 2, y - h, w, h);
    ctx.beginPath(); ctx.ellipse(x, y, w / 2, w * 0.13, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(10,8,30,0.22)';
    for (let r = 0; r < h - 6; r += 7) for (let k = 0; k < 2; k++) ctx.fillRect(x - w / 2 + ((r / 7) % 2 ? 2 : w * 0.3) + k * w * 0.42, y - h + r + 4, w * 0.2, 1);
    const cap = w * 0.68;
    ctx.fillStyle = mapGrad(ctx, x - cap, 0, x + cap, 0, [hdMix(stone, 0x000010, 0.35), hdMix(stone, 0xffffff, 0.35)]);
    if (roof) {
        ctx.fillRect(x - cap, y - h - 4, cap * 2, 5);
        ctx.fillStyle = mapGrad(ctx, x - cap, 0, x + cap, 0, [hdMix(roof, 0x000010, 0.45), roof, hdMix(roof, 0xffffff, 0.3)]);
        ctx.beginPath(); ctx.moveTo(x - cap - 2, y - h - 3); ctx.quadraticCurveTo(x - w * 0.15, y - h - w * 0.7, x, y - h - w * 1.7); ctx.quadraticCurveTo(x + w * 0.15, y - h - w * 0.7, x + cap + 2, y - h - 3); ctx.fill();
    } else {
        ctx.fillRect(x - cap, y - h - 3, cap * 2, 6);
        for (let k = 0; k < 4; k++) ctx.fillRect(x - cap + k * cap * 0.58, y - h - 8, cap * 0.3, 6);
    }
    if (glow) {
        for (let k = 0; k < Math.max(1, Math.floor(h / 26)); k++) {
            const wy = y - h + 12 + k * 22;
            hdSoftDot(ctx, x + 1, wy + 3, 9, glow, 0.55);
            ctx.fillStyle = hdHex(hdMix(glow, 0xffffff, 0.45));
            ctx.beginPath(); ctx.arc(x + 1, wy, 2, Math.PI, 0); ctx.lineTo(x + 3, wy + 6); ctx.lineTo(x - 1, wy + 6); ctx.fill();
        }
    }
}
function mapWall(ctx, x, y, w, h, stone) {
    ctx.fillStyle = mapGrad(ctx, 0, y - h, 0, y, [hdMix(stone, 0xffffff, 0.16), hdMix(stone, 0x000010, 0.3)]);
    ctx.fillRect(x - w / 2, y - h, w, h);
    for (let k = 0; k < w - 4; k += 9) ctx.fillRect(x - w / 2 + k, y - h - 5, 5, 6);
    ctx.fillStyle = 'rgba(10,8,30,0.2)';
    for (let r = 6; r < h; r += 7) for (let k = (r % 2) * 5; k < w - 6; k += 13) ctx.fillRect(x - w / 2 + k + 2, y - h + r, 7, 1);
}
function mapPalm(ctx, x, y, h, rnd) {
    mapShade(ctx, x, y, h * 0.4);
    ctx.strokeStyle = '#8a5a34'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + h * 0.05, y - h * 0.5, x + h * 0.18, y - h); ctx.stroke();
    [-2.9, -2.2, -1.4, -0.7, -0.1, 0.45, 2.7].forEach(a => hdFrond(ctx, x + h * 0.18, y - h, h * 0.52, a, a < -1 ? 0x4f9a3c : 0x78c04e, rnd));
}
function mapMushroom(ctx, x, y, s, c) {
    hdSoftDot(ctx, x, y - s, s * 2.6, c, 0.42);
    ctx.fillStyle = '#dfe9ff'; ctx.fillRect(x - s * 0.18, y - s, s * 0.36, s);
    ctx.fillStyle = mapGrad(ctx, 0, y - s * 1.7, 0, y - s * 0.8, [hdMix(c, 0xffffff, 0.6), c]);
    ctx.beginPath(); ctx.ellipse(x, y - s * 0.9, s * 0.8, s * 0.75, 0, Math.PI, 0); ctx.fill();
}
function mapPool(ctx, x, y, rx, ry, cols, rim) {
    ctx.fillStyle = rim; ctx.beginPath(); ctx.ellipse(x, y, rx + 5, ry + 3.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = mapGrad(ctx, 0, y - ry, 0, y + ry, cols); ctx.beginPath(); ctx.ellipse(x, y + 1, rx, ry, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(x - rx * 0.2, y, rx * 0.45, ry * 0.3, 0, Math.PI * 1.1, Math.PI * 1.8); ctx.stroke();
}

// What stands on each island, back to front. Local x (0..500), map y. Gaps are
// left for the nodes and the path between them.
const MAP_SCENES = [
    (ctx, r) => {   // Green Meadows
        const T = (x, y, s) => mapTree(ctx, x, y, s, 0xb2e066, 0x3f8038, r);
        mapHill(ctx, 235, 222, 62, 44, 0x9bd65a, 0x4c9338); mapHill(ctx, 345, 226, 78, 58, 0x8ccc50, 0x43882f); mapHill(ctx, 425, 232, 50, 34, 0xa6dc62, 0x529c3c);
        [[175, 236, 17], [198, 228, 20], [290, 216, 17], [448, 226, 16], [430, 214, 14], [312, 222, 20]].forEach(t => T(...t));
        // cottage
        mapShade(ctx, 190, 292, 24); ctx.fillStyle = mapGrad(ctx, 172, 0, 210, 0, ['#d9c6a0', '#fff3d6']); ctx.fillRect(174, 268, 34, 24);
        ctx.fillStyle = mapGrad(ctx, 0, 246, 0, 270, ['#f2745a', '#a83428']); ctx.beginPath(); ctx.moveTo(168, 270); ctx.lineTo(180, 248); ctx.lineTo(204, 248); ctx.lineTo(215, 270); ctx.fill();
        ctx.fillStyle = '#8a5a3a'; ctx.fillRect(198, 240, 6, 11); ctx.fillRect(187, 278, 8, 14); ctx.fillStyle = '#ffe28a'; ctx.fillRect(178, 275, 6, 6); ctx.fillRect(199, 275, 6, 6);
        // windmill (its sails are a sprite)
        mapShade(ctx, 384, 292, 20); ctx.fillStyle = mapGrad(ctx, 368, 0, 400, 0, ['#b9a68a', '#fff6e2', '#e8d8ba']);
        ctx.beginPath(); ctx.moveTo(369, 292); ctx.lineTo(375, 240); ctx.lineTo(393, 240); ctx.lineTo(399, 292); ctx.fill();
        ctx.fillStyle = mapGrad(ctx, 372, 0, 396, 0, ['#8a3a30', '#e0644c']); ctx.beginPath(); ctx.moveTo(371, 242); ctx.quadraticCurveTo(384, 214, 397, 242); ctx.fill();
        ctx.fillStyle = '#7a5236'; ctx.beginPath(); ctx.arc(384, 282, 4.5, Math.PI, 0); ctx.lineTo(388.5, 292); ctx.lineTo(379.5, 292); ctx.fill();
        // tilled field and pond
        [0, 1, 2, 3].forEach(k => { ctx.strokeStyle = k % 2 ? '#c8a04e' : '#e8c86a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(420 + k * 3, 330 + k * 7); ctx.quadraticCurveTo(450, 326 + k * 7, 480 - k * 6, 332 + k * 7); ctx.stroke(); });
        mapPool(ctx, 232, 372, 27, 11, [0x5cc8ee, 0x2c86cc], '#d9cf8a');
        [[186, 398, 17], [300, 404, 19], [322, 398, 15], [414, 388, 18], [436, 380, 14], [268, 402, 14]].forEach(t => T(...t));
        for (let i = 0; i < 120; i++) { ctx.fillStyle = ['#fff', '#ffe066', '#ff9fd0', '#ff7a6a'][i % 4]; const a = r() * 7, d = Math.sqrt(r()) * 0.88; ctx.fillRect(318 + Math.cos(a) * d * 200, 304 + Math.sin(a) * d * 104, 1.7, 1.7); }
    },
    (ctx, r) => {   // Coin Canyon
        mapMesa(ctx, 205, 226, 62, 66, r); mapMesa(ctx, 420, 210, 58, 62, r); mapMesa(ctx, 335, 224, 96, 92, r); mapMesa(ctx, 272, 214, 34, 44, r);
        // natural arch
        mapShade(ctx, 176, 288, 26); ctx.strokeStyle = mapGrad(ctx, 152, 0, 202, 0, [0x8f3f2a, 0xf09a56]); ctx.lineWidth = 11; ctx.lineCap = 'butt';
        ctx.beginPath(); ctx.moveTo(157, 289); ctx.bezierCurveTo(156, 236, 198, 236, 197, 289); ctx.stroke();
        // oasis
        mapPool(ctx, 446, 340, 28, 11, [0x6fe0e0, 0x2298b0], '#9cc060');
        mapPalm(ctx, 416, 340, 32, r); mapPalm(ctx, 474, 336, 26, r); mapPalm(ctx, 462, 356, 22, r);
        // spilled treasure
        mapShade(ctx, 300, 374, 32); ctx.fillStyle = mapGrad(ctx, 0, 346, 0, 376, [0xffe680, 0xd8901c]); ctx.beginPath(); ctx.moveTo(268, 375); ctx.quadraticCurveTo(296, 334, 332, 375); ctx.fill();
        for (let i = 0; i < 40; i++) { const t = r() * 2 - 1, y = 374 - r() * (1 - t * t) * 25; ctx.fillStyle = i % 3 ? '#ffd23f' : '#fff3b0'; ctx.beginPath(); ctx.ellipse(300 + t * 34, y, 3.4, 2.1, r(), 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(150,84,10,0.6)'; ctx.lineWidth = 0.6; ctx.stroke(); }
        [[232, 300, 22], [300, 268, 17], [212, 372, 26], [400, 392, 20], [242, 392, 15], [330, 282, 14]].forEach(c => { mapShade(ctx, c[0], c[1], c[2] * 0.4); hdCactus(ctx, c[0], c[1], c[2], 0x9ac05c, 0x3f6a34); });
        [[356, 396, 9], [190, 346, 7], [372, 262, 8], [276, 400, 8]].forEach(c => { mapShade(ctx, c[0], c[1], c[2]); hdRock(ctx, c[0], c[1], c[2], 0xd68a56, 0x8a4430); });
    },
    (ctx, r) => {   // Crystal Caves
        mapShade(ctx, 330, 250, 110, 0.35);
        mapPeak(ctx, 246, 236, 52, 84, 0x5d74ac, 0x29345f, 0xcfe6ff, r); mapPeak(ctx, 414, 240, 56, 78, 0x5a70a6, 0x27325c, 0xcfe6ff, r); mapPeak(ctx, 332, 262, 92, 146, 0x6680bc, 0x2b3768, 0xe6f4ff, r);
        // cave mouth, lit from inside
        hdSoftDot(ctx, 336, 246, 62, 0x46e0ff, 0.6);
        ctx.fillStyle = '#0b1030'; ctx.beginPath(); ctx.moveTo(306, 262); ctx.quadraticCurveTo(306, 214, 336, 210); ctx.quadraticCurveTo(368, 216, 366, 262); ctx.fill();
        const g = ctx.createRadialGradient(336, 260, 2, 336, 256, 38); g.addColorStop(0, '#eaffff'); g.addColorStop(0.35, '#4fe3ff'); g.addColorStop(1, 'rgba(24,60,150,0)');
        ctx.save(); ctx.beginPath(); ctx.moveTo(309, 262); ctx.quadraticCurveTo(309, 218, 336, 213); ctx.quadraticCurveTo(364, 219, 363, 262); ctx.clip(); ctx.fillStyle = g; ctx.fillRect(290, 200, 90, 64);
        ctx.fillStyle = '#121a40'; [312, 322, 333, 346, 356].forEach((x, i) => { ctx.beginPath(); ctx.moveTo(x - 4, 208); ctx.lineTo(x, 228 + (i % 2) * 7); ctx.lineTo(x + 4, 208); ctx.fill(); }); ctx.restore();
        [[186, 286, 22, 0x5fe0ff], [206, 262, 14, 0xb48cff], [440, 296, 17, 0xb48cff], [232, 392, 20, 0x5fe0ff], [296, 402, 15, 0xff8ae0], [436, 384, 24, 0x5fe0ff], [462, 356, 14, 0xb48cff], [416, 268, 13, 0x7ff0d8]]
            .forEach(c => hdCrystalCluster(ctx, c[0], c[1], c[2], c[3], 1, r));
        [[262, 344, 7, 0x5fe0ff], [274, 350, 5, 0xb48cff], [204, 338, 6, 0x7ff0d8], [396, 402, 6, 0xb48cff], [330, 396, 8, 0x5fe0ff], [478, 318, 6, 0x7ff0d8]].forEach(m => mapMushroom(ctx, ...m));
        mapPool(ctx, 336, 292, 22, 7, [0x7ff2ff, 0x2a78d8], '#29386c');
    },
    (ctx, r) => {   // Sunset Fortress
        // volcano
        mapShade(ctx, 214, 238, 66, 0.35);
        mapPeak(ctx, 214, 240, 70, 112, 0x8a4440, 0x3a1626, 0, r);
        ctx.fillStyle = '#2a0e1a'; ctx.beginPath(); ctx.ellipse(214, 134, 17, 7, 0, 0, 7); ctx.fill();
        hdSoftDot(ctx, 214, 132, 46, 0xff7a2a, 0.75); ctx.fillStyle = '#ffd36a'; ctx.beginPath(); ctx.ellipse(214, 134, 12, 4, 0, 0, 7); ctx.fill();
        const lava = (pts, w) => { [[w + 4, '#7a1a12'], [w, '#ff5a1e'], [w * 0.45, '#ffdc78']].forEach(([lw, c]) => { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.lineJoin = ctx.lineCap = 'round'; ctx.beginPath(); pts.forEach(p => ctx.lineTo(p[0], p[1])); ctx.stroke(); }); };
        lava([[218, 137], [224, 160], [217, 182], [230, 206], [226, 236]], 5); lava([[206, 137], [198, 158], [203, 176]], 3);
        // the fortress
        const S = 0x8d5560, R = 0xb0303c, G = 0xffb347;
        mapShade(ctx, 372, 250, 84, 0.4);
        mapTurret(ctx, 330, 214, 20, 62, hdMix(S, 0, 0.15), R, G); mapTurret(ctx, 414, 214, 20, 58, hdMix(S, 0, 0.15), R, G); mapTurret(ctx, 372, 214, 34, 78, S, R, G);
        mapWall(ctx, 372, 250, 108, 38, S); mapTurret(ctx, 318, 252, 24, 52, S, 0, G); mapTurret(ctx, 426, 252, 24, 52, S, 0, G);
        ctx.fillStyle = '#1c0a14'; ctx.beginPath(); ctx.moveTo(359, 251); ctx.lineTo(359, 232); ctx.arc(372, 232, 13, Math.PI, 0); ctx.lineTo(385, 251); ctx.fill();
        ctx.strokeStyle = '#c98a4a'; ctx.lineWidth = 1.3; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(363 + k * 6, 222); ctx.lineTo(363 + k * 6, 250); ctx.stroke(); }
        mapPool(ctx, 306, 382, 38, 12, [0xffe07a, 0xff4a18], '#4a1620'); hdSoftDot(ctx, 306, 380, 58, 0xff6a24, 0.4);
        mapPool(ctx, 446, 346, 22, 8, [0xffe07a, 0xff4a18], '#4a1620'); hdSoftDot(ctx, 446, 346, 36, 0xff6a24, 0.4);
        [[176, 296, 26], [238, 366, 30], [398, 394, 28], [474, 316, 22], [262, 290, 18]].forEach(t => { mapShade(ctx, t[0], t[1], t[2] * 0.3); hdDeadTree(ctx, t[0], t[1], t[2], 0x2e1220, r); });
        [[206, 384, 10], [356, 398, 8], [422, 312, 7], [190, 270, 7]].forEach(c => { mapShade(ctx, c[0], c[1], c[2]); hdRock(ctx, c[0], c[1], c[2], 0x9a5048, 0x4a1e2a); });
    },
    (ctx, r) => {   // Wild Heights
        const J = (x, y, s) => mapTree(ctx, x, y, s, 0x8fe08a, 0x1f7050, r);
        mapPeak(ctx, 334, 236, 70, 116, 0x8fa8a0, 0x4c6470, 0xffffff, r); mapPeak(ctx, 250, 230, 46, 66, 0x86a096, 0x465e68, 0xffffff, r);
        // waterfall into the pool, then over the edge of the island
        ctx.fillStyle = mapGrad(ctx, 0, 176, 0, 262, ['rgba(255,255,255,0.95)', '#8fdcff']); ctx.beginPath(); ctx.moveTo(338, 178); ctx.quadraticCurveTo(352, 214, 346, 262); ctx.lineTo(366, 262); ctx.quadraticCurveTo(366, 208, 345, 176); ctx.fill();
        mapPool(ctx, 356, 266, 26, 9, [0xbdf2ff, 0x3aa6e0], '#2c7a5c');
        [[182, 232, 24], [208, 224, 28], [286, 226, 24], [402, 226, 27], [432, 236, 22], [226, 240, 20], [416, 244, 18]].forEach(t => J(...t));
        // ruined temple
        mapShade(ctx, 188, 300, 28); [[0, 48, 10], [6, 36, 10], [12, 24, 10]].forEach(([k, w, h]) => { ctx.fillStyle = mapGrad(ctx, 188 - w / 2, 0, 188 + w / 2, 0, [0x6b8a74, 0xd4e0b0]); ctx.fillRect(188 - w / 2, 290 - k * 1.7, w, h); });
        ctx.fillStyle = '#1b3a34'; ctx.fillRect(184, 282, 8, 18);
        [[222, 396, 24], [252, 404, 20], [306, 404, 26], [414, 388, 24], [442, 372, 20], [336, 398, 18], [470, 340, 18]].forEach(t => J(...t));
        for (let i = 0; i < 9; i++) { const x = 190 + r() * 270, y = 330 + r() * 60; if (Math.abs(y - 352) < 26 && x > 330 && x < 410) continue; for (let k = 0; k < 5; k++) hdFrond(ctx, x, y, 11, -2.7 + k * 0.55, k % 2 ? 0x3fae68 : 0x6fd07a, r); }
    },
    (ctx, r) => {   // The Tower
        const B = 0xb98a4a, D = 0x4a4380, G = 0x7ff0ff;
        const pipe = (pts, w) => { [[w + 3, '#1a1434'], [w, '#9a7040'], [w * 0.35, '#f0cc88']].forEach(([lw, c]) => { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach(p => ctx.lineTo(p[0], p[1])); ctx.stroke(); }); };
        hdSoftDot(ctx, 330, 160, 150, 0x8f6bff, 0.4);
        mapShade(ctx, 330, 258, 84, 0.45);
        mapTurret(ctx, 232, 226, 22, 44, D, 0, G); mapTurret(ctx, 428, 218, 22, 52, D, 0, G);
        pipe([[232, 208], [270, 208], [270, 226], [300, 226]], 6); pipe([[428, 196], [388, 196], [388, 222], [362, 222]], 6);
        // the tower itself: stacked drums with brass collars
        [[66, 258, 40], [54, 220, 36], [44, 186, 32], [34, 156, 30]].forEach(([w, y, h]) => {
            mapTurret(ctx, 330, y, w, h, D, 0, 0);
            ctx.fillStyle = mapGrad(ctx, 330 - w / 2, 0, 330 + w / 2, 0, [0x5a3c1c, B, 0xffe2a0, 0x8a6230]); ctx.fillRect(330 - w / 2 - 3, y - 5, w + 6, 6);
            for (let k = -1; k <= 1; k++) { hdSoftDot(ctx, 330 + k * w * 0.27, y - h * 0.5, 9, k ? G : 0xffc860, 0.6); ctx.fillStyle = k ? '#d8fbff' : '#ffeab0'; ctx.fillRect(328.5 + k * w * 0.27, y - h * 0.62, 3, 8); }
        });
        ctx.fillStyle = mapGrad(ctx, 316, 0, 344, 0, [0x5a3c1c, 0xffe2a0, 0x8a6230]); ctx.beginPath(); ctx.moveTo(312, 128); ctx.quadraticCurveTo(328, 118, 330, 92); ctx.quadraticCurveTo(332, 118, 348, 128); ctx.fill();
        // clock face
        ctx.fillStyle = '#2a1c10'; ctx.beginPath(); ctx.arc(330, 238, 15, 0, 7); ctx.fill(); ctx.fillStyle = '#ffeeb8'; ctx.beginPath(); ctx.arc(330, 238, 12.5, 0, 7); ctx.fill();
        ctx.fillStyle = '#6a4a22'; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; ctx.fillRect(330 + Math.cos(a) * 10 - 0.7, 238 + Math.sin(a) * 10 - 0.7, 1.5, 1.5); }
        // boiler house and stacks
        mapShade(ctx, 190, 290, 30); mapWall(ctx, 190, 290, 42, 24, 0x5a5290); ctx.fillStyle = '#ff9a3c'; ctx.fillRect(178, 276, 6, 7); ctx.fillRect(195, 276, 6, 7); hdSoftDot(ctx, 190, 280, 26, 0xff8a2c, 0.35);
        [178, 200].forEach(x => { ctx.fillStyle = mapGrad(ctx, x - 5, 0, x + 5, 0, [0x3a2a4a, 0xb08a62]); ctx.fillRect(x - 4, 240, 8, 28); ctx.fillStyle = '#d8b070'; ctx.fillRect(x - 5.5, 239, 11, 4); });
        pipe([[286, 372], [320, 372], [320, 390], [352, 390]], 7); pipe([[432, 330], [462, 330], [462, 350], [480, 350]], 6);
        [[214, 366, 17, 0xb48cff], [248, 388, 12, 0x7ff0ff], [410, 384, 19, 0xb48cff], [440, 372, 12, 0x7ff0ff]].forEach(c => hdCrystalCluster(ctx, c[0], c[1], c[2], c[3], 1, r));
        ctx.strokeStyle = 'rgba(127,240,255,0.35)'; ctx.lineWidth = 1.4; [[[280, 330], [310, 330], [326, 346]], [[410, 262], [440, 262], [452, 274]], [[210, 330], [232, 346], [262, 346]]].forEach(l => { ctx.beginPath(); l.forEach(p => ctx.lineTo(p[0], p[1])); ctx.stroke(); ctx.fillStyle = '#7ff0ff'; ctx.beginPath(); ctx.arc(l[2][0], l[2][1], 2, 0, 7); ctx.fill(); });
    }
];

// One island: warm shallows, cliff, beach, ground, then its landmarks
function mapPaintWorld(ctx, w) {
    const P = MAP_LOOKS[w], L = MAP_LAND, rnd = hdRandom(300 + w * 17), ox = w * MAP_WORLD_W;
    const sky = w === 4;
    [30, 22, 14, 7].forEach((g, i) => { ctx.fillStyle = hdRgba(P.shallow, 0.1 + i * 0.05); mapLandPath(ctx, w, g, L.cliff); ctx.fill(); });
    if (sky) {      // this one floats: a bank of cloud instead of surf
        for (let i = 0; i < 90; i++) {
            const a = rnd() * Math.PI * 2, x = ox + L.cx + Math.cos(a) * (L.rx + 6 + rnd() * 20), y = L.cy + L.cliff + Math.sin(a) * (L.ry + 4 + rnd() * 12), r = 10 + rnd() * 16;
            const g = ctx.createRadialGradient(x + r * 0.2, y - r * 0.4, 0, x, y, r);
            g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.7, 'rgba(232,242,255,0.7)'); g.addColorStop(1, 'rgba(190,214,250,0)');
            ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
        }
    }
    ctx.fillStyle = mapGrad(ctx, 0, L.cy, 0, L.cy + L.ry + L.cliff, [P.cliff[0], P.cliff[0], P.cliff[1]]);
    for (let d = L.cliff; d >= 0; d -= 2) { mapLandPath(ctx, w, 0, d); ctx.fill(); }
    // cracks and ledges down the cliff
    ctx.lineCap = 'round';
    for (let i = 0; i < 110; i++) {
        const a = 0.08 * Math.PI + rnd() * 0.84 * Math.PI, k = mapCoast(w, a);
        const x = ox + L.cx + Math.cos(a) * L.rx * k, y = L.cy + Math.sin(a) * L.ry * k, y0 = y + 3 + rnd() * 9;
        ctx.strokeStyle = i % 3 ? hdRgba(P.cliff[1], 0.5) : hdRgba(hdMix(P.cliff[0], 0xffffff, 0.35), 0.5); ctx.lineWidth = 1 + rnd() * 2;
        ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x + (rnd() - 0.5) * 3, Math.min(y + L.cliff - 1, y0 + 4 + rnd() * 12)); ctx.stroke();
    }
    ctx.fillStyle = hdHex(P.rim); mapLandPath(ctx, w, 0, 0); ctx.fill();
    ctx.fillStyle = hdRgba(hdMix(P.rim, P.ground[1], 0.5), 1); mapLandPath(ctx, w, -7, 1); ctx.fill();
    ctx.save();
    mapLandPath(ctx, w, -9, 0); ctx.clip();
    const cx = ox + L.cx;
    const g = ctx.createRadialGradient(cx + 60, L.cy - 90, 20, cx, L.cy, 250);
    g.addColorStop(0, hdHex(hdMix(P.ground[0], 0xffffff, 0.12))); g.addColorStop(0.5, hdHex(P.ground[0])); g.addColorStop(1, hdHex(P.ground[1]));
    ctx.fillStyle = g; ctx.fillRect(ox, 0, 640, MAP_H);
    for (let i = 0; i < 90; i++) {
        const x = ox + 90 + rnd() * 456, y = 180 + rnd() * 240, r = 8 + rnd() * 26;
        ctx.fillStyle = i % 2 ? hdRgba(hdMix(P.ground[0], 0xffffff, 0.3), 0.1) : hdRgba(P.ground[1], 0.13);
        ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.42, 0, 0, 7); ctx.fill();
    }
    for (let i = 0; i < 320; i++) {
        const x = ox + 100 + rnd() * 436, y = 184 + rnd() * 230;
        ctx.strokeStyle = i % 2 ? hdRgba(hdMix(P.ground[0], 0xffffff, 0.35), 0.5) : hdRgba(hdMix(P.ground[1], 0, 0.2), 0.45); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 1.5, y - 3); ctx.moveTo(x + 2.5, y); ctx.lineTo(x + 3.4, y - 2.2); ctx.stroke();
    }
    ctx.restore();
    ctx.save(); ctx.translate(ox, 0); MAP_SCENES[w](ctx, rnd); ctx.restore();
}

function mapChunkKey(c) { return 'map_land_' + c; }
function mapPaintChunk(scene, c) {
    const x0 = c * MAP_CHUNK_W;
    return hdTexture(scene, mapChunkKey(c), MAP_CHUNK_W, MAP_H, ctx => {
        for (let w = 0; w < 6; w++) {
            const l = w * MAP_WORLD_W + 40, r = l + 560;
            if (r < x0 || l > x0 + MAP_CHUNK_W) continue;
            ctx.save(); ctx.translate(-x0, 0); mapPaintWorld(ctx, w); ctx.restore();
        }
    });
}

// The sea runs from morning to night across the map
function mapSeaTexture(scene) {
    return hdTexture(scene, 'map_sea', 788, 150, ctx => {
        const g = ctx.createLinearGradient(0, 0, 788, 0);
        MAP_LOOKS.forEach((P, w) => { const x = (w * MAP_WORLD_W + MAP_LAND.cx) / MAP_W; g.addColorStop(Math.max(0, x - 0.045), hdHex(P.sea)); g.addColorStop(Math.min(1, x + 0.045), hdHex(P.sea)); });
        ctx.fillStyle = g; ctx.fillRect(0, 0, 788, 150);
        const v = ctx.createLinearGradient(0, 0, 0, 150);
        v.addColorStop(0, 'rgba(4,10,44,0.42)'); v.addColorStop(0.45, 'rgba(255,255,255,0.07)'); v.addColorStop(1, 'rgba(4,10,44,0.3)');
        ctx.fillStyle = v; ctx.fillRect(0, 0, 788, 150);
    });
}

function mapTextures(scene) {
    for (let c = 0; c < MAP_CHUNKS; c++) mapPaintChunk(scene, c);
    mapSeaTexture(scene);
    // surf: a soft broken line around every coast
    hdTexture(scene, 'map_foam', MAP_W / 2, MAP_H / 2, ctx => {
        ctx.scale(0.5, 0.5);
        for (let w = 0; w < 6; w++) {
            if (w === 4) continue;
            ctx.strokeStyle = hdRgba(hdMix(MAP_LOOKS[w].shallow, 0xffffff, 0.6), 0.9);
            ctx.lineWidth = 3; ctx.setLineDash([26, 7, 40, 11, 14, 9]); mapLandPath(ctx, w, 5, MAP_LAND.cliff); ctx.stroke();
            ctx.globalAlpha = 0.45; ctx.lineWidth = 2; ctx.setLineDash([18, 20, 34, 26]); mapLandPath(ctx, w, 16, MAP_LAND.cliff + 1); ctx.stroke(); ctx.globalAlpha = 1;
        }
    });
    hdTexture(scene, 'map_waves', 256, 128, ctx => {
        const r = hdRandom(5);
        ctx.lineCap = 'round';
        for (let i = 0; i < 22; i++) {
            const x = r() * 256, y = r() * 128, w = 8 + r() * 14;
            ctx.strokeStyle = `rgba(255,255,255,${0.25 + r() * 0.4})`; ctx.lineWidth = 1 + r() * 0.8;
            [[0, 0], [-256, 0], [256, 0]].forEach(([dx]) => { ctx.beginPath(); ctx.moveTo(x + dx - w, y); ctx.quadraticCurveTo(x + dx - w / 2, y - 4, x + dx, y); ctx.quadraticCurveTo(x + dx + w / 2, y - 4, x + dx + w, y); ctx.stroke(); });
        }
    });
    hdTexture(scene, 'map_cloud_shadow', 300, 130, ctx => {
        [[90, 74, 70], [150, 64, 84], [214, 76, 66]].forEach(p => hdSoftDot(ctx, p[0], p[1], p[2], 0x081030, 0.6));
    }, 4);
    // fog of war: a thick bank that thins out at its edges
    hdTexture(scene, 'map_fog', 580, 380, ctx => {
        const r = hdRandom(91);
        for (let i = 0; i < 260; i++) {
            const a = r() * 7, d = Math.sqrt(r()), x = 290 + Math.cos(a) * d * 210, y = 190 + Math.sin(a) * d * 112, R = 38 + r() * 34;
            hdSoftDot(ctx, x, y, R, hdMix(0x6f86b8, 0xb9c9ea, r()), 0.42);
        }
        ctx.globalCompositeOperation = 'source-atop';
        const g = ctx.createLinearGradient(0, 40, 0, 350); g.addColorStop(0, 'rgba(226,236,255,0.4)'); g.addColorStop(1, 'rgba(24,34,86,0.55)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 580, 380);
    }, 3);
    const stone = (key, top, low, edge) => UI.paint(scene, key, 20, 16, ctx => {
        ctx.fillStyle = 'rgba(12,12,36,0.45)'; ctx.beginPath(); ctx.ellipse(0.5, 2.4, 7.6, 5.2, 0, 0, 7); ctx.fill();
        ctx.fillStyle = edge; ctx.beginPath(); ctx.ellipse(0, 1.2, 7.2, 5, 0, 0, 7); ctx.fill();
        ctx.fillStyle = mapGrad(ctx, 0, -5, 0, 5, [top, low]); ctx.beginPath(); ctx.ellipse(0, -0.4, 6.8, 4.5, 0, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.ellipse(1.4, -2.2, 3, 1.2, 0, 0, 7); ctx.fill();
    });
    stone('map_stone_lit', '#fffbe0', '#ffcf6a', '#a8671c'); stone('map_stone_dim', '#8b93ad', '#5a617c', '#2b3048');
    const plank = (key, a, b) => UI.paint(scene, key, 14, 34, ctx => {
        ctx.fillStyle = 'rgba(8,12,36,0.4)'; ctx.fillRect(-4, -11, 9.5, 27);
        ctx.fillStyle = mapGrad(ctx, 0, -13, 0, 13, [a, b]); ctx.fillRect(-4.5, -13, 9, 26);
        ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(-4.5, -13, 2, 26); ctx.fillStyle = 'rgba(40,20,10,0.6)'; ctx.fillRect(-1, -11, 2, 2); ctx.fillRect(-1, 9, 2, 2);
    });
    plank('map_plank_lit', '#ffd99a', '#b87838'); plank('map_plank_dim', '#7c8199', '#4a5068');
    UI.paint(scene, 'map_sails', 76, 76, ctx => {
        for (let k = 0; k < 4; k++) {
            ctx.save(); ctx.rotate(k * Math.PI / 2 + 0.3);
            ctx.fillStyle = '#6b4a30'; ctx.fillRect(-1.2, -35, 2.4, 35);
            ctx.fillStyle = mapGrad(ctx, 0, 0, 11, 0, ['#ffffff', '#e2d6bc']); ctx.fillRect(1, -34, 10, 24);
            ctx.strokeStyle = 'rgba(107,74,48,0.7)'; ctx.lineWidth = 0.9; ctx.strokeRect(1, -34, 10, 24); for (let q = 1; q < 4; q++) { ctx.beginPath(); ctx.moveTo(1, -34 + q * 6); ctx.lineTo(11, -34 + q * 6); ctx.stroke(); }
            ctx.restore();
        }
        ctx.fillStyle = '#8a5a34'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill();
    });
    UI.paint(scene, 'map_bird', 24, 12, ctx => {
        ctx.strokeStyle = '#26304e'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-10, -2); ctx.quadraticCurveTo(-5, -5, 0, 2); ctx.quadraticCurveTo(5, -5, 10, -2); ctx.stroke();
    });
    UI.paint(scene, 'map_boat', 44, 52, ctx => {
        ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(0, 17, 19, 4, 0, 0, 7); ctx.fill();
        ctx.fillStyle = mapGrad(ctx, 0, 8, 0, 20, ['#a8683c', '#5a3220']); ctx.beginPath(); ctx.moveTo(-17, 8); ctx.lineTo(17, 8); ctx.quadraticCurveTo(13, 19, 6, 19); ctx.lineTo(-9, 19); ctx.quadraticCurveTo(-15, 17, -17, 8); ctx.fill();
        ctx.fillStyle = '#5a3a24'; ctx.fillRect(-1, -22, 2, 30);
        ctx.fillStyle = mapGrad(ctx, 0, 0, 16, 0, ['#ffffff', '#e8dcc6']); ctx.beginPath(); ctx.moveTo(2, -20); ctx.quadraticCurveTo(19, -8, 15, 5); ctx.lineTo(2, 5); ctx.fill();
        ctx.fillStyle = '#e8604c'; ctx.beginPath(); ctx.moveTo(-2, -15); ctx.quadraticCurveTo(-13, -5, -12, 5); ctx.lineTo(-2, 5); ctx.fill();
    });
    UI.paint(scene, 'map_balloon', 48, 74, ctx => {
        const g = ctx.createRadialGradient(7, -20, 2, 0, -12, 24); g.addColorStop(0, '#fff2c0'); g.addColorStop(0.4, '#ff8a5a'); g.addColorStop(1, '#b8304c');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -13, 21, Math.PI * 0.86, Math.PI * 2.14); ctx.quadraticCurveTo(10, 10, 5, 14); ctx.lineTo(-5, 14); ctx.quadraticCurveTo(-10, 10, -19, -4); ctx.fill();
        ctx.fillStyle = 'rgba(255,236,190,0.75)'; ctx.beginPath(); ctx.ellipse(0, -11, 6.5, 23, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = '#5a3a24'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-5, 14); ctx.lineTo(-4, 24); ctx.moveTo(5, 14); ctx.lineTo(4, 24); ctx.stroke();
        ctx.fillStyle = '#9a6236'; ctx.fillRect(-5, 24, 10, 8);
    });
    UI.paint(scene, 'map_flag', 24, 30, ctx => {
        ctx.fillStyle = '#5a3a24'; ctx.fillRect(-8, -12, 2.2, 25);
        ctx.fillStyle = mapGrad(ctx, -6, 0, 9, 0, ['#ffe680', '#f0a020']); ctx.beginPath(); ctx.moveTo(-6, -12); ctx.quadraticCurveTo(0, -15, 9, -10); ctx.lineTo(5, -6); ctx.lineTo(9, -1); ctx.quadraticCurveTo(0, -5, -6, -1); ctx.fill();
        ctx.strokeStyle = '#8a4a08'; ctx.lineWidth = 1; ctx.stroke();
    });
    UI.paint(scene, 'map_islet', 96, 84, ctx => {
        const r = hdRandom(8);
        ctx.fillStyle = mapGrad(ctx, 0, 6, 0, 36, ['#9a8468', '#4a4252']); ctx.beginPath(); ctx.moveTo(-32, 6); ctx.lineTo(-18, 22); ctx.lineTo(-10, 20); ctx.lineTo(0, 37); ctx.lineTo(10, 22); ctx.lineTo(20, 20); ctx.lineTo(32, 6); ctx.fill();
        ctx.fillStyle = mapGrad(ctx, 0, -4, 0, 14, ['#a8ee8c', '#3a9a5c']); ctx.beginPath(); ctx.ellipse(0, 5, 34, 9, 0, 0, 7); ctx.fill();
        ctx.translate(0, -60);       // hdTree keeps crowns below y = 0
        hdTree(ctx, -9, 65, 20, 0x9ae88c, 0x2a7a50, 0x6b4a2f, r); hdTree(ctx, 15, 67, 13, 0x9ae88c, 0x2a7a50, 0x6b4a2f, r);
    });
    UI.paint(scene, 'map_bolt', 40, 84, ctx => {
        ctx.shadowColor = '#9fd4ff'; ctx.shadowBlur = 8 * HIRES_BAKE; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6; ctx.lineJoin = 'round';
        ctx.beginPath(); [[2, -36], [-7, -14], [3, -10], [-6, 10], [4, 14], [-4, 36]].forEach(p => ctx.lineTo(p[0], p[1])); ctx.stroke();
        ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(3, -10); ctx.lineTo(13, 4); ctx.lineTo(10, 14); ctx.stroke();
    });
    UI.paint(scene, 'map_select', 96, 96, ctx => {
        ctx.strokeStyle = '#fff0b0'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.shadowColor = '#ffb52e'; ctx.shadowBlur = 7 * HIRES_BAKE;
        for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.arc(0, 0, 38, k * Math.PI / 4, k * Math.PI / 4 + 0.42); ctx.stroke(); }
    });
    UI.paint(scene, 'map_pip_plate', 60, 40, ctx => { ctx.fillStyle = 'rgba(8,14,36,0.62)'; ctx.beginPath(); ctx.moveTo(-14, -17); ctx.arcTo(27, -17, 27, 17, 12); ctx.arcTo(27, 17, -27, 17, 12); ctx.arcTo(-27, 17, -27, -17, 12); ctx.arcTo(-27, -17, 0, -17, 12); ctx.closePath(); ctx.fill(); });
    UI.paint(scene, 'map_secret', 26, 30, ctx => {
        ctx.fillStyle = '#0a1226'; ctx.beginPath(); ctx.arc(0, -2, 10.5, 0, 7); ctx.fill();
        ctx.fillStyle = mapGrad(ctx, 0, -11, 0, 7, ['#c8f8ff', '#28a8e8']); ctx.beginPath(); ctx.arc(0, -2, 9, 0, 7); ctx.fill();
        ctx.strokeStyle = '#0c3a72'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, -4.6, 3.2, Math.PI, Math.PI * 0.45); ctx.lineTo(0, 0.4); ctx.stroke(); ctx.fillStyle = '#0c3a72'; ctx.beginPath(); ctx.arc(0, 3.8, 1.5, 0, 7); ctx.fill();
    });
}

// ---------- node art ----------

// look: 'locked', 'open', 'done' or 'full' (all three gems)
function mapNodeTexture(scene, color, look, boss) {
    const key = ['map_node', boss ? 'boss' : color, look].join('_');
    const locked = look === 'locked', gold = look === 'done' || look === 'full';
    const face = locked ? 0x4a5270 : (boss ? 0xd23a44 : color), R = boss ? 24 : 21;
    return UI.paint(scene, key, 104, 104, ctx => {
        const ring = locked ? ['#8a93ae', '#4b5371', '#2b3150'] : gold ? ['#fff6c8', '#ffcb3f', '#a8640c'] : ['#ffffff', '#b9c8e6', '#5c6c98'];
        ctx.fillStyle = 'rgba(8,10,34,0.42)'; ctx.beginPath(); ctx.ellipse(3, 14, R * 1.45, R * 0.72, 0, 0, 7); ctx.fill();
        if (boss) {
            // a small keep stands behind the medal
            const S = locked ? 0x5a6280 : 0x8a7490, T = locked ? 0 : 0xc23440;
            mapTurret(ctx, -29, 14, 15, 42, S, T, locked ? 0 : 0xffc860); mapTurret(ctx, 29, 14, 15, 42, S, T, locked ? 0 : 0xffc860); mapWall(ctx, 0, 14, 50, 44, S);
        }
        const disc = (r, y, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(0, y, r, 0, 7); ctx.fill(); };
        disc(R + 6.5, 5, '#0a1226'); disc(R + 5, 5, hdHex(hdMix(face, 0x0a0a20, 0.62)));       // plinth
        disc(R + 6.5, 0, '#0a1226'); disc(R + 5, 0, mapGrad(ctx, 0, -R - 5, 0, R + 5, ring));
        disc(R + 0.8, 0, '#0a1226');
        const g = ctx.createRadialGradient(R * 0.25, -R * 0.45, 1, 0, 0, R * 1.05);
        g.addColorStop(0, hdHex(hdMix(face, 0xffffff, locked ? 0.2 : 0.55))); g.addColorStop(0.5, hdHex(face)); g.addColorStop(1, hdHex(hdMix(face, 0x05051c, 0.45)));
        disc(R - 0.6, 0, g);
        ctx.fillStyle = `rgba(255,255,255,${locked ? 0.1 : 0.3})`; ctx.beginPath(); ctx.ellipse(0, -R * 0.5, R * 0.68, R * 0.32, 0, 0, 7); ctx.fill();
        if (look === 'full') for (let k = 0; k < 6; k++) {
            const a = -Math.PI / 2 + k * Math.PI / 3, x = Math.cos(a) * (R + 3), y = Math.sin(a) * (R + 3);
            ctx.fillStyle = '#5c0840'; ctx.beginPath(); ctx.arc(x, y, 4.6, 0, 7); ctx.fill();
            ctx.fillStyle = '#ff6fc4'; ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 7); ctx.fill(); ctx.fillStyle = '#ffe0f4'; ctx.beginPath(); ctx.arc(x + 1, y - 1, 1.3, 0, 7); ctx.fill();
        }
    });
}

// World name on a parchment scroll
function mapNamePlate(scene, w, locked) {
    return UI.paint(scene, 'map_plate_' + (locked ? 'l' : 'o'), 250, 54, ctx => {
        const col = locked ? ['#aab4d0', '#7b86a8'] : ['#fff6d8', '#e6c98c'], edge = locked ? '#3c4666' : '#8a5a24';
        [-1, 1].forEach(s => {
            ctx.fillStyle = edge; ctx.fillRect(s * 108 - 10, -13, 20, 30);
            ctx.fillStyle = mapGrad(ctx, s * 98, 0, s * 118, 0, [hdMix(locked ? 0x7b86a8 : 0xc99a54, 0, 0.35), locked ? 0x7b86a8 : 0xc99a54]); ctx.fillRect(s * 108 - 8.5, -11.5, 17, 27);
        });
        ctx.shadowColor = 'rgba(4,8,30,0.5)'; ctx.shadowBlur = 7 * HIRES_BAKE; ctx.shadowOffsetY = 3 * HIRES_BAKE;
        ctx.fillStyle = edge; ctx.fillRect(-106, -19, 212, 38); ctx.shadowColor = 'transparent';
        ctx.fillStyle = mapGrad(ctx, 0, -18, 0, 18, col); ctx.fillRect(-104.5, -17.5, 209, 35);
        ctx.strokeStyle = locked ? 'rgba(60,70,102,0.5)' : 'rgba(138,90,36,0.45)'; ctx.lineWidth = 1; ctx.strokeRect(-101, -14.5, 202, 29);
    });
}

// A picture of the level's spot on the map, for the info card. One view per
// level: local x and map y of its centre.
const MAP_VIEWS = [
    [190, 270], [262, 212], [384, 262], [430, 240], [186, 262], [300, 186], [440, 326], [405, 190],
    [206, 262], [336, 214], [436, 360], [410, 210], [220, 176], [372, 196], [312, 366], [420, 220],
    [200, 276], [340, 206], [280, 382], [430, 214], [204, 262], [330, 226], [330, 140], [424, 204]
];
function mapPostcard(scene, i) {
    const W = 136, H = 94, w0 = levelWorld(i), P = MAP_LOOKS[w0], boss = !!CAMPAIGN_LEVELS[i].bossArena;
    const at = mapNodePos(i), px = boss ? at.x - 8 : w0 * MAP_WORLD_W + MAP_VIEWS[i][0], py = boss ? at.y - 6 : MAP_VIEWS[i][1];
    return UI.paint(scene, 'map_card_' + i, W + 20, H + 20, ctx => {
        ctx.shadowColor = 'rgba(2,6,24,0.6)'; ctx.shadowBlur = 6 * HIRES_BAKE; ctx.shadowOffsetY = 3 * HIRES_BAKE;
        ctx.fillStyle = '#fbf6e6'; ctx.fillRect(-W / 2, -H / 2, W, H); ctx.shadowColor = 'transparent';
        const w = W - 10, h = H - 10;
        ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w, h); ctx.clip();
        ctx.fillStyle = hdHex(P.sea); ctx.fillRect(-w / 2, -h / 2, w, h);
        const vw = w * 1.15, vh = h * 1.15, x0 = px - vw / 2, y0 = py - vh / 2;
        for (let c = 0; c < MAP_CHUNKS; c++) {
            const cx = c * MAP_CHUNK_W, a = Math.max(x0, cx), b = Math.min(x0 + vw, cx + MAP_CHUNK_W);
            if (b <= a) continue;
            const src = scene.textures.get(mapChunkKey(c)).getSourceImage(), k = src.width / MAP_CHUNK_W;
            ctx.drawImage(src, (a - cx) * k, y0 * k, (b - a) * k, vh * k, -w / 2 + (a - x0) / 1.15, -h / 2, (b - a) / 1.15 + 0.5, h);
        }
        if (boss) ctx.drawImage(scene.textures.get(mapNodeTexture(scene, 0, 'open', true)).getSourceImage(), -45, -47, 104, 104);
        const v = ctx.createRadialGradient(0, 0, h * 0.4, 0, 0, w * 0.68); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,8,40,0.5)');
        ctx.fillStyle = v; ctx.fillRect(-w / 2, -h / 2, w, h);
    });
}

// ---------- paths ----------

function mapCurve(a, b, bend, n) {
    const pts = [], cx = (a.x + b.x) / 2 + (a.y - b.y) * bend, cy = (a.y + b.y) / 2 + (b.x - a.x) * bend;
    for (let k = 0; k <= n; k++) {
        const t = k / n, u = 1 - t;
        pts.push({ x: u * u * a.x + 2 * u * t * cx + t * t * b.x, y: u * u * a.y + 2 * u * t * cy + t * t * b.y });
    }
    return pts;
}

// ---------- the screen ----------

function showLevelSelect(scene) {
    showingMenu = false;
    showingLevelSelect = true;
    if (typeof showingSpeedrunSelect !== 'undefined') showingSpeedrunSelect = false;
    if (typeof speedrunMode !== 'undefined') speedrunMode = false;
    clearMenuObjects();
    if (typeof setGameplayHUDVisible === 'function') setGameplayHUDVisible(false);

    const T = UI.theme, C = T.color, CX = VIEW_W / 2, ADD = Phaser.BlendModes.ADD;
    const count = CAMPAIGN_LEVELS.length;
    const inkCss = UI.css(C.ink);
    const still = UI.quiet(), low = typeof lowFxMode !== 'undefined' && lowFxMode;
    mapTextures(scene);

    // Focus: the map selection is the focus. The arrows walk the path (onKey
    // swallows them, so they never move kit focus onto the buttons) and Space /
    // Enter press Play, which holds the kit focus ring. The mouse can still
    // hover and click Play or Back; the next arrow key puts the ring back on Play.
    const s = UI.screen(scene, {
        id: 'world-map', depth: T.depth.menu, backdrop: false,
        onBack: () => back(),
        onKey: (e) => onKey(e)
    });
    s.opaque = true;

    const ticks = [];                       // (t seconds, dt) => {}, run every frame
    const img = (parent, x, y, key) => { const o = scene.add.image(x, y, key); parent.add(o); return o; };
    const mapText = (x, y, text, size, color, extra) => scene.add.text(x, y, text, Object.assign({
        fontFamily: T.font, fontSize: size + 'px', fontStyle: 'bold', color: color, resolution: T.textResolution
    }, extra || {})).setOrigin(0.5);

    // ---- Sea: scrolls with the map, with two sheets of ripples over it ----
    const sea = scene.add.container(0, 0);
    img(sea, 0, 0, 'map_sea').setOrigin(0, 0).setDisplaySize(MAP_W, MAP_H);
    s.add(sea, 0, { backdrop: true });
    const ripples = [0.4, 0.26].map((a, i) => {
        const r = scene.add.tileSprite(0, 0, VIEW_W, VIEW_H, 'map_waves').setOrigin(0, 0).setAlpha(a).setTileScale(i ? 1.7 : 1);
        s.add(r, 0, { backdrop: true });
        return r;
    });

    // ---- The map: everything below scrolls sideways together ----
    const map = scene.add.container(0, 0);
    const foam = img(map, 0, 0, 'map_foam').setOrigin(0, 0).setScale(2);
    const glints = [];
    if (!low) for (let i = 0; i < 26; i++) glints.push({ o: img(map, -99, 0, 'fx_star').setBlendMode(ADD).setAlpha(0), t: 1 + i * 0.13, life: 1 });
    for (let c = 0; c < MAP_CHUNKS; c++) img(map, c * MAP_CHUNK_W, 0, mapChunkKey(c)).setOrigin(0, 0);

    const unlocked = [], worldOpen = [];
    for (let i = 0; i < count; i++) { unlocked[i] = isLevelUnlocked(i); if (unlocked[i]) worldOpen[levelWorld(i)] = true; }
    // Levels opened since the last visit light their path up on arrival
    const isNew = i => T.motion && mapSeen && unlocked[i] && !mapSeen[i];

    // ---- What moves on the islands ----
    const glow = (x, y, tint, scale, alpha, wobble) => {
        const o = img(map, x, y, 'ui_glow').setBlendMode(ADD).setTint(tint).setScale(scale).setAlpha(alpha);
        ticks.push(t => o.setAlpha(alpha * (1 + Math.sin(t * wobble + x) * 0.22 + Math.sin(t * wobble * 2.7 + y) * 0.1)));
    };
    const W = w => w * MAP_WORLD_W;
    const sails = img(map, W(0) + 384, 243, 'map_sails');
    ticks.push(t => sails.setRotation(t * 0.7));
    [[214, 132, 0xff7a2a, 0.9, 0.55, 3.1], [306, 380, 0xff6a24, 1, 0.4, 2.3], [446, 346, 0xff6a24, 0.6, 0.4, 2.9], [372, 240, 0xffb050, 0.5, 0.4, 5]].forEach(g => glow(W(3) + g[0], g[1], g[2], g[3], g[4], g[5]));
    [[336, 244, 0x46e0ff, 0.9, 0.5, 1.3], [186, 276, 0x5fe0ff, 0.6, 0.35, 1.7], [436, 372, 0x5fe0ff, 0.7, 0.35, 1.1], [440, 286, 0xb48cff, 0.5, 0.35, 1.5], [232, 382, 0x5fe0ff, 0.5, 0.3, 1.9]].forEach(g => glow(W(2) + g[0], g[1], g[2], g[3], g[4], g[5]));
    [[330, 94, 0xa88cff, 0.9, 0.7, 2.2], [330, 238, 0xffd070, 0.5, 0.4, 1.4], [190, 280, 0xff8a2c, 0.5, 0.4, 6], [214, 356, 0xb48cff, 0.5, 0.35, 1.6], [410, 374, 0xb48cff, 0.5, 0.35, 1.2]].forEach(g => glow(W(5) + g[0], g[1], g[2], g[3], g[4], g[5]));
    hdGearTexture(scene, 'map_gear_a', 22, 0xc89a58); hdGearTexture(scene, 'map_gear_b', 14, 0x9a7440);
    [[272, 262, 'map_gear_a', 0.5], [299, 283, 'map_gear_b', -0.78], [410, 246, 'map_gear_a', -0.4], [382, 268, 'map_gear_b', 0.63]].forEach(([x, y, k, v]) => {
        img(map, W(5) + x + 1, y + 4, k).setTint(0x0c0824).setAlpha(0.5);
        const o = img(map, W(5) + x, y, k);
        ticks.push(t => o.setRotation(t * v));
    });
    // floating islets, a balloon and boats
    const bob = (o, amp, sp, dx) => { const x = o.x, y = o.y; ticks.push(t => { o.y = y + Math.sin(t * sp + x) * amp; if (dx) { o.x = x + Math.sin(t * sp * 0.31 + x) * dx; o.setRotation(Math.sin(t * sp * 1.3) * 0.05); } }); };
    bob(img(map, W(4) + 170, 158, 'map_islet').setScale(0.95), 4, 0.8); bob(img(map, W(4) + 446, 166, 'map_islet').setScale(-0.72, 0.72), 5, 1.05);
    bob(img(map, W(1) + 70, 398, 'map_boat').setScale(0.95), 2.4, 1.5, 9); bob(img(map, W(2) + 66, 176, 'map_boat').setScale(-0.7, 0.7), 2, 1.3, 11);
    bob(img(map, W(4) + 62, 190, 'map_balloon').setScale(0.95), 7, 0.6, 14); bob(img(map, 58, 214, 'map_boat').setScale(0.62), 1.8, 1.4, 8);
    // smoke: a fixed set of puffs per chimney
    const smoke = (x, y, tint, n, size, rise) => {
        for (let k = 0; k < n; k++) {
            const o = img(map, x, y, 'fx_smoke').setTint(tint), off = k / n;
            ticks.push(t => {
                const p = (t * 0.16 + off) % 1;
                o.setPosition(x + Math.sin(p * 5 + off * 9) * 5 + p * 16, y - p * rise).setScale(size * (0.35 + p)).setAlpha(Math.sin(Math.min(1, p * 4) * Math.PI / 2) * (1 - p) * 0.7).setRotation(p * 2 + off * 6);
            });
        }
    };
    if (!low) {
        smoke(W(0) + 201, 238, 0xffffff, 4, 0.5, 42); smoke(W(3) + 214, 128, 0x4a2a34, 6, 1.5, 60);
        smoke(W(5) + 178, 238, 0x8a80b8, 4, 0.7, 48); smoke(W(5) + 200, 238, 0x8a80b8, 4, 0.7, 48);
    }
    // a storm sits on Thunderhead
    const storm = img(map, W(4) + 486, 206, 'hd_cloud_night_1');
    hdCloudTexture(scene, 1, 'night'); hdCloudTexture(scene, 0, 'day'); hdCloudTexture(scene, 2, 'day'); hdCloudTexture(scene, 3, 'day');
    storm.setTexture('hd_cloud_night_1').setScale(0.36);
    const bolt = img(map, W(4) + 500, 232, 'map_bolt').setAlpha(0).setScale(0.6);
    ticks.push(t => {
        storm.x = W(4) + 486 + Math.sin(t * 0.4) * 5;
        const f = t % 5.3;
        bolt.setAlpha(f < 0.09 || (f > 0.16 && f < 0.22) ? 1 : 0);
        storm.setTint(bolt.alpha ? 0xffffff : 0xb8bfe8);
    });

    // ---- Paths: a soft track, then stones (planks over water) ----
    const segs = [];                         // segs[i] joins level i and i + 1
    const lights = scene.add.container(0, 0);
    const track = scene.add.graphics();
    map.add([track, lights]);
    const newStones = [];
    for (let i = 0; i < count - 1; i++) {
        const a = mapNodePos(i), b = mapNodePos(i + 1), pts = mapCurve(a, b, i % 2 ? -0.1 : 0.1, 24);
        const open = unlocked[i + 1], bridge = i % 4 === 3, fresh = isNew(i + 1);
        segs.push(pts);
        let dist = 0, next = 30, end = -30;
        for (let k = 1; k < pts.length; k++) end += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y);
        const step = bridge ? 11 : 15.5;
        for (let k = 1; k < pts.length; k++) {
            const p = pts[k - 1], q = pts[k], d = Math.hypot(q.x - p.x, q.y - p.y);
            while (next <= dist + d && next <= end) {
                const f = (next - dist) / d, x = p.x + (q.x - p.x) * f, y = p.y + (q.y - p.y) * f;
                const wet = bridge && !mapOnLand(x, y, -12), kind = wet ? 'map_plank_' : 'map_stone_';
                const o = img(map, x, y, kind + (open && !fresh ? 'lit' : 'dim'));
                if (wet) o.setRotation(Math.atan2(q.y - p.y, q.x - p.x));
                let g = null;
                if (open && !low) g = img(lights, x, y, 'ui_glow').setBlendMode(ADD).setTint(0xffc85a).setScale(0.36).setAlpha(fresh ? 0 : 0.3);
                if (fresh) newStones.push({ o, g, key: kind + 'lit', i: i + 1 });
                next += wet ? 11 : step;
            }
            dist += d;
        }
        if (!bridge) { track.lineStyle(17, 0x2a1c10, 0.16); track.strokePoints(pts, false, false); }
    }
    // Secret paths arc over the top, and only appear once found
    const secretCurves = SECRET_PATHS.map(p => {
        if (!isSecretFound(p.from)) return null;
        const a = mapNodePos(p.from), b = mapNodePos(p.to);
        const pts = mapCurve(a, b, 0, 40), lift = Math.min(a.y, b.y) - 200;
        pts.forEach((q, k) => { q.y -= Math.sin(k / 40 * Math.PI) * lift * 0.62; });
        for (let k = 3; k < 38; k += 2) {
            const o = img(map, pts[k].x, pts[k].y, 'ui_glow').setBlendMode(ADD).setTint(0x4fd8ff).setScale(0.2);
            img(map, pts[k].x, pts[k].y, 'fx_star').setTint(0xc8f6ff).setScale(0.42);
            ticks.push(t => { const v = Math.max(0, Math.sin(t * 2.4 - k * 0.32)); o.setAlpha(0.35 + v * 0.45).setScale(0.13 + v * 0.13); });
        }
        return { from: p.from, to: p.to, pts };
    });

    // ---- Fog over the worlds not reached yet ----
    WORLDS.forEach((world, w) => {
        const opening = worldOpen[w] && mapSeen && T.motion && [0, 1, 2, 3].every(k => !mapSeen[w * 4 + k]);
        if (worldOpen[w] && !opening) return;
        const x = W(w) + MAP_LAND.cx, parts = [];
        const bank = img(map, x, 292, 'map_fog');
        parts.push({ o: bank, a: 1 });
        for (let k = 0; k < (low ? 2 : 6); k++) {
            const o = img(map, 0, 0, 'hd_cloud_day_' + [0, 2, 3][k % 3]).setTint(0x9fb0de).setScale(0.8 + (k % 3) * 0.16, 0.72);
            const bx = x - 150 + (k * 137) % 310, by = 226 + (k * 53) % 150;
            parts.push({ o, a: 0.72 });
            ticks.push(t => o.setPosition(bx + Math.sin(t * 0.16 + k * 1.9) * 42, by + Math.sin(t * 0.23 + k) * 9));
        }
        parts.forEach(p => p.o.setAlpha(p.a));
        if (opening) ticks.push(t => { const k = Math.max(0, 1 - Math.max(0, t - 0.8) / 1.6); parts.forEach(p => p.o.setAlpha(p.a * k)); });
    });

    // Clicks on nodes follow the kit's rules: none while the screen animates
    // or while a popup covers it
    const mapInput = () => s.state === 'open' && s.inputEnabled && UI.top() === s;

    // ---- Nodes ----
    const nodes = [];
    const ringSel = img(map, 0, 0, 'map_select');
    const beam = img(map, 0, 0, 'ui_glow').setBlendMode(ADD).setTint(0xffd67a).setScale(1.3, 1).setAlpha(0.5);
    const PIP = 13;      // star / gem pip size under a node
    const pips = (box, y, filled, full, empty) => {
        for (let k = 0; k < 3; k++) box.add(UI.icon(scene, k < filled ? full : empty, PIP).setPosition((k - 1) * (PIP + 2), y));
    };
    let goal = -1;       // the furthest open level still to beat
    for (let i = 0; i < count; i++) if (unlocked[i] && !completedLevels['level' + i]) goal = i;
    for (let i = 0; i < count; i++) {
        const pos = mapNodePos(i), done = !!completedLevels['level' + i], boss = !!CAMPAIGN_LEVELS[i].bossArena;
        const gems = getLevelGems(i).filter(Boolean).length, open = unlocked[i];
        const look = !open ? 'locked' : gems === 3 ? 'full' : done ? 'done' : 'open';
        const box = scene.add.container(pos.x, pos.y);
        map.add(box);
        if (look === 'full') { const h = scene.add.image(0, 0, 'ui_glow').setBlendMode(ADD).setTint(0xff6fd0).setScale(0.95); box.add(h); ticks.push(t => h.setAlpha(0.4 + Math.sin(t * 2 + i) * 0.14)); }
        if (i === goal) { const h = scene.add.image(0, 0, 'fx_ring').setBlendMode(ADD).setTint(0xfff0b0); box.add(h); ticks.push(t => { const p = (t * 0.6) % 1; h.setScale(0.4 + p * 0.55).setAlpha((1 - p) * 0.9); }); if (still) h.setVisible(false); }
        const dot = scene.add.image(0, 0, mapNodeTexture(scene, WORLDS[levelWorld(i)].color, look, boss));
        box.add(dot);
        let label;
        if (!open) { label = UI.icon(scene, 'lock', 19, C.iconDisabled); box.setAlpha(worldOpen[levelWorld(i)] ? 1 : 0.85); }
        else if (boss) label = UI.icon(scene, 'crown', 26).setPosition(0, -1);
        else label = mapText(0, -1, levelLabel(i), 15, T.text.white, { stroke: inkCss, strokeThickness: 4 });
        box.add(label);
        if (open) {
            const r = boss ? 26 : 22;
            box.add(scene.add.image(0, r + 26, 'map_pip_plate'));
            pips(box, r + 19, getStarCount(i), 'star', 'starEmpty');
            pips(box, r + 34, gems, 'gem', 'gemEmpty');
            if (done) { const f = scene.add.image(r - 3, -r - 5, 'map_flag').setOrigin(0.2, 0.9); box.add(f); ticks.push(t => f.setScale(1 + Math.sin(t * 5 + i) * 0.09, 1).setRotation(Math.sin(t * 2.6 + i) * 0.05)); }
            if (isSecretFound(i) && SECRET_PATHS.some(p => p.from === i)) box.add(scene.add.image(-r - 1, -r + 1, 'map_secret'));
            // round hit area, a little larger than the medal
            const hit = scene.add.circle(0, 0, r + 8, 0xffffff, 0.001);
            box.add(hit);
            hit.setInteractive({ useHandCursor: true });
            hit.uiLabel = levelLabel(i);     // names the node in the control inventory
            hit.on('pointerover', () => { if (mapInput()) nodes[i].hover = true; });
            hit.on('pointerout', () => { nodes[i].hover = false; });
            hit.on('pointerup', () => {
                if (!mapInput()) return;
                if (mapSelected === i) play(); else select(i, true);
            });
        }
        nodes.push({ pos: pos, unlocked: open, box: box, hover: false, size: 1, dip: 0, v: 0, birth: isNew(i) ? 1.6 : 0 });
    }

    // World names, above the clouds
    const names = scene.add.container(0, 0);
    WORLDS.forEach((world, w) => {
        const locked = !worldOpen[w], plate = scene.add.container(W(w) + MAP_LAND.cx, 108);
        plate.add(scene.add.image(0, 0, mapNamePlate(scene, w, locked)));
        const cap = mapText(0, -9, `WORLD ${w + 1}`, 10.5, locked ? '#36405e' : '#7a4a16');
        if (cap.setLetterSpacing) cap.setLetterSpacing(2);
        plate.add([cap, mapText(0, 5, world.name.toUpperCase(), 16, locked ? '#1f2744' : '#3f2208')]);
        if (locked) plate.add([UI.icon(scene, 'lock', 15, 0xe6ebfa).setPosition(-88, 0)]);
        names.add(plate);
    });

    // ---- The hero, standing on the selected node ----
    const shadow = img(map, 0, 0, 'ui_glow').setTint(0x000018).setScale(0.3, 0.12).setAlpha(0.75);
    const hero = menuHero(scene);
    map.add(hero);

    // ---- Birds, and clouds with their shadows ----
    const flock = [];
    if (!low) for (let k = 0; k < 7; k++) flock.push({ o: img(map, 0, 0, 'map_bird').setScale(0.8 - (k % 3) * 0.1), x: (k < 4 ? 0 : 1700) - Math.abs(k % 4 - 1.5) * 26 - k * 9, y: (k < 4 ? 176 : 206) + (k % 4) * 13, k });
    ticks.push(t => flock.forEach(b => b.o.setPosition((b.x + t * 34) % (MAP_W + 200) - 100, b.y + Math.sin(t * 0.7 + b.k) * 10).setScale(b.o.scaleX, 0.35 + Math.abs(Math.sin(t * 6 + b.k * 1.3)) * 0.6)));
    // Adopted once fully built, so every child gets the screen's scroll factor
    s.add(map, 1, { backdrop: true });
    const sky = scene.add.container(0, 0);
    if (!low) for (let k = 0; k < 9; k++) {
        const y = k % 2 ? 420 + (k * 31) % 36 : 92 + (k * 23) % 34, sc = 0.5 + (k % 4) * 0.12, x0 = k * 405, sp = 7 + (k % 3) * 3;
        const sh = scene.add.image(0, 0, 'map_cloud_shadow').setScale(sc * 1.1).setAlpha(0.45);
        map.addAt(sh, map.getIndex(track));
        const o = img(sky, 0, 0, 'hd_cloud_day_' + [0, 2, 3][k % 3]).setScale(sc).setAlpha(0.9);
        sh.setScrollFactor(0);
        ticks.push(t => { const x = (x0 + t * sp) % (MAP_W + 500) - 250; o.setPosition(x, y); sh.setPosition(x + 34, y + 104); });
    }
    s.add(sky, 1, { backdrop: true });
    s.add(names, 2, { backdrop: true });

    // Time of day over the whole view, and darker edges
    const wash = scene.add.rectangle(0, 0, VIEW_W, VIEW_H, 0xffffff, 0).setOrigin(0, 0);
    s.add(wash, 1, { backdrop: true });
    s.add(scene.add.image(0, 0, 'ui_vignette').setOrigin(0, 0).setDisplaySize(VIEW_W, VIEW_H).setAlpha(0.7), 1, { backdrop: true });

    // ---- Header ----
    s.title(CX, 38, 'WORLD MAP', { ribbon: true });
    s.stat(24, 34, 'star', `${getTotalStars()}/${count * 3}`, { color: 'gold', align: 'left' });
    s.stat(VIEW_W - 24, 34, 'gem', `${getTotalGems()}/${count * 3}`, { color: 'pink', align: 'right' });

    // ---- Info card: a picture of the place, its records, and Play ----
    const PANEL_W = 740, PANEL_Y = 496, L = CX - PANEL_W / 2 + 178;
    s.panel(CX, PANEL_Y, PANEL_W, 124);
    const card = s.add(scene.add.image(CX - PANEL_W / 2 + 88, PANEL_Y - 2, 'ui_glow').setRotation(-0.045));
    const title = s.label(L, PANEL_Y - 38, '', { style: 'body', size: T.size.value, align: 'left' });
    const timeLine = s.label(L, PANEL_Y - 11, '', { style: 'small', align: 'left' });
    const starIcons = [], gemIcons = [];
    for (let k = 0; k < 3; k++) {
        starIcons.push([s.icon(L + 11 + k * 26, PANEL_Y + 16, 'star', 21), s.icon(L + 11 + k * 26, PANEL_Y + 16, 'starEmpty', 21)]);
        gemIcons.push([s.icon(L + 112 + k * 26, PANEL_Y + 16, 'gem', 20), s.icon(L + 112 + k * 26, PANEL_Y + 16, 'gemEmpty', 20)]);
    }
    const bossLine = s.label(L, PANEL_Y + 42, 'Boss level', { style: 'small', color: 'danger', align: 'left' });
    const secretLine = s.label(L, PANEL_Y + 42, '', { style: 'small', color: 'cyan', align: 'left' });
    const BTN_X = CX + PANEL_W / 2 - 114;
    const playBtn = s.button(BTN_X, PANEL_Y - 24, 'PLAY', { role: 'go', icon: 'play', width: 180, default: true, onClick: () => play() });
    s.button(BTN_X, PANEL_Y + 32, 'BACK', { role: 'neutral', size: 'sm', icon: 'back', width: 180, onClick: () => back() });

    s.hintBar([['← →', 'Walk'], ['↑ ↓', 'Secret path'], ['SPACE', 'Play'], ['ESC', 'Back']]);

    // ---- Walking. `at` is a place along the main path (level index, with
    // fractions between levels); a found secret path is walked on its own curve ----
    const trip = { on: false, from: 0, to: 0, t: 0, dur: 1, hops: 2, last: 0, curve: null, back: false };
    let at = 0, offX = 0, offY = 0, face = 1, heroX = 0, heroY = 0, camTo = 0;
    const spot = { x: 0, y: 0 };
    const along = (pts, k) => {
        const f = Math.max(0, Math.min(1, k)) * (pts.length - 1), a = Math.min(pts.length - 2, Math.floor(f)), p = pts[a], q = pts[a + 1];
        spot.x = p.x + (q.x - p.x) * (f - a); spot.y = p.y + (q.y - p.y) * (f - a);
    };
    const place = u => { const a = Math.max(0, Math.min(count - 2, Math.floor(u))); along(segs[a], u - a); };
    const scrollFor = i => Phaser.Math.Clamp(VIEW_W / 2 - nodes[i].pos.x, VIEW_W - MAP_W, 0);

    function walkTo(i) {
        const secret = secretCurves.find(c => c && ((c.from === mapSelected && c.to === i) || (c.to === mapSelected && c.from === i)));
        // cut short: carry on from wherever the hero is
        if (trip.on && trip.curve) at = trip.to;
        if (secret && !trip.on && trip.viaSecret) trip.curve = secret; else trip.curve = null;
        const steps = trip.curve ? 1.6 : Math.abs(i - at);
        place(at); offX = heroX - spot.x; offY = heroY - spot.y;
        Object.assign(trip, { on: true, from: at, to: i, t: 0, dur: Math.min(1.15, 0.2 + steps * 0.2), hops: Math.max(2, Math.min(9, Math.round(steps * 2.2))), last: 0, back: !!trip.curve && trip.curve.to === mapSelected });
    }

    function select(i, animate) {
        if (i < 0 || i >= count || !nodes[i].unlocked) return;
        const from = mapSelected;
        const pos = nodes[i].pos;
        const lvl = CAMPAIGN_LEVELS[i];
        camTo = scrollFor(i);
        if (animate && T.motion) {
            if (from !== i) walkTo(i);
        } else {
            trip.on = false; at = i; offX = offY = 0;
            heroX = pos.x; heroY = pos.y;
            map.x = camTo;
        }
        if (animate && typeof playSound === 'function') playSound('menuHover');
        mapSelected = i;
        title.setText(`${levelLabel(i)}  ${lvl.name.replace(/^Level\s+\d+\s*[-–]\s*/i, '')}`);
        const best = bestTimes['level' + i];
        timeLine.setText(`Best time ${best ? formatTime(best) : '--:--'}      Target ${formatTime(lvl.targetTime || 60000)}`);
        const st = starData['level' + i] || {}, won = [st.completion, st.coins, st.time], gems = getLevelGems(i);
        for (let k = 0; k < 3; k++) {
            starIcons[k][0].setVisible(!!won[k]); starIcons[k][1].setVisible(!won[k]);
            gemIcons[k][0].setVisible(!!gems[k]); gemIcons[k][1].setVisible(!gems[k]);
        }
        bossLine.setVisible(!!lvl.bossArena);
        const hasSecret = SECRET_PATHS.some(p => p.from === i);
        secretLine.setText(hasSecret ? (isSecretFound(i) ? 'Secret exit found' : 'There is a secret exit here…') : '');
        secretLine.x = L + (lvl.bossArena ? bossLine.width + 24 : 0);
        card.setTexture(mapPostcard(scene, i));
        cardPop = animate ? 1 : 0;
    }
    let cardPop = 0;

    function play() {
        if (!nodes[mapSelected].unlocked) return;
        currentLevelIndex = mapSelected;
        if (typeof endlessMode !== 'undefined') endlessMode = false;
        if (typeof dailyChallengeMode !== 'undefined') dailyChallengeMode = false;
        clearMenuObjects();
        showingLevelSelect = false;
        if (typeof restartWithTransition === 'function') restartWithTransition(scene);
        else scene.scene.restart();
    }

    function back() {
        clearMenuObjects();
        showMainMenu(scene);
    }

    // Runs before the kit's own navigation; true = handled
    function onKey(e) {
        if (!showingLevelSelect) return false;
        const step = (dir) => {
            let i = mapSelected + dir;
            while (i >= 0 && i < count && !nodes[i].unlocked) i += dir;
            select(i, true);
        };
        const code = e.code || e.key;
        switch (code) {
            case 'ArrowLeft': step(-1); break;
            case 'ArrowRight': step(1); break;
            case 'ArrowUp':
            case 'ArrowDown': {
                const p = SECRET_PATHS.find(sp => isSecretFound(sp.from) && (sp.from === mapSelected || sp.to === mapSelected));
                if (p) { trip.viaSecret = true; select(p.from === mapSelected ? p.to : p.from, true); trip.viaSecret = false; }
                break;
            }
            case 'Space':
            case 'Enter':
            case 'NumpadEnter':
                // the kit presses the focused button: make sure that is Play
                if (s.focused !== playBtn.record) s.setFocus(playBtn, { silent: true });
                return false;
            default:
                return false;     // Esc and the rest: the kit's defaults
        }
        if (e.preventDefault) e.preventDefault();
        if (s.focused !== playBtn.record) s.setFocus(playBtn, { silent: true });
        return true;
    }

    // ---- Every frame ----
    const dust = (n) => {
        if (low || still || typeof Fx === 'undefined') return;
        Fx.emit({ x: map.x + heroX, y: heroY - 2, kind: 'smoke', color: 0xfff2d8, n: n, speed: [14, 46], angle: -Math.PI / 2, spread: 2.8, life: [0.25, 0.5], size: [0.22, 0.4], grow: 0.8, alpha: 0.7, area: 6, screen: true, depth: s.depth + 1.5 });
    };
    function moveHero(t, dt) {
        const node = nodes[trip.on ? trip.to : mapSelected];
        let hop = 0;
        if (trip.on) {
            trip.t = Math.min(1, trip.t + dt / trip.dur);
            const k = trip.t, e = k * k * (3 - 2 * k), px = heroX;
            if (trip.curve) along(trip.curve.pts, trip.back ? 1 - e : e);
            else { at = trip.from + (trip.to - trip.from) * e; place(at); }
            const left = 1 - e;
            heroX = spot.x + offX * left; heroY = spot.y + offY * left;
            if (Math.abs(heroX - px) > 0.05) face = heroX > px ? 1 : -1;
            const beat = e * trip.hops, n = Math.floor(beat);
            hop = Math.abs(Math.sin(beat * Math.PI)) * 15;
            if (n > trip.last && k < 1) { trip.last = n; dust(2); }
            if (k >= 1) { trip.on = false; at = trip.to; offX = offY = 0; hop = 0; node.v = 70; dust(6); }
        }
        const air = hop / 15, br = trip.on || still ? 0 : Math.sin(t * 4.4) * 0.025;
        hero.setPosition(heroX, heroY - 8 - hop + node.dip * (trip.on ? 0 : 1)).setScale(face * (1 - air * 0.07 - br), 1 + air * 0.1 + br);
        shadow.setPosition(heroX, heroY - 6).setScale(0.3 * (1 - air * 0.35), 0.12 * (1 - air * 0.35));
        ringSel.setPosition(node.pos.x, node.pos.y).setRotation(still ? 0 : t * 0.6).setScale(CAMPAIGN_LEVELS[mapSelected].bossArena ? 1.06 : 0.96);
        beam.setPosition(node.pos.x, node.pos.y);
    }

    function tick(ms, dt) {
        const t = ms / 1000;
        map.x += (camTo - map.x) * (T.motion ? 1 - Math.exp(-5.5 * dt) : 1);
        sea.x = sky.x = names.x = map.x;
        const m = still ? 0 : t;
        ripples[0].setTilePosition(-map.x + m * 9, Math.sin(m * 0.5) * 5);
        ripples[1].setTilePosition((-map.x - m * 6) / 1.7, 40 + Math.cos(m * 0.4) * 5);
        foam.setAlpha(0.75 + Math.sin(m * 1.5) * 0.2).setY(Math.sin(m * 0.8) * 1.6);
        moveHero(t, dt);
        for (let i = 0; i < nodes.length; i++) {
            const n = nodes[i];
            n.v += (-n.dip * 300 - n.v * 14) * dt; n.dip += n.v * dt;
            const want = n.hover ? 1.12 : (i === mapSelected ? 1.05 : 1);
            n.size += (want - n.size) * Math.min(1, dt * 14);
            let k = n.size;
            if (n.birth) {
                const b = Math.max(0, Math.min(1, (t - n.birth) / 0.45));
                k *= 1 + Math.sin(b * Math.PI) * 0.35;
                if (b > 0 && !n.cheer) { n.cheer = true; if (typeof Fx !== 'undefined') Fx.emit({ x: map.x + n.pos.x, y: n.pos.y, kind: 'star', color: [0xffe08a, 0xffffff], n: 14, speed: [50, 190], life: [0.5, 1], size: [0.5, 1], glow: true, screen: true, depth: s.depth + 2 }); }
            }
            n.box.setScale(k).setY(n.pos.y + n.dip);
        }
        while (newStones.length && t > 0.7 + (stonesLit) * 0.07) {
            const st = newStones.shift(); stonesLit++;
            st.o.setTexture(st.key); if (st.g) st.g.setAlpha(0.3);
        }
        for (let i = 0; i < glints.length; i++) {
            const g = glints[i];
            g.t += dt / g.life;
            if (g.t >= 1) {
                g.t = 0; g.life = 0.7 + Math.random() * 1.1;
                const x = -map.x + Math.random() * VIEW_W, y = 86 + Math.random() * 480;
                g.ok = !mapOnLand(x, y, 20) && !still;
                g.o.setPosition(x, y).setTint(MAP_LOOKS[Math.max(0, Math.min(5, Math.floor((x - 68) / MAP_WORLD_W)))].glint);
            }
            const v = Math.sin(g.t * Math.PI);
            g.o.setAlpha(g.ok ? v * 0.85 : 0).setScale(0.25 + v * 0.45).setRotation(g.t * 0.8);
        }
        // time of day follows the view
        const f = Math.max(0, Math.min(4.999, (-map.x + VIEW_W / 2 - MAP_LAND.cx) / MAP_WORLD_W)), a = MAP_LOOKS[Math.floor(f)].wash, b = MAP_LOOKS[Math.floor(f) + 1].wash;
        wash.setFillStyle(hdMix(a[0], b[0], f % 1), a[1] + (b[1] - a[1]) * (f % 1));
        cardPop *= Math.exp(-9 * dt);
        card.setScale(1 + cardPop * 0.1).setRotation(-0.045 - cardPop * 0.07);
        if (!still || t < 0.1) for (let i = 0; i < ticks.length; i++) ticks[i](still ? 0.5 : t);
    }
    let stonesLit = 0;

    // Open on the level last played, or the furthest one reached
    let startAt = Phaser.Math.Clamp(currentLevelIndex, 0, count - 1);
    if (!nodes[startAt].unlocked) startAt = 0;
    select(startAt, false);
    if (T.motion && !still) map.x = Math.min(0, camTo + 70);
    mapSeen = unlocked.slice();
    tick(0, 0);
    s.onUpdate(tick);

    s.open();
    // Removed with the rest of the screen by clearMenuObjects
    menuObjects.push({ destroy: () => s.destroy() });
}
