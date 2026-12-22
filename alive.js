// ========================
// Living world
// ========================
// Scenery that reacts: plants, chains and banners that sway in one travelling
// wind and bend around the hero, weather, critters that flee, liquids in the
// pits, lamps, contact shadows and dark shapes close to the camera.
// Presentation only: nothing here changes physics or score.
//
//   Alive.attach(scene)                      once per scene, from hdlook.js
//   Alive.setWorld(name)                     hdlook.js, whenever scenery is built
//   Alive.warm(name)                         endless: jobs that paint a world ahead
//   Alive.platform(img, x, y, w, h)          dresses a platform (hdTerrainBlock)
//   Alive.gust(x, y, radius, strength)       push of air (landings, pounds, dashes)
//
// Everything on or under a surface is a plain record in a 256px column of the
// level. Only columns near the camera hold sprites, borrowed from one pool,
// so the cost depends on the screen and not on the length of the level.
// ALIVE_WORLDS below says what grows, flies and falls in each world.

const ALIVE_COL = 256;          // column width
const ALIVE_MAX_SPRITES = 170;  // plants, hangings and critters together

// ground / plat: what grows there, [kind, weight]. front: short tufts drawn
// over the hero's feet. hang: what hangs under platforms. gap: px between
// ground plants. critters: [behaviour, look]. pit: the liquid down there.
const ALIVE_WORLDS = {
    meadow: {
        blades: [0x4d8f2c, 0xb4e068], leaf: [0x3f7d2c, 0x86c24c], bloom: [0xffffff, 0xffd84a, 0xff8fc4, 0xb79bff, 0xff6a5a],
        ground: [['grass', 5], ['tall', 2], ['flower', 5], ['fern', 1]], plat: [['grass', 4], ['flower', 4], ['tall', 1]],
        front: 'grass', hang: [['vine', 3], ['bloomvine', 2]], gap: 26, wind: 1,
        critters: [['bird', 'blue'], ['bird', 'robin']], flutter: [0xffa24a, 0xfff6e0, 0x8fb8ff, 0xffe066], pit: 'water', raydust: true
    },
    canyon: {
        blades: [0x9a7a3a, 0xe8cf86], leaf: [0x5d7a3a, 0xa8b868], bloom: [0xff7a5a, 0xffd070, 0xff9ac0],
        ground: [['grass', 5], ['agave', 2], ['tall', 1], ['flower', 1]], plat: [['grass', 4], ['agave', 1], ['flower', 1]],
        front: 'grass', hang: [['root', 3], ['charm', 1]], gap: 44, wind: 1.25,
        critters: [['scurry', 'lizard'], ['bird', 'sand']], pit: 'dust', sand: true, tumble: true
    },
    canyonNight: {
        blades: [0x39443f, 0x8a9c90], leaf: [0x2e4038, 0x6a8a78], bloom: [0x9fd8ff, 0xc8b0ff],
        ground: [['grass', 5], ['agave', 2], ['nightbloom', 2]], plat: [['grass', 3], ['nightbloom', 2]],
        front: 'grass', hang: [['root', 3], ['charm', 1]], gap: 42, wind: 0.8, glow: 0x9fd0ff,
        critters: [['scurry', 'lizard'], ['bird', 'owl']], pit: 'mist', mist: '120,170,210', fireflies: 0xc8ff8a, stars: true
    },
    cave: {
        blades: [0x2c4a5a, 0x7ac0c8], leaf: [0x1e4450, 0x4aa0a8], bloom: [0x5ff0ff, 0xd070ff],
        ground: [['mushroom', 5], ['curl', 3]], plat: [['mushroom', 4], ['curl', 2]],
        front: null, hang: [['glowworm', 4], ['root', 1]], gap: 62, wind: 0.35, glow: 0x5ff0ff,
        critters: [['scurry', 'beetle'], ['bat', 'bat']], pit: 'glowwater', drips: 6, mist: '110,170,255'
    },
    fortress: {
        blades: [0x6a3a1c, 0xd09050], leaf: [0x5a3018, 0x9a5a30], bloom: [0xff9a4a, 0xffc060],
        ground: [['grass', 4], ['tall', 2], ['thorn', 1]], plat: [['grass', 3], ['thorn', 1]],
        front: 'grass', hang: [['banner', 3], ['chain', 3], ['lantern', 1]], gap: 46, wind: 0.9, cloth: [0xc22a2a, 0x7a1220, 0xffc860], lamp: 0xffa040,
        critters: [['bird', 'crow']], pit: 'lava', ash: 14
    },
    castleNight: {
        blades: [0x33334a, 0x7a7a9c], leaf: [0x2a2a40, 0x5a5a7c], bloom: [0xb080ff, 0x8090ff],
        ground: [['grass', 4], ['thorn', 3], ['nightbloom', 1]], plat: [['grass', 3], ['thorn', 1]],
        front: 'grass', hang: [['banner', 3], ['chain', 2], ['lantern', 3]], gap: 50, wind: 1.15, cloth: [0x6a34a8, 0x38185e, 0xc8a8ff], lamp: 0xffb050, glow: 0xb080ff,
        critters: [['bat', 'bat'], ['bird', 'crow']], pit: 'mist', mist: '150,120,220', rain: true, stars: true
    },
    sky: {
        blades: [0xdfeaf8, 0xffffff], leaf: [0x9cc8e8, 0xffffff], bloom: [0xffffff],
        ground: [['puff', 3], ['wisp', 4]], plat: [['puff', 3], ['wisp', 2]],
        front: null, hang: [['starcharm', 1]], gap: 70, wind: 1.3,
        critters: [['bird', 'dove']], pit: 'cloud', streaks: true
    },
    machine: {
        blades: [0x5a636d, 0x9aa3ad], leaf: [0x4a545e, 0x7a838d], bloom: [0xff5a30],
        ground: [['aerial', 3], ['cables', 2]], plat: [['aerial', 2]],
        front: null, hang: [['chain', 3], ['cable', 3], ['lantern', 2]], gap: 120, wind: 0.3, lamp: 0xffc070, glow: 0xff6a3a,
        critters: [['scurry', 'mouse']], pit: 'molten', steam: true
    },
    jungle: {
        blades: [0x2a6e2c, 0x8ad060], leaf: [0x1f5e2a, 0x58b048], bloom: [0xff7aa8, 0xffa040, 0xf4e05a],
        ground: [['fern', 4], ['broad', 3], ['grass', 4], ['flower', 2], ['mushroom', 1]], plat: [['fern', 2], ['grass', 4], ['flower', 2], ['broad', 1]],
        front: 'grass', hang: [['vine', 5], ['bloomvine', 2]], gap: 30, wind: 0.6, glow: 0x9cff8a,
        critters: [['bird', 'parrot'], ['scurry', 'frog']], flutter: [0x4aa0ff, 0xff8a3a, 0xf4e05a], pit: 'swamp', mist: '200,245,190', fireflies: 0xe8ff8a, raydust: true, drips: 2
    }
};

// w, h: texture size; flex: how far it bends; v: variants; glow: light it carries
const ALIVE_KINDS = {
    grass:      { w: 34, h: 22, flex: 1.0, v: 4 },
    tall:       { w: 30, h: 46, flex: 0.85, v: 3 },
    flower:     { w: 28, h: 32, flex: 0.9, v: 5, shed: true },
    nightbloom: { w: 28, h: 32, flex: 0.9, v: 2, glow: 46 },
    fern:       { w: 56, h: 34, flex: 0.55, v: 3 },
    broad:      { w: 54, h: 42, flex: 0.5, v: 3 },
    agave:      { w: 40, h: 26, flex: 0.2, v: 2 },
    thorn:      { w: 40, h: 34, flex: 0.45, v: 3 },
    curl:       { w: 26, h: 28, flex: 0.9, v: 3 },
    mushroom:   { w: 32, h: 28, flex: 0.45, v: 4, glow: 64 },
    puff:       { w: 22, h: 32, flex: 1.0, v: 3, shed: true },
    wisp:       { w: 60, h: 20, flex: 0.25, v: 3 },
    aerial:     { w: 14, h: 34, flex: 1.1, v: 2, glow: 34 },
    cables:     { w: 46, h: 16, flex: 0.15, v: 2 }
};

// Hangings: seg = length of one link, n = links, tip = its own texture.
// A banner is one waving sprite with baked frames.
const ALIVE_HANGS = {
    vine:      { seg: 13, n: 3, w: 16, flex: 1.1 },
    bloomvine: { seg: 13, n: 3, w: 16, flex: 1.1, shed: true },
    root:      { seg: 9, n: 2, w: 10, flex: 0.7 },
    charm:     { seg: 11, n: 2, w: 14, flex: 1.2 },
    glowworm:  { seg: 12, n: 3, w: 10, flex: 1.0, glow: 40 },
    chain:     { seg: 12, n: 3, w: 10, flex: 0.8 },
    cable:     { seg: 14, n: 2, w: 10, flex: 0.7 },
    lantern:   { seg: 13, n: 2, w: 20, flex: 0.7, lamp: true },
    starcharm: { seg: 13, n: 2, w: 14, flex: 1.2 },
    banner:    { cloth: true, w: 26, h: 44, flex: 0.55 }
};
const ALIVE_CLOTH_FRAMES = 8;

const ALIVE_BIRDS = {
    blue: ['#3f78c8', '#e8b070', '#24406e'], robin: ['#8a6a4e', '#e86a3a', '#5a4230'], sand: ['#c89a68', '#f0dcb8', '#8a6440'],
    owl: ['#6a7090', '#c8cce0', '#3a4058'], crow: ['#241c2c', '#3c3048', '#120c18'], dove: ['#ffffff', '#ffffff', '#a8b8d0'],
    parrot: ['#e8402c', '#ffd23a', '#2a6ad8']
};

