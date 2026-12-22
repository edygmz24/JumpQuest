// ========================
// HD look — scenery generators
// ========================
// Parameterised painters for skies, parallax layers, ground, platforms and
// framing layers. hdbiomes.js combines them into one recipe per world; all
// of them draw with the Canvas 2D API and cache the result as a texture.

// ========================
// Sky and light
// ========================

// The sky is one full-screen image with the sun or moon, stars and aurora
// baked in: distant enough that they barely move with the camera, and one
// image is much cheaper to draw than a stack of large glows.
function hdSkyTexture(scene, key, sky) {
    return hdTexture(scene, key, VIEW_W, 600, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        sky.stops.forEach(([t, c]) => g.addColorStop(t, c));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        const rnd = hdRandom(4040 + sky.stops.length);

        if (sky.aurora) {
            // Curtains: soft vertical streaks whose top edge ripples
            ctx.globalCompositeOperation = 'lighter';
            sky.aurora.forEach((band, i) => {
                for (let x = 0; x < w; x += 2) {
                    const top = band.y + Math.sin(x * 0.011 + i * 2) * 26 + Math.sin(x * 0.037 + i) * 9;
                    const len = band.len * (0.6 + 0.4 * Math.sin(x * 0.023 + i * 3));
                    const fade = Math.pow(Math.sin(Math.PI * x / w), 0.6);
                    const streak = 0.55 + 0.45 * Math.sin(x * 0.21 + i) * Math.sin(x * 0.053);
                    const a = band.alpha * fade * streak;
                    const cg = ctx.createLinearGradient(0, top, 0, top + len);
                    cg.addColorStop(0, `rgba(${band.rgb},0)`);
                    cg.addColorStop(0.15, `rgba(${band.rgb},${a})`);
                    cg.addColorStop(1, `rgba(${band.rgb},0)`);
                    ctx.fillStyle = cg;
                    ctx.fillRect(x, top, 2, len);
                }
            });
            ctx.globalCompositeOperation = 'source-over';
        }

        if (sky.milky) {
            // A band of dust and faint stars across the night
            ctx.save();
            ctx.translate(w * 0.36, h * 0.2); ctx.rotate(-0.42); ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 60; i++) {
                const x = (rnd() - 0.5) * w * 1.3, y = (rnd() + rnd() - 1) * 60, r = 30 + rnd() * 80;
                ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.45);
                hdSoftDot(ctx, 0, 0, r, sky.milky[i % sky.milky.length], 0.055);
                ctx.restore();
            }
            for (let i = 0; i < 260; i++) {
                ctx.fillStyle = `rgba(225,235,255,${0.15 + rnd() * 0.4})`;
                ctx.fillRect((rnd() - 0.5) * w * 1.3, (rnd() + rnd() - 1) * 62, 0.9, 0.9);
            }
            ctx.restore();
        }

        if (sky.stars) {
            for (let i = 0; i < sky.stars; i++) {
                const x = rnd() * w;
                const y = Math.pow(rnd(), 1.4) * h * 0.72;
                const r = rnd() < 0.08 ? 1.4 : 0.5 + rnd() * 0.7;
                ctx.fillStyle = `rgba(255,${240 + Math.floor(rnd() * 15)},${220 + Math.floor(rnd() * 35)},${0.35 + rnd() * 0.65})`;
                ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
                if (r > 1.2) hdSoftDot(ctx, x, y, 5, 0xffffff, 0.35);
            }
        }

        const orb = sky.sun || sky.moon;
        if (orb) {
            ctx.globalCompositeOperation = 'lighter';
            const halo = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, orb.halo || 300);
            halo.addColorStop(0, `rgba(${orb.glow},${orb.haloAlpha || 0.6})`);
            halo.addColorStop(0.1, `rgba(${orb.glow},${(orb.haloAlpha || 0.6) * 0.55})`);
            halo.addColorStop(0.35, `rgba(${orb.glow},${(orb.haloAlpha || 0.6) * 0.15})`);
            halo.addColorStop(1, `rgba(${orb.glow},0)`);
            ctx.fillStyle = halo;
            ctx.fillRect(0, 0, w, h);
            ctx.globalCompositeOperation = 'source-over';
        }
        if (sky.sun) {
            const s = sky.sun, r = s.r || 36;
            const sun = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
            sun.addColorStop(0, 'rgba(255,255,250,1)');
            sun.addColorStop(0.55, `rgba(${s.core || '255,250,225'},1)`);
            sun.addColorStop(0.72, `rgba(${s.glow},0.55)`);
            sun.addColorStop(1, `rgba(${s.glow},0)`);
            ctx.fillStyle = sun;
            ctx.fillRect(s.x - r, s.y - r, r * 2, r * 2);
        }
        if (sky.moon) {
            const m = sky.moon;
            const disc = ctx.createRadialGradient(m.x - m.r * 0.3, m.y - m.r * 0.3, 1, m.x, m.y, m.r);
            disc.addColorStop(0, '#fffdf2');
            disc.addColorStop(0.8, '#e9e4d0');
            disc.addColorStop(1, '#cfc8b4');
            ctx.fillStyle = disc;
            ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(150,140,120,0.28)';
            [[-0.3, -0.1, 0.22], [0.25, 0.3, 0.16], [0.1, -0.4, 0.1], [-0.1, 0.45, 0.12], [0.45, -0.15, 0.08]].forEach(([dx, dy, rr]) => {
                ctx.beginPath(); ctx.arc(m.x + dx * m.r, m.y + dy * m.r, rr * m.r, 0, Math.PI * 2); ctx.fill();
            });
        }
        if (sky.darkTop) {
            // Cave and interior ceilings: fade the top of the frame to black
            const top = ctx.createLinearGradient(0, 0, 0, h * 0.4);
            top.addColorStop(0, 'rgba(0,0,0,0.6)');
            top.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = top;
            ctx.fillRect(0, 0, w, h * 0.4);
        }
    });
}

function hdGlowTexture(scene) {
    return hdTexture(scene, 'hd_glow', 128, 128, (ctx) => {
        const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.25, 'rgba(255,255,255,0.45)');
        g.addColorStop(0.6, 'rgba(255,255,255,0.1)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
    });
}

// One soft beam, reused at several angles for god rays and the goal beacon
function hdRayTexture(scene) {
    return hdTexture(scene, 'hd_ray', 64, 512, (ctx) => {
        const across = ctx.createLinearGradient(0, 0, 64, 0);
        across.addColorStop(0, 'rgba(255,255,255,0)');
        across.addColorStop(0.5, 'rgba(255,255,255,1)');
        across.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = across;
        ctx.fillRect(0, 0, 64, 512);
        ctx.globalCompositeOperation = 'destination-in';
        const along = ctx.createLinearGradient(0, 0, 0, 512);
        along.addColorStop(0, 'rgba(0,0,0,0.9)');
        along.addColorStop(0.5, 'rgba(0,0,0,0.35)');
        along.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = along;
        ctx.fillRect(0, 0, 64, 512);
    }, 2);
}

// Soft darkness with a clear centre, centred on the player in dark worlds
function hdDarknessTexture(scene) {
    return hdTexture(scene, 'hd_darkness', 256, 256, (ctx) => {
        const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(0.16, 'rgba(0,0,0,0)');
        g.addColorStop(0.42, 'rgba(0,0,0,0.55)');
        g.addColorStop(0.7, 'rgba(0,0,0,0.9)');
        g.addColorStop(1, 'rgba(0,0,0,1)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 256);
    });
}

// Cumulus: puffs scattered under a dome-shaped envelope, kept nearly flat
// white individually, then shaded as one mass (lit top, cool underside) so
// the cloud reads as a single volume rather than outlined circles.
const HD_CLOUD_PALETTES = {
    day: { puff: ['#ffffff', '#f6f6f4', '#e9ecf1'], top: '255,240,210', under: '120,138,172', underA: 0.5 },
    warm: { puff: ['#fffaf2', '#fbeee0', '#f0dccb'], top: '255,226,180', under: '170,120,120', underA: 0.45 },
    sunset: { puff: ['#ffd6a8', '#f7a88a', '#c9707e'], top: '255,214,140', under: '90,40,80', underA: 0.6 },
    night: { puff: ['#5a5680', '#48446c', '#34304f'], top: '190,200,255', under: '10,6,26', underA: 0.6 }
};

function hdCloudTexture(scene, variant, palName) {
    const pal = HD_CLOUD_PALETTES[palName || 'day'];
    const key = 'hd_cloud_' + (palName || 'day') + '_' + variant;
    return hdTexture(scene, key, 300, 130, (ctx, w, h) => {
        const rnd = hdRandom(900 + variant * 31);
        const base = 104;
        const puffs = [];
        for (let i = 0; i < 34; i++) {
            const t = rnd();
            const x = 36 + t * 228;
            const dome = Math.sin(t * Math.PI);
            const r = 10 + dome * (14 + rnd() * 16);
            const y = base - r * 0.55 - dome * rnd() * 34;
            puffs.push({ x: x, y: y, r: r });
        }
        puffs.sort((a, b) => b.y - a.y);
        puffs.forEach(p => {
            const g = ctx.createRadialGradient(p.x + p.r * 0.3, p.y - p.r * 0.35, 0, p.x, p.y, p.r);
            g.addColorStop(0, pal.puff[0]);
            g.addColorStop(0.8, pal.puff[1]);
            g.addColorStop(1, pal.puff[2]);
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.fillStyle = pal.puff[2];
        ctx.beginPath();
        ctx.ellipse(150, base - 4, 118, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-atop';
        const mass = ctx.createLinearGradient(0, 20, 0, base + 6);
        mass.addColorStop(0, `rgba(${pal.top},0.35)`);
        mass.addColorStop(0.45, `rgba(${pal.top},0)`);
        mass.addColorStop(0.8, `rgba(${pal.under},${pal.underA * 0.55})`);
        mass.addColorStop(1, `rgba(${pal.under},${pal.underA})`);
        ctx.fillStyle = mass;
        ctx.fillRect(0, 0, w, h);
        const side = ctx.createLinearGradient(0, 0, w, 0);
        side.addColorStop(0, `rgba(${pal.under},0.18)`);
        side.addColorStop(0.6, `rgba(${pal.under},0)`);
        ctx.fillStyle = side;
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'source-over';
    }, 2);
}

// ========================
// Ranges: mountains and mesas
// ========================

// Flat-topped buttes with steep cliffs, tileable over W
function hdMesaProfile(seed, W, base, amp) {
    const rnd = hdRandom(seed);
    const segs = [];
    let total = 0;
    while (total < W) {
        const width = 70 + rnd() * 190;
        segs.push({ w: width, level: base - amp * (0.15 + rnd() * 0.85) * (rnd() < 0.3 ? 0.35 : 1) });
        total += width;
    }
    const scale = W / total;
    segs.forEach(s => { s.w *= scale; });
    const bump = hdRidge(seed + 3, W, false);
    const heights = new Float32Array(W);
    let x0 = 0;
    segs.forEach((s, i) => {
        const prev = segs[(i - 1 + segs.length) % segs.length].level;
        const ramp = 8 + (i * 7) % 14;
        for (let x = Math.floor(x0); x < Math.min(W, Math.floor(x0 + s.w)); x++) {
            const t = Math.min(1, (x - x0) / ramp);
            const e = t * t * (3 - 2 * t);
            heights[x] = prev + (s.level - prev) * e + bump(x) * 3;
        }
        x0 += s.w;
    });
    // Rounding can leave the last column empty, which shows as a spike
    for (let x = W - 1; x > 0 && !heights[x]; x--) heights[x] = segs[segs.length - 1].level;
    return heights;
}

// Range shaded per pixel. Each ridge point is lit by its slope and that light
// fans diagonally downhill, so faces spread from the peaks as on real rock.
// Options: lightDir (-1 = lit from the left), profile 'mesa', strata banding,
// rim light along the crest (backlit sunsets), snow, haze toward the base.
function hdMountainTexture(scene, key, opts) {
    const W = 1024;
    const H = opts.height;
    return hdTexture(scene, key, W, H, (ctx) => {
        let heights;
        if (opts.profile === 'mesa') {
            heights = hdMesaProfile(opts.seed, W, opts.base, opts.amp);
        } else {
            const ridge = hdRidge(opts.seed, W, true);
            const soft = hdRidge(opts.seed + 7, W, false);
            heights = new Float32Array(W);
            for (let x = 0; x < W; x++) {
                const v = ridge(x) * 0.65 + soft(x) * 0.35;
                heights[x] = opts.base - (v * 0.5 + 0.5) * opts.amp;
            }
        }
        const dir = opts.lightDir || 1;
        const faceLight = new Float32Array(W);
        const steepness = new Float32Array(W);
        for (let x = 0; x < W; x++) {
            const slope = (heights[(x + 3) % W] - heights[(x - 3 + W) % W]) / 6;
            faceLight[x] = Math.max(0, Math.min(1, 0.45 + slope * 1.6 * dir));
            steepness[x] = Math.min(1, Math.abs(slope) * 0.9);
        }
        const rgb = c => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
        const lit = rgb(opts.lit), shade = rgb(opts.shade), haze = rgb(opts.haze);
        const rim = opts.rim ? rgb(opts.rim) : null;
        const snowLit = rgb(0xfbfcff), snowShade = rgb(0xbfcadf);
        const hazeTop = opts.base - opts.amp;
        const TAU_W = Math.PI * 2 / W;
        const spreadK = opts.spread !== undefined ? opts.spread : 0.75;
        const wrap = x => ((Math.round(x) % W) + W) % W;
        const img = ctx.createImageData(W, H);
        const d = img.data;
        for (let x = 0; x < W; x++) {
            const top = heights[x];
            for (let y = Math.max(0, Math.floor(top)); y < H; y++) {
                const below = y - top;
                const cover = Math.max(0, Math.min(1, below + 1));
                const spread = below * spreadK;
                const fanned = (faceLight[wrap(x - spread)] + faceLight[wrap(x + spread)]) * 0.5;
                const settle = Math.min(1, below / 110);
                const grain = Math.sin(x * 0.9 + y * 0.35) * Math.sin(y * 1.3 - x * 0.27) * 0.05;
                let light = fanned + (0.45 - fanned) * settle + grain;
                if (opts.strata) light += Math.sin(y * 0.42 + Math.sin(x * 0.013) * 3) * opts.strata;
                if (opts.profile === 'mesa') {
                    // Weathered columns down the cliffs under a hard cap
                    const col = Math.sin(x * TAU_W * 41 + Math.sin(x * TAU_W * 9 + y * 0.03) * 3) * Math.sin(x * TAU_W * 23 + 1);
                    light += col * 0.07 * Math.max(0, 1 - below / 150) - (below > 9 && below < 13 ? 0.16 : 0) + (below < 9 ? 0.12 : 0);
                }
                let r = shade[0] + (lit[0] - shade[0]) * light;
                let g = shade[1] + (lit[1] - shade[1]) * light;
                let b = shade[2] + (lit[2] - shade[2]) * light;
                if (opts.snowLine) {
                    const patch = Math.sin(x * 0.061 + y * 0.09) * Math.sin(x * 0.023 - y * 0.071);
                    const amt = Math.max(0, Math.min(1, (opts.snowLine - y) / 14 + patch * 0.9)) *
                        (1 - steepness[x] * 0.6);
                    if (amt > 0) {
                        r += (snowShade[0] + (snowLit[0] - snowShade[0]) * light - r) * amt;
                        g += (snowShade[1] + (snowLit[1] - snowShade[1]) * light - g) * amt;
                        b += (snowShade[2] + (snowLit[2] - snowShade[2]) * light - b) * amt;
                    }
                }
                if (rim && below < 3) {
                    const k = (1 - below / 3) * 0.8;
                    r += (rim[0] - r) * k; g += (rim[1] - g) * k; b += (rim[2] - b) * k;
                }
                const hz = Math.max(0, Math.min(1, (y - hazeTop) / (H - hazeTop))) * opts.hazeAlpha;
                const i = (y * W + x) * 4;
                d[i] = r + (haze[0] - r) * hz;
                d[i + 1] = g + (haze[1] - g) * hz;
                d[i + 2] = b + (haze[2] - b) * hz;
                d[i + 3] = cover * 255;
            }
        }
        ctx.putImageData(img, 0, 0);
    }, 1);   // written pixel by pixel, so painted at its own size
}

// ========================
// Vegetation and small props
// ========================

// Canopy blob with a lit crown and a shaded underside
function hdCanopy(ctx, x, y, r, lit, shade, rnd) {
    const g = ctx.createRadialGradient(x + r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, hdHex(lit));
    g.addColorStop(1, hdHex(shade));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    const clumps = Math.floor(r / 3);
    for (let i = 0; i < clumps; i++) {
        const a = rnd() * Math.PI * 2;
        const d = r * (0.6 + rnd() * 0.35);
        const cr = r * (0.18 + rnd() * 0.14);
        const up = Math.sin(a) < 0 && Math.cos(a) > -0.3;
        ctx.fillStyle = hdHex(up ? hdMix(lit, 0xffffff, 0.08) : hdMix(shade, lit, 0.3));
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, cr, 0, Math.PI * 2);
        ctx.fill();
    }
    // Leaves: a ragged rim, dark dabs below and bright ones towards the light
    const leaf = Math.max(0.9, Math.min(3, r * 0.09));
    for (let i = 0; i < Math.min(90, r * 3); i++) {
        const a = rnd() * Math.PI * 2, d = r * (i % 3 ? Math.sqrt(rnd()) : 0.96 + rnd() * 0.12);
        const lx = Math.cos(a) * d, ly = Math.sin(a) * d, k = (lx * 0.5 - ly * 0.75) / r * 0.5 + 0.5 + (rnd() - 0.5) * 0.35;
        ctx.fillStyle = hdHex(k > 0.72 ? hdMix(lit, 0xffffff, 0.16) : hdMix(shade, lit, Math.max(0, k)));
        ctx.beginPath(); ctx.ellipse(x + lx, y + ly, leaf * (1 + rnd() * 0.6), leaf * 0.6, rnd() * Math.PI, 0, Math.PI * 2); ctx.fill();
    }
}

// A low bush: a row of overlapping clumps, wider than tall
function hdBush(ctx, x, y, r, lit, shade, rnd) {
    const n = 3 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0.5 : i / (n - 1);
        const cr = r * (0.55 + Math.sin(t * Math.PI) * 0.45);
        hdCanopy(ctx, x + (t - 0.5) * r * 2.4, y - Math.sin(t * Math.PI) * r * 0.35, cr, lit, shade, rnd);
    }
}

function hdTrunk(ctx, x, groundY, size, trunkH, trunk) {
    const tg = ctx.createLinearGradient(x - size * 0.08, 0, x + size * 0.08, 0);
    tg.addColorStop(0, hdHex(hdMix(trunk, 0x000000, 0.35)));
    tg.addColorStop(1, hdHex(trunk));
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(x - size * 0.09, groundY);
    ctx.quadraticCurveTo(x - size * 0.04, groundY - trunkH * 0.5, x - size * 0.05, groundY - trunkH);
    ctx.lineTo(x + size * 0.05, groundY - trunkH);
    ctx.quadraticCurveTo(x + size * 0.05, groundY - trunkH * 0.5, x + size * 0.1, groundY);
    ctx.closePath();
    ctx.fill();
}

// Five kinds, each a little different in tone, so a wood never repeats itself
function hdTree(ctx, x, groundY, size, lit, shade, trunk, rnd) {
    const kind = Math.floor(rnd() * 5), tone = rnd();
    size = Math.min(size, (groundY - 5) / 2);     // no crown cut off by the texture's top
    const warm = tone < 0.3 ? 0xd8c050 : 0x2a7a5a, mix = tone < 0.3 ? 0.22 : tone * 0.28;
    lit = hdMix(lit, warm, mix); shade = hdMix(shade, warm, mix * 0.5);
    if (kind === 1) {           // poplar: tall and slim
        hdTrunk(ctx, x, groundY, size * 0.7, size * 0.6, trunk);
        const h = size * 1.75, y0 = groundY - size * 0.25, g = ctx.createLinearGradient(x - size * 0.3, 0, x + size * 0.32, 0);
        g.addColorStop(0, hdHex(shade)); g.addColorStop(1, hdHex(hdMix(shade, lit, 0.8)));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(x, y0 - h); ctx.bezierCurveTo(x + size * 0.36, y0 - h * 0.6, x + size * 0.36, y0, x, y0); ctx.bezierCurveTo(x - size * 0.36, y0, x - size * 0.36, y0 - h * 0.6, x, y0 - h); ctx.fill();
        for (let i = 0; i < 190; i++) {     // upswept leaves all the way up
            const v = rnd(), hw = size * 0.29 * Math.pow(Math.sin(Math.pow(1 - v, 0.65) * Math.PI), 0.7), u = rnd() * 2.1 - 1.05;
            ctx.fillStyle = hdHex(hdMix(shade, u > 0.35 && rnd() < 0.4 ? hdMix(lit, 0xffffff, 0.12) : lit, Math.max(0, Math.min(1, u * 0.45 + 0.5 + (rnd() - 0.5) * 0.4))));
            ctx.beginPath(); ctx.ellipse(x + u * hw, y0 - v * h, size * 0.022, size * 0.06, u * 0.5, 0, Math.PI * 2); ctx.fill();
        }
        return;
    }
    if (kind === 2) {           // pine: ragged tiers
        hdTrunk(ctx, x, groundY, size * 0.7, size * 0.5, trunk);
        for (let i = 0; i < 5; i++) {
            const y = groundY - size * (0.3 + i * 0.3), hw = size * (0.5 - i * 0.085), top = y - size * 0.5;
            const g = ctx.createLinearGradient(x - hw, 0, x + hw, 0);
            g.addColorStop(0, hdHex(hdMix(shade, 0x0c3030, 0.4))); g.addColorStop(1, hdHex(hdMix(lit, 0x2a6a4a, 0.45)));
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.moveTo(x, top);
            ctx.quadraticCurveTo(x + hw * 0.3, y - size * 0.12, x + hw, y);
            for (let k = 1; k <= 6; k++) ctx.lineTo(x + hw - k * hw / 3, y + (k % 2 ? size * 0.05 : -size * 0.01));
            ctx.quadraticCurveTo(x - hw * 0.3, y - size * 0.12, x, top);
            ctx.fill();
        }
        return;
    }
    if (kind === 3) {           // oak: low, wide crown on forked limbs
        const h = size * 0.62;
        hdTrunk(ctx, x, groundY, size * 1.5, h, trunk);
        ctx.strokeStyle = hdHex(hdMix(trunk, 0x000000, 0.2)); ctx.lineWidth = size * 0.07; ctx.lineCap = 'round';
        [-1, 1].forEach(d => { ctx.beginPath(); ctx.moveTo(x, groundY - h * 0.7); ctx.quadraticCurveTo(x + d * size * 0.15, groundY - h, x + d * size * 0.42, groundY - h * 1.2); ctx.stroke(); });
        [[-0.55, 0.1, 0.32], [0.56, 0.08, 0.3], [-0.24, -0.1, 0.42], [0.28, -0.12, 0.4], [0, -0.26, 0.4]].forEach(c => hdCanopy(ctx, x + c[0] * size, groundY - h - size * 0.2 + c[1] * size, c[2] * size, lit, shade, rnd));
        return;
    }
    if (kind === 4) {           // birch: pale trunk, airy crown
        const h = size * 1.15, top = groundY - h;
        ctx.strokeStyle = hdHex(hdMix(0xe8e4d8, shade, 0.25)); ctx.lineWidth = Math.max(1.5, size * 0.07); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x, groundY); ctx.quadraticCurveTo(x + size * 0.1, groundY - h * 0.5, x, top); ctx.stroke();
        ctx.fillStyle = 'rgba(50,44,40,0.6)';
        for (let k = 1; k < 6; k++) ctx.fillRect(x + size * 0.02, groundY - k * h / 7, size * 0.06, 1);
        [[-0.22, 0.12, 0.25], [0.26, 0.05, 0.24], [-0.12, -0.22, 0.27], [0.16, -0.3, 0.23], [0, -0.5, 0.19]].forEach(c => hdCanopy(ctx, x + c[0] * size, top + c[1] * size, c[2] * size, hdMix(lit, 0xe8e070, 0.2), shade, rnd));
        return;
    }
    const trunkH = size * (0.75 + rnd() * 0.35), cy = groundY - trunkH - size * 0.25, lean = (rnd() - 0.5) * size * 0.2;
    hdTrunk(ctx, x, groundY, size, trunkH, trunk);
    hdCanopy(ctx, x - size * 0.28 + lean, cy + size * 0.12, size * (0.32 + rnd() * 0.1), lit, shade, rnd);
    hdCanopy(ctx, x + size * 0.3 + lean, cy + size * 0.1, size * (0.3 + rnd() * 0.1), lit, shade, rnd);
    hdCanopy(ctx, x + lean, cy - size * 0.12, size * (0.42 + rnd() * 0.08), lit, shade, rnd);
}

// Bare, gnarled tree for dusk and night worlds
function hdDeadTree(ctx, x, groundY, size, color, rnd) {
    ctx.strokeStyle = hdHex(color);
    ctx.lineCap = 'round';
    const branch = (bx, by, angle, len, width, depth) => {
        const ex = bx + Math.cos(angle) * len;
        const ey = by + Math.sin(angle) * len;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo((bx + ex) / 2 + (rnd() - 0.5) * len * 0.3, (by + ey) / 2, ex, ey);
        ctx.stroke();
        if (depth > 0) {
            const n = 2 + Math.floor(rnd() * 2);
            for (let i = 0; i < n; i++) {
                branch(ex, ey, angle + (rnd() - 0.5) * 1.3, len * (0.55 + rnd() * 0.2), width * 0.62, depth - 1);
            }
        }
    };
    branch(x, groundY, -Math.PI / 2 + (rnd() - 0.5) * 0.2, size * 0.45, size * 0.09, 3);
}

function hdCactus(ctx, x, groundY, size, lit, shade) {
    const arm = (ax, ay, dir, len) => {
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax + dir * len * 0.5, ay);
        ctx.lineTo(ax + dir * len * 0.5, ay - len);
        ctx.stroke();
    };
    const g = ctx.createLinearGradient(x - size * 0.1, 0, x + size * 0.1, 0);
    g.addColorStop(0, hdHex(shade));
    g.addColorStop(1, hdHex(lit));
    ctx.strokeStyle = g;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.16;
    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.lineTo(x, groundY - size);
    ctx.stroke();
    ctx.lineWidth = size * 0.11;
    arm(x, groundY - size * 0.45, -1, size * 0.4);
    arm(x, groundY - size * 0.62, 1, size * 0.34);
}

function hdRock(ctx, x, groundY, size, lit, shade) {
    const g = ctx.createLinearGradient(x - size, groundY - size, x + size, groundY);
    g.addColorStop(0, hdHex(shade));
    g.addColorStop(0.6, hdHex(lit));
    g.addColorStop(1, hdHex(hdMix(lit, 0xffffff, 0.15)));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - size, groundY);
    ctx.quadraticCurveTo(x - size * 0.9, groundY - size * 0.7, x - size * 0.2, groundY - size * 0.85);
    ctx.quadraticCurveTo(x + size * 0.7, groundY - size * 0.8, x + size, groundY);
    ctx.closePath();
    ctx.fill();
}

// Fern / palm frond: a curved spine with leaflets
function hdFrond(ctx, x, y, len, angle, color, rnd) {
    const ex = x + Math.cos(angle) * len;
    const ey = y + Math.sin(angle) * len;
    const cx = x + Math.cos(angle) * len * 0.5;
    const cy = y + Math.sin(angle) * len * 0.5 - len * 0.25;
    ctx.strokeStyle = hdHex(color);
    ctx.fillStyle = hdHex(color);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(cx, cy, ex, ey); ctx.stroke();
    const n = Math.floor(len / 4);
    for (let i = 1; i < n; i++) {
        const t = i / n;
        const px = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * cx + t * t * ex;
        const py = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * cy + t * t * ey;
        const leaf = len * 0.28 * Math.sin(t * Math.PI) + 2;
        [-1, 1].forEach(side => {
            const a = angle + side * (1.1 + rnd() * 0.3) + 0.4;
            ctx.beginPath();
            ctx.ellipse(px + Math.cos(a) * leaf * 0.5, py + Math.sin(a) * leaf * 0.5, leaf * 0.5, 1.6, a, 0, Math.PI * 2);
            ctx.fill();
        });
    }
}