const Alive = (() => {
    const TAU = Math.PI * 2;
    let scene = null, W = null, name = null, low = false, still = false;
    let t = 0, swell = 0, wasDash = false, wasInPit = false;
    let cols = new Map(), c0 = 1, c1 = 0;        // columns that hold sprites
    let surfs = [], seen = [];                   // every platform, and those near the camera
    let pool = [], used = 0, live = [];
    let glows = [], lamps = [];
    let sheets = [], pits = [], fronts = [], flies = [], stars = [], dust = [], flakes = [];
    let drips = [], splashes = [], shades = [], critters = [], flutters = [];
    let tumble = null, bolt = null, boltT = 0, nextBolt = 0, nextVent = 0;
    let lastX = 0, lastY = 0, camDX = 0, camDY = 0;
    const gusts = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, r: 0, s: 0, t: 0, was: 0, front: 0, on: false }));
    const em = {};               // one options object, reused for every Fx.emit
    const cloths = {};           // texture keys of waving cloth, per world and kind
    let owned = [];              // sprites that belong to the current world

    const rgbStr = c => `${(c >> 16) & 255},${(c >> 8) & 255},${c & 255}`;
    const isLow = () => typeof lowFxMode !== 'undefined' && lowFxMode;
    const add = (x, y, key, depth) => { const o = scene.add.image(x, y, key).setDepth(depth); owned.push(o); return o; };
    const fx = (x, y, kind, color, n) => {
        em.x = x; em.y = y; em.kind = kind; em.color = color; em.n = n;
        em.speed = 40; em.angle = undefined; em.spread = undefined; em.gravity = 0; em.drag = 0; em.life = 0.5; em.size = 0.5;
        em.grow = 0; em.spin = undefined; em.glow = false; em.depth = undefined; em.alpha = 1; em.area = 0;
        return em;
    };

    // ========================
    // Painters
    // ========================

    // A blade of grass or leaf: curved, tapering, darker at the root
    function blade(ctx, x, y, h, lean, w, dark, light) {
        const g = ctx.createLinearGradient(0, y, 0, y - h);
        g.addColorStop(0, hdHex(dark)); g.addColorStop(1, hdHex(light));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - w / 2, y);
        ctx.quadraticCurveTo(x - w * 0.4 + lean * 0.25, y - h * 0.6, x + lean, y - h);
        ctx.quadraticCurveTo(x + w * 0.6 + lean * 0.3, y - h * 0.5, x + w / 2, y);
        ctx.fill();
    }
    function stem(ctx, x, y, tx, ty, color, w) {
        ctx.strokeStyle = hdHex(color); ctx.lineWidth = w; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x, (y + ty) / 2, tx, ty); ctx.stroke();
    }
    function blossom(ctx, x, y, r, color, look) {
        const deep = hdMix(color, 0x5a1040, 0.25);
        if (look === 1) {           // bell
            ctx.fillStyle = hdHex(color);
            ctx.beginPath(); ctx.moveTo(x - r, y + r); ctx.quadraticCurveTo(x - r, y - r, x, y - r); ctx.quadraticCurveTo(x + r, y - r, x + r, y + r);
            ctx.lineTo(x + r * 0.4, y + r * 0.6); ctx.lineTo(x, y + r * 1.1); ctx.lineTo(x - r * 0.4, y + r * 0.6); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(x - r * 0.5, y - r * 0.6, r * 0.4, r);
            return;
        }
        const n = look === 2 ? 4 : 6;
        for (let i = 0; i < n; i++) {
            const a = i / n * TAU + 0.3;
            ctx.fillStyle = hdHex(i % 2 ? color : hdMix(color, deep, 0.45));
            ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.62, r * (look === 2 ? 0.55 : 0.36), a, 0, TAU); ctx.fill();
        }
        ctx.fillStyle = color === 0xffd84a ? '#a8641c' : '#ffd24a';
        ctx.beginPath(); ctx.arc(x, y, r * 0.34, 0, TAU); ctx.fill();
    }

    const PAINT = {
        grass(ctx, w, h, rnd) {
            for (let i = 0; i < 15; i++) {
                const u = i / 14 - 0.5;
                blade(ctx, w / 2 + u * w * 0.5, h, h * (0.45 + rnd() * 0.5) * (1 - Math.abs(u) * 0.6), u * 12 + (rnd() - 0.5) * 6, 2.6,
                    hdMix(W.blades[0], 0x000000, 0.12), hdMix(W.blades[0], W.blades[1], 0.35 + rnd() * 0.65));
            }
        },
        tall(ctx, w, h, rnd, v) {
            for (let i = 0; i < 5; i++) {
                const x = w / 2 + (i - 2) * 2.6, tx = w / 2 + (i - 2) * 5 + (rnd() - 0.5) * 4, ty = 5 + rnd() * h * 0.35;
                stem(ctx, x, h, tx, ty, hdMix(W.blades[0], W.blades[1], 0.4 + rnd() * 0.3), 1.2);
                ctx.fillStyle = hdHex(v === 1 ? 0x7a4a26 : hdMix(W.blades[1], 0xfff0b0, 0.45));
                if (v === 1) { ctx.beginPath(); ctx.ellipse(tx, ty + 2, 1.7, 5, 0, 0, TAU); ctx.fill(); }
                else for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.ellipse(tx + (k % 2 ? 1.4 : -1.4), ty + k * 2.1, 1.1, 1.9, k % 2 ? 0.5 : -0.5, 0, TAU); ctx.fill(); }
            }
            for (let i = 0; i < 5; i++) blade(ctx, w / 2 + (i - 2) * 3, h, 10 + rnd() * 12, (i - 2) * 4, 2.4, W.blades[0], hdMix(W.blades[0], W.blades[1], 0.7));
        },
        flower(ctx, w, h, rnd, v) {
            const n = 1 + (v % 3);
            for (let i = 0; i < 5; i++) blade(ctx, w / 2 + (i - 2) * 2.5, h, 6 + rnd() * 9, (i - 2) * 3.5, 2.4, W.leaf[0], W.leaf[1]);
            for (let i = 0; i < n; i++) {
                const tx = w / 2 + (i - (n - 1) / 2) * 8 + (rnd() - 0.5) * 3, ty = 6 + rnd() * 9 + i * 2;
                stem(ctx, w / 2 + (i - 1), h, tx, ty, hdMix(W.leaf[0], W.leaf[1], 0.5), 1.2);
                ctx.fillStyle = hdHex(W.leaf[1]);
                ctx.beginPath(); ctx.ellipse(tx * 0.5 + w * 0.25 + 2, (ty + h) / 2, 3, 1.3, -0.6, 0, TAU); ctx.fill();
                blossom(ctx, tx, ty, 4 + rnd() * 1.6, W.bloom[v % W.bloom.length], v % 3);
            }
        },
        nightbloom(ctx, w, h, rnd, v) {
            PAINT.flower(ctx, w, h, rnd, v);
            hdSoftDot(ctx, w / 2, 9, 9, W.bloom[v % W.bloom.length], 0.55);
        },
        fern(ctx, w, h, rnd) {
            for (let i = 0; i < 6; i++) {
                const u = i / 5 - 0.5;
                hdFrond(ctx, w / 2, h - 1, h * (0.62 + rnd() * 0.25) + Math.abs(u) * 8, -Math.PI / 2 + u * 1.9, hdMix(W.leaf[0], W.leaf[1], 0.2 + rnd() * 0.6), rnd);
            }
        },
        broad(ctx, w, h, rnd) {
            for (let i = 0; i < 5; i++) {
                const u = i / 4 - 0.5, len = h * (0.6 + rnd() * 0.25), a = u * 1.5;
                ctx.save(); ctx.translate(w / 2, h); ctx.rotate(a);
                const c = hdMix(W.leaf[0], W.leaf[1], 0.25 + rnd() * 0.6);
                const g = ctx.createLinearGradient(-7, 0, 7, 0);
                g.addColorStop(0, hdHex(hdMix(c, 0x000000, 0.3))); g.addColorStop(0.5, hdHex(c)); g.addColorStop(1, hdHex(hdMix(c, 0xffffff, 0.15)));
                ctx.fillStyle = g;
                ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-9, -len * 0.45, -7, -len * 0.8, 0, -len); ctx.bezierCurveTo(7, -len * 0.8, 9, -len * 0.45, 0, 0); ctx.fill();
                ctx.strokeStyle = hdRgba(hdMix(c, 0xffffff, 0.35), 0.7); ctx.lineWidth = 0.8;
                ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(0, -len + 3); ctx.stroke();
                ctx.restore();
            }
        },
        agave(ctx, w, h, rnd) {
            for (let i = 0; i < 9; i++) {
                const u = i / 8 - 0.5;
                blade(ctx, w / 2 + u * 8, h, h * (0.9 - Math.abs(u) * 1.0) * (0.85 + rnd() * 0.15), u * w * 0.75, 5, hdMix(W.leaf[0], 0x000000, 0.15), hdMix(W.leaf[0], W.leaf[1], 0.5 + rnd() * 0.5));
            }
        },
        thorn(ctx, w, h, rnd) {
            ctx.lineCap = 'round';
            for (let i = 0; i < 4; i++) {
                const dir = i % 2 ? 1 : -1, len = 10 + rnd() * 12, top = h - 12 - rnd() * 18;
                ctx.strokeStyle = hdHex(hdMix(W.leaf[0], W.leaf[1], rnd() * 0.8)); ctx.lineWidth = 1.7;
                ctx.beginPath(); ctx.moveTo(w / 2 + dir * 2, h); ctx.quadraticCurveTo(w / 2 + dir * 2, top, w / 2 + dir * len, top + 5); ctx.stroke();
                ctx.lineWidth = 1;
                for (let k = 1; k < 5; k++) {
                    const u = k / 5, px = w / 2 + dir * (2 + (len - 2) * u * u), py = h - (h - top) * (2 * u - u * u) + u * u * 5;
                    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + (k % 2 ? 3 : -3), py - 3); ctx.stroke();
                }
                ctx.fillStyle = hdHex(W.bloom[i % W.bloom.length]);
                ctx.beginPath(); ctx.arc(w / 2 + dir * len, top + 5, 1.7, 0, TAU); ctx.fill();
            }
        },
        curl(ctx, w, h, rnd) {
            for (let i = 0; i < 4; i++) {
                const x = w / 2 + (i - 1.5) * 4, top = 6 + rnd() * 10, d = i < 2 ? -1 : 1;
                ctx.strokeStyle = hdHex(hdMix(W.blades[0], W.blades[1], 0.3 + rnd() * 0.7)); ctx.lineWidth = 1.5; ctx.lineCap = 'round';
                ctx.beginPath(); ctx.moveTo(x, h); ctx.quadraticCurveTo(x + d, h * 0.6, x + d * 2, top + 3); ctx.arc(x + d * 4.5, top + 3, 2.5, d > 0 ? Math.PI : 0, d > 0 ? Math.PI * 2.4 : -Math.PI * 1.4, d < 0); ctx.stroke();
            }
        },
        mushroom(ctx, w, h, rnd, v) {
            const c = W.glow === 0x9cff8a ? [0xffb060, 0x9cff8a][v % 2] : W.bloom[v % W.bloom.length];
            const n = 2 + (v % 2);
            hdSoftDot(ctx, w / 2, h - 13, 15, c, 0.4);
            for (let i = 0; i < n; i++) {
                const x = w / 2 + (i - (n - 1) / 2) * 9, mh = (i === 1 ? 17 : 9) + rnd() * 4, r = 4 + mh * 0.16, y = h - mh;
                const s = ctx.createLinearGradient(x - 2, 0, x + 2, 0);
                s.addColorStop(0, '#6a7a8c'); s.addColorStop(1, '#e4eef4');
                ctx.fillStyle = s; ctx.beginPath(); ctx.moveTo(x - 1.6, h); ctx.lineTo(x - 1, y); ctx.lineTo(x + 1.2, y); ctx.lineTo(x + 1.9, h); ctx.fill();
                const g = ctx.createRadialGradient(x + r * 0.3, y - r * 0.5, 0, x, y, r * 1.3);
                g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, hdHex(c)); g.addColorStop(1, hdHex(hdMix(c, 0x102040, 0.5)));
                ctx.fillStyle = g;
                ctx.beginPath(); ctx.moveTo(x - r * 1.15, y + 1); ctx.quadraticCurveTo(x - r, y - r * 1.2, x, y - r * 1.2); ctx.quadraticCurveTo(x + r, y - r * 1.2, x + r * 1.15, y + 1); ctx.quadraticCurveTo(x, y + 2.6, x - r * 1.15, y + 1); ctx.fill();
                ctx.fillStyle = 'rgba(255,255,255,0.75)';
                [[-0.4, -0.35], [0.35, -0.65], [0.55, -0.1]].forEach(d => { ctx.beginPath(); ctx.arc(x + d[0] * r, y + d[1] * r, 0.8, 0, TAU); ctx.fill(); });
            }
        },
        puff(ctx, w, h, rnd) {
            stem(ctx, w / 2, h, w / 2 + (rnd() - 0.5) * 4, 10, 0x8fc0a0, 1.2);
            ctx.strokeStyle = 'rgba(150,185,220,0.9)'; ctx.lineWidth = 0.7;
            for (let i = 0; i < 16; i++) {
                const a = i / 16 * TAU, r = 6 + rnd() * 2;
                ctx.beginPath(); ctx.moveTo(w / 2, 9); ctx.lineTo(w / 2 + Math.cos(a) * r, 9 + Math.sin(a) * r); ctx.stroke();
                ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(w / 2 + Math.cos(a) * r, 9 + Math.sin(a) * r, 1.1, 0, TAU); ctx.fill();
            }
            ctx.fillStyle = '#b09468'; ctx.beginPath(); ctx.arc(w / 2, 9, 1.6, 0, TAU); ctx.fill();
        },
        wisp(ctx, w, h, rnd) {
            for (let i = 0; i < 7; i++) { const u = i / 6, r = 5 + Math.sin(u * Math.PI) * 8 * (0.7 + rnd() * 0.4); hdSoftDot(ctx, 8 + u * (w - 16), h - r * 0.5, r, 0xffffff, 0.75); }
        },
        aerial(ctx, w, h, rnd, v) {
            ctx.fillStyle = '#39424c'; ctx.fillRect(w / 2 - 4, h - 4, 8, 4);
            ctx.fillStyle = '#8a949f'; ctx.fillRect(w / 2 - 4, h - 4, 8, 1);
            ctx.strokeStyle = '#a8b0ba'; ctx.lineWidth = 1.1;
            ctx.beginPath();
            for (let k = 0; k <= 12; k++) ctx.lineTo(w / 2 + (k % 2 ? 2.2 : -2.2), h - 4 - k * 0.9);
            ctx.lineTo(w / 2, h - 17); ctx.lineTo(w / 2, 6); ctx.stroke();
            hdSoftDot(ctx, w / 2, 5, 6, v ? 0x7af0a0 : 0xff5a30, 0.6);
            ctx.fillStyle = v ? '#c8ffd8' : '#ffd0b8'; ctx.beginPath(); ctx.arc(w / 2, 5, 2, 0, TAU); ctx.fill();
        },
        cables(ctx, w, h, rnd) {
            [0x20262e, 0x5a3a2a, 0x2e3a48].forEach((c, i) => {
                ctx.strokeStyle = hdHex(c); ctx.lineWidth = 2.6; ctx.lineCap = 'round';
                ctx.beginPath(); ctx.moveTo(2 + i * 3, h); ctx.bezierCurveTo(8, -4 + i * 5, w - 14 - rnd() * 8, -2 + i * 5, w - 3 - i * 4, h); ctx.stroke();
                ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 0.8; ctx.stroke();
            });
        }
    };

    // One link of a hanging, origin at the top centre. last = its loose end
    const LINK = {
        vine(ctx, w, L, rnd, last, bloom) {
            stem(ctx, w / 2, 0, w / 2, L, W.leaf[0], 1.5);
            for (let i = 0; i < 3; i++) {
                const y = 2 + i * L / 3, d = i % 2 ? 1 : -1;
                ctx.fillStyle = hdHex(hdMix(W.leaf[0], W.leaf[1], 0.3 + rnd() * 0.6));
                ctx.beginPath(); ctx.ellipse(w / 2 + d * 3.4, y + 1.5, 3.6, 1.9, d * 0.6, 0, TAU); ctx.fill();
            }
            if (bloom) blossom(ctx, w / 2, L - 3, last ? 4.2 : 3, W.bloom[(last ? 2 : 0) % W.bloom.length], 0);
        },
        bloomvine(ctx, w, L, rnd, last) { LINK.vine(ctx, w, L, rnd, last, true); },
        root(ctx, w, L, rnd, last) {
            stem(ctx, w / 2, 0, w / 2, L, hdMix(W.leaf[0], 0x4a2c18, 0.6), last ? 1 : 1.8);
            stem(ctx, w / 2, L * 0.4, w / 2 + (last ? -3 : 3), L * 0.9, hdMix(W.leaf[0], 0x4a2c18, 0.6), 0.8);
        },
        charm(ctx, w, L, rnd, last) {
            stem(ctx, w / 2, 0, w / 2, last ? 2 : L, 0x8a6a48, 1);
            if (!last) return;
            ctx.strokeStyle = '#e8d8b8'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(w / 2, 5, 3.4, 0, TAU); ctx.stroke();
            ctx.fillStyle = '#48c8c0'; ctx.beginPath(); ctx.arc(w / 2, 5, 1.4, 0, TAU); ctx.fill();
            [-2.4, 0, 2.4].forEach((d, i) => { ctx.fillStyle = i === 1 ? '#ff8a5a' : '#f4e8d0'; ctx.beginPath(); ctx.ellipse(w / 2 + d, L - 1.5, 1, 3, d * 0.1, 0, TAU); ctx.fill(); });
        },
        starcharm(ctx, w, L, rnd, last) {
            stem(ctx, w / 2, 0, w / 2, last ? 3 : L, 0xc8a050, 0.9);
            if (!last) return;
            ctx.fillStyle = '#c88a1c'; hdStar(ctx, w / 2, 8.4, 5.4, 2.4);
            ctx.fillStyle = '#ffe27a'; hdStar(ctx, w / 2, 7.8, 4.6, 2);
        },
        glowworm(ctx, w, L, rnd, last) {
            stem(ctx, w / 2, 0, w / 2, L, 0x3a6a88, 0.7);
            const c = W.bloom[0];
            for (let y = 3; y < L; y += 4.5) { hdSoftDot(ctx, w / 2, y, last ? 4 : 3, c, 0.6); ctx.fillStyle = '#d8ffff'; ctx.beginPath(); ctx.arc(w / 2, y, last ? 1.2 : 0.8, 0, TAU); ctx.fill(); }
        },
        chain(ctx, w, L, rnd, last) {
            ctx.lineWidth = 1.5;
            for (let y = 0; y < L - 2; y += 4) {
                ctx.strokeStyle = (y / 4) % 2 ? '#4a4652' : '#8a8494';
                ctx.beginPath(); ctx.ellipse(w / 2, y + 2.5, (y / 4) % 2 ? 0.7 : 1.9, 3, 0, 0, TAU); ctx.stroke();
            }
            if (last) { ctx.strokeStyle = '#9a94a4'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.arc(w / 2, L - 3, 2.6, -1.4, 2.4); ctx.stroke(); }
        },
        cable(ctx, w, L, rnd, last) {
            stem(ctx, w / 2, 0, w / 2, last ? L - 3 : L, 0x14181e, 2.2);
            if (last) { ctx.fillStyle = '#c87a3a'; ctx.fillRect(w / 2 - 1.8, L - 5, 3.6, 3); ctx.strokeStyle = '#ffb870'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(w / 2 - 1, L - 2); ctx.lineTo(w / 2 - 2, L); ctx.moveTo(w / 2 + 1, L - 2); ctx.lineTo(w / 2 + 2, L); ctx.stroke(); }
        },
        lantern(ctx, w, L, rnd, last) {
            if (!last) { LINK.chain(ctx, w, L, rnd, false); return; }
            const c = W.lamp;
            hdSoftDot(ctx, w / 2, 7, 9, c, 0.7);
            ctx.fillStyle = '#fff4d0'; ctx.fillRect(w / 2 - 3, 3, 6, 8);
            ctx.fillStyle = hdRgba(c, 0.65); ctx.fillRect(w / 2 - 3, 3, 6, 8);
            ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(w / 2, 7.5, 1.3, 2.6, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = '#1c1820';
            ctx.beginPath(); ctx.moveTo(w / 2 - 5, 3.4); ctx.lineTo(w / 2, -0.4); ctx.lineTo(w / 2 + 5, 3.4); ctx.fill();
            ctx.fillRect(w / 2 - 4, 10.6, 8, 1.8); ctx.fillRect(w / 2 - 3.6, 3, 0.9, 8); ctx.fillRect(w / 2 + 2.8, 3, 0.9, 8);
        }
    };

    // Cloth that waves: the flat art is cut into rows, shifted along a wave
    // and shaded by its slope
    function clothKey(kind, f) {
        const K = ALIVE_HANGS[kind], w = K.w, h = K.h;
        return hdTexture(scene, `al_${name}_${kind}_${f}`, w + 8, h + 2, ctx => {
            const [c, dark, trim] = W.cloth, art = document.createElement('canvas'), B = 2;
            art.width = w * B; art.height = h * B;
            const a = art.getContext('2d'); a.scale(B, B);
            const g = a.createLinearGradient(0, 0, 0, h);
            g.addColorStop(0, hdHex(c)); g.addColorStop(1, hdHex(dark));
            a.fillStyle = g;
            a.beginPath(); a.moveTo(1, 0); a.lineTo(w - 1, 0); a.lineTo(w - 1, h - 8); a.lineTo(w / 2, kind === 'banner' ? h : h - 4); a.lineTo(1, h - 8); a.closePath(); a.fill();
            if (kind === 'banner') {
                a.strokeStyle = hdHex(trim); a.lineWidth = 1.5;
                a.beginPath(); a.moveTo(2.5, 0); a.lineTo(2.5, h - 9); a.lineTo(w / 2, h - 2); a.lineTo(w - 2.5, h - 9); a.lineTo(w - 2.5, 0); a.stroke();
                a.fillStyle = hdHex(trim);
                hdStar(a, w / 2, h * 0.38, 6, 2.6);
            }
            const phase = f / ALIVE_CLOTH_FRAMES * TAU;
            for (let y = 0; y < h; y++) {
                const u = y / h, dx = Math.sin(phase - u * 5) * u * 3, slope = Math.cos(phase - u * 5) * (0.3 + u * 0.7);
                ctx.drawImage(art, 0, y * B, w * B, B, 4 + dx, y, w, 1.3);
                ctx.globalCompositeOperation = 'source-atop';
                ctx.fillStyle = slope > 0 ? `rgba(255,255,255,${slope * 0.16})` : `rgba(10,0,20,${-slope * 0.32})`;
                ctx.fillRect(0, y, w + 8, 1.3);
                ctx.globalCompositeOperation = 'source-over';
            }
            if (kind === 'banner') { ctx.fillStyle = '#2a2024'; ctx.fillRect(2, 0, w + 4, 2.2); }
        });
    }

    const clothFrames = kind => {
        const id = name + kind;
        if (!cloths[id]) cloths[id] = Array.from({ length: ALIVE_CLOTH_FRAMES }, (_, f) => clothKey(kind, f));
        return cloths[id];
    };
    const plantKey = (kind, v) => {
        const K = ALIVE_KINDS[kind];
        return hdTexture(scene, `al_${name}_${kind}_${v}`, K.w, K.h, (ctx, w, h) => PAINT[kind](ctx, w, h, hdRandom(kind.length * 991 + v * 77 + 5), v));
    };
    const linkKey = (kind, last) => {
        const K = ALIVE_HANGS[kind];
        return hdTexture(scene, `al_${name}_${kind}_${last ? 'end' : 'link'}`, K.w, K.seg + 1, ctx => LINK[kind](ctx, K.w, K.seg, hdRandom(kind.length * 31 + (last ? 7 : 0)), last));
    };
    // Colours are baked in: the Canvas renderer ignores tint
    const glowKey = color => hdTexture(scene, 'al_glow_' + color.toString(16), 64, 64, ctx => {
        const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32), c = rgbStr(color);
        g.addColorStop(0, `rgba(${c},0.9)`); g.addColorStop(0.3, `rgba(${c},0.38)`); g.addColorStop(0.65, `rgba(${c},0.09)`); g.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    });

    // ---------- critters ----------

    // Frames: 0 idle, 1 peck, 2 wings up, 3 wings down
    const birdKey = (look, f) => hdTexture(scene, `al_bird_${look}_${f}`, 22, 18, ctx => {
        const [body, belly, wing] = ALIVE_BIRDS[look], fly = f > 1, owl = look === 'owl';
        ctx.save();
        ctx.translate(11, 12);
        if (f === 1) ctx.rotate(0.55);
        ctx.fillStyle = wing;
        ctx.beginPath(); ctx.moveTo(-4, -1); ctx.lineTo(-10, look === 'parrot' ? 5 : 1); ctx.lineTo(-9, -2); ctx.fill();
        ctx.fillStyle = body;
        ctx.beginPath(); ctx.ellipse(0, 0, 5.6, 3.9, -0.25, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(4, -3.8, owl ? 3.6 : 2.9, 0, TAU); ctx.fill();
        ctx.fillStyle = belly;
        ctx.beginPath(); ctx.ellipse(1.6, 1.2, 3.4, 2.1, -0.4, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e8a030';
        ctx.beginPath(); ctx.moveTo(6.4, -4.6); ctx.lineTo(9.4, -3.4); ctx.lineTo(6.4, -2.8); ctx.fill();
        ctx.fillStyle = owl ? '#ffe070' : '#ffffff'; ctx.beginPath(); ctx.arc(5, -4.4, owl ? 1.5 : 0.9, 0, TAU); ctx.fill();
        ctx.fillStyle = '#14141c'; ctx.beginPath(); ctx.arc(5.2, -4.4, 0.7, 0, TAU); ctx.fill();
        ctx.fillStyle = wing;
        ctx.beginPath();
        if (f === 2) { ctx.moveTo(-3, -1); ctx.quadraticCurveTo(-7, -9, -4, -12); ctx.quadraticCurveTo(1, -8, 2.5, -1); }
        else if (f === 3) { ctx.moveTo(-3, -1); ctx.quadraticCurveTo(-6, 5, -3, 6); ctx.quadraticCurveTo(1, 4, 2.5, -1); }
        else { ctx.moveTo(2, -2); ctx.quadraticCurveTo(-2, 3.4, -7, 1); ctx.quadraticCurveTo(-3, -3, 2, -2); }
        ctx.fill();
        ctx.restore();
        if (!fly) { ctx.strokeStyle = '#b87a30'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(10, 15); ctx.lineTo(10, 18); ctx.moveTo(12.4, 15); ctx.lineTo(12.4, 18); ctx.stroke(); }
    });

    // Frames: 0 still, 1 and 2 running
    const runnerKey = (look, f) => hdTexture(scene, `al_run_${look}_${f}`, 26, 14, ctx => {
        const legs = (xs, y, c) => { ctx.strokeStyle = c; ctx.lineWidth = 1.1; ctx.lineCap = 'round'; xs.forEach((x, i) => { const s = f ? ((i + f) % 2 ? 2 : -2) : 0; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + s, 14); ctx.stroke(); }); };
        if (look === 'lizard') {
            const c = W.glow ? '#5a6a78' : '#a8683c', d = W.glow ? '#8aa0b0' : '#e0a868';
            legs([9, 11, 17, 19], 11, c);
            ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(10, 11); ctx.quadraticCurveTo(4, 12, 1, f ? 8 : 12); ctx.stroke();
            ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(14, 10.4, 6, 2.2, 0, 0, TAU); ctx.fill();
            ctx.beginPath(); ctx.ellipse(21.5, 8.6, 3, 1.9, -0.3, 0, TAU); ctx.fill();
            ctx.fillStyle = d; ctx.fillRect(9, 8.6, 10, 1);
            ctx.fillStyle = '#14100c'; ctx.beginPath(); ctx.arc(22, 7.9, 0.7, 0, TAU); ctx.fill();
        } else if (look === 'frog') {
            ctx.fillStyle = '#4a9a34';
            if (f) { ctx.save(); ctx.translate(13, 7); ctx.rotate(-0.3); ctx.beginPath(); ctx.ellipse(0, 0, 6, 3, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#3a7a2a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-5, 1); ctx.lineTo(-11, 4); ctx.moveTo(4, 2); ctx.lineTo(8, 5); ctx.stroke(); ctx.restore(); }
            else { ctx.beginPath(); ctx.ellipse(13, 10.5, 5.4, 3.6, -0.2, 0, TAU); ctx.fill(); ctx.fillStyle = '#3a7a2a'; ctx.beginPath(); ctx.ellipse(9.5, 12, 3.2, 1.9, 0, 0, TAU); ctx.fill(); }
            ctx.fillStyle = '#f4e87a'; ctx.beginPath(); ctx.arc(16.5, f ? 3.4 : 7, 1.6, 0, TAU); ctx.fill();
            ctx.fillStyle = '#14141c'; ctx.beginPath(); ctx.arc(16.9, f ? 3.4 : 7, 0.8, 0, TAU); ctx.fill();
        } else if (look === 'mouse') {
            legs([9, 17], 11, '#5a636d');
            ctx.strokeStyle = '#c8a050'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(7, 10); ctx.quadraticCurveTo(3, 6, 1, 10); ctx.stroke();
            const g = ctx.createLinearGradient(0, 4, 0, 13); g.addColorStop(0, '#c8d0d8'); g.addColorStop(1, '#5a636d');
            ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(6, 13); ctx.quadraticCurveTo(7, 4, 15, 5); ctx.quadraticCurveTo(21, 7, 23, 12); ctx.lineTo(22, 13); ctx.fill();
            ctx.fillStyle = '#c8a050'; ctx.beginPath(); ctx.arc(16, 5, 2.2, 0, TAU); ctx.fill();
            ctx.save(); ctx.translate(10, 4.6); ctx.rotate(f * 0.8); ctx.fillRect(-0.6, -4, 1.2, 4); ctx.beginPath(); ctx.ellipse(0, -4, 2.6, 1.1, 0, 0, TAU); ctx.fill(); ctx.restore();
            ctx.fillStyle = '#ff5a30'; ctx.beginPath(); ctx.arc(19.4, 8.6, 1, 0, TAU); ctx.fill();
        } else {
            legs([9, 13, 17], 11, '#2a4a5a');
            hdSoftDot(ctx, 12, 8, 8, 0x5ff0ff, 0.35);
            ctx.fillStyle = '#1e3a4a'; ctx.beginPath(); ctx.ellipse(12, 9.5, 6, 4, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = '#7af4ff'; [[9, 8], [12.4, 7], [15, 9]].forEach(p => { ctx.beginPath(); ctx.arc(p[0], p[1], 1.1, 0, TAU); ctx.fill(); });
            ctx.fillStyle = '#2a5466'; ctx.beginPath(); ctx.arc(18.4, 10, 2.2, 0, TAU); ctx.fill();
        }
    });

    const batKey = f => hdTexture(scene, 'al_bat_' + f, 24, 18, ctx => {
        ctx.fillStyle = '#3a2c52';
        if (f === 0) {      // asleep, upside down
            ctx.beginPath(); ctx.moveTo(8.5, 2); ctx.quadraticCurveTo(6, 11, 12, 15); ctx.quadraticCurveTo(18, 11, 15.5, 2); ctx.fill();
            ctx.fillStyle = '#5a4678'; ctx.beginPath(); ctx.arc(12, 14, 2.7, 0, TAU); ctx.fill();
            ctx.beginPath(); ctx.moveTo(9.6, 14); ctx.lineTo(9.4, 18); ctx.lineTo(11.6, 16); ctx.moveTo(14.4, 14); ctx.lineTo(14.6, 18); ctx.lineTo(12.4, 16); ctx.fill();
            return;
        }
        const u = f === 1 ? -1 : 1;
        ctx.beginPath(); ctx.moveTo(12, 8); ctx.quadraticCurveTo(6, 8 + u * 7, 0, 9 + u * 5); ctx.quadraticCurveTo(4, 9 + u * 1, 5, 12 + u); ctx.quadraticCurveTo(9, 10, 12, 12);
        ctx.quadraticCurveTo(15, 10, 19, 12 + u); ctx.quadraticCurveTo(20, 9 + u, 24, 9 + u * 5); ctx.quadraticCurveTo(18, 8 + u * 7, 12, 8); ctx.fill();
        ctx.fillStyle = '#5a4678'; ctx.beginPath(); ctx.ellipse(12, 10, 2.4, 3.2, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffd070'; ctx.fillRect(10.8, 8.6, 0.9, 0.9); ctx.fillRect(12.5, 8.6, 0.9, 0.9);
    });
    const CRITTER_FRAMES = { bird: 4, scurry: 3, bat: 3 };
    const CRITTER_KEY = { bird: birdKey, scurry: runnerKey, bat: (look, f) => batKey(f) };

    // ---------- sheets, liquids and near shapes ----------

    // Full-screen weather is one repeating texture that scrolls: far cheaper
    // than a sprite per drop
    const SHEET = {
        rain: [256, 256, (ctx, w, h, rnd) => {
            for (let i = 0; i < 26; i++) {
                const x = rnd() * w, y = rnd() * h, len = 14 + rnd() * 22, a = 0.25 + rnd() * 0.45;
                for (let ox = -w; ox <= w; ox += w) for (let oy = -h; oy <= h; oy += h) {
                    const g = ctx.createLinearGradient(0, y + oy, 0, y + oy + len);
                    g.addColorStop(0, 'rgba(190,205,255,0)'); g.addColorStop(1, `rgba(205,218,255,${a})`);
                    ctx.strokeStyle = g; ctx.lineWidth = 1.1;
                    ctx.beginPath(); ctx.moveTo(x + ox, y + oy); ctx.lineTo(x + ox - len * 0.25, y + oy + len); ctx.stroke();
                }
            }
        }],
        sand: [512, 256, (ctx, w, h, rnd) => {
            for (let i = 0; i < 34; i++) {
                const x = rnd() * w, y = rnd() * h, len = 60 + rnd() * 150, th = 1 + rnd() * 5, a = 0.05 + rnd() * 0.16;
                hdWrap(w, off => {
                    ctx.save(); ctx.translate(x + off, y); ctx.scale(1, th / len);
                    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, len);
                    g.addColorStop(0, `rgba(255,226,170,${a})`); g.addColorStop(1, 'rgba(255,226,170,0)');
                    ctx.fillStyle = g; ctx.fillRect(-len, -len, len * 2, len * 2); ctx.restore();
                });
            }
            ctx.fillStyle = 'rgba(255,240,205,0.8)';
            for (let i = 0; i < 40; i++) ctx.fillRect(rnd() * (w - 8), rnd() * h, 2 + rnd() * 5, 0.9);
        }],
        streaks: [1024, 256, (ctx, w, h, rnd) => {
            for (let i = 0; i < 9; i++) {
                const x = rnd() * w, y = 30 + rnd() * (h - 60), len = 150 + rnd() * 200, th = 2 + rnd() * 8;
                hdWrap(w, off => {
                    ctx.save(); ctx.translate(x + off, y); ctx.scale(1, th / len);
                    const g = ctx.createRadialGradient(len * 0.4, 0, 0, 0, 0, len);
                    g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
                    ctx.fillStyle = g; ctx.fillRect(-len, -len, len * 2, len * 2); ctx.restore();
                });
            }
        }]
    };
    function sheet(kind, y, h, depth, alpha, vx, vy, par, scale) {
        const [w, th, paint] = SHEET[kind];
        const key = hdTexture(scene, 'al_sheet_' + kind, w, th, (ctx, a, b) => paint(ctx, a, b, hdRandom(77)), kind === 'rain' ? 1 : 2);
        const s = scene.add.tileSprite(0, y, VIEW_W, h, key).setOrigin(0, 0).setScrollFactor(0).setDepth(depth).setAlpha(alpha);
        if (scale) s.setTileScale(scale);
        owned.push(s);
        sheets.push({ s, y, vx, vy, par, alpha, k: scale || 1, gusty: kind === 'sand' });
    }
    function mistSheet(rgb, y, depth, alpha, vx, par) {
        const key = hdMistTexture(scene, 'al_mist_' + name, rgb);
        const s = scene.add.tileSprite(0, y, VIEW_W, 119, key).setOrigin(0, 0).setScrollFactor(0).setDepth(depth).setAlpha(alpha);
        s.tilePositionY = 0.5;
        owned.push(s);
        sheets.push({ s, y, vx, vy: 0, par, alpha, k: 1, gusty: false });
    }

    // top: crest colour, body: gradient, light: lamp colour, drift: px/s
    const LIQUID = {
        water: { top: '215,245,255', body: ['rgba(70,160,205,0.92)', 'rgba(18,62,112,0.98)'], drift: 14, drop: [0xbfeaff, 0xffffff] },
        swamp: { top: '205,255,190', body: ['rgba(60,128,82,0.94)', 'rgba(12,44,34,0.98)'], drift: 7, drop: [0xa8e0a0, 0xe0ffd0], bubble: 0x9ad890 },
        glowwater: { top: '190,255,255', body: ['rgba(40,170,205,0.9)', 'rgba(14,34,92,0.98)'], drift: 9, drop: [0x8af4ff, 0xffffff], light: 0x4ad8f0 },
        lava: { top: '255,246,170', body: ['rgba(255,150,40,1)', 'rgba(190,30,10,1)'], drift: 11, drop: [0xffd060, 0xff6a20], light: 0xff7a2a, bubble: 0xffc050, hot: true },
        molten: { top: '255,238,190', body: ['rgba(255,170,70,1)', 'rgba(170,50,14,1)'], drift: 18, drop: [0xffd080, 0xff8a30], light: 0xff8a3a, bubble: 0xffd080, hot: true },
        dust: { soft: true, rgb: '240,200,146', alpha: 0.42, drift: 20 },
        mist: { soft: true, rgb: null, alpha: 0.75, drift: 12, light: 0x7a70c0 },
        cloud: { soft: true, rgb: '255,255,255', alpha: 0.12, drift: 12 }
    };
    function buildPits() {
        const list = !hdEndless() && currentLevel.pits || [];
        if (!list.length || !W.pit) return;
        const L = LIQUID[W.pit];
        const wall = hdTexture(scene, 'al_pitwall', 26, 44, (ctx, w, h) => {
            const g = ctx.createLinearGradient(0, 0, w, 0);
            g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        });
        let body, crest;
        if (L.soft) body = hdMistTexture(scene, 'al_pitmist_' + name, L.rgb || W.mist || '200,200,220');
        else {
            body = hdTexture(scene, 'al_liquid_' + W.pit, 256, 28, (ctx, w, h) => {
                const g = ctx.createLinearGradient(0, 3, 0, h);
                g.addColorStop(0, L.body[0]); g.addColorStop(1, L.body[1]);
                ctx.fillStyle = g;
                const wave = x => 3 + Math.sin(x / w * TAU * 2) * 1.1 + Math.sin(x / w * TAU * 5 + 1) * 0.7;
                ctx.beginPath(); ctx.moveTo(0, h);
                for (let x = 0; x <= w; x += 4) ctx.lineTo(x, wave(x));
                ctx.lineTo(w, h); ctx.fill();
                ctx.strokeStyle = `rgba(${L.top},0.95)`; ctx.lineWidth = 1.5; ctx.beginPath();
                for (let x = 0; x <= w; x += 4) ctx.lineTo(x, wave(x));
                ctx.stroke();
                const rnd = hdRandom(61);
                for (let i = 0; i < 26; i++) {     // glints, or crust on lava
                    const x = rnd() * w, y = 8 + rnd() * 18, r = 5 + rnd() * 16;
                    ctx.fillStyle = L.hot && i % 2 ? 'rgba(90,16,6,0.55)' : `rgba(${L.top},${0.4 - y * 0.011})`;
                    hdWrap(w, off => { ctx.beginPath(); ctx.ellipse(x + off, y, r, L.hot && i % 2 ? 1.8 : 0.8, 0, 0, TAU); ctx.fill(); });
                }
            });
            crest = hdTexture(scene, 'al_crest_' + W.pit, 256, 20, (ctx, w) => {
                const rnd = hdRandom(17);
                for (let i = 0; i < 12; i++) {
                    const x = rnd() * w, y = 4 + rnd() * 13, r = 10 + rnd() * 22;
                    hdWrap(w, off => {
                        ctx.save(); ctx.translate(x + off, y); ctx.scale(1, 0.09);
                        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
                        g.addColorStop(0, `rgba(${L.top},0.9)`); g.addColorStop(1, `rgba(${L.top},0)`);
                        ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r * 2); ctx.restore();
                    });
                }
            });
        }
        // The far bank: its lip catches the light, the rest falls into shadow.
        // It covers the plain dark block the campaign draws there.
        const G = hdBiome.ground, soil = parseInt(G.body[1].slice(1), 16), cloudy = G.style === 'cloud';
        const lip = parseInt((G.turf || G.surface || G.body)[G.turf || G.surface ? 1 : 0].slice(1), 16);
        const bank = hdTexture(scene, 'al_bank_' + name, 256, cloudy ? 60 : 52, (ctx, w, h) => {
            if (cloudy) {       // nothing down there: open sky, deepening
                const sky = ctx.createLinearGradient(0, 0, 0, h);
                sky.addColorStop(0, 'rgba(90,150,220,0)'); sky.addColorStop(0.4, 'rgba(62,122,204,0.85)'); sky.addColorStop(1, '#123a7c');
                ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
                return;
            }
            const rnd = hdRandom(23), top = x => 5 + Math.sin(x / w * TAU * 3) * 1.2 + Math.sin(x / w * TAU * 7 + 2) * 0.8;
            const g = ctx.createLinearGradient(0, 4, 0, h);
            g.addColorStop(0, hdHex(hdMix(soil, 0x000000, 0.72))); g.addColorStop(1, hdHex(hdMix(soil, 0x000000, 0.94)));
            ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, h);
            for (let x = 0; x <= w; x += 4) ctx.lineTo(x, top(x));
            ctx.lineTo(w, h); ctx.fill();
            for (let i = 0; i < 34; i++) {      // stones and hollows
                const x = rnd() * w, y = 14 + rnd() * 34, r = 2 + rnd() * 7, dark = rnd() < 0.6;
                hdWrap(w, off => { ctx.fillStyle = dark ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.06)'; ctx.beginPath(); ctx.ellipse(x + off, y, r, r * 0.55, 0, 0, TAU); ctx.fill(); });
            }
            ctx.fillStyle = hdHex(hdMix(lip, 0x000000, 0.68));
            ctx.beginPath(); ctx.moveTo(0, top(0));
            for (let x = 0; x <= w; x += 4) ctx.lineTo(x, top(x));
            for (let x = w; x >= 0; x -= 4) ctx.lineTo(x, top(x) + 3 + Math.abs(Math.sin(x / w * Math.PI * 22)) * (G.turf ? 4 : 1.2));
            ctx.fill();
            if (G.turf) for (let i = 0; i < 90; i++) { const x = 3 + rnd() * (w - 6); blade(ctx, x, top(x) + 2, 3 + rnd() * 4, (rnd() - 0.5) * 3, 1.3, hdMix(lip, 0, 0.45), hdMix(lip, 0, 0.1)); }
        });
        list.forEach(p => {
            const l = p.x - p.width / 2, parts = [];
            const strip = (key, y, h, ox) => {
                const s = scene.add.tileSprite(l, y, p.width, h, key).setOrigin(0, 0).setDepth(-2.9);
                s.tilePositionX = l + ox;
                owned.push(s); parts.push(s);
                return s;
            };
            strip(bank, cloudy ? 540 : 551, cloudy ? 60 : 52, 0).setDepth(-2.95);
            let a, b;
            if (L.soft) {
                a = strip(body, 566, 119, 0).setAlpha(L.alpha); b = strip(body, 574, 119, 400).setAlpha(L.alpha * 0.8);
            } else {
                a = strip(body, 576, 28, 0); b = strip(crest, 578, 20, 90).setAlpha(0.8).setBlendMode(Phaser.BlendModes.ADD);
                if (L.light) {
                    const g = add(p.x, 580, glowKey(L.light), -2.8).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(p.width * 1.25, 90).setAlpha(0.55);
                    parts.push(g);
                }
            }
            parts.push(add(l, 560, wall, -2.7).setOrigin(0, 0), add(l + p.width, 560, wall, -2.7).setOrigin(1, 0).setFlipX(true));
            if (L.light) for (let x = l + Math.min(110, p.width / 2); x < l + p.width; x += 220) {
                const o = add(x, 576, 'hd_mote', -2.8).setAlpha(0.03);
                Cinema.light(o, { r: 170, color: L.light, power: L.hot ? 0.75 : 0.5, flicker: 0.12 });
                parts.push(o);
            }
            pits.push({ l, r: l + p.width, a, b, L, parts, on: true, bubble: Math.random() * 2 });
        });
    }

    // Dark, soft shapes that slide past in front of everything. Sparse, low,
    // and they turn to glass when the hero is behind them.
    const NEAR = {
        meadow(ctx, w, h, rnd, v) {
            for (let i = 0; i < 26; i++) blade(ctx, w * (0.2 + rnd() * 0.6), h, h * (0.35 + rnd() * 0.55), (rnd() - 0.5) * 80, 9, 0x0c1c0a, 0x274a1c);
            for (let i = 0; i < 3; i++) { const x = w * (0.3 + i * 0.2), y = h * (0.18 + rnd() * 0.25); stem(ctx, w / 2, h, x, y, 0x1c3a16, 4); blossom(ctx, x, y, 13, v ? 0x9a4a6a : 0xa88a3a, i % 2 ? 0 : 2); }
        },
        canyon(ctx, w, h, rnd) { for (let i = 0; i < 11; i++) { const u = i / 10 - 0.5; blade(ctx, w / 2 + u * 40, h, h * (0.85 - Math.abs(u) * 0.8), u * w * 0.8, 22, 0x1c0e08, 0x4a2a18); } },
        cave(ctx, w, h, rnd) {
            for (let i = 0; i < 6; i++) { const x = w * (0.15 + i * 0.14), th = h * (0.35 + rnd() * 0.5); ctx.fillStyle = hdHex(hdMix(0x03050a, 0x141c2c, rnd())); ctx.beginPath(); ctx.moveTo(x - 22, h); ctx.quadraticCurveTo(x - 6, h - th * 0.6, x, h - th); ctx.quadraticCurveTo(x + 8, h - th * 0.5, x + 24, h); ctx.fill(); }
            hdCrystalCluster(ctx, w * 0.62, h - 14, 26, 0x2a7088, 1, rnd);
        },
        castle(ctx, w, h, rnd, v) {
            ctx.fillStyle = '#0a0610';
            ctx.fillRect(w * 0.36, h * 0.26, w * 0.28, h); ctx.fillRect(w * 0.3, h * 0.2, w * 0.4, h * 0.09); ctx.fillRect(w * 0.28, h * 0.86, w * 0.44, h * 0.14);
            ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(w * 0.58, h * 0.29, w * 0.05, h * 0.57);
            if (v) { ctx.fillStyle = '#0a0610'; ctx.beginPath(); ctx.arc(w / 2, h * 0.12, w * 0.12, 0, TAU); ctx.fill(); }
            else for (let i = 0; i < 9; i++) blade(ctx, w * (0.25 + rnd() * 0.5), h, h * 0.4 * rnd() + 14, (rnd() - 0.5) * 40, 7, 0x06040a, 0x1c1626);
        },
        sky(ctx, w, h, rnd) { for (let i = 0; i < 9; i++) { const u = i / 8, r = 26 + Math.sin(u * Math.PI) * 34; hdSoftDot(ctx, 34 + u * (w - 68), h - r * 0.45, r, 0xffffff, 0.8); } },
        machine(ctx, w, h) {
            ctx.fillStyle = '#05070a'; ctx.fillRect(w * 0.42, h * 0.3, w * 0.16, h); ctx.fillRect(w * 0.36, h * 0.66, w * 0.28, 12);
            ctx.lineWidth = 9; ctx.strokeStyle = '#0a0e14'; ctx.beginPath(); ctx.arc(w / 2, h * 0.3, w * 0.2, 0, TAU); ctx.stroke();
            ctx.lineWidth = 6; ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI; ctx.moveTo(w / 2 - Math.cos(a) * w * 0.2, h * 0.3 - Math.sin(a) * w * 0.2); ctx.lineTo(w / 2 + Math.cos(a) * w * 0.2, h * 0.3 + Math.sin(a) * w * 0.2); } ctx.stroke();
        },
        jungle(ctx, w, h, rnd) { for (let i = 0; i < 9; i++) hdFrond(ctx, w / 2, h, h * (0.55 + rnd() * 0.35), -Math.PI / 2 + (i / 8 - 0.5) * 2.2, hdMix(0x05140a, 0x1c4a24, rnd()), rnd); }
    };
    function buildFronts() {
        const kind = { fortress: 'castle', castleNight: 'castle', canyonNight: 'canyon' }[name] || name;
        const keys = [0, 1].map(v => hdTexture(scene, `al_near_${name}_${v}`, 190, 150, (ctx, w, h) => NEAR[kind](ctx, w, h, hdRandom(50 + v * 9), v), 4));
        for (let i = 0; i < 2; i++) {
            fronts.push({ o: add(0, 0, keys[i], 72).setOrigin(0.5, 1).setScrollFactor(1.6, 1).setAlpha(0), a: 0, i, at: -1 });
        }
    }

    // ========================
    // Planting
    // ========================

    const pick = (list, r) => {
        let sum = 0;
        for (let i = 0; i < list.length; i++) sum += list[i][1];
        r *= sum;
        for (let i = 0; i < list.length; i++) { r -= list[i][1]; if (r <= 0) return list[i][0]; }
        return list[0][0];
    };
    const column = i => {
        let c = cols.get(i);
        if (!c) { c = { ps: [], on: false }; cols.set(i, c); growGround(i, c); }
        return c;
    };
    function put(p) {
        const c = column(Math.floor(p.x / ALIVE_COL));
        c.ps.push(p);
        if (c.on) wear(p);
    }
    const record = (o) => Object.assign({ b: 0, v: 0, ph: Math.random() * TAU, img: null, ix: 0, iy: 0, s: 1, flip: false, a: null, b2: null, c: null, glow: null, shedAt: 0, key: null, depth: -1, kind: null, n: 1, flex: 1, hang: false, seg: 0 }, o);

    // Nothing may grow over something the player has to read
    function clearSpot(x, reach) {
        const L = currentLevel;
        const near = (list, r) => { if (list) for (let i = 0; i < list.length; i++) if (Math.abs(list[i].x - x) < r + reach && (list[i].y === undefined || list[i].y > 480)) return false; return true; };
        if (hdEndless()) return true;
        if (!near(L.obstacles, 18) || !near(L.doors, 26) || !near(L.springs, 20) || !near(L.cannons, 34) || !near(L.breakableBlocks, 22) || !near(L.timedGates, 18)) return false;
        if (!near(L.bumpBlocks, 22) || !near(L.switches, 22)) return false;
        const pit = L.pits;
        if (pit) for (let i = 0; i < pit.length; i++) if (Math.abs(pit[i].x - x) < pit[i].width / 2 + reach) return false;
        return x > 6 && x < L.worldWidth - 6;
    }

    // Nothing bright close to spikes: they have to stand out
    const clearHazard = x => {
        const L = currentLevel.obstacles;
        if (L && !hdEndless()) for (let i = 0; i < L.length; i++) if (Math.abs(L[i].x - x) < 85) return false;
        return true;
    };

    function plant(kind, x, y, rnd, img, depth, small) {
        const K = ALIVE_KINDS[kind], v = Math.floor(rnd() * K.v), s = (small || 1) * (0.72 + rnd() * 0.5);
        put(record({ x, y: y + 1.5, key: plantKey(kind, v), kind, s, flip: rnd() < 0.5, flex: K.flex, depth, img, ix: img ? img.x : 0, iy: img ? img.y : 0,
            lit: K.glow && W.glow ? K.glow * s : 0, litY: -K.h * s * 0.6, color: kind === 'aerial' ? (v ? 0x7af0a0 : 0xff5a30) : kind === 'mushroom' || kind === 'nightbloom' ? (W.glow === 0x9cff8a ? [0xffb060, 0x9cff8a][v % 2] : W.bloom[v % W.bloom.length]) : 0, shed: K.shed ? (kind === 'puff' ? 0xffffff : W.bloom[v % W.bloom.length]) : 0 }));
    }

    function growGround(i, col) {
        if (!W || (low && i % 2)) return;
        const rnd = hdRandom(i * 7919 + (typeof currentLevelIndex === 'number' ? currentLevelIndex : 0) * 101 + 13);
        const from = i * ALIVE_COL, gap = low ? W.gap * 3 : W.gap;
        // Plants come in clumps with quiet stretches between them
        const lush = 0.55 + 0.45 * Math.sin(i * 1.7 + 0.6);
        for (let x = from + rnd() * gap; x < from + ALIVE_COL; x += gap * (0.45 + rnd() * 1.1) / (0.45 + lush * 0.75)) {
            const kind = pick(W.ground, rnd());
            if (clearSpot(x, ALIVE_KINDS[kind].w * 0.4) && (!ALIVE_KINDS[kind].glow || clearHazard(x))) plant(kind, x, 560, rnd, null, -1);
        }
        if (W.front && !low && !hdEndless()) {
            for (let x = from + rnd() * 80; x < from + ALIVE_COL; x += 46 + rnd() * 84) {
                if (clearSpot(x, 20)) plant(W.front, x, 562.5, rnd, null, 11, 0.62);
            }
        }
        if (!low && W.critters && rnd() < 0.5) {
            const x = from + 30 + rnd() * (ALIVE_COL - 60), k = W.critters[Math.floor(rnd() * W.critters.length)];
            if (k[0] !== 'bat' && clearSpot(x, 24)) for (let n = k[0] === 'bird' && rnd() < 0.55 ? 3 : 1; n > 0; n--) roost(k, x + n * 19 - 19, 560, null);
        }
    }

    function platform(img, x, y, w, h) {
        if (!scene || !W || !img) return;
        const s = { l: x - w / 2, r: x + w / 2, top: y - h / 2, bot: y + h / 2, img };
        surfs.push(s);
        if (surfs.length > 600) surfs = surfs.filter(o => o.img.scene);
        dress(s);
    }
    function dress(s) {
        const w = s.r - s.l, rnd = hdRandom(Math.round(s.l * 31 + s.top * 17) >>> 0);
        if (w < 36) return;
        const n = low ? 1 : Math.max(1, Math.round(w / Math.max(30, W.gap * 0.95)));
        for (let i = 0; i < n; i++) {
            const x = s.l + 8 + (i + 0.15 + rnd() * 0.7) / n * (w - 16);
            const kind = pick(W.plat, rnd());
            if (clearPlat(x, s.top)) plant(kind, x, s.top - 1, rnd, s.img, -1.5, 0.82);
        }
        if (low) return;
        if (W.hang && s.bot < 520) {
            const m = Math.max(1, Math.round(w / 85));
            for (let i = 0; i < m; i++) {
                const kind = pick(W.hang, rnd()), K = ALIVE_HANGS[kind], x = s.l + 10 + (i + 0.2 + rnd() * 0.6) / m * (w - 20);
                if (K.cloth && (w < 70 || i !== m >> 1)) continue;
                if (K.lamp && (w < 60 || i > 0)) continue;
                put(record({ x: K.cloth && kind === 'banner' ? (s.l + s.r) / 2 : x, y: s.bot - 1, kind, hang: true, cloth: !!K.cloth, n: K.cloth ? 1 : K.n - (rnd() < 0.35 && !K.lamp ? 1 : 0), seg: K.seg || K.h,
                    key: K.cloth ? clothFrames(kind)[0] : linkKey(kind, false), frames: K.cloth ? clothFrames(kind) : null, end: K.cloth ? null : linkKey(kind, true), flex: K.flex, depth: -2.5, img: s.img, ix: s.img.x, iy: s.img.y,
                    lamp: !!K.lamp, lit: K.lamp ? 120 : K.glow || 0, color: K.lamp ? W.lamp : W.bloom[0], shed: K.shed ? W.bloom[2 % W.bloom.length] : 0 }));
            }
        }
        if (W.critters && w > 80 && rnd() < 0.4) {
            const k = W.critters[Math.floor(rnd() * W.critters.length)];
            const x = s.l + 20 + rnd() * (w - 40);
            roost(k, x, k[0] === 'bat' ? s.bot : s.top, s.img);
        }
    }
    const clearPlat = (x, top) => {
        const lists = [currentLevel.obstacles, currentLevel.springs];
        if (hdEndless()) return true;
        for (let k = 0; k < 2; k++) if (lists[k]) for (let i = 0; i < lists[k].length; i++) if (Math.abs(lists[k][i].x - x) < 34 && Math.abs(lists[k][i].y - top) < 40) return false;
        return true;
    };
    function roost(k, x, y, img) {
        put(record({ x, y, kind: 'critter', role: k[0], look: k[1], img, ix: img ? img.x : 0, iy: img ? img.y : 0, depth: k[0] === 'bat' ? -1.4 : -0.5, gone: false }));
    }

    // ---------- lending sprites to what is near the camera ----------

    function lend(key, depth) {
        let o = pool.pop();
        if (!o) { if (used >= ALIVE_MAX_SPRITES) return null; o = scene.add.image(0, 0, key); used++; }
        return o.setTexture(key).setDepth(depth).setVisible(true).setAlpha(1).setRotation(0).setFlipX(false).setScale(1);
    }
    const giveBack = o => { if (o && o.scene) { o.setVisible(false); pool.push(o); } };

    function wear(p) {
        if (p.a || (p.img && !p.img.scene)) return;
        if (p.kind === 'critter') { if (!p.gone) wake(p); return; }
        const o = p.a = lend(p.key, p.depth);
        if (!o) return;
        if (p.hang) {
            o.setOrigin(0.5, 0);
            if (!p.cloth) {
                p.b2 = p.n > 1 ? lend(p.n === 2 ? p.end : p.key, p.depth) : null;
                p.c = p.n > 2 ? lend(p.end, p.depth) : null;
                if (p.b2) p.b2.setOrigin(0.5, 0);
                if (p.c) p.c.setOrigin(0.5, 0);
            }
        } else o.setOrigin(0.5, 1).setFlipX(p.flip);
        if (p.lit) {
            for (let i = 0; i < glows.length; i++) {
                const g = glows[i];
                if (g.p) continue;
                g.p = p; p.glow = g;
                g.o.setTexture(glowKey(p.color)).setVisible(true).setScale(p.lit * (p.lamp ? 1.2 : 1.1) / 64);
                g.light.r = p.lamp ? 165 : p.lit * 1.5; g.light.c = Phaser.Display.Color.IntegerToColor(p.color).gl.slice(0, 3); g.light.power = p.lamp ? 0.55 : 0.34; g.light.flicker = p.lamp ? 0.16 : 0;
                g.floor.setVisible(false);
                if (p.lamp) {
                    const y = below(p.x, p.y + 4);
                    if (y - p.y < 330) { g.floor.setTexture(glowKey(p.color)).setVisible(true).setPosition(p.x, y + 1).setDisplaySize(150, 26); g.floorY = y; }
                }
                break;
            }
        }
        live.push(p);
    }
    function strip(p) {
        giveBack(p.a); giveBack(p.b2); giveBack(p.c);
        p.a = p.b2 = p.c = null; p.b = p.v = 0;
        if (p.glow) { p.glow.o.setVisible(false); p.glow.floor.setVisible(false); p.glow.p = null; p.glow = null; }
        const i = live.indexOf(p);
        if (i >= 0) { live[i] = live[live.length - 1]; live.pop(); }
    }

    function moveWindow(cam) {
        const n0 = Math.floor((cam.scrollX - 70) / ALIVE_COL), n1 = Math.floor((cam.scrollX + VIEW_W + 70) / ALIVE_COL);
        if (n0 === c0 && n1 === c1) return;
        for (let i = c0; i <= c1; i++) {
            if (i >= n0 && i <= n1) continue;
            const c = cols.get(i);
            if (!c || !c.on) continue;
            c.on = false;
            c.ps.forEach(p => { if (p.a && p.kind !== 'critter') strip(p); });
            if (hdEndless() && i < n0 - 3) cols.delete(i);
        }
        c0 = n0; c1 = n1;
        for (let i = n0; i <= n1; i++) {
            const c = column(i);
            if (c.on) continue;
            c.on = true;
            for (let k = 0; k < c.ps.length; k++) wear(c.ps[k]);
        }
        seen.length = 0;
        for (let i = 0; i < surfs.length; i++) {
            const s = surfs[i];
            if (s.r > cam.scrollX - 150 && s.l < cam.scrollX + VIEW_W + 150) seen.push(s);
        }
    }

    // Top of the first surface under a point (level data, as in visuals.js)
    function below(x, y) {
        let best = inPit(x) ? 578 : 560;
        for (let i = 0; i < seen.length; i++) { const s = seen[i]; if (s.top >= y && s.top < best && x > s.l && x < s.r && s.img.scene && s.img.alpha > 0.5) best = s.top; }
        return best;
    }
    const inPit = x => { for (let i = 0; i < pits.length; i++) if (x > pits[i].l && x < pits[i].r) return pits[i]; return null; };

    // ========================
    // Setup
    // ========================

    function attach(s) {
        scene = s;
        clear();
        owned = []; pool = []; used = 0; live = []; surfs = []; seen = [];
        glows = []; shades = []; critters = [];
        t = Math.random() * 20; W = null; wasDash = false; wasInPit = false;
        lastX = s.cameras.main.scrollX; lastY = s.cameras.main.scrollY;
        s.events.on('postupdate', update);
        s.events.once('shutdown', () => {
            s.events.off('postupdate', update);
            if (scene === s) { clear(); scene = null; W = null; pool = []; live = []; owned = []; surfs = []; seen = []; glows = []; shades = []; critters = []; used = 0; }
        });
    }

    // Forgets the world's records; its sprites go with the scene or in setWorld
    function clear() {
        cols = new Map(); c0 = 1; c1 = 0;
        sheets = []; pits = []; fronts = []; flies = []; stars = []; dust = []; flakes = []; drips = []; splashes = []; flutters = [];
        tumble = null; bolt = null; boltT = 0; nextBolt = 9 + Math.random() * 10; nextVent = 1;
        gusts.forEach(g => { g.on = false; });
    }

    function setWorld(world) {
        if (!scene) return;
        // Endless: the old world's sprites go back to the pool or away
        for (let i = live.length - 1; i >= 0; i--) strip(live[i]);
        critters.forEach(c => { c.p = null; c.o.setVisible(false); });
        owned.forEach(o => o.destroy());
        owned = [];
        clear();
        name = world; W = ALIVE_WORLDS[world] || ALIVE_WORLDS.meadow;
        low = isLow();
        still = Cinema.gentle || (typeof UI !== 'undefined' && UI.theme && UI.theme.motion === false);
        // Built before the first platform arrives; in endless they already stand
        surfs = surfs.filter(s => s.img.scene);
        if (!shades.length) build();
        if (!low) buildWorld();
        // Paint every plant now: a first sight in mid-run would drop a frame
        warm(world).forEach(job => job());
        surfs.forEach(dress);
    }

    // One job per texture group of a world; endless runs them ahead of time.
    // Keys carry the world's name, so each job borrows it while it paints.
    function warm(world) {
        const R = ALIVE_WORLDS[world] || ALIVE_WORLDS.meadow, jobs = [];
        const job = fn => jobs.push(() => {
            if (!scene) return;
            const n = name, w = W;
            name = world; W = R;
            try { fn(); } finally { name = n; W = w; }
        });
        new Set(R.ground.concat(R.plat).map(k => k[0])).forEach(k => { for (let v = 0; v < ALIVE_KINDS[k].v; v++) job(() => plantKey(k, v)); });
        R.hang.forEach(([k]) => {
            if (ALIVE_HANGS[k].cloth) for (let f = 0; f < ALIVE_CLOTH_FRAMES; f++) job(() => clothKey(k, f));
            else job(() => { linkKey(k, false); linkKey(k, true); });
        });
        R.critters.forEach(([role, look]) => { for (let f = 0; f < CRITTER_FRAMES[role]; f++) job(() => CRITTER_KEY[role](look, f)); });
        return jobs;
    }

    // Shared by every world
    function build() {
        hdTexture(scene, 'al_contact', 48, 12, ctx => {
            ctx.scale(1, 0.25);
            const g = ctx.createRadialGradient(24, 24, 0, 24, 24, 24);
            g.addColorStop(0, 'rgba(0,0,10,0.85)'); g.addColorStop(0.5, 'rgba(0,0,10,0.4)'); g.addColorStop(1, 'rgba(0,0,10,0)');
            ctx.fillStyle = g; ctx.fillRect(0, 0, 48, 48);
        });
        if (low) return;
        for (let i = 0; i < 22; i++) shades.push({ o: scene.add.image(0, 0, 'al_contact').setDepth(-0.8).setVisible(false) });
        glowKey(0xffffff);
        for (let i = 0; i < 12; i++) {
            const o = scene.add.image(0, 0, 'al_glow_ffffff').setBlendMode(Phaser.BlendModes.ADD).setDepth(-0.4).setVisible(false);
            const floor = scene.add.image(0, 0, 'al_glow_ffffff').setBlendMode(Phaser.BlendModes.ADD).setDepth(-0.4).setVisible(false);
            glows.push({ o, floor, floorY: 0, p: null, light: Cinema.light(o, { r: 60, color: 0xffffff, power: 0.4 }) });
        }
        for (let i = 0; i < 12; i++) critters.push({ o: scene.add.image(0, 0, 'al_glow_ffffff').setVisible(false), p: null, state: 0, t: 0, vx: 0, vy: 0, x: 0, y: 0, dir: 1, f: -1 });
        hdTexture(scene, 'al_splash', 22, 12, ctx => {
            ctx.strokeStyle = 'rgba(225,240,255,0.95)'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.ellipse(11, 10.4, 7, 1.3, 0, 0, TAU); ctx.stroke();
            [[8, 4, 4.5], [11, 11, 1.5], [14, 18, 4.5]].forEach(p => { ctx.beginPath(); ctx.moveTo(p[0], 9.5); ctx.lineTo(p[1], p[2]); ctx.stroke(); });
        });
    }

    function buildWorld() {
        const sx = scene.cameras.main.scrollX, calmer = still ? 0.5 : 1;
        buildPits();
        if (!still) buildFronts();
        if (W.sand) {
            sheet('sand', 330, 256, 57, 0.5, 330 * calmer, 0, 0.9);
            sheet('sand', 380, 220, -19, 0.55, 190 * calmer, 0, 0.5, 0.7);
        }
        if (W.rain) {
            sheet('rain', 0, 600, -22, 0.5, -130, 620, 0.35, 0.6);
            sheet('rain', 0, 600, 57, 0.62, -190, 880, 0.9);
            for (let i = 0; i < 16; i++) splashes.push({ o: add(0, 0, 'al_splash', -0.3).setOrigin(0.5, 0.9).setVisible(false), t: Math.random() * 0.3, life: 0.26 });
            bolt = [0, 1].map(v => add(0, 0, hdTexture(scene, 'al_bolt_' + v, 160, 300, (ctx, w, h) => {
                const rnd = hdRandom(31 + v * 5);
                const run = (x, y, len, width, a) => {
                    ctx.beginPath(); ctx.moveTo(x, y);
                    const end = y + len;
                    while (y < end) { x += (rnd() - 0.5) * 24; y += 8 + rnd() * 14; ctx.lineTo(x, y); if (width > 1.4 && rnd() < 0.22) { const sx = x, sy = y; ctx.stroke(); run(sx, sy, 50 + rnd() * 60, width * 0.5, a * 0.8); ctx.lineWidth = width; ctx.strokeStyle = `rgba(214,214,255,${a})`; ctx.beginPath(); ctx.moveTo(sx, sy); } }
                    ctx.stroke();
                };
                ctx.lineJoin = 'round'; ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(214,214,255,0.95)';
                ctx.shadowColor = '#9a90ff'; ctx.shadowBlur = 12;
                run(w / 2, 0, h - 20, 2.4, 0.95);
            }), -35.5).setOrigin(0.5, 0).setScrollFactor(0).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0));
            bolt.push(add(0, 60, glowKey(0xa8a0ff), -37.5).setScrollFactor(0).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setScale(13, 6));
        }
        if (W.streaks) {
            sheet('streaks', 60, 256, -28, 0.7, -70 * calmer, 0, 0.2);
            sheet('streaks', 330, 256, 57, 0.3, -240 * calmer, 0, 1.0, 1.4);
        }
        if (W.mist && name !== 'canyonNight') { mistSheet(W.mist, 474, -3.5, name === 'jungle' ? 0.5 : 0.32, 9, 0.85); mistSheet(W.mist, 500, 57, name === 'jungle' ? 0.24 : 0.15, 16, 1.1); }
        if (W.fireflies) {
            const key = glowKey(W.fireflies);
            for (let i = 0; i < 12; i++) {
                const o = add(sx + Math.random() * VIEW_W, 330 + Math.random() * 200, key, 9).setBlendMode(Phaser.BlendModes.ADD).setScale(0.3);
                const l = i < 5 ? Cinema.light(o, { r: 74, color: W.fireflies, power: 0.4 }) : null;
                flies.push({ o, l, x: o.x, y: o.y, vx: 0, vy: 0, ph: Math.random() * TAU, sp: 0.7 + Math.random() * 0.8 });
            }
        }
        if (W.stars) {
            const rnd = hdRandom(88), key = hdTexture(scene, 'al_star', 24, 24, ctx => { hdSoftDot(ctx, 12, 12, 6, 0xdfe8ff, 0.8); ctx.fillStyle = '#fff'; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 0.8 : 9; ctx.lineTo(12 + Math.cos(a) * r, 12 + Math.sin(a) * r); } ctx.fill(); });
            for (let i = 0; i < 14; i++) stars.push({ o: add(rnd() * VIEW_W, 20 + rnd() * 230, key, -39).setScrollFactor(0), s: 0.3 + rnd() * 0.5, ph: rnd() * TAU, sp: 0.8 + rnd() * 2 });
        }
        if (W.raydust && hdBiome && hdBiome.rays) {
            // Motes that glitter inside the light shafts of hdBuildRays
            const key = glowKey(hdBiome.rays.color);
            for (let i = 0; i < 16; i++) dust.push({ o: add(0, 0, key, -28).setScrollFactor(0).setBlendMode(Phaser.BlendModes.ADD).setScale(0.09 + Math.random() * 0.1), ray: i, d: Math.random(), side: Math.random() - 0.5, ph: Math.random() * TAU });
        }
        if (W.ash) {
            const key = hdTexture(scene, 'al_ash', 8, 6, ctx => { ctx.fillStyle = '#b8a8a4'; ctx.beginPath(); ctx.moveTo(1, 3); ctx.lineTo(4, 0.6); ctx.lineTo(7, 2.4); ctx.lineTo(5, 5.2); ctx.fill(); });
            for (let i = 0; i < W.ash; i++) flakes.push({ o: add(0, 0, key, i % 3 ? 9 : 58).setScrollFactor(0).setAlpha(0.75), x: Math.random() * VIEW_W, y: Math.random() * 600, sp: 16 + Math.random() * 22, ph: Math.random() * TAU, s: 0.5 + Math.random() * 0.6 });
        }
        for (let i = 0; i < (W.drips || 0); i++) drips.push({ o: add(0, 0, 'hd_drip', -0.3).setVisible(false), y: 0, vy: 0, to: 0, wait: 0.5 + Math.random() * 4, hang: 0 });
        if ((W.drips) && !splashes.length) for (let i = 0; i < 6; i++) splashes.push({ o: add(0, 0, 'al_splash', -0.3).setOrigin(0.5, 0.9).setVisible(false), t: 9, life: 0.3, own: true });
        if (W.flutter) {
            for (let i = 0; i < 5; i++) {
                const o = add(sx + Math.random() * VIEW_W, 500, hdButterflyTexture(scene, W.flutter[i % W.flutter.length]), 4);
                flutters.push({ o, x: o.x, y: 470, hx: o.x, hy: 500 - Math.random() * 60, px: 0, py: 0, ph: Math.random() * 9, rest: 0, s: 0.75 + Math.random() * 0.35 });
            }
        }
        if (W.tumble) {
            const key = hdTexture(scene, 'al_tumble', 40, 40, ctx => {
                const rnd = hdRandom(5);
                for (let i = 0; i < 34; i++) { ctx.strokeStyle = hdHex(hdMix(0x7a5a34, 0xd8b478, rnd())); ctx.lineWidth = 1; const a = rnd() * TAU, r = 6 + rnd() * 12; ctx.beginPath(); ctx.ellipse(20 + Math.cos(a) * 3, 20 + Math.sin(a) * 3, r, r * (0.4 + rnd() * 0.6), rnd() * 3, 0, Math.PI * (1 + rnd())); ctx.stroke(); }
            });
            tumble = { o: add(-900, 548, key, -18).setScrollFactor(0.8, 1), x: -200, y: 0, vy: 0, wait: 2, on: false };
        }
    }

    // ========================
    // Wind and touch
    // ========================

    function gust(x, y, radius, strength) {
        if (!scene || !W) return;
        let g = gusts[0];
        for (let i = 0; i < 4; i++) if (!gusts[i].on) { g = gusts[i]; break; }
        g.x = x; g.y = y; g.r = radius * 1.4; g.s = strength; g.t = 0; g.was = 0; g.front = 0; g.on = true;
    }

    function updatePlants(dt, cam, hx, hy, hv) {
        const top = cam.scrollY - 60, bottom = cam.scrollY + VIEW_H + 60;
        const amp = (still ? 0.03 : 0.085) * W.wind * (0.5 + swell);
        const t1 = t * 1.7, t2 = t * 3.1, feet = hy + 16, kick = Math.min(1, Math.abs(hv) / 220);
        for (let i = live.length - 1; i >= 0; i--) {
            const p = live[i], o = p.a;
            if (!o) { live[i] = live[live.length - 1]; live.pop(); continue; }
            let x = p.x, y = p.y, alpha = 1;
            const img = p.img;
            if (img) {
                if (!img.scene) { p.gone = true; strip(p); continue; }
                x += img.x - p.ix; y += img.y - p.iy; alpha = img.visible ? img.alpha : 0;
            }
            const show = y > top && y < bottom && alpha > 0.01;
            if (o.visible !== show) { o.setVisible(show); if (p.b2) p.b2.setVisible(show); if (p.c) p.c.setVisible(show); }
            if (p.glow && p.glow.o.visible !== show) p.glow.o.setVisible(show);
            if (!show) continue;

            // Spring towards where the hero pushes it
            let push = 0;
            const dx = x - hx, reach = p.hang ? 24 : 27;
            if (dx < reach && dx > -reach) {
                const dy = p.hang ? y + p.seg * p.n * 0.6 - hy : y - feet;
                if (dy < 30 && dy > -30) push = ((dx > 0 ? 1 : -1) * (0.55 + kick * 0.2) + (hv > 0 ? 1 : -1) * kick * 0.35) * (1 - Math.abs(dx) / reach * 0.7) * p.flex;
                if (p.hang) push = -push;
                if (push && p.shed && kick > 0.5 && p.shedAt < t) {
                    p.shedAt = t + 2.5;
                    const e = fx(x, y + (p.hang ? 26 : -20), p.kind === 'puff' ? 'dot' : 'leaf', p.shed, 3);
                    e.speed = 46; e.gravity = p.kind === 'puff' ? -14 : 46; e.drag = 1.2; e.life = 1.1; e.size = p.kind === 'puff' ? 0.32 : 0.5; e.depth = 9;
                    Fx.emit(e);
                }
            }
            for (let k = 0; k < 4; k++) {
                const g = gusts[k];
                if (!g.on) continue;
                const d = x - g.x, ad = d < 0 ? -d : d, gy = y - g.y;
                if (ad >= g.was && ad < g.front && gy < 110 && gy > -130) p.v += (d < 0 ? -1 : 1) * (p.hang ? -1 : 1) * g.s * 8.5 * (1 - ad / g.r) * p.flex;
            }
            p.v += ((push - p.b) * 120 - p.v * 7.5) * dt;
            p.b += p.v * dt;
            if (p.b > 1.25) { p.b = 1.25; p.v *= -0.3; } else if (p.b < -1.25) { p.b = -1.25; p.v *= -0.3; }

            const wave = Math.sin(x * 0.011 - t1) * 0.7 + Math.sin(x * 0.037 - t2 + p.ph) * 0.45;
            const lean = p.b + (wave + 0.25) * amp * p.flex * (p.hang ? -1 : 1);
            if (p.hang) {
                if (p.cloth) {
                    const f = Math.floor(t * (6 + swell * 5) * (still ? 0.3 : 1) + p.ph * 3) % ALIVE_CLOTH_FRAMES;
                    if (p.f !== f) { p.f = f; o.setTexture(p.frames[f]); }
                    o.setPosition(x, y).setAlpha(alpha).setRotation(lean);
                } else {
                    // Each link trails a little behind the one above it
                    const L = p.seg, a1 = lean * 0.6, a2 = lean * 1.05 - p.v * 0.02, a3 = lean * 1.5 - p.v * 0.05;
                    o.x = x; o.y = y; o.rotation = a1; o.alpha = alpha;
                    let ex = x - Math.sin(a1) * L, ey = y + Math.cos(a1) * L, tipX = ex, tipY = ey;
                    if (p.b2) { const b = p.b2; b.x = ex; b.y = ey; b.rotation = a2; b.alpha = alpha; tipX = ex; tipY = ey; ex -= Math.sin(a2) * L; ey += Math.cos(a2) * L; }
                    if (p.c) { const c = p.c; c.x = ex; c.y = ey; c.rotation = a3; c.alpha = alpha; tipX = ex; tipY = ey; }
                    if (p.glow) {
                        const g = p.glow;
                        g.o.x = tipX - Math.sin(a2) * 7; g.o.y = tipY + 7; g.o.alpha = alpha * (p.lamp ? 0.42 + Math.sin(t * 13 + p.ph) * 0.05 : 0.4 + Math.sin(t * 1.6 + p.ph) * 0.15);
                        if (p.lamp) { g.floor.x = x + (tipX - x) * 3; g.floor.alpha = 0.3 * alpha; }
                    }
                }
            } else {
                const s = p.s, bent = lean < 0 ? -lean : lean;
                o.x = x; o.y = y; o.rotation = lean; o.alpha = alpha; o.scaleX = s; o.scaleY = s * (1 - bent * 0.22);
                if (p.glow) { const g = p.glow.o; g.x = x + Math.sin(lean) * -p.litY; g.y = y + p.litY; g.alpha = alpha * (p.kind === 'aerial' ? (Math.sin(t * 3 + p.ph) > 0.2 ? 0.7 : 0.12) : 0.3 + Math.sin(t * 1.3 + p.ph) * 0.1 + Math.min(0.4, bent * 0.7)); }
            }
        }
    }

    // ========================
    // Critters
    // ========================
    // state: 0 idle, 1 leaving, 2 away until its column scrolls off

    function wake(p) {
        for (let i = 0; i < critters.length; i++) {
            const c = critters[i];
            if (c.p) continue;
            c.p = p; p.a = c.o; c.state = 0; c.t = Math.random() * 4; c.vx = c.vy = 0; c.x = p.x; c.y = p.y; c.dir = Math.random() < 0.5 ? -1 : 1; c.f = -1; c.hop = 0; c.delay = Math.random() * 0.12;
            c.o.setDepth(p.depth).setVisible(true).setAlpha(1).setOrigin(0.5, p.role === 'bat' ? 0.05 : 1).setRotation(0).setScale(p.role === 'scurry' ? 0.8 : 0.9);
            return;
        }
    }
    const rest = c => { c.o.setVisible(false); if (c.p) c.p.a = null; c.p = null; };

    function updateCritters(dt, cam, hx, hy) {
        const l = cam.scrollX - 90, r = cam.scrollX + VIEW_W + 90;
        for (let i = 0; i < critters.length; i++) {
            const c = critters[i], p = c.p;
            if (!p) continue;
            if (c.x < l - 300 || c.x > r + 300 || c.y < cam.scrollY - 120 || (p.img && !p.img.scene)) { rest(c); continue; }
            c.t += dt;
            const dx = c.x - hx, dy = c.y - hy, o = c.o;
            let f = 0;
            if (c.state === 0) {
                let scared = dx * dx + dy * dy < (p.role === 'bat' ? 105 * 105 : 88 * 88);
                for (let k = 0; k < 4; k++) { const g = gusts[k]; if (g.on && Math.abs(c.x - g.x) < g.r + 50 && Math.abs(c.y - g.y) < 150) scared = true; }
                if (scared && (c.delay -= dt) < 0) {
                    c.state = 1; c.t = 0; c.dir = dx < 0 ? -1 : 1; p.gone = true;
                    if (p.role === 'bird') {
                        c.vx = c.dir * (70 + Math.random() * 60); c.vy = -110 - Math.random() * 60; o.setDepth(3);
                        const e = fx(c.x, c.y - 6, 'leaf', hdRgbOf(ALIVE_BIRDS[p.look][0]), 2); e.speed = 36; e.gravity = 30; e.life = 0.9; e.size = 0.32; e.drag = 1; Fx.emit(e);
                    } else if (p.role === 'bat') { c.vx = c.dir * 90; c.vy = 90; o.setOrigin(0.5, 0.5).setDepth(3); } else c.vx = c.dir * 150;
                } else if (p.role === 'bird') {
                    // Pecks, looks about, hops
                    const beat = c.t % 5;
                    f = beat < 1.1 && Math.sin(c.t * 14) > 0 ? 1 : 0;
                    if (beat > 3.4 && beat < 3.7) { c.hop = Math.sin((beat - 3.4) / 0.3 * Math.PI) * 5; c.x += c.dir * 22 * dt; } else c.hop = 0;
                    if (beat > 4.6 && beat - dt <= 4.6) c.dir = c.x > p.x + 8 ? -1 : c.x < p.x - 8 ? 1 : -c.dir;
                } else if (p.role === 'scurry' && c.t % 4 > 3.5) { f = 1 + Math.floor(c.t * 12) % 2; c.x += (c.x > p.x ? -1 : 1) * 24 * dt; c.dir = c.x > p.x ? -1 : 1; }
                else if (p.role === 'bat') o.rotation = Math.sin(t * 1.4 + p.ph) * 0.12;
            } else {
                const k = Math.floor(c.t * (p.role === 'bat' ? 18 : 15));
                if (p.role === 'scurry') {
                    f = 1 + k % 2;
                    if (p.look === 'frog') { c.hop = Math.abs(Math.sin(c.t * 7)) * 16; c.x += c.vx * 0.8 * dt; } else c.x += c.vx * dt;
                    // Over the edge or gone to ground after a short run
                    o.alpha = Math.max(0, 1 - Math.max(0, c.t - 0.8) * 2.5);
                    if (o.alpha <= 0) { rest(c); continue; }
                } else {
                    f = (p.role === 'bat' ? 1 : 2) + k % 2;
                    c.vy += (p.role === 'bat' ? (c.t < 0.35 ? -60 : -230) : -26) * dt;
                    if (p.role === 'bat') c.vx += Math.cos(c.t * 6 + p.ph) * 260 * dt;
                    c.vx += c.dir * 90 * dt;
                    c.x += c.vx * dt; c.y += (c.vy + Math.sin(c.t * 15) * 22) * dt;
                    o.rotation = p.role === 'bird' ? c.dir * -0.25 : 0;
                }
            }
            if (c.f !== f) { c.f = f; o.setTexture(CRITTER_KEY[p.role](p.look, f)); }
            const img = p.img, ox = img && c.state === 0 ? img.x - p.ix : 0, oy = img && c.state === 0 ? img.y - p.iy : 0;
            o.x = c.x + ox; o.y = c.y + oy - (c.hop || 0); o.flipX = c.dir < 0;
            if (c.state === 0 && img) o.alpha = img.alpha;
        }
    }
    const hdRgbOf = s => parseInt(s.slice(1), 16);

    function updateFlutters(dt, cam, hx, hy) {
        for (let i = 0; i < flutters.length; i++) {
            const c = flutters[i];
            c.ph += dt;
            if (c.hx < cam.scrollX - 160) { c.hx = cam.scrollX + VIEW_W + 40 + Math.random() * 120; c.x = c.hx; c.rest = 0; }
            else if (c.hx > cam.scrollX + VIEW_W + 200) { c.hx = cam.scrollX - 40 - Math.random() * 100; c.x = c.hx; c.rest = 0; }
            const dx = c.x - hx, dy = c.y - hy, d2 = dx * dx + dy * dy;
            if (d2 < 7000) {       // startled: up and away, then settle somewhere new
                const d = Math.sqrt(d2) || 1;
                c.px += dx / d * 900 * dt; c.py += (dy / d * 500 - 420) * dt; c.rest = 0;
                c.hx += dx / d * 160 * dt;
            }
            c.px *= Math.exp(-2.4 * dt); c.py *= Math.exp(-2.4 * dt);
            if (c.rest > 0) c.rest -= dt;
            const o = c.o;
            const tx = c.hx + Math.sin(c.ph * 0.7 + i * 2) * 64 + Math.sin(c.ph * 1.9) * 14, ty = c.hy + Math.sin(c.ph * 1.3 + i * 3) * 24 + Math.sin(c.ph * 4.1) * 5;
            const nx = c.x + (tx - c.x) * Math.min(1, dt * 2.2) + c.px * dt, ny = c.y + (ty - c.y) * Math.min(1, dt * 2.2) + c.py * dt;
            o.flipX = nx < c.x;
            c.x = nx; c.y = ny;
            o.x = nx; o.y = ny; o.scaleX = c.s; o.scaleY = c.s * (0.25 + Math.abs(Math.sin(c.ph * 15)) * 0.75);
        }
    }

    // ========================
    // Weather
    // ========================

    function splash(x, y, color, size) {
        for (let i = 0; i < splashes.length; i++) {
            const s = splashes[i];
            if (s.t < s.life) continue;
            s.t = 0; s.o.setPosition(x, y).setVisible(true).setScale(size); s.size = size;
            return;
        }
    }

    function updateAir(dt, cam, hx, hy) {
        for (let i = 0; i < sheets.length; i++) {
            const s = sheets[i], g = s.gusty ? 0.45 + swell * 1.1 : 1;
            s.s.tilePositionX += (camDX * s.par - s.vx * (s.gusty ? g : 1) * dt) / s.k;
            if (s.vy) s.s.tilePositionY += (camDY * s.par - s.vy * dt) / s.k;
            else if (s.par > 0.3) s.s.y = s.y - cam.scrollY * s.par;
            if (s.gusty) s.s.alpha = s.alpha * Math.min(1, g);
        }
        // Rain lands on whatever is below; cave drips aim their own splash
        for (let i = 0; i < splashes.length; i++) {
            const s = splashes[i];
            if (s.t >= s.life && s.own) continue;
            s.t += dt;
            if (s.t < s.life) { const k = s.t / s.life; s.o.setScale((0.4 + k * 0.7) * (s.size || 0.8), (0.9 - k * 0.5) * (s.size || 0.8)); s.o.alpha = 0.8 * (1 - k); continue; }
            s.o.visible = false;
            if (s.own || Math.random() > 0.5) continue;
            let x = cam.scrollX + Math.random() * VIEW_W, y = 560;
            if (seen.length && Math.random() < 0.55) { const f = seen[Math.floor(Math.random() * seen.length)]; if (f.img.scene && f.img.alpha > 0.9) { x = f.l + Math.random() * (f.r - f.l); y = f.top; } }
            if (y === 560 && inPit(x)) continue;
            if (y < cam.scrollY || y > cam.scrollY + VIEW_H) continue;
            s.t = 0; s.size = 0.5 + Math.random() * 0.4; s.o.x = x; s.o.y = y; s.o.visible = true; s.o.alpha = 0;
        }
        for (let i = 0; i < drips.length; i++) {
            const d = drips[i], o = d.o;
            if (d.wait > 0) {
                if ((d.wait -= dt) > 0) continue;
                const f = seen.length && Math.random() < 0.75 ? seen[Math.floor(Math.random() * seen.length)] : null;
                const x = f ? f.l + 6 + Math.random() * (f.r - f.l - 12) : cam.scrollX + Math.random() * VIEW_W;
                d.y = f ? f.bot + 6 : cam.scrollY - 8; d.to = below(x, d.y + 4); d.vy = 0; d.hang = f ? 0.7 : 0;
                o.setPosition(x, d.y).setVisible(true);
            }
            if (d.hang > 0) { d.hang -= dt; o.setScale(1, 1.1 - d.hang); o.setAlpha(0.9); continue; }
            d.vy += 620 * dt; d.y += d.vy * dt; o.y = d.y;
            if (d.y >= d.to - 4) {
                o.visible = false; d.wait = 1 + Math.random() * 3.5;
                splash(o.x, d.to, 0, 0.9);
                Cinema.spark(o.x, d.to - 4, 60, 0x9fe0ff, 380);
                const e = fx(o.x, d.to - 3, 'dot', 0xcdf0ff, 3); e.speed = 70; e.angle = -Math.PI / 2; e.spread = 1.8; e.gravity = 420; e.life = 0.35; e.size = 0.22; Fx.emit(e);
            }
        }
        for (let i = 0; i < flakes.length; i++) {
            const a = flakes[i];
            a.x += (-14 - swell * 40 + Math.sin(t * 0.9 + a.ph) * 16) * dt - camDX * 0.8;
            a.y += a.sp * dt - camDY * 0.8;
            if (a.y > 610) a.y = -10; else if (a.y < -14) a.y = 606;
            if (a.x < -14) a.x += VIEW_W + 28; else if (a.x > VIEW_W + 14) a.x -= VIEW_W + 28;
            a.o.x = a.x; a.o.y = a.y; a.o.rotation = t * 1.3 + a.ph; a.o.scaleX = a.s; a.o.scaleY = a.s * Math.sin(t * 2.6 + a.ph);
        }
        for (let i = 0; i < flies.length; i++) {
            const f = flies[i], dx = f.x - hx, dy = f.y - hy, d2 = dx * dx + dy * dy;
            f.vx += (Math.sin(t * f.sp + f.ph) * 26 - f.vx) * dt * 1.6; f.vy += (Math.cos(t * f.sp * 1.3 + f.ph * 2) * 20 - f.vy) * dt * 1.6;
            if (d2 < 6400) { const d = Math.sqrt(d2) || 1; f.vx += dx / d * 460 * dt; f.vy += dy / d * 300 * dt; }
            f.x += f.vx * dt; f.y += f.vy * dt;
            if (f.x < cam.scrollX - 40) f.x += VIEW_W + 80; else if (f.x > cam.scrollX + VIEW_W + 40) f.x -= VIEW_W + 80;
            if (f.y < cam.scrollY + 200) f.vy += 60 * dt; else if (f.y > cam.scrollY + 545) f.vy -= 90 * dt;
            const b = Math.max(0, Math.sin(t * 1.5 * f.sp + f.ph * 3)), lum = b * b;
            f.o.x = f.x; f.o.y = f.y; f.o.alpha = 0.12 + lum * 0.88; f.o.scaleX = f.o.scaleY = 0.2 + lum * 0.2;
            if (f.l) f.l.power = 0.5 * lum;
        }
        for (let i = 0; i < stars.length; i++) { const s = stars[i], k = still ? 0.6 : 0.5 + 0.5 * Math.sin(t * s.sp + s.ph); s.o.alpha = 0.2 + k * 0.8; s.o.scaleX = s.o.scaleY = s.s * (0.6 + k * 0.5); }
        if (dust.length) {
            const top = hdBiome.rays.fromTop, sun = hdBiome.sky.sun;
            for (let i = 0; i < dust.length; i++) {
                const m = dust[i], n = m.ray % (top ? 4 : 3);
                m.d += dt * 0.035; if (m.d > 1) m.d -= 1;
                const ang = top ? RAY_TOP[n][1] : RAY_SUN[n], len = 90 + m.d * 400, side = m.side * (30 + len * 0.05) + Math.sin(t * 0.6 + m.ph) * 8;
                const ox = top ? RAY_TOP[n][0] : sun.x, oy = top ? -20 : sun.y;
                m.o.x = ox - Math.sin(ang) * len + Math.cos(ang) * side; m.o.y = oy + Math.cos(ang) * len + Math.sin(ang) * side;
                m.o.alpha = Math.sin(m.d * Math.PI) * (0.35 + 0.65 * Math.max(0, Math.sin(t * 2 + m.ph * 4)));
            }
        }
        if (tumble) updateTumble(dt, cam);
        if (bolt) updateLightning(dt);
        if (W.steam) updateSteam(dt, cam);
    }
    // Same angles as hdBuildRays
    const RAY_SUN = [0.66, 0.9, 1.14], RAY_TOP = [[120, -0.25], [330, -0.2], [560, -0.3], [740, -0.22]];

    // Rolls by in the middle distance, never on the path itself
    function updateTumble(dt, cam) {
        const b = tumble;
        if (!b.on) {
            if ((b.wait -= dt) > 0) return;
            b.on = true; b.x = -60; b.y = 0; b.vy = 0;
        }
        b.x += (120 + swell * 130) * dt - camDX * 0.8;
        b.vy += 420 * dt; b.y += b.vy * dt;
        if (b.y > 0) { b.y = 0; b.vy = -60 - Math.random() * 120; }
        b.o.x = cam.scrollX * 0.8 + b.x; b.o.y = 536 + b.y; b.o.rotation += (4 + swell * 4) * dt;
        if (b.x > VIEW_W + 80 || b.x < -900) { b.on = false; b.wait = 5 + Math.random() * 9; }
    }

    // Distant and rare. Calm mode keeps only a faint glow behind the clouds.
    function updateLightning(dt) {
        const soft = still || Cinema.gentle;     // calm can be switched on mid-level
        if (boltT > 0) {
            boltT -= dt;
            const k = Math.max(0, boltT / 0.55), flick = k > 0.75 || (k < 0.6 && k > 0.45) ? 1 : 0.35;
            const b = bolt[boltAt];
            if (!soft) b.alpha = k * flick;
            bolt[2].alpha = k * (soft ? 0.18 : 0.6 * flick);
            if (boltT <= 0) { b.alpha = 0; bolt[2].alpha = 0; }
            return;
        }
        if ((nextBolt -= dt) > 0) return;
        nextBolt = 14 + Math.random() * 16; boltT = 0.55; boltAt = Math.random() < 0.5 ? 0 : 1;
        const x = 120 + Math.random() * (VIEW_W - 240);
        bolt[boltAt].setPosition(x, 40 + Math.random() * 40).setFlipX(Math.random() < 0.5);
        bolt[2].setPosition(x, 90);
        if (!soft) Cinema.flash(0xb0a8ff, 0.13, 420);
    }
    let boltAt = 0;

    // Vents breathe out behind the hero; now and then something sparks
    function updateSteam(dt, cam) {
        if ((nextVent -= dt) > 0) return;
        const phase = Math.floor(t * 0.6) % 3;
        nextVent = 0.09;
        for (let i = Math.floor(cam.scrollX / 310); i <= (cam.scrollX + VIEW_W) / 310; i++) {
            if ((i + 300) % 3 !== phase) continue;
            const x = i * 310 + 90;
            if (inPit(x)) continue;
            const e = fx(x, 556, 'smoke', 0x9aa8b8, 1);
            e.speed = 90; e.angle = -Math.PI / 2; e.spread = 0.3; e.drag = 1.2; e.life = 1.2; e.size = 0.45; e.grow = 2.4; e.alpha = 0.3; e.depth = -2.2;
            Fx.emit(e);
        }
        if (Math.random() < 0.035 && seen.length) {
            const f = seen[Math.floor(Math.random() * seen.length)], x = Math.random() < 0.5 ? f.l + 4 : f.r - 4;
            const e = fx(x, f.bot, 'streak', 0xffc060, 7);
            e.speed = 130; e.gravity = 460; e.life = 0.6; e.size = 0.5; e.glow = true;
            Fx.emit(e);
            Cinema.spark(x, f.bot, 110, 0xffa040, 260);
        }
    }

    // ---------- liquids, near shapes, contact shadows ----------

    function updatePits(dt, cam, hx, hy) {
        const l = cam.scrollX - 40, r = cam.scrollX + VIEW_W + 40;
        let fell = false;
        for (let i = 0; i < pits.length; i++) {
            const p = pits[i], on = p.r > l && p.l < r && cam.scrollY > -90;
            if (p.on !== on) { p.on = on; for (let k = 0; k < p.parts.length; k++) p.parts[k].setVisible(on); }
            if (!on) continue;
            p.a.tilePositionX += p.L.drift * dt; p.b.tilePositionX -= p.L.drift * 1.7 * dt;
            p.a.y = (p.L.soft ? 566 : 576) + Math.sin(t * 1.4 + i) * 1.2;
            if (!p.L.soft) p.b.alpha = 0.6 + Math.sin(t * 2.1 + i) * 0.25;
            if (p.L.bubble && (p.bubble -= dt) < 0) {
                p.bubble = 0.25 + Math.random() * 0.9;
                const x = Math.max(p.l, l) + Math.random() * (Math.min(p.r, r) - Math.max(p.l, l));
                const e = fx(x, 578, p.L.hot ? 'dot' : 'ring', p.L.bubble, p.L.hot ? 3 : 1);
                if (p.L.hot) { e.speed = 95; e.angle = -Math.PI / 2; e.spread = 0.8; e.gravity = 260; e.life = 0.7; e.size = 0.4; e.glow = true; } else { e.speed = 0; e.life = 0.6; e.size = 0.04; e.grow = 1.6; e.alpha = 0.7; }
                e.depth = -2.6;
                Fx.emit(e);
            }
            if (hx > p.l && hx < p.r && hy > 572) {
                fell = true;
                if (!wasInPit) {
                    const e = fx(hx, 578, p.L.soft ? 'smoke' : 'dot', p.L.drop || 0xffffff, 16);
                    e.speed = 230; e.angle = -Math.PI / 2; e.spread = 1.3; e.gravity = p.L.soft ? 0 : 620; e.drag = p.L.soft ? 3 : 0; e.life = 0.8; e.size = p.L.soft ? 0.5 : 0.6; e.grow = 1.4; e.glow = !!p.L.hot;
                    Fx.emit(e);
                }
            }
        }
        wasInPit = fell;
    }

    function updateFronts(dt, cam, hx, hy) {
        // One slot every 1700px of their own (faster) layer
        const base = cam.scrollX * 1.6, slot = Math.floor((base + 300) / 1700);
        for (let i = 0; i < fronts.length; i++) {
            const f = fronts[i], at = (slot + f.i) % 2 === 0 ? slot : slot + 1;
            const o = f.o;
            if (f.at !== at) {
                f.at = at; f.skip = (at * 7 + 3) % 4 === 0 || at < 1;
                o.x = at * 1700 + ((at * 137) % 300); o.y = 614; o.setScale(0.8).setFlipX(at % 3 === 0); f.a = 0.94;
            }
            const sx = o.x - base, seenNow = !f.skip && sx > -130 && sx < VIEW_W + 130 && cam.scrollY > -120;
            if (o.visible !== seenNow) o.visible = seenNow;
            if (!seenNow) continue;
            const d = Math.abs(sx - (hx - cam.scrollX));
            const want = d < 150 && hy > 400 ? 0.1 : 0.94;
            f.a += (want - f.a) * Math.min(1, dt * 9);
            o.alpha = f.a; o.rotation = Math.sin(t * 0.8 + i * 2) * 0.02 * (still ? 0 : W.wind);
        }
    }

    // A tight dark core where something touches or nears the ground, on top
    // of the wide soft shadows in visuals.js
    let shadeN = 0;
    function shade(x, y, w, max) {
        if (shadeN >= shades.length) return;
        const top = below(x, y - 6), h = top - y;
        if (h > max || (top === 578)) return;
        const o = shades[shadeN++].o, k = 1 - Math.max(0, h) / max;
        o.x = x; o.y = top - 0.5; o.scaleX = w / 40 * (0.6 + k * 0.4); o.scaleY = 0.55 + k * 0.2; o.alpha = 0.2 + k * 0.45; o.visible = true;
    }
    function updateShades(cam) {
        const l = cam.scrollX - 20, r = cam.scrollX + VIEW_W + 20, was = shadeN;
        shadeN = 0;
        if (player && player.body) shade(player.x, player.body.bottom, 34, 60);
        if (enemies && enemies.children) {
            const list = enemies.children.entries;
            for (let i = 0; i < list.length; i++) { const e = list[i]; if (e.active && e.x > l && e.x < r && e.body) shade(e.x, e.body.bottom, e.body.width * 1.1, 60); }
        }
        items(coinRects, l, r, 16, 46); items(powerUpRects, l, r, 20, 60); items(springRects, l, r, 34, 14); items(breakableBlockRects, l, r, 44, 8);
        for (let i = shadeN; i < was; i++) shades[i].o.visible = false;
    }
    function items(list, l, r, w, max) {
        for (let i = 0; i < list.length && shadeN < shades.length; i++) {
            const o = list[i].rect;
            if (o && o.scene && o.visible && o.x > l && o.x < r) shade(o.x, o.y + o.displayHeight / 2, w, max);
        }
    }

    // ========================
    // Per frame
    // ========================

    function goLow() {
        low = true;
        owned.forEach(o => o.destroy());
        owned = [];
        shades.forEach(s => s.o.setVisible(false));
        critters.forEach(c => { if (c.p) rest(c); });
        for (let i = live.length - 1; i >= 0; i--) strip(live[i]);
        glows = []; critters = []; shades = [];
        clear();
        surfs.forEach(s => { if (s.img.scene) dress(s); });
    }

    function update() {
        if (!scene || !W || isPaused) return;
        const dt = Math.min(0.04, scene.game.loop.delta / 1000), cam = scene.cameras.main;
        t += dt;
        if (!low && isLow()) goLow();
        camDX = cam.scrollX - lastX; camDY = cam.scrollY - lastY;
        lastX = cam.scrollX; lastY = cam.scrollY;
        // A door or respawn is a cut, not a gust
        if (camDX > 160 || camDX < -160) camDX = 0;
        if (camDY > 160 || camDY < -160) camDY = 0;
        // Slow swells of wind that everything shares
        swell = Math.max(0, 0.5 + 0.35 * Math.sin(t * 0.43) + 0.3 * Math.sin(t * 0.91 + 2)) * (still ? 0.4 : 1);
        moveWindow(cam);

        const has = player && player.body;
        const hx = has ? player.x : -9999, hy = has ? player.y : -9999, hv = has ? player.body.velocity.x : 0;
        if (isDashing && !wasDash) gust(hx, hy + 14, 80, 0.8);
        wasDash = isDashing;
        for (let i = 0; i < 4; i++) {
            const g = gusts[i];
            if (!g.on) continue;
            if (g.was >= g.r) { g.on = false; continue; }
            g.t += dt; g.was = g.front; g.front = Math.min(g.r, g.r * (g.t / 0.26));
        }
        updatePlants(dt, cam, hx, hy, hv);
        if (low) return;
        updateCritters(dt, cam, hx, hy);
        updateFlutters(dt, cam, hx, hy);
        updateAir(dt, cam, hx, hy);
        if (pits.length) updatePits(dt, cam, hx, hy);
        updateFronts(dt, cam, hx, hy);
        updateShades(cam);
    }

    // How hard the shared wind blows right now, for hdlook.js particles
    return {
        attach, setWorld, warm, platform, gust,
        get wind() { return swell; },
        get stats() { return { live: live.length, sprites: used, owned: owned.length, columns: cols.size, gusts: gusts.filter(g => g.on).length }; },
        update
    };
})();