// Rolling hills shaded by slope, then dressed with a decoration list
function hdHillsTexture(scene, key, opts) {
    const W = 1024, H = opts.h;
    return hdTexture(scene, key, W, H, (ctx) => {
        const rnd = hdRandom(opts.seed * 7 + 11);
        const f = hdRidge(opts.seed, W, false);
        const heights = new Float32Array(W);
        for (let x = 0; x < W; x++) heights[x] = opts.base - (f(x) * 0.5 + 0.5) * opts.amp;
        const dir = opts.lightDir || 1;
        for (let x = 0; x < W; x++) {
            const y = heights[x];
            // Over a wide span, so small bumps do not turn into upright stripes
            const slope = (heights[(x + 34) % W] - heights[(x - 34 + W) % W]) / 68;
            const light = Math.max(0, Math.min(1, 0.55 + slope * 1.7 * dir));
            const g = ctx.createLinearGradient(0, y, 0, H);
            g.addColorStop(0, hdHex(hdMix(opts.shade, opts.lit, light)));
            g.addColorStop(1, hdHex(opts.deep));
            ctx.fillStyle = g;
            // 2px so columns overlap when drawn at reduced scale
            ctx.fillRect(x, y, 2, H - y);
        }
        const at = x => heights[((Math.floor(x) % W) + W) % W];
        // Rolling folds lower down the slope
        ctx.globalCompositeOperation = 'source-atop';
        for (let i = 0; i < 26; i++) {
            const x = rnd() * W, y = at(x) + 14 + rnd() * (H - at(x)), r = 50 + rnd() * 90, c = i % 2 ? opts.lit : opts.deep;
            hdWrap(W, off => {
                ctx.save(); ctx.translate(x + off, y); ctx.scale(1, 0.22);
                hdSoftDot(ctx, 0, 0, r, c, i % 2 ? 0.45 : 0.5);
                ctx.restore();
            });
        }
        ctx.globalCompositeOperation = 'source-over';
        (opts.deco || []).forEach(d => {
            const step = d.spacing;
            for (let x = d.offset || 10; x < W; x += step[0] + rnd() * (step[1] - step[0])) {
                const gy = at(x) + (d.sink || 4);
                const size = d.size[0] + rnd() * (d.size[1] - d.size[0]);
                // One seed per item, so the copies drawn across the tile
                // edge match and the seam disappears
                const seed = Math.floor(rnd() * 1e6);
                hdWrap(W, off => {
                    const r = hdRandom(seed);
                    const px = x + off;
                    if (d.type === 'trees') hdTree(ctx, px, gy, size, d.lit, d.shade, d.trunk, r);
                    else if (d.type === 'canopy') hdCanopy(ctx, px, gy - size * 0.2, size, d.lit, d.shade, r);
                    else if (d.type === 'bushes') hdBush(ctx, px, gy + size * 0.5, size, d.lit, d.shade, r);
                    else if (d.type === 'deadtrees') hdDeadTree(ctx, px, gy, size, d.color, r);
                    else if (d.type === 'cacti') hdCactus(ctx, px, gy, size, d.lit, d.shade);
                    else if (d.type === 'rocks') hdRock(ctx, px, gy, size, d.lit, d.shade);
                    else if (d.type === 'ferns') {
                        for (let k = 0; k < 5; k++) hdFrond(ctx, px, gy, size, -Math.PI / 2 + (k - 2) * 0.5, d.color, r);
                    } else if (d.type === 'specks') {
                        const y = at(x) + 8 + r() * (H - at(x) - 8);
                        ctx.fillStyle = hdRgba(d.colors[Math.floor(r() * d.colors.length)], 0.8);
                        ctx.fillRect(px, y, 1.6, 1.6);
                    }
                });
            }
        });
        if (opts.haze) {
            ctx.globalCompositeOperation = 'source-atop';
            const hz = ctx.createLinearGradient(0, opts.base - opts.amp - 40, 0, H);
            hz.addColorStop(0, hdRgba(opts.haze, opts.hazeAlpha[0]));
            hz.addColorStop(1, hdRgba(opts.haze, opts.hazeAlpha[1]));
            ctx.fillStyle = hz;
            ctx.fillRect(0, 0, W, H);
            ctx.globalCompositeOperation = 'source-over';
        }
    }, opts.blur);
}

// Bushes and tall grass (or dry scrub) peeking above the ground line
function hdBushLineTexture(scene, key, opts) {
    return hdTexture(scene, key, 1024, 110, (ctx, W, H) => {
        const rnd = hdRandom(6203 + opts.seed);
        if (opts.bushes) {
            for (let x = 0; x < W; x += 40 + rnd() * 70) {
                const r = 9 + rnd() * 10;
                const seed = Math.floor(rnd() * 1e6);
                hdWrap(W, off => hdBush(ctx, x + off, H - r * 0.5, r, opts.lit, opts.shade, hdRandom(seed)));
            }
        }
        for (let i = 0; i < (opts.blades || 380); i++) {
            const x = rnd() * W;
            const bh = 10 + rnd() * (opts.bladeH || 26);
            const lean = (rnd() - 0.4) * 8;
            const c = hdMix(opts.shade, opts.lit, rnd());
            hdWrap(W, off => {
                ctx.strokeStyle = hdHex(c);
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.moveTo(x + off, H);
                ctx.quadraticCurveTo(x + off + lean * 0.3, H - bh * 0.6, x + off + lean, H - bh);
                ctx.stroke();
            });
        }
    });
}

function hdMistTexture(scene, key, rgb) {
    return hdTexture(scene, key, 1024, 120, (ctx, W) => {
        const rnd = hdRandom(7717);
        for (let i = 0; i < 70; i++) {
            const x = rnd() * W;
            const y = 50 + (rnd() - 0.5) * 50;
            const rx = 60 + rnd() * 120;
            const ry = 12 + rnd() * 16;
            hdWrap(W, off => {
                const g = ctx.createRadialGradient(x + off, y, 0, x + off, y, rx);
                g.addColorStop(0, `rgba(${rgb},0.35)`);
                g.addColorStop(1, `rgba(${rgb},0)`);
                ctx.fillStyle = g;
                ctx.save();
                ctx.translate(x + off, y);
                ctx.scale(1, ry / rx);
                ctx.translate(-(x + off), -y);
                ctx.fillRect(x + off - rx, y - rx, rx * 2, rx * 2);
                ctx.restore();
            });
        }
    }, 2);
}

// ========================
// Built and underground worlds
// ========================

// Castle skyline: keeps, round towers with conical roofs, crenellated walls
// and lit windows, tileable
function hdCastleTexture(scene, key, opts) {
    const W = 1024, H = opts.h;
    return hdTexture(scene, key, W, H, (ctx) => {
        const rnd = hdRandom(opts.seed);
        const body = hdHex(opts.color);
        const rimC = opts.rim ? hdHex(opts.rim) : null;
        const drawWindow = (wx, wy, ww, wh, lit) => {
            if (!lit) {
                ctx.fillStyle = hdHex(hdMix(opts.color, 0x000000, 0.35));
                ctx.fillRect(wx, wy, ww, wh);
                return;
            }
            hdSoftDot(ctx, wx + ww / 2, wy + wh / 2, ww * 2.4, opts.windowColor, 0.35);
            ctx.fillStyle = hdHex(opts.windowColor);
            ctx.beginPath();
            ctx.moveTo(wx, wy + wh);
            ctx.lineTo(wx, wy + ww / 2);
            ctx.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0);
            ctx.lineTo(wx + ww, wy + wh);
            ctx.fill();
        };
        const crenels = (x0, x1, y) => {
            ctx.fillStyle = body;
            for (let x = x0; x < x1; x += 10) ctx.fillRect(x, y - 6, 6, 6);
        };
        // Curtain wall along the bottom
        const wallTop = H - opts.wallH;
        hdWrap(W, off => {
            ctx.fillStyle = body;
            ctx.fillRect(off, wallTop, W, opts.wallH);
            crenels(off, off + W, wallTop);
        });
        // Towers and keeps
        for (let x = 20; x < W; x += opts.spacing[0] + rnd() * (opts.spacing[1] - opts.spacing[0])) {
            const tw = 26 + rnd() * 34;
            const th = opts.towerH[0] + rnd() * (opts.towerH[1] - opts.towerH[0]);
            const roof = rnd() < 0.6;
            const wins = [];
            for (let wy = H - th + 24; wy < H - 30; wy += 26 + rnd() * 10) {
                wins.push([x + tw / 2 - 3 + (rnd() - 0.5) * tw * 0.4, wy, rnd() < opts.lit]);
            }
            const flagSide = rnd() < 0.5 ? -1 : 1;
            hdWrap(W, off => {
                const tx = x + off;
                ctx.fillStyle = body;
                ctx.fillRect(tx, H - th, tw, th);
                if (roof) {
                    ctx.beginPath();
                    ctx.moveTo(tx - 4, H - th);
                    ctx.lineTo(tx + tw / 2, H - th - tw * 1.1);
                    ctx.lineTo(tx + tw + 4, H - th);
                    ctx.fill();
                    ctx.strokeStyle = body; ctx.lineWidth = 1.2;
                    ctx.beginPath();
                    ctx.moveTo(tx + tw / 2, H - th - tw * 1.1);
                    ctx.lineTo(tx + tw / 2, H - th - tw * 1.1 - 14);
                    ctx.stroke();
                    ctx.fillStyle = hdHex(opts.flag || opts.color);
                    ctx.beginPath();
                    ctx.moveTo(tx + tw / 2, H - th - tw * 1.1 - 14);
                    ctx.lineTo(tx + tw / 2 + flagSide * 9, H - th - tw * 1.1 - 11);
                    ctx.lineTo(tx + tw / 2, H - th - tw * 1.1 - 8);
                    ctx.fill();
                } else {
                    crenels(tx - 2, tx + tw + 2, H - th);
                    ctx.fillStyle = body;
                    ctx.fillRect(tx - 3, H - th, tw + 6, 4);
                }
                if (rimC) {
                    ctx.fillStyle = rimC;
                    ctx.fillRect(tx + tw - 2, H - th, 2, Math.max(0, th - opts.wallH));
                }
                wins.forEach(([wx, wy, lit]) => drawWindow(wx - x + tx, wy, 6, 10, lit));
            });
        }
    }, opts.blur);
}

// Cheap 2D noise for rock surfaces (it
// uses whole-number frequencies across W so it tiles horizontally)
function hdRockNoise(x, y, W) {
    const f = Math.PI * 2 / W;
    return Math.sin(x * f * 7 + Math.sin(y * 0.021) * 2) * 0.5 +
        Math.sin(y * 0.067 - x * f * 3) * 0.3 +
        Math.sin(x * f * 27 + y * 0.17) * Math.sin(x * f * 15 - y * 0.11) * 0.2;
}

// Per-pixel painting at 1/scale resolution, scaled up into ctx (the scale-up
// doubles as a soft blur). fn(x, y) returns [r, g, b, a] in full-size units.
function hdPaintPixels(ctx, W, H, scale, fn) {
    const w = Math.ceil(W / scale), h = Math.ceil(H / scale);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const pctx = canvas.getContext('2d');
    const img = pctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const c = fn(x * scale, y * scale);
            const i = (y * w + x) * 4;
            d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = c[3];
        }
    }
    pctx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(canvas, 0, 0, W, H);
}

// Cave wall: full-height textured rock with glowing crystal veins
function hdCaveWallTexture(scene, key, opts) {
    const W = 1024, H = opts.h;
    return hdTexture(scene, key, W, H, (ctx) => {
        const rgb = c => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
        const a = rgb(opts.dark), b = rgb(opts.light);
        const f = Math.PI * 2 / W;
        hdPaintPixels(ctx, W, H, 2, (x, y) => {
            const n = hdRockNoise(x, y, W) * 0.5 + 0.5;
            const seam = Math.abs(Math.sin(x * f * 4 + Math.sin(y * 0.017 + x * f * 3) * 2.2 + n * 3));
            const cracks = -0.22 * Math.max(0, 1 - seam / 0.09);
            const t = Math.max(0, Math.min(1, n * 0.8 + cracks));
            return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 255];
        });
        const rnd = hdRandom(opts.seed);
        // Boulders bulging from the wall, lit from above
        for (let i = 0; i < 34; i++) {
            const x = rnd() * W, y = rnd() * H, r = 30 + rnd() * 70;
            hdWrap(W, off => {
                ctx.save(); ctx.translate(x + off, y); ctx.scale(1, 0.62);
                hdSoftDot(ctx, 0, -r * 0.25, r, opts.light, 0.3);
                hdSoftDot(ctx, r * 0.1, r * 0.55, r * 0.9, 0x02040a, 0.5);
                ctx.restore();
            });
        }
        // Crystals grown into the rock, each with its own halo
        for (let i = 0; i < 17; i++) {
            const x = rnd() * W, y = 70 + rnd() * (H - 210), size = 7 + rnd() * 13;
            const c = opts.crystals[i % opts.crystals.length], dir = rnd() < 0.65 ? 1 : -1, seed = Math.floor(rnd() * 1e6);
            hdWrap(W, off => {
                hdSoftDot(ctx, x + off, y, size * 5, c, 0.13);
                ctx.globalAlpha = 0.62;
                hdCrystalCluster(ctx, x + off, y, size, c, dir, hdRandom(seed));
                ctx.globalAlpha = 1;
            });
        }
    });
}

// Jagged spikes hanging from the top (stalactites) or rising from the bottom
function hdSpikeBandTexture(scene, key, opts) {
    const W = 1024, H = opts.h;
    return hdTexture(scene, key, W, H, (ctx) => {
        const rnd = hdRandom(opts.seed);
        const up = opts.dir === 'up';
        const base = up ? H : 0;
        // A solid rock rim first so the spikes grow out of something
        ctx.fillStyle = hdHex(opts.color);
        ctx.beginPath();
        ctx.moveTo(0, base);
        for (let x = 0; x <= W; x += 8) {
            const rim = opts.rim * (0.6 + 0.4 * Math.sin(x / W * Math.PI * 6 + opts.seed) * Math.sin(x / W * Math.PI * 2));
            ctx.lineTo(x, up ? H - rim : rim);
        }
        ctx.lineTo(W, base);
        ctx.closePath();
        ctx.fill();
        for (let x = 0; x < W; x += 12 + rnd() * 40) {
            const len = opts.len[0] + rnd() * (opts.len[1] - opts.len[0]);
            const w = 10 + len * 0.18 + rnd() * 10;
            hdWrap(W, off => {
                const px = x + off;
                const g = ctx.createLinearGradient(px - w / 2, 0, px + w / 2, 0);
                g.addColorStop(0, hdHex(hdMix(opts.color, 0x000000, 0.3)));
                g.addColorStop(0.7, hdHex(hdMix(opts.color, opts.lit, 0.5)));
                g.addColorStop(1, hdHex(opts.color));
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.moveTo(px - w / 2, base);
                ctx.quadraticCurveTo(px - w * 0.2, up ? H - len * 0.6 : len * 0.6, px, up ? H - len : len);
                ctx.quadraticCurveTo(px + w * 0.25, up ? H - len * 0.5 : len * 0.5, px + w / 2, base);
                ctx.fill();
            });
        }
        (opts.crystals || []).forEach(c => {
            for (let i = 0; i < 7; i++) {
                const x = rnd() * W;
                const s = 6 + rnd() * 10;
                const seed = Math.floor(rnd() * 1e6);
                hdWrap(W, off => hdCrystalCluster(ctx, x + off, up ? H - opts.rim * 0.5 : opts.rim * 0.5, s, c, up ? -1 : 1, hdRandom(seed)));
            }
        });
    }, opts.blur);
}

// A few angled prisms with a bright facet and a glow
function hdCrystalCluster(ctx, x, y, size, color, dir, rnd) {
    hdSoftDot(ctx, x, y - dir * size * 0.6, size * 2.4, color, 0.35);
    const n = 3 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 * dir + (i - (n - 1) / 2) * 0.35 + (rnd() - 0.5) * 0.2;
        const len = size * (0.7 + rnd() * 0.8);
        const w = size * 0.28;
        const tx = x + Math.cos(a) * len, ty = y + Math.sin(a) * len;
        const nx = -Math.sin(a) * w, ny = Math.cos(a) * w;
        ctx.fillStyle = hdHex(hdMix(color, 0x000000, 0.25));
        ctx.beginPath();
        ctx.moveTo(x - nx, y - ny); ctx.lineTo(tx, ty); ctx.lineTo(x + nx, y + ny); ctx.fill();
        ctx.fillStyle = hdHex(hdMix(color, 0xffffff, 0.45));
        ctx.beginPath();
        ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.lineTo(x + nx, y + ny); ctx.fill();
    }
}

// Factory back wall: riveted panels, big pipes and dim windows
function hdFactoryWallTexture(scene, key, opts) {
    const W = 1024, H = 600;
    return hdTexture(scene, key, W, H, (ctx) => {
        const rnd = hdRandom(opts.seed);
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, hdHex(hdMix(opts.panel, 0x000000, 0.5)));
        g.addColorStop(1, hdHex(opts.panel));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        for (let x = 0; x < W; x += 128) {
            for (let y = 0; y < H; y += 96) {
                ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
                ctx.strokeRect(x + 1, y + 1, 126, 94);
                ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1;
                ctx.strokeRect(x + 3, y + 3, 122, 90);
                ctx.fillStyle = 'rgba(0,0,0,0.4)';
                [[6, 6], [120, 6], [6, 88], [120, 88]].forEach(([rx, ry]) => {
                    ctx.beginPath(); ctx.arc(x + rx, y + ry, 1.6, 0, Math.PI * 2); ctx.fill();
                });
            }
        }
        // Tall windows with a cold glow
        for (let x = 60; x < W; x += 256) {
            const wg = ctx.createLinearGradient(0, 80, 0, 300);
            wg.addColorStop(0, hdRgba(opts.window, 0.55));
            wg.addColorStop(1, hdRgba(opts.window, 0.12));
            ctx.fillStyle = wg;
            ctx.fillRect(x, 80, 70, 220);
            ctx.fillStyle = hdHex(hdMix(opts.panel, 0x000000, 0.6));
            for (let k = 1; k < 3; k++) ctx.fillRect(x + k * 23, 80, 3, 220);
            for (let k = 1; k < 5; k++) ctx.fillRect(x, 80 + k * 44, 70, 3);
        }
        // Pipes
        const pipe = (y, r) => {
            const pg = ctx.createLinearGradient(0, y - r, 0, y + r);
            pg.addColorStop(0, hdHex(hdMix(opts.pipe, 0x000000, 0.4)));
            pg.addColorStop(0.35, hdHex(hdMix(opts.pipe, 0xffffff, 0.25)));
            pg.addColorStop(1, hdHex(hdMix(opts.pipe, 0x000000, 0.55)));
            ctx.fillStyle = pg;
            ctx.fillRect(0, y - r, W, r * 2);
            for (let x = 40; x < W; x += 160) {
                ctx.fillStyle = hdHex(hdMix(opts.pipe, 0x000000, 0.3));
                ctx.fillRect(x, y - r - 3, 10, r * 2 + 6);
            }
        };
        pipe(360, 14);
        pipe(400, 8);
        for (let x = 180; x < W; x += 256 + rnd() * 100) {
            const pg = ctx.createLinearGradient(x - 9, 0, x + 9, 0);
            pg.addColorStop(0, hdHex(hdMix(opts.pipe, 0x000000, 0.5)));
            pg.addColorStop(0.4, hdHex(hdMix(opts.pipe, 0xffffff, 0.2)));
            pg.addColorStop(1, hdHex(hdMix(opts.pipe, 0x000000, 0.5)));
            ctx.fillStyle = pg;
            ctx.fillRect(x - 9, 0, 18, 360);
        }
    }, 1.4);
}

// Silhouetted machinery: truss girders, tanks, stacks and pistons
function hdMachineryTexture(scene, key, opts) {
    const W = 1024, H = opts.h;
    return hdTexture(scene, key, W, H, (ctx) => {
        const rnd = hdRandom(opts.seed);
        const c = hdHex(opts.color);
        const edge = hdHex(opts.edge);
        ctx.fillStyle = c;
        ctx.strokeStyle = c;
        // Horizontal truss
        const ty = opts.trussY;
        ctx.fillRect(0, ty, W, 5);
        ctx.fillRect(0, ty + 26, W, 5);
        ctx.lineWidth = 3;
        for (let x = 0; x < W; x += 30) {
            ctx.beginPath(); ctx.moveTo(x, ty + 3); ctx.lineTo(x + 15, ty + 28); ctx.lineTo(x + 30, ty + 3); ctx.stroke();
        }
        ctx.fillStyle = edge;
        ctx.fillRect(0, ty, W, 1);
        for (let x = 30; x < W; x += 120 + rnd() * 160) {
            const kind = rnd();
            const w = 40 + rnd() * 70;
            const h = opts.minH + rnd() * (H - opts.minH - 20);
            hdWrap(W, off => {
                const px = x + off;
                ctx.fillStyle = c;
                if (kind < 0.4) {
                    // Tank
                    ctx.beginPath();
                    ctx.moveTo(px, H);
                    ctx.lineTo(px, H - h + w / 2);
                    ctx.arc(px + w / 2, H - h + w / 2, w / 2, Math.PI, 0);
                    ctx.lineTo(px + w, H);
                    ctx.fill();
                    ctx.fillStyle = edge;
                    ctx.fillRect(px + w - 2, H - h + w / 2, 2, h - w / 2);
                    ctx.fillStyle = 'rgba(0,0,0,0.3)';
                    for (let k = H - h + w; k < H; k += 18) ctx.fillRect(px, k, w, 2);
                } else if (kind < 0.7) {
                    // Smokestack
                    const sw = w * 0.4;
                    ctx.fillRect(px, H - h - 40, sw, h + 40);
                    ctx.fillRect(px - 3, H - h - 44, sw + 6, 6);
                    ctx.fillStyle = edge;
                    ctx.fillRect(px + sw - 2, H - h - 40, 2, h + 40);
                } else {
                    // Press with piston
                    ctx.fillRect(px, H - h, w, 18);
                    ctx.fillRect(px + w * 0.4, H - h + 18, w * 0.2, h * 0.5);
                    ctx.fillRect(px, H - h * 0.35, w, h * 0.35);
                    ctx.fillStyle = edge;
                    ctx.fillRect(px, H - h, w, 1);
                    // Hazard stripes on the press head
                    ctx.save();
                    ctx.beginPath(); ctx.rect(px, H - h + 12, w, 6); ctx.clip();
                    for (let s = -10; s < w + 10; s += 8) {
                        ctx.fillStyle = 'rgba(240,190,40,0.55)';
                        ctx.beginPath();
                        ctx.moveTo(px + s, H - h + 18); ctx.lineTo(px + s + 4, H - h + 18);
                        ctx.lineTo(px + s + 10, H - h + 12); ctx.lineTo(px + s + 6, H - h + 12);
                        ctx.fill();
                    }
                    ctx.restore();
                }
            });
        }
    }, opts.blur);
}

function hdGearTexture(scene, key, radius, color) {
    const size = radius * 2 + 12;
    return hdTexture(scene, key, size, size, (ctx) => {
        const c = size / 2;
        const teeth = Math.max(8, Math.round(radius / 5));
        ctx.fillStyle = hdHex(color);
        ctx.beginPath();
        for (let i = 0; i < teeth * 2; i++) {
            const a = i / (teeth * 2) * Math.PI * 2;
            const r = i % 2 === 0 ? radius + 5 : radius;
            const a2 = a + Math.PI / (teeth * 2);
            ctx.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
            ctx.lineTo(c + Math.cos(a2) * r, c + Math.sin(a2) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath(); ctx.arc(c, c, radius * 0.22, 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 5; i++) {
            const a = i / 5 * Math.PI * 2;
            ctx.beginPath(); ctx.arc(c + Math.cos(a) * radius * 0.58, c + Math.sin(a) * radius * 0.58, radius * 0.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = hdRgba(hdMix(color, 0xffffff, 0.25), 0.8);
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(c, c, radius * 0.85, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    });
}

// Jungle: tall trunks with buttress roots, hanging vines and a canopy edge
function hdJungleTrunksTexture(scene, key, opts) {
    const W = 1024, H = 600;
    return hdTexture(scene, key, W, H, (ctx) => {
        const rnd = hdRandom(opts.seed);
        for (let x = 30; x < W; x += opts.spacing[0] + rnd() * (opts.spacing[1] - opts.spacing[0])) {
            const w = opts.width[0] + rnd() * (opts.width[1] - opts.width[0]);
            const vines = [];
            for (let v = 0; v < 3; v++) vines.push([(rnd() - 0.5) * w * 3, 80 + rnd() * 260]);
            hdWrap(W, off => {
                const px = x + off;
                const g = ctx.createLinearGradient(px - w / 2, 0, px + w / 2, 0);
                g.addColorStop(0, hdHex(hdMix(opts.color, 0x000000, 0.35)));
                g.addColorStop(0.7, hdHex(hdMix(opts.color, opts.lit, 0.5)));
                g.addColorStop(1, hdHex(opts.color));
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.moveTo(px - w / 2, 0);
                ctx.lineTo(px + w / 2, 0);
                ctx.lineTo(px + w / 2, H - 70);
                ctx.quadraticCurveTo(px + w * 0.6, H - 20, px + w * 1.6, H);
                ctx.lineTo(px - w * 1.6, H);
                ctx.quadraticCurveTo(px - w * 0.6, H - 20, px - w / 2, H - 70);
                ctx.closePath();
                ctx.fill();
                // Bark ridges
                ctx.strokeStyle = 'rgba(0,0,0,0.18)';
                ctx.lineWidth = 1;
                for (let k = -w / 2 + 4; k < w / 2; k += 6) {
                    ctx.beginPath(); ctx.moveTo(px + k, 0); ctx.lineTo(px + k + Math.sin(k) * 2, H - 70); ctx.stroke();
                }
                // Hanging vines
                ctx.strokeStyle = hdHex(opts.vine);
                ctx.lineWidth = 1.6;
                vines.forEach(([vx, len]) => {
                    ctx.beginPath();
                    ctx.moveTo(px + vx, 0);
                    ctx.quadraticCurveTo(px + vx + 10, len * 0.5, px + vx - 4, len);
                    ctx.stroke();
                });
            });
        }
        // Canopy along the top edge
        for (let x = 0; x < W; x += 20 + rnd() * 30) {
            const r = 20 + rnd() * 30;
            const seed = Math.floor(rnd() * 1e6);
            hdWrap(W, off => hdCanopy(ctx, x + off, r * 0.3, r, opts.leaf[0], opts.leaf[1], hdRandom(seed)));
        }
        if (opts.haze) {
            ctx.globalCompositeOperation = 'source-atop';
            ctx.fillStyle = hdRgba(opts.haze, opts.hazeAlpha);
            ctx.fillRect(0, 0, W, H);
            ctx.globalCompositeOperation = 'source-over';
        }
    }, opts.blur);
}

// Sky world: a sea of cloud tops, or a closer bank of big billows
function hdCloudBankTexture(scene, key, opts) {
    const W = 1024, H = opts.h;
    return hdTexture(scene, key, W, H, (ctx) => {
        const rnd = hdRandom(opts.seed);
        // Three ranks of billows, each shaded as one mass: lit crowns that sink
        // into the blue, instead of a wall of outlined circles
        for (let rank = 0; rank < 3; rank++) {
            const y0 = opts.top + rank * opts.r[1] * 0.75, puffs = [];
            for (let x = 0; x < W; x += opts.step[0] * 1.2 + rnd() * opts.step[1]) puffs.push([x, opts.r[0] + rnd() * (opts.r[1] - opts.r[0]), rnd() * opts.jitter]);
            puffs.forEach(([x, r, j]) => hdWrap(W, off => {
                const y = y0 + j + r * 0.6;
                const g = ctx.createLinearGradient(0, y - r, 0, y + r * 0.9);
                g.addColorStop(0, opts.lit); g.addColorStop(0.35, opts.mid); g.addColorStop(1, opts.shade);
                ctx.fillStyle = g;
                ctx.beginPath(); ctx.arc(x + off, y, r, 0, Math.PI * 2); ctx.fill();
                hdSoftDot(ctx, x + off + r * 0.3, y - r * 0.45, r * 0.55, 0xffffff, 0.75);
            }));
            const sink = ctx.createLinearGradient(0, y0 + opts.r[0], 0, y0 + opts.r[1] * 2);
            sink.addColorStop(0, 'rgba(255,255,255,0)'); sink.addColorStop(1, opts.depthTint);
            ctx.globalCompositeOperation = 'source-atop';
            ctx.fillStyle = sink; ctx.fillRect(0, 0, W, H);
            ctx.globalCompositeOperation = 'source-over';
        }
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = opts.shade;
        ctx.fillRect(0, opts.top + opts.r[1] * 1.5, W, H);
        ctx.globalCompositeOperation = 'source-atop';
        const g = ctx.createLinearGradient(0, opts.top, 0, H);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(1, opts.depthTint);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'source-over';
    }, opts.blur);
}

// Floating island prop for the sky world
function hdIslandTexture(scene, key) {
    return hdTexture(scene, key, 140, 120, (ctx) => {
        const rnd = hdRandom(313);
        const rock = ctx.createLinearGradient(0, 40, 0, 120);
        rock.addColorStop(0, '#9a8a78');
        rock.addColorStop(1, '#5a5060');
        ctx.fillStyle = rock;
        ctx.beginPath();
        ctx.moveTo(10, 46);
        ctx.lineTo(130, 46);
        ctx.quadraticCurveTo(110, 80, 80, 116);
        ctx.quadraticCurveTo(60, 90, 30, 80);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#7fbf4d';
        ctx.beginPath(); ctx.ellipse(70, 46, 62, 7, 0, 0, Math.PI * 2); ctx.fill();
        hdTree(ctx, 50, 46, 34, 0x9ccb62, 0x3f7236, 0x6b4a2f, rnd);
        hdTree(ctx, 92, 46, 24, 0x9ccb62, 0x3f7236, 0x6b4a2f, rnd);
        // A thin waterfall off one edge
        const wf = ctx.createLinearGradient(0, 48, 0, 120);
        wf.addColorStop(0, 'rgba(220,240,255,0.85)');
        wf.addColorStop(1, 'rgba(220,240,255,0)');
        ctx.fillStyle = wf;
        ctx.fillRect(118, 48, 4, 72);
    }, 1.3);
}

// ========================
// Landmarks
// ========================
// Single props that stand between two parallax layers. Each is a recipe for
// the 'art' prop kind in hdlook.js: size, painter, and optionally a turning
// part (spin) or a glow, both placed from the foot of the prop.

function hdPropTexture(scene, art) {
    return hdTexture(scene, art.key, art.w, art.h, (ctx, w, h) => art.paint(ctx, w, h, hdRandom(art.w * 7 + art.h)), art.blur);
}

function hdSideLit(ctx, x0, x1, dark, light) {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, hdHex(dark)); g.addColorStop(0.7, hdHex(light)); g.addColorStop(1, hdHex(hdMix(light, 0xffffff, 0.12)));
    return g;
}

const HD_PROPS = {
    windmill: () => ({
        key: 'hd_prop_windmill', w: 90, h: 130, blur: 1.2,
        paint(ctx, w, h) {
            ctx.fillStyle = hdSideLit(ctx, 28, 62, 0xa89a88, 0xf0e8d8);
            ctx.beginPath(); ctx.moveTo(27, h); ctx.lineTo(34, 44); ctx.lineTo(56, 44); ctx.lineTo(63, h); ctx.fill();
            ctx.fillStyle = hdSideLit(ctx, 30, 60, 0x8a3a2c, 0xd06a48);
            ctx.beginPath(); ctx.moveTo(29, 46); ctx.quadraticCurveTo(33, 24, 45, 22); ctx.quadraticCurveTo(57, 24, 61, 46); ctx.fill();
            ctx.fillStyle = '#4a4038'; ctx.fillRect(41, 60, 8, 10); ctx.fillRect(40, 86, 8, 10);
            ctx.beginPath(); ctx.moveTo(38, h); ctx.lineTo(38, h - 16); ctx.arc(45, h - 16, 7, Math.PI, 0); ctx.lineTo(52, h); ctx.fill();
            ctx.fillStyle = 'rgba(120,150,100,0.35)'; ctx.fillRect(26, h - 12, 38, 12);
        },
        spin: {
            key: 'hd_prop_sails', w: 110, h: 110, dx: 0, dy: -92, ms: 14000, blur: 1.2,
            paint(ctx) {
                ctx.translate(55, 55);
                for (let i = 0; i < 4; i++) {
                    ctx.rotate(Math.PI / 2);
                    ctx.fillStyle = '#6a5444'; ctx.fillRect(-1.2, -52, 2.4, 52);
                    ctx.fillStyle = 'rgba(248,240,222,0.92)'; ctx.fillRect(1.6, -50, 12, 38);
                    ctx.strokeStyle = 'rgba(120,96,76,0.7)'; ctx.lineWidth = 0.9;
                    for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(1.6, -49 + k * 7.4); ctx.lineTo(13.6, -49 + k * 7.4); ctx.stroke(); }
                    ctx.beginPath(); ctx.moveTo(7.6, -50); ctx.lineTo(7.6, -12); ctx.stroke();
                }
                ctx.fillStyle = '#4a3a30'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
            }
        }
    }),
    balloon: (name, a, b) => ({
        key: 'hd_prop_balloon_' + name, w: 70, h: 100, blur: 1.2,
        paint(ctx, w) {
            const cx = w / 2;
            for (let i = 0; i < 6; i++) {
                const u0 = i / 6 * 2 - 1, u1 = (i + 1) / 6 * 2 - 1;
                ctx.fillStyle = hdHex(hdMix(i % 2 ? a : b, 0x2a1a50, 0.3 * (1 - (i + 1) / 6)));
                ctx.beginPath(); ctx.moveTo(cx, 4); ctx.bezierCurveTo(cx + u0 * 42, 6, cx + u0 * 42, 48, cx + u0 * 7, 72); ctx.lineTo(cx + u1 * 7, 72); ctx.bezierCurveTo(cx + u1 * 42, 48, cx + u1 * 42, 6, cx, 4); ctx.fill();
            }
            hdSoftDot(ctx, cx + 12, 22, 15, 0xffffff, 0.45);
            ctx.strokeStyle = 'rgba(70,50,40,0.8)'; ctx.lineWidth = 0.8;
            [-6, 6].forEach(d => { ctx.beginPath(); ctx.moveTo(cx + d, 72); ctx.lineTo(cx + d * 0.8, 84); ctx.stroke(); });
            ctx.fillStyle = hdSideLit(ctx, cx - 6, cx + 6, 0x6a4626, 0xb8844c); ctx.fillRect(cx - 6, 84, 12, 10);
        }
    }),
    arch: (name, lit, shade) => ({
        key: 'hd_prop_arch_' + name, w: 260, h: 190, blur: 1.2,
        paint(ctx, w, h, rnd) {
            const g = ctx.createLinearGradient(0, 0, w, 0);
            g.addColorStop(0, hdHex(shade)); g.addColorStop(0.55, hdHex(hdMix(shade, lit, 0.6))); g.addColorStop(1, hdHex(lit));
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.moveTo(4, h); ctx.quadraticCurveTo(18, 70, 34, 40); ctx.quadraticCurveTo(60, 8, 120, 14); ctx.quadraticCurveTo(196, 6, 222, 44); ctx.quadraticCurveTo(240, 90, 256, h);
            ctx.lineTo(196, h); ctx.quadraticCurveTo(206, 96, 172, 66); ctx.quadraticCurveTo(128, 40, 92, 72); ctx.quadraticCurveTo(64, 104, 72, h); ctx.closePath(); ctx.fill();
            ctx.save(); ctx.clip();
            for (let y = 16; y < h; y += 9) {
                ctx.fillStyle = (y / 9 | 0) % 2 ? 'rgba(255,235,205,0.10)' : 'rgba(40,10,10,0.10)';
                ctx.beginPath(); ctx.moveTo(0, y); for (let x = 0; x <= w; x += 10) ctx.lineTo(x, y + Math.sin(x * 0.05 + y) * 3); ctx.lineTo(w, y + 6); ctx.lineTo(0, y + 6); ctx.fill();
            }
            for (let i = 0; i < 26; i++) { const x = rnd() * w; ctx.fillStyle = 'rgba(30,8,8,0.10)'; ctx.fillRect(x, 20 + rnd() * 80, 2 + rnd() * 3, 40 + rnd() * 80); }
            ctx.restore();
        }
    }),
    camp: () => ({
        key: 'hd_prop_camp', w: 120, h: 56,
        glow: { dx: 26, dy: -6, size: 1.1, color: 0xff9a3a, alpha: 0.75, power: 0.7, ms: 220 },
        paint(ctx, w, h) {
            ctx.fillStyle = hdSideLit(ctx, 12, 64, 0x2a2438, 0x7a5a58);
            ctx.beginPath(); ctx.moveTo(8, h); ctx.lineTo(36, 10); ctx.lineTo(66, h); ctx.fill();
            ctx.fillStyle = '#140f1c'; ctx.beginPath(); ctx.moveTo(32, h); ctx.lineTo(38, 20); ctx.lineTo(50, h); ctx.fill();
            ctx.strokeStyle = '#3a3040'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(33, 4); ctx.lineTo(38, 14); ctx.moveTo(40, 4); ctx.lineTo(35, 14); ctx.stroke();
            ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(78, h - 1); ctx.lineTo(94, h - 5); ctx.moveTo(94, h - 1); ctx.lineTo(78, h - 5); ctx.stroke();
            hdFlame(ctx, 86, h - 4, 15);
        }
    }),
    brazier: () => ({
        key: 'hd_prop_brazier', w: 50, h: 90,
        glow: { dx: 0, dy: -72, size: 1, color: 0xff8a2a, alpha: 0.7, power: 0.6, ms: 180 },
        paint(ctx, w, h) {
            const g = hdSideLit(ctx, 14, 36, 0x1a0c10, 0x5a2c22);
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.moveTo(10, 30); ctx.lineTo(40, 30); ctx.lineTo(33, 42); ctx.lineTo(17, 42); ctx.fill();
            ctx.fillRect(22, 42, 6, h - 50); ctx.beginPath(); ctx.moveTo(12, h); ctx.lineTo(20, h - 10); ctx.lineTo(30, h - 10); ctx.lineTo(38, h); ctx.fill();
            hdFlame(ctx, 25, 31, 24);
        }
    }),
    ruin: () => ({
        key: 'hd_prop_ruin', w: 210, h: 200, blur: 1.2,
        glow: { dx: 0, dy: -86, size: 0.75, color: 0xd8ff7a, alpha: 0.4, power: 0.35, ms: 2600 },
        paint(ctx, w, h, rnd) {
            // A stepped temple with a carved face, half swallowed by moss
            for (let i = 0; i < 5; i++) {
                const y = h - (i + 1) * 30, hw = 98 - i * 15;
                ctx.fillStyle = hdSideLit(ctx, w / 2 - hw, w / 2 + hw, 0x1e3a28, 0x5a8260);
                ctx.fillRect(w / 2 - hw, y, hw * 2, 30);
                ctx.fillStyle = 'rgba(200,240,170,0.3)'; ctx.fillRect(w / 2 - hw, y, hw * 2, 2);
                ctx.fillStyle = 'rgba(4,18,8,0.35)'; ctx.fillRect(w / 2 - hw, y + 26, hw * 2, 4);
                for (let x = w / 2 - hw + 12; x < w / 2 + hw - 6; x += 22 + rnd() * 8) ctx.fillRect(x, y + 3, 1.5, 24);
            }
            ctx.fillStyle = '#46704e'; ctx.fillRect(w / 2 - 30, h - 176, 60, 28);
            ctx.fillStyle = 'rgba(4,16,8,0.7)'; ctx.fillRect(w / 2 - 32, h - 108, 64, 46);
            ctx.fillStyle = hdSideLit(ctx, w / 2 - 26, w / 2 + 26, 0x2e5238, 0x7aa476);
            ctx.beginPath(); ctx.moveTo(w / 2 - 26, h - 108); ctx.lineTo(w / 2 + 26, h - 108); ctx.lineTo(w / 2 + 22, h - 64); ctx.lineTo(w / 2 - 22, h - 64); ctx.fill();
            ctx.fillStyle = '#e8ff9a'; [-11, 11].forEach(d => { ctx.fillRect(w / 2 + d - 5, h - 94, 10, 6); });
            ctx.fillStyle = '#122a18'; ctx.fillRect(w / 2 - 12, h - 76, 24, 5); ctx.fillRect(w / 2 - 2, h - 88, 4, 8);
            for (let i = 0; i < 5; i++) {      // moss and ferns along every step
                const hw = 98 - i * 15;
                for (let k = 0; k < 9 - i; k++) {
                    const u = rnd() * 2 - 1;
                    if (Math.abs(u) * hw < 36 && i > 0 && i < 4) continue;
                    hdBush(ctx, w / 2 + u * hw * 0.92, h - i * 30 + 1, 3 + rnd() * 6, 0x5a9a4c, 0x1f4a26, rnd);
                }
            }
            ctx.strokeStyle = '#2f6a34'; ctx.lineWidth = 1.6;
            for (let i = 0; i < 9; i++) { const i2 = 1 + Math.floor(rnd() * 4), x = w / 2 + (rnd() < 0.5 ? -1 : 1) * (98 - i2 * 15) * (0.6 + rnd() * 0.35), y = h - i2 * 30; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 6, y + 20, x - 2, y + 40); ctx.stroke(); }
        }
    }),
    geode: (name, c) => ({
        key: 'hd_prop_geode_' + name, w: 130, h: 130,
        glow: { dx: 0, dy: -46, size: 1.3, color: c, alpha: 0.42, power: 0.55, ms: 2400 },
        paint(ctx, w, h, rnd) {
            // A few slim crystals leaning every which way, tallest last
            [[-0.72, 0.42, 6], [0.8, 0.46, 7], [-0.42, 0.66, 8], [0.52, 0.72, 8], [0.2, 0.55, 6], [-0.12, 1, 11], [0.3, 0.38, 9], [-0.3, 0.34, 8]].forEach(([a, k, bw], i) => {
                const len = (h - 14) * k * (0.92 + rnd() * 0.08);
                ctx.save(); ctx.translate(w / 2 + a * 44, h); ctx.rotate(a * 0.62);
                [[-1, 0x0a1a3a, 0.5], [1, 0xffffff, 0.12]].forEach(([d, m, q]) => {
                    const g = ctx.createLinearGradient(0, 0, 0, -len);
                    g.addColorStop(0, hdHex(hdMix(c, 0x060c1c, 0.88))); g.addColorStop(0.5, hdHex(hdMix(hdMix(c, m, q), 0x0a1430, 0.45))); g.addColorStop(1, hdHex(hdMix(c, m, q)));
                    ctx.fillStyle = g;
                    ctx.beginPath(); ctx.moveTo(d > 0 ? -1 : 1, 0); ctx.lineTo(d * bw * 0.8, 0); ctx.lineTo(d * bw, -len + bw * 1.7); ctx.lineTo(i % 2 ? 2 : -2, -len); ctx.fill();
                });
                ctx.strokeStyle = hdRgba(hdMix(c, 0xffffff, 0.6), 0.7); ctx.lineWidth = 0.8;
                ctx.beginPath(); ctx.moveTo(0, -len * 0.3); ctx.lineTo(i % 2 ? 2 : -2, -len); ctx.lineTo(bw, -len + bw * 1.7); ctx.stroke();
                ctx.restore();
            });
            for (let i = 0; i < 7; i++) hdRock(ctx, 12 + i * 18, h + 3, 9 + rnd() * 9, 0x1c2a40, 0x080c16);
        }
    }),
    furnace: () => ({
        key: 'hd_prop_furnace', w: 150, h: 180, blur: 1.2,
        glow: { dx: 0, dy: -44, size: 1.5, color: 0xff7a2a, alpha: 0.62, power: 0.8, ms: 420 },
        paint(ctx, w, h, rnd) {
            ctx.fillStyle = hdSideLit(ctx, 20, 130, 0x141a22, 0x3c4856);
            ctx.beginPath(); ctx.moveTo(18, h); ctx.lineTo(18, 74); ctx.quadraticCurveTo(75, 34, 132, 74); ctx.lineTo(132, h); ctx.fill();
            ctx.fillRect(56, 0, 22, 60); ctx.fillRect(52, 0, 30, 6); ctx.fillRect(92, 18, 12, 44);
            ctx.fillStyle = 'rgba(0,0,0,0.45)'; for (let y = 78; y < h; y += 20) ctx.fillRect(18, y, 114, 2);
            ctx.fillStyle = 'rgba(210,225,240,0.35)'; for (let y = 84; y < h; y += 20) for (let x = 24; x < 130; x += 14) ctx.fillRect(x, y, 2, 2);
            const f = ctx.createRadialGradient(75, h - 26, 2, 75, h - 34, 44);
            f.addColorStop(0, '#fff2b8'); f.addColorStop(0.35, '#ffb040'); f.addColorStop(0.75, '#e0501a'); f.addColorStop(1, '#6a1c0c');
            ctx.fillStyle = f; ctx.beginPath(); ctx.moveTo(45, h - 8); ctx.lineTo(45, h - 44); ctx.arc(75, h - 44, 30, Math.PI, 0); ctx.lineTo(105, h - 8); ctx.fill();
            for (let i = 0; i < 4; i++) hdFlame(ctx, 54 + i * 14, h - 8, 26 + rnd() * 16);
            ctx.fillStyle = '#10151c'; for (let x = 52; x < 104; x += 11) ctx.fillRect(x, h - 74, 3, 66); ctx.fillRect(40, h - 10, 70, 10);
        }
    })
};

function hdFlame(ctx, x, y, s) {
    [['#e8401a', 1, 1], ['#ff9a2a', 0.7, 0.75], ['#fff0a8', 0.36, 0.45]].forEach(([c, k, kh]) => {
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.moveTo(x - s * 0.36 * k, y); ctx.quadraticCurveTo(x - s * 0.46 * k, y - s * 0.5 * kh, x + s * 0.04, y - s * kh); ctx.quadraticCurveTo(x + s * 0.5 * k, y - s * 0.45 * kh, x + s * 0.36 * k, y); ctx.fill();
    });
}

// ========================
// Ground
// ========================
// The playable surface is at y=HD_GROUND_LIP in every ground texture;
// anything above it sits behind the player.
const HD_GROUND_LIP = 14;

function hdGroundTexture(scene, key, gp) {
    return hdTexture(scene, key, 512, 60, (ctx, W, H) => {
        const rnd = hdRandom(8101);
        const top = HD_GROUND_LIP;
        const body = ctx.createLinearGradient(0, top, 0, H);
        body.addColorStop(0, gp.body[0]);
        body.addColorStop(0.5, gp.body[1]);
        body.addColorStop(1, gp.body[2]);
        ctx.fillStyle = body;
        ctx.fillRect(0, top + 2, W, H - top);

        if (gp.style === 'sand') {
            // Sandstone strata beneath a sand layer
            gp.strata.forEach((c, i) => {
                ctx.fillStyle = hdHex(c);
                ctx.beginPath();
                ctx.moveTo(0, H);
                for (let x = 0; x <= W; x += 8) {
                    ctx.lineTo(x, top + 12 + i * 11 + Math.sin((x / W) * Math.PI * 2 * (2 + i) + i) * 2.5);
                }
                ctx.lineTo(W, H);
                ctx.closePath();
                ctx.fill();
            });
        } else if (gp.style === 'metal') {
            for (let x = 0; x < W; x += 64) {
                ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.5;
                ctx.strokeRect(x + 0.5, top + 8, 63, H - top - 8);
                ctx.fillStyle = 'rgba(255,255,255,0.08)';
                ctx.fillRect(x + 2, top + 10, 60, 1);
                ctx.fillStyle = 'rgba(0,0,0,0.5)';
                [[5, 13], [58, 13], [5, H - 5], [58, H - 5]].forEach(([rx, ry]) => {
                    ctx.beginPath(); ctx.arc(x + rx, ry, 1.5, 0, Math.PI * 2); ctx.fill();
                });
            }
        } else if (gp.style !== 'cloud') {
            // Strata lines, pebbles and roots in soil or rock
            for (let i = 0; i < 3; i++) {
                const y0 = top + 18 + i * 11;
                ctx.strokeStyle = 'rgba(20,12,6,0.35)';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                for (let x = 0; x <= W; x += 8) {
                    const y = y0 + Math.sin((x / W) * Math.PI * 2 * (2 + i) + i) * 2;
                    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                }
                ctx.stroke();
            }
        }
        if (gp.pebbles) {
            for (let i = 0; i < 46; i++) {
                const x = rnd() * W;
                const y = top + 12 + rnd() * (H - top - 14);
                const rx = 1.5 + rnd() * 3.5;
                const ry = rx * (0.55 + rnd() * 0.3);
                const tone = rnd();
                hdWrap(W, off => {
                    ctx.fillStyle = hdHex(hdMix(gp.pebbles[0], gp.pebbles[1], tone));
                    ctx.beginPath();
                    ctx.ellipse(x + off, y, rx, ry, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = 'rgba(255,240,210,0.3)';
                    ctx.beginPath();
                    ctx.ellipse(x + off + rx * 0.3, y - ry * 0.35, rx * 0.45, ry * 0.35, 0, 0, Math.PI * 2);
                    ctx.fill();
                });
            }
        }
        if (gp.roots) {
            ctx.strokeStyle = gp.roots;
            ctx.lineWidth = 1;
            for (let i = 0; i < 12; i++) {
                const x = rnd() * W;
                hdWrap(W, off => {
                    ctx.beginPath();
                    ctx.moveTo(x + off, top + 6);
                    ctx.bezierCurveTo(x + off + 6, top + 14, x + off - 5, top + 20, x + off + 3, top + 26 + rnd() * 8);
                    ctx.stroke();
                });
            }
        }

        // Surface layer
        if (gp.style === 'grass') {
            const turf = ctx.createLinearGradient(0, top - 2, 0, top + 9);
            turf.addColorStop(0, gp.turf[0]);
            turf.addColorStop(1, gp.turf[1]);
            ctx.fillStyle = turf;
            ctx.beginPath();
            ctx.moveTo(0, top - 2);
            ctx.lineTo(W, top - 2);
            ctx.lineTo(W, top + 6);
            for (let x = W; x >= 0; x -= 6) {
                ctx.lineTo(x, top + 5 + Math.abs(Math.sin(x / W * Math.PI * 60) * Math.sin(x / W * Math.PI * 18)) * 6);
            }
            ctx.closePath();
            ctx.fill();
            for (let i = 0; i < 520; i++) {
                const x = rnd() * W;
                const bh = 4 + rnd() * (gp.bladeH || 10);
                const lean = (rnd() - 0.35) * 5;
                const base = hdMix(gp.blades[0], gp.blades[1], rnd());
                const tip = hdMix(base, gp.tip, 0.45);
                hdWrap(W, off => {
                    const g = ctx.createLinearGradient(0, top + 2, 0, top - bh);
                    g.addColorStop(0, hdHex(base));
                    g.addColorStop(1, hdHex(tip));
                    ctx.fillStyle = g;
                    ctx.beginPath();
                    ctx.moveTo(x + off - 1.1, top + 2);
                    ctx.quadraticCurveTo(x + off + lean * 0.4, top - bh * 0.6, x + off + lean, top - bh);
                    ctx.quadraticCurveTo(x + off + lean * 0.4 + 0.6, top - bh * 0.5, x + off + 1.1, top + 2);
                    ctx.fill();
                });
            }
            (gp.flowers || []).length && hdFlowers(ctx, W, top, gp.flowers, rnd);
        } else if (gp.style === 'sand') {
            const sand = ctx.createLinearGradient(0, top - 1, 0, top + 10);
            sand.addColorStop(0, gp.surface[0]);
            sand.addColorStop(1, gp.surface[1]);
            ctx.fillStyle = sand;
            ctx.beginPath();
            ctx.moveTo(0, top - 1);
            for (let x = 0; x <= W; x += 8) ctx.lineTo(x, top - 1 - Math.sin(x / W * Math.PI * 8) * 0.8);
            ctx.lineTo(W, top + 8);
            for (let x = W; x >= 0; x -= 8) ctx.lineTo(x, top + 8 + Math.sin(x / W * Math.PI * 12) * 2);
            ctx.closePath();
            ctx.fill();
            // Wind ripples
            ctx.strokeStyle = 'rgba(120,70,30,0.2)';
            ctx.lineWidth = 0.8;
            for (let i = 0; i < 40; i++) {
                const x = rnd() * W, y = top + 1 + rnd() * 5;
                hdWrap(W, off => {
                    ctx.beginPath(); ctx.moveTo(x + off, y); ctx.quadraticCurveTo(x + off + 6, y - 1.2, x + off + 12, y); ctx.stroke();
                });
            }
            ctx.fillStyle = 'rgba(255,245,220,0.5)';
            ctx.fillRect(0, top - 1, W, 1);
        } else if (gp.style === 'rock') {
            ctx.fillStyle = gp.surface[0];
            ctx.beginPath();
            ctx.moveTo(0, top + 6);
            for (let x = 0; x <= W; x += 6) ctx.lineTo(x, top - 1 - Math.abs(Math.sin(x / W * Math.PI * 21) * Math.sin(x / W * Math.PI * 7)) * 3);
            ctx.lineTo(W, top + 6);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = gp.surface[1];
            ctx.fillRect(0, top - 1, W, 1);
            (gp.crystals || []).forEach(c => {
                for (let i = 0; i < 5; i++) {
                    const x = rnd() * W;
                    const size = 4 + rnd() * 4;
                    const seed = Math.floor(rnd() * 1e6);
                    hdWrap(W, off => hdCrystalCluster(ctx, x + off, top + 2, size, c, 1, hdRandom(seed)));
                }
            });
        } else if (gp.style === 'cobble') {
            // One row of rounded setts along the top edge
            for (let x = 0; x < W; x += 16) {
                const w = 14 + (x % 3);
                const jitter = Math.sin(x * 1.7) * 1.2;
                const g = ctx.createLinearGradient(0, top - 2, 0, top + 12);
                g.addColorStop(0, hdHex(hdMix(gp.stone[1], gp.stone[0], 0.9)));
                g.addColorStop(1, hdHex(gp.stone[1]));
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.moveTo(x + 1, top + 12);
                ctx.lineTo(x + 1, top + 1 + jitter);
                ctx.quadraticCurveTo(x + 1, top - 2 + jitter, x + 5, top - 2 + jitter);
                ctx.lineTo(x + w - 4, top - 2 + jitter);
                ctx.quadraticCurveTo(x + w, top - 2 + jitter, x + w, top + 1 + jitter);
                ctx.lineTo(x + w, top + 12);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = hdRgba(gp.edge, 0.55);
                ctx.fillRect(x + 4, top - 1 + jitter, w - 8, 1);
            }
        } else if (gp.style === 'metal') {
            const plate = ctx.createLinearGradient(0, top - 1, 0, top + 8);
            plate.addColorStop(0, gp.surface[0]);
            plate.addColorStop(1, gp.surface[1]);
            ctx.fillStyle = plate;
            ctx.fillRect(0, top - 1, W, 9);
            // Tread pattern
            ctx.fillStyle = 'rgba(255,255,255,0.12)';
            for (let x = 2; x < W; x += 8) {
                ctx.fillRect(x, top + 1, 4, 1);
                ctx.fillRect(x + 4, top + 4, 4, 1);
            }
            ctx.fillStyle = 'rgba(255,255,255,0.45)';
            ctx.fillRect(0, top - 1, W, 1);
        } else if (gp.style === 'cloud') {
            hdCloudSurface(ctx, W, top, H);
        }
    });
}

function hdFlowers(ctx, W, top, colors, rnd) {
    for (let i = 0; i < 14; i++) {
        const x = rnd() * W;
        const y = top - 4 - rnd() * 6;
        const c = colors[Math.floor(rnd() * colors.length)];
        hdWrap(W, off => {
            ctx.fillStyle = hdHex(c);
            for (let p = 0; p < 5; p++) {
                const a = p / 5 * Math.PI * 2;
                ctx.beginPath();
                ctx.arc(x + off + Math.cos(a) * 1.6, y + Math.sin(a) * 1.6, 1.2, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.fillStyle = '#f2b233';
            ctx.beginPath();
            ctx.arc(x + off, y, 1, 0, Math.PI * 2);
            ctx.fill();
        });
    }
}

// Fluffy top for cloud ground and cloud platforms: billows rise a few
// pixels above the standing line and the mass shades cool underneath.
function hdCloudSurface(ctx, W, top, H, left, right) {
    const x0 = left || 0, x1 = right || W;
    const body = ctx.createLinearGradient(0, top, 0, H);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.5, '#e8f0fa');
    body.addColorStop(1, '#b9c9e0');
    ctx.fillStyle = body;
    ctx.fillRect(x0, top + 2, x1 - x0, H - top - 2);
    // Billows of mixed sizes, back row first; full-width strips wrap
    const rnd = hdRandom(Math.round(x1 - x0) + 9), wrap = !left && !right ? hdWrap : (w, fn) => fn(0);
    for (let row = 0; row < 2; row++) {
        for (let x = x0 + 5; x < x1 - 4; x += 6 + rnd() * 9) {
            const r = Math.min(5 + rnd() * (row ? 6 : 8), x - x0 + 3, x1 - x + 3), y = top + r * 0.55 + row * 3;
            wrap(W, off => {
                const g = ctx.createLinearGradient(0, y - r, 0, y + r);
                g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, row ? '#ffffff' : '#eaf2fb'); g.addColorStop(1, row ? '#dbe7f5' : '#bfd2ea');
                ctx.fillStyle = g;
                ctx.beginPath(); ctx.arc(x + off, y, r, 0, Math.PI * 2); ctx.fill();
            });
        }
    }
}

// Short tufts drawn IN FRONT of the player, so feet sink into the grass.
// Kept under 12px so they never hide what the player is landing on. One
// tileable strip covers any length of level, including endless runs.
function hdTuftStripTexture(scene, key, colors) {
    return hdTexture(scene, key, 1024, 14, (ctx, W, H) => {
        const rnd = hdRandom(515);
        for (let x = 30; x < W - 20; x += 70 + rnd() * 110) {
            const seed = Math.floor(rnd() * 1e6);
            const r = hdRandom(seed);
            for (let i = 0; i < 14; i++) {
                const bx = x - 10 + r() * 20;
                const bh = 5 + r() * 7;
                const lean = (r() - 0.4) * 5;
                ctx.fillStyle = hdHex(hdMix(colors[0], colors[1], r()));
                ctx.beginPath();
                ctx.moveTo(bx - 1.2, H);
                ctx.quadraticCurveTo(bx + lean * 0.4, H - bh * 0.6, bx + lean, H - bh);
                ctx.quadraticCurveTo(bx + lean * 0.4 + 0.6, H - bh * 0.5, bx + 1.2, H);
                ctx.fill();
            }
        }
    });
}

// ========================
// Platforms
// ========================
// The front face matches the physics rect exactly; only the receding top,
// overhangs and thin hanging details draw outside it.
const HD_PLAT_PAD_X = 8;
const HD_PLAT_PAD_TOP = 12;
const HD_PLAT_PAD_BOTTOM = 22;
const HD_PLAT_DEPTH = 6;

function hdPlatformTexture(scene, w, h, variant, pp, crumbling) {
    const key = `hd_plat_${pp.name}_${w}x${h}_${variant}${crumbling ? '_c' : ''}`;
    const W = w + HD_PLAT_PAD_X * 2;
    const H = h + HD_PLAT_PAD_TOP + HD_PLAT_PAD_BOTTOM;
    return hdTexture(scene, key, W, H, (ctx) => {
        const rnd = hdRandom(variant * 977 + w * 13 + h);
        const x0 = HD_PLAT_PAD_X;
        const y0 = HD_PLAT_PAD_TOP;
        const d = HD_PLAT_DEPTH;
        const style = pp.style;

        if (style === 'cloud') {
            hdCloudSurface(ctx, W, y0, y0 + h + 4, x0 - 2, x0 + w + 2);
            // Rounded blue underside, darkest below: it lifts the platform off
            // the clouds behind it
            ctx.globalCompositeOperation = 'destination-over';
            for (let x = x0 + 5; x < x0 + w - 3; x += 7 + rnd() * 8) {
                const r = 5 + rnd() * 6, g = ctx.createLinearGradient(0, y0 + h - 4, 0, y0 + h + 9);
                g.addColorStop(0, '#a9c3e6'); g.addColorStop(1, '#7299cf');
                ctx.fillStyle = g;
                ctx.beginPath(); ctx.arc(Math.max(x0 + r - 2, Math.min(x0 + w - r + 2, x)), y0 + h - 1, r, 0, Math.PI); ctx.fill();
            }
            ctx.globalCompositeOperation = 'source-atop';
            const under = ctx.createLinearGradient(0, y0 + h * 0.35, 0, y0 + h + 4);
            under.addColorStop(0, 'rgba(110,150,210,0)'); under.addColorStop(1, 'rgba(96,138,204,0.7)');
            ctx.fillStyle = under; ctx.fillRect(0, y0 + h * 0.35, W, h);
            // Round off the block's corners
            ctx.globalCompositeOperation = 'destination-in';
            const cr = Math.min(h * 0.62, w / 3);
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.rect(x0 + cr * 0.7, 0, w - cr * 1.4, H);
            [x0 + cr - 3, x0 + w - cr + 3].forEach(cx => { ctx.moveTo(cx + cr, y0 + h * 0.42); ctx.arc(cx, y0 + h * 0.42, cr, 0, Math.PI * 2); });
            ctx.fill();
            ctx.globalCompositeOperation = 'source-atop';
            // A curl or two drawn into the cloud
            ctx.strokeStyle = 'rgba(120,155,205,0.65)'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
            for (let i = 0; i < Math.max(1, w / 55); i++) {
                const cx = x0 + 12 + rnd() * Math.max(1, w - 24), cy = y0 + h * 0.5 + rnd() * 3, d = rnd() < 0.5 ? 1 : -1;
                ctx.beginPath(); ctx.moveTo(cx - d * 9, cy + 3); ctx.quadraticCurveTo(cx, cy + 4, cx + d * 3, cy); ctx.arc(cx, cy, 3, d > 0 ? 0 : Math.PI, d > 0 ? -Math.PI * 1.2 : Math.PI * 2.2, d > 0); ctx.stroke();
            }
            ctx.globalCompositeOperation = 'source-over';
            if (crumbling) hdCrumbleMarks(ctx, x0, y0, w, h, rnd, 'rgba(120,140,170,0.6)');
            return;
        }

        // Hanging details beneath, drawn first so the block covers their tops
        if (pp.roots) {
            for (let i = 0; i < Math.max(2, w / 30); i++) {
                const rx = x0 + 6 + rnd() * Math.max(1, w - 12);
                const len = 6 + rnd() * 14;
                ctx.strokeStyle = pp.roots;
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.moveTo(rx, y0 + h - 2);
                ctx.bezierCurveTo(rx + 3, y0 + h + len * 0.3, rx - 3, y0 + h + len * 0.6, rx + 1, y0 + h + len);
                ctx.stroke();
            }
        }
        if (pp.vines) {
            for (let v = 0; v < Math.max(1, Math.floor(w / 70)); v++) {
                const vx = x0 + 8 + rnd() * Math.max(1, w - 16);
                const vlen = 10 + rnd() * 12;
                ctx.strokeStyle = pp.vines[0];
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.moveTo(vx, y0 + h - 3);
                ctx.quadraticCurveTo(vx + 4, y0 + h + vlen * 0.5, vx, y0 + h + vlen);
                ctx.stroke();
                ctx.fillStyle = pp.vines[1];
                for (let l = 3; l < vlen; l += 4) {
                    ctx.beginPath();
                    ctx.ellipse(vx + (l % 8 ? 2 : -2), y0 + h + l, 2.2, 1.2, 0.5, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }
        if (pp.drips) {
            for (let i = 0; i < Math.max(2, w / 25); i++) {
                const sx = x0 + 5 + rnd() * Math.max(1, w - 10);
                const len = 4 + rnd() * 10;
                ctx.fillStyle = pp.drips;
                ctx.beginPath();
                ctx.moveTo(sx - 3, y0 + h - 1); ctx.lineTo(sx, y0 + h + len); ctx.lineTo(sx + 3, y0 + h - 1);
                ctx.fill();
            }
        }

        // Broken rock hanging under the block, thinning out at both ends
        if (style !== 'girder' && w >= 40) {
            const deep = hdMix(parseInt(pp.face[1].slice(1), 16), 0x000000, 0.35);
            ctx.fillStyle = hdHex(deep);
            ctx.beginPath(); ctx.moveTo(x0 + 3, y0 + h - 2);
            for (let x = x0 + 6; x < x0 + w - 4; x += 5 + rnd() * 7) {
                const u = (x - x0) / w, hang = Math.sin(u * Math.PI) * (style === 'masonry' ? 3 : 4.5 + (variant % 3));
                ctx.lineTo(x, y0 + h + hang * (0.35 + rnd() * 0.65));
                if (style === 'masonry') ctx.lineTo(x + 5, y0 + h + hang * 0.4);
            }
            ctx.lineTo(x0 + w - 3, y0 + h - 2); ctx.fill();
        }

        // Receding side face
        ctx.fillStyle = pp.side;
        ctx.beginPath();
        ctx.moveTo(x0 + w, y0);
        ctx.lineTo(x0 + w + d, y0 - d);
        ctx.lineTo(x0 + w + d, y0 + h - d - 2);
        ctx.lineTo(x0 + w, y0 + h);
        ctx.closePath();
        ctx.fill();

        // Front face
        const face = ctx.createLinearGradient(0, y0, 0, y0 + h);
        face.addColorStop(0, pp.face[0]);
        face.addColorStop(1, pp.face[1]);
        ctx.fillStyle = face;
        const round = style === 'girder' || style === 'masonry' ? 1 : 4;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0 + w, y0);
        ctx.lineTo(x0 + w, y0 + h - round);
        ctx.quadraticCurveTo(x0 + w, y0 + h, x0 + w - round, y0 + h);
        ctx.lineTo(x0 + round, y0 + h);
        ctx.quadraticCurveTo(x0, y0 + h, x0, y0 + h - round);
        ctx.closePath();
        ctx.fill();

        ctx.save();
        ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
        if (style === 'masonry') {
            // Offset courses of dressed stone
            const course = Math.min(10, h / 2);
            for (let row = 0, y = y0; y < y0 + h; row++, y += course) {
                const shift = row % 2 ? 12 : 0;
                for (let x = x0 - shift; x < x0 + w; x += 24) {
                    const tone = hdMix(pp.stone[0], pp.stone[1], rnd());
                    ctx.fillStyle = hdHex(tone);
                    ctx.fillRect(x + 1, y + 1, 22, course - 1.5);
                    ctx.fillStyle = 'rgba(255,255,255,0.12)';
                    ctx.fillRect(x + 1, y + 1, 22, 1);
                }
            }
        } else if (style === 'girder') {
            // I-beam: flanges top and bottom, lightening holes in the web
            ctx.fillStyle = pp.flange;
            ctx.fillRect(x0, y0, w, 4);
            ctx.fillRect(x0, y0 + h - 4, w, 4);
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            if (h >= 14 && w >= 24) {
                for (let x = x0 + 12; x < x0 + w - 8; x += 18) {
                    ctx.beginPath(); ctx.arc(x, y0 + h / 2, Math.min(4, h / 4), 0, Math.PI * 2); ctx.fill();
                }
            }
            ctx.fillStyle = 'rgba(0,0,0,0.5)';
            for (let x = x0 + 4; x < x0 + w - 2; x += 9) {
                ctx.fillRect(x, y0 + 1.5, 1.5, 1.5);
                ctx.fillRect(x, y0 + h - 3, 1.5, 1.5);
            }
            // Hazard stripes at both ends
            [x0, x0 + w - 10].forEach(sx => {
                ctx.save();
                ctx.beginPath(); ctx.rect(sx, y0 + 4, 10, h - 8); ctx.clip();
                ctx.fillStyle = '#1b1b1b'; ctx.fillRect(sx, y0 + 4, 10, h - 8);
                ctx.fillStyle = '#f0b429';
                for (let s = -h; s < h; s += 6) {
                    ctx.beginPath();
                    ctx.moveTo(sx, y0 + 4 + s); ctx.lineTo(sx + 10, y0 + 4 + s - 10);
                    ctx.lineTo(sx + 10, y0 + 7 + s - 10); ctx.lineTo(sx, y0 + 7 + s);
                    ctx.fill();
                }
                ctx.restore();
            });
        } else {
            // Stones set into soil / sandstone / rock
            if (pp.strata) {
                ctx.strokeStyle = pp.strata;
                ctx.lineWidth = 1;
                for (let y = y0 + 6; y < y0 + h; y += 5) {
                    ctx.beginPath();
                    ctx.moveTo(x0, y);
                    for (let x = x0; x <= x0 + w; x += 10) ctx.lineTo(x, y + Math.sin(x * 0.2 + y) * 0.8);
                    ctx.stroke();
                }
            }
            for (let i = 0; i < w * h / 280; i++) {
                const sx = x0 + 4 + rnd() * (w - 8);
                const sy = y0 + 7 + rnd() * Math.max(1, h - 10);
                const r = 1.5 + rnd() * 2.5;
                ctx.fillStyle = hdHex(hdMix(pp.pebbles[0], pp.pebbles[1], rnd()));
                ctx.beginPath();
                ctx.ellipse(sx, sy, r, r * 0.7, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = 'rgba(255,240,210,0.3)';
                ctx.beginPath();
                ctx.ellipse(sx + r * 0.3, sy - r * 0.3, r * 0.45, r * 0.3, 0, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        hdPlatformDetail(ctx, x0, y0, w, h, variant, pp, rnd);
        // Soft occlusion along the underside
        const ao = ctx.createLinearGradient(0, y0 + h - 6, 0, y0 + h);
        ao.addColorStop(0, 'rgba(10,6,4,0)');
        ao.addColorStop(1, 'rgba(10,6,4,0.4)');
        ctx.fillStyle = ao;
        ctx.fillRect(x0, y0 + h - 6, w, 6);
        if (crumbling) hdCrumbleMarks(ctx, x0, y0, w, h, rnd, 'rgba(15,8,4,0.85)');
        ctx.restore();

        // Top face, receding up-right
        const topG = ctx.createLinearGradient(0, y0 - d, 0, y0);
        topG.addColorStop(0, pp.top[0]);
        topG.addColorStop(1, pp.top[1]);
        ctx.fillStyle = topG;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0 + d, y0 - d);
        ctx.lineTo(x0 + w + d, y0 - d);
        ctx.lineTo(x0 + w, y0);
        ctx.closePath();
        ctx.fill();

        if (pp.turf) {
            // Turf band over the front face, with a ragged hanging edge
            const turf = ctx.createLinearGradient(0, y0, 0, y0 + 7);
            turf.addColorStop(0, pp.turf[0]);
            turf.addColorStop(1, pp.turf[1]);
            ctx.fillStyle = turf;
            ctx.beginPath();
            ctx.moveTo(x0 - 3, y0 - 0.5);
            ctx.lineTo(x0 + w + 2, y0 - 0.5);
            for (let x = x0 + w + 2; x >= x0 - 3; x -= 5) {
                ctx.lineTo(x, y0 + 4 + Math.abs(Math.sin(x * 0.53 + variant)) * 5);
            }
            ctx.closePath();
            ctx.fill();
        }
        // Nicks and stains keep the top from reading as a plain ribbon
        if (!pp.turf) {
            for (let i = 0; i < w / 16; i++) {
                const nx = x0 + 2 + rnd() * (w - 8), len = 3 + rnd() * 12, ny = y0 - 1 - rnd() * (d - 1.5);
                ctx.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.13)' : 'rgba(255,255,255,0.16)';
                ctx.fillRect(nx - (ny - y0) * 0.9, ny, Math.min(len, x0 + w - nx), 1);
            }
        }
        // Light catching the standing edge
        ctx.fillStyle = pp.rim;
        ctx.fillRect(x0, y0 - 0.5, w, 1.2);

        if (pp.blades) {
            for (let i = 0; i < w / 2.5; i++) {
                const bx = x0 + rnd() * (w + d);
                const by = y0 - rnd() * d * 0.8;
                const bh = 2 + rnd() * 6;
                const lean = (rnd() - 0.35) * 4;
                ctx.fillStyle = hdHex(hdMix(pp.blades[0], pp.blades[1], rnd()));
                ctx.beginPath();
                ctx.moveTo(bx - 0.9, by + 1);
                ctx.quadraticCurveTo(bx + lean * 0.4, by - bh * 0.6, bx + lean, by - bh);
                ctx.lineTo(bx + 0.9, by + 1);
                ctx.fill();
            }
        }
        if (pp.crystals && w >= 40) {
            const n = Math.max(1, Math.floor(w / 70));
            for (let i = 0; i < n; i++) {
                const cx = x0 + 10 + rnd() * (w - 20);
                hdCrystalCluster(ctx, cx, y0 - 1, 5 + rnd() * 4, pp.crystals[i % pp.crystals.length], 1, rnd);
            }
        }
    });
}

// What makes one block differ from the next: carvings, seams, stains, moss.
// Clipped to the front face; `variant` picks the story.
function hdPlatformDetail(ctx, x0, y0, w, h, variant, pp, rnd) {
    const at = (m) => x0 + m + rnd() * Math.max(1, w - m * 2), mid = y0 + h * 0.58;
    // Broad patches of light and dark first
    for (let i = 0; i < w / 40; i++) {
        const px = at(6);
        ctx.save(); ctx.translate(px, mid); ctx.scale(1, 0.5);
        hdSoftDot(ctx, 0, 0, 14 + rnd() * 22, rnd() < 0.5 ? 0xffffff : 0x000000, 0.13);
        ctx.restore();
    }
    ctx.lineCap = 'round';
    const crack = (cx, len, color) => {
        let x = cx, y = y0 + 3;
        ctx.strokeStyle = color; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let k = 0; k < 5; k++) { x += (rnd() - 0.4) * 6; y += len / 5; ctx.lineTo(x, y); }
        ctx.stroke();
    };
    if (pp.style === 'earth') {
        // Buried things: a big stone, a fossil shell, a bone, a burrow
        const cx = at(16);
        if (variant % 6 === 1) {
            ctx.strokeStyle = 'rgba(240,225,190,0.75)'; ctx.lineWidth = 1.2; ctx.beginPath();
            for (let a = 0; a < 11; a += 0.4) ctx.lineTo(cx + Math.cos(a) * a * 0.42, mid + 1 + Math.sin(a) * a * 0.42);
            ctx.stroke();
        } else if (variant % 6 === 2) {
            ctx.fillStyle = 'rgba(12,7,4,0.75)'; ctx.beginPath(); ctx.ellipse(cx, mid + 1, 5, 3.8, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffe9a0'; ctx.fillRect(cx - 2.2, mid, 1.3, 1.3); ctx.fillRect(cx + 1, mid, 1.3, 1.3);
        } else if (variant % 6 === 3) {
            ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - 6, mid + 2); ctx.lineTo(cx + 6, mid); ctx.stroke();
            ctx.fillStyle = '#e8dcc0'; [[-6, 0.4], [-6, 3.4], [6, -1.4], [6, 1.6]].forEach(p => { ctx.beginPath(); ctx.arc(cx + p[0], mid + p[1], 1.7, 0, Math.PI * 2); ctx.fill(); });
        } else hdRock(ctx, cx, y0 + h, 7 + rnd() * 5, pp.pebbles[1], pp.pebbles[0]);
        for (let i = 0; i < w / 45; i++) {
            const rx = at(5);
            ctx.strokeStyle = 'rgba(200,160,110,0.35)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(rx, y0 + 5); ctx.bezierCurveTo(rx + 6, y0 + h * 0.5, rx - 5, y0 + h * 0.7, rx + 5, y0 + h); ctx.stroke();
        }
    } else if (pp.style === 'sandstone') {
        // Coloured layers, wind-worn pockets and old carvings
        const by = y0 + 4 + rnd() * (h * 0.45);
        ctx.fillStyle = variant % 2 ? 'rgba(255,236,200,0.22)' : 'rgba(90,30,20,0.2)';
        ctx.beginPath(); ctx.moveTo(x0, by);
        for (let x = x0; x <= x0 + w; x += 8) ctx.lineTo(x, by + Math.sin(x * 0.09 + variant) * 1.6);
        for (let x = x0 + w; x >= x0; x -= 8) ctx.lineTo(x, by + 4 + Math.sin(x * 0.12 + variant * 2) * 1.4);
        ctx.fill();
        const cx = at(16);
        ctx.strokeStyle = pp.strata.replace(/[\d.]+\)$/, '0.75)'); ctx.lineWidth = 1.2;
        if (variant % 6 === 1) {
            ctx.beginPath(); for (let a = 0; a < 12; a += 0.4) ctx.lineTo(cx + Math.cos(a) * a * 0.4, mid + Math.sin(a) * a * 0.4); ctx.stroke();
        } else if (variant % 6 === 3) {
            ctx.beginPath(); ctx.arc(cx, mid, 3, 0, Math.PI * 2); ctx.stroke();
            for (let a = 0; a < 8; a++) { const c = Math.cos(a * 0.785), q = Math.sin(a * 0.785); ctx.beginPath(); ctx.moveTo(cx + c * 4.4, mid + q * 4.4); ctx.lineTo(cx + c * 6.6, mid + q * 6.6); ctx.stroke(); }
        } else if (variant % 6 === 4) {
            for (let k = -2; k < 3; k++) { ctx.beginPath(); ctx.moveTo(cx + k * 7 - 3, mid + 3); ctx.lineTo(cx + k * 7, mid - 3); ctx.lineTo(cx + k * 7 + 3, mid + 3); ctx.stroke(); }
        } else {
            ctx.fillStyle = 'rgba(60,24,12,0.3)';
            for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(cx + i * 6 - 9, mid + (rnd() - 0.5) * 6, 1.5 + rnd() * 1.6, 1 + rnd(), 0, 0, Math.PI * 2); ctx.fill(); }
        }
        crack(at(10), h - 4, 'rgba(60,24,12,0.45)');
    } else if (pp.style === 'rock') {
        // Facets, and a glowing seam in some
        for (let i = 0; i < w / 14; i++) {
            const fx = at(4), fy = y0 + 2 + rnd() * (h - 6), r = 5 + rnd() * 9;
            ctx.fillStyle = rnd() < 0.5 ? 'rgba(190,215,255,0.09)' : 'rgba(0,0,8,0.2)';
            ctx.beginPath(); ctx.moveTo(fx, fy - r * 0.6); ctx.lineTo(fx + r, fy); ctx.lineTo(fx + r * 0.2, fy + r * 0.7); ctx.lineTo(fx - r * 0.7, fy + r * 0.2); ctx.fill();
        }
        if (variant % 2 && pp.crystals) {
            const c = pp.crystals[variant % pp.crystals.length];
            let x = at(14), y = y0 + 4;
            for (let k = 0; k < 6; k++) { hdSoftDot(ctx, x, y, 5, c, 0.4); ctx.fillStyle = hdHex(hdMix(c, 0xffffff, 0.4)); ctx.fillRect(x - 0.8, y - 0.8, 1.7, 1.7); x += 2 + rnd() * 5; y += (rnd() - 0.3) * 5; }
        }
        crack(at(8), h - 5, 'rgba(0,0,6,0.55)');
    } else if (pp.style === 'masonry') {
        // Missing stones, an iron ring, a carved crest, moss in the joints
        const course = Math.min(10, h / 2), cx = x0 + 1 + Math.floor(rnd() * Math.max(1, w / 24 - 1)) * 24;
        if (variant % 3 === 0) { ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(cx + 1, y0 + 1, 22, course - 1.5); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx + 1, y0 + course - 1.6, 22, 1); }
        else if (variant % 3 === 1) { ctx.strokeStyle = 'rgba(20,16,24,0.85)'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.arc(x0 + w / 2, mid + 1, 3.8, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = 'rgba(20,16,24,0.9)'; ctx.fillRect(x0 + w / 2 - 1.6, y0 + 3, 3.2, 4); }
        else { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.moveTo(x0 + w / 2 - 6, y0 + 3); ctx.lineTo(x0 + w / 2 + 6, y0 + 3); ctx.lineTo(x0 + w / 2 + 5, mid + 2); ctx.lineTo(x0 + w / 2, y0 + h - 2); ctx.lineTo(x0 + w / 2 - 5, mid + 2); ctx.fill(); ctx.fillStyle = pp.rim; hdStar(ctx, x0 + w / 2, mid - 1, 3.4, 1.4); }
        for (let i = 0; i < w / 30; i++) { const mx = at(4); ctx.fillStyle = 'rgba(96,120,60,0.34)'; ctx.beginPath(); ctx.ellipse(mx, y0 + (rnd() < 0.5 ? 1 : course), 4 + rnd() * 7, 1.3 + rnd() * 1.4, 0, 0, Math.PI * 2); ctx.fill(); }
        crack(at(8), h - 3, 'rgba(10,6,14,0.55)');
    } else if (pp.style === 'girder') {
        // Rust runs, and a row of lamps or a stencilled number on some
        for (let i = 0; i < w / 22; i++) {
            const rx = at(12), len = 4 + rnd() * (h - 8), g = ctx.createLinearGradient(0, y0 + 4, 0, y0 + 4 + len);
            g.addColorStop(0, 'rgba(176,84,30,0.5)'); g.addColorStop(1, 'rgba(176,84,30,0)');
            ctx.fillStyle = g; ctx.fillRect(rx, y0 + 4, 1.5 + rnd() * 3, len);
        }
        const cx = x0 + w / 2;
        if (variant % 3 === 1 && w > 60) {
            ctx.fillStyle = '#20262e'; ctx.fillRect(cx - 15, mid - 4, 30, 7);
            for (let k = -1; k < 2; k++) { hdSoftDot(ctx, cx + k * 9, mid - 0.5, 6, 0xffb060, 0.6); ctx.fillStyle = '#ffe6b8'; ctx.fillRect(cx + k * 9 - 1.5, mid - 1.8, 3, 2.6); }
        } else if (variant % 3 === 2 && w > 60) {
            ctx.fillStyle = '#39424c'; ctx.fillRect(cx - 13, mid - 5, 26, 8);
            ctx.fillStyle = '#d8dee4'; ctx.font = 'bold 7px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('B-' + (10 + variant * 7), cx, mid - 0.6);
        }
    }
}

function hdCrumbleMarks(ctx, x0, y0, w, h, rnd, color) {
    // Slightly darker, like the classic art's crumbling tell
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(x0, y0, w, h);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < Math.max(2, w / 25); i++) {
        let x = x0 + 4 + rnd() * (w - 8), y = y0 + 1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        while (y < y0 + h - 1) {
            x += (rnd() - 0.5) * 7;
            y += 2 + rnd() * 4;
            ctx.lineTo(x, Math.min(y, y0 + h - 1));
        }
        ctx.stroke();
    }
    // Chipped corners read as "this one is fragile"
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.moveTo(x0, y0 + h); ctx.lineTo(x0 + 6, y0 + h); ctx.lineTo(x0, y0 + h - 5); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x0 + w, y0 + h); ctx.lineTo(x0 + w - 7, y0 + h); ctx.lineTo(x0 + w, y0 + h - 6); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
}

// Moving platform textures, sized to the platform so nothing stretches
function hdPlankTexture(scene, w, h, style) {
    const key = `hd_plank_${style}_${w}x${h}`;
    return hdTexture(scene, key, w, h, (ctx, W, H) => {
        const rnd = hdRandom(4242 + w);
        if (style === 'cloud') {
            hdCloudSurface(ctx, W, 5, H, 0, W);
            return;
        }
        if (style === 'metal') {
            const g = ctx.createLinearGradient(0, 0, 0, H);
            g.addColorStop(0, '#9aa3ad'); g.addColorStop(0.5, '#6b737d'); g.addColorStop(1, '#3b4148');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(0, 0, W, 1);
            ctx.fillStyle = 'rgba(0,0,0,0.5)';
            for (let x = 4; x < W - 2; x += 10) { ctx.fillRect(x, 3, 1.5, 1.5); ctx.fillRect(x, H - 4, 1.5, 1.5); }
            ctx.fillStyle = '#f0b429'; ctx.fillRect(0, H / 2 - 1.5, W, 3);
            ctx.fillStyle = '#1b1b1b';
            for (let x = 0; x < W; x += 8) ctx.fillRect(x, H / 2 - 1.5, 4, 3);
            return;
        }
        const boards = Math.max(2, Math.round(W / 40));
        const bw = W / boards;
        for (let b = 0; b < boards; b++) {
            const bx = b * bw;
            const g = ctx.createLinearGradient(0, 0, 0, H);
            g.addColorStop(0, '#b98a5a'); g.addColorStop(1, '#6e4a2c');
            ctx.fillStyle = g;
            ctx.fillRect(bx + 0.5, 0, bw - 1, H);
            ctx.strokeStyle = 'rgba(70,42,20,0.45)'; ctx.lineWidth = 0.8;
            for (let i = 0; i < 4; i++) {
                const gy = 4 + i * 4 + rnd() * 2;
                ctx.beginPath();
                ctx.moveTo(bx + 2, gy);
                ctx.bezierCurveTo(bx + bw * 0.35, gy + 1.5, bx + bw * 0.65, gy - 1.5, bx + bw - 2, gy);
                ctx.stroke();
            }
            ctx.fillStyle = 'rgba(40,22,10,0.6)';
            ctx.fillRect(bx, 0, 1, H);
        }
        ctx.fillStyle = 'rgba(255,230,190,0.35)'; ctx.fillRect(0, 0, W, 1.5);
        [W * 0.15, W * 0.8].forEach(sx => {
            ctx.fillStyle = '#4a4d55'; ctx.fillRect(sx, 0, 5, H);
            ctx.fillStyle = '#8d929c'; ctx.fillRect(sx, 0, 1, H);
            ctx.fillStyle = '#23252b';
            ctx.fillRect(sx + 1.5, 4, 2, 2); ctx.fillRect(sx + 1.5, H - 6, 2, 2);
        });
    });
}

// ========================
// Framing layers
// ========================

// Blurred near-camera strip along the bottom edge: the depth-of-field layer
function hdForegroundTexture(scene, key, fg) {
    return hdTexture(scene, key, 1024, 46, (ctx, W, H) => {
        const rnd = hdRandom(9901);
        const dark = fg.colors[0], light = fg.colors[1];
        ctx.fillStyle = hdHex(dark);
        ctx.fillRect(0, H - 10, W, 10);
        if (fg.style === 'rocks' || fg.style === 'pipes') {
            for (let x = 0; x < W; x += 30 + rnd() * 60) {
                const s = 10 + rnd() * 26;
                hdWrap(W, off => {
                    if (fg.style === 'pipes') {
                        ctx.fillStyle = hdHex(hdMix(dark, light, rnd()));
                        ctx.fillRect(x + off, H - s, 14, s);
                        ctx.fillRect(x + off - 3, H - s, 20, 4);
                    } else {
                        hdRock(ctx, x + off, H, s, light, dark);
                    }
                });
            }
            return;
        }
        if (fg.style === 'clouds') {
            for (let x = 0; x < W; x += 20 + rnd() * 40) {
                const r = 14 + rnd() * 18;
                hdWrap(W, off => {
                    const g = ctx.createRadialGradient(x + off, H, 0, x + off, H, r);
                    g.addColorStop(0, 'rgba(255,255,255,0.95)');
                    g.addColorStop(1, 'rgba(255,255,255,0)');
                    ctx.fillStyle = g;
                    ctx.fillRect(x + off - r, H - r, r * 2, r);
                });
            }
            return;
        }
        for (let i = 0; i < 160; i++) {
            const x = rnd() * W;
            const bh = 12 + rnd() * 30;
            const lean = (rnd() - 0.5) * 14;
            const c = hdMix(dark, light, rnd());
            hdWrap(W, off => {
                if (fg.style === 'ferns' && i % 8 === 0) {
                    hdFrond(ctx, x + off, H, bh, -Math.PI / 2 + lean * 0.05, c, rnd);
                    return;
                }
                ctx.fillStyle = hdHex(c);
                ctx.beginPath();
                ctx.moveTo(x + off - 3, H);
                ctx.quadraticCurveTo(x + off + lean * 0.3, H - bh * 0.6, x + off + lean, H - bh);
                ctx.quadraticCurveTo(x + off + lean * 0.3 + 1, H - bh * 0.5, x + off + 3, H);
                ctx.fill();
            });
        }
    }, 3);
}

// Out-of-focus elements hanging into the top of the frame
function hdOverhangTexture(scene, key, style) {
    return hdTexture(scene, key, 360, 110, (ctx) => {
        const rnd = hdRandom(1212);
        // Everything grows down from above the frame and thins out to nothing at
        // both ends, so no edge of the picture ever shows
        const env = x => Math.pow(Math.max(0, Math.sin(Math.min(1, Math.max(0, (x - 8) / 344)) * Math.PI)), 0.7);
        if (style === 'branch' || style === 'vines') {
            ctx.strokeStyle = style === 'vines' ? '#10200c' : '#2a1c10';
            ctx.lineCap = 'round';
            const spineY = x => -16 + 42 * Math.sin(x / 360 * Math.PI) + 5 * Math.sin(x * 0.04);
            for (let x = 4; x < 356; x += 3) {
                ctx.lineWidth = 1 + 6 * env(x);
                ctx.beginPath(); ctx.moveTo(x, spineY(x)); ctx.lineTo(x + 3, spineY(x + 3)); ctx.stroke();
            }
            for (let i = 0; i < 7; i++) {       // twigs
                const x = 60 + i * 38 + rnd() * 14, len = (16 + rnd() * 26) * env(x), d = rnd() < 0.5 ? -1 : 1;
                ctx.lineWidth = 2.4;
                ctx.beginPath(); ctx.moveTo(x, spineY(x)); ctx.quadraticCurveTo(x + d * 6, spineY(x) + len * 0.6, x + d * 18, spineY(x) + len); ctx.stroke();
            }
            if (style === 'vines') {
                ctx.lineWidth = 2.2;
                for (let i = 0; i < 10; i++) {
                    const x = 30 + rnd() * 300, len = (30 + rnd() * 62) * env(x), y = spineY(x);
                    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 10, y + len * 0.6, x - 4, y + len); ctx.stroke();
                }
            }
            for (let i = 0; i < 120; i++) {
                const x = 10 + rnd() * 340, k = env(x), y = spineY(x) + (rnd() * rnd() * (style === 'vines' ? 74 : 54) - 4) * k;
                const r = (6 + rnd() * 12) * (0.35 + 0.65 * k);
                ctx.fillStyle = hdHex(hdMix(0x0f200c, 0x2f5c22, rnd()));
                ctx.beginPath();
                ctx.ellipse(x, y, r, r * 0.5, rnd() * Math.PI, 0, Math.PI * 2);
                ctx.fill();
            }
        } else if (style === 'stalactites') {
            ctx.fillStyle = '#07090f';
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(180, 40, 360, 0); ctx.fill();
            for (let x = 20; x < 345; x += 12 + rnd() * 26) {
                const len = (24 + rnd() * 74) * env(x), w = (10 + rnd() * 16) * (0.4 + 0.6 * env(x));
                ctx.beginPath(); ctx.moveTo(x - w / 2, 0); ctx.quadraticCurveTo(x - w * 0.15, len * 0.6, x, len); ctx.quadraticCurveTo(x + w * 0.15, len * 0.6, x + w / 2, 0); ctx.fill();
            }
        } else if (style === 'chains') {
            ctx.strokeStyle = '#0c0a10';
            for (let c = 0; c < 3; c++) {
                const cx = 40 + c * 120 + rnd() * 40;
                const len = 60 + rnd() * 40;
                ctx.lineWidth = 3;
                for (let y = -4; y < len; y += 10) {
                    ctx.beginPath();
                    if ((y / 10) % 2 === 0) ctx.ellipse(cx, y, 3.5, 6, 0, 0, Math.PI * 2);
                    else ctx.ellipse(cx, y, 1.2, 6, 0, 0, Math.PI * 2);
                    ctx.stroke();
                }
                ctx.fillStyle = '#0c0a10';
                ctx.beginPath(); ctx.arc(cx, len + 6, 7, 0, Math.PI * 2); ctx.fill();
            }
        }
    }, 4);
}
