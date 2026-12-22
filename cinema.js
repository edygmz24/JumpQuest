// ========================
// Cinema: light, lens and transitions
// ========================
// The last thing that happens to the world before it reaches the screen. One
// post-processing pipeline on the main camera does all of it, in this order:
//
//   light    dynamic coloured lights, drifting cloud shadows   (1/8 size)
//   bloom    bright areas glow; sun shafts stream past scenery (1/4 and 1/8)
//   lens     shockwave ripples, heat haze, speed blur, colour fringing,
//            background blur behind menus
//   grade    colour grading per world, vignette, film grain, flashes
//
// The HUD and menus sit on their own camera (view.js), so none of this ever
// touches text the player has to read.
//
//   Cinema.attach(scene)              called for every level (hdlook.js, game.js)
//   Cinema.setWorld(name)             picks the look from CINEMA_WORLDS
//   Cinema.shock(x, y, power, radius) ripple from a world position
//   Cinema.punch(amount)              brief colour fringe, 0..1
//   Cinema.flash(color, amount, ms)   tints the whole world for a moment
//   Cinema.kick(amount, ms)           quick zoom in and back, e.g. 0.04
//   Cinema.zoomTo(zoom, ms)           slow zoom that stays until changed
//   Cinema.hold(ms)                   hit-stop: the world freezes for a beat
//   Cinema.letterbox(on)              black film bars
//   Cinema.iris(scene, 'close'|'open', x, y, done)   circle wipe
//   Cinema.brace(amount, ms)   lean in while the camera shakes;  Cinema.holding
//   Cinema.light(obj, { r, color, power, flicker })  a light that follows obj
//   Cinema.spark(x, y, r, color, ms)  a light that flares up and dies away
//
// Everything is safe to call at any time: without WebGL, or in low-FX mode,
// the shader parts do nothing. `Cinema.gentle` is true when the player asked
// for reduced motion or turned "Screen effects" down in the settings.

const CINEMA_MAX_LIGHTS = 28;

// shadow / tint: what dark and bright areas lean towards (1 = unchanged)
// ambient: how much light there is without lamps; null = full daylight
const CINEMA_WORLDS = {
    meadow:      { shadow: [0.94, 1.00, 1.08], tint: [1.05, 1.02, 0.95], sat: 1.14, con: 1.05, bloom: 0.26, thresh: 0.86, shafts: 0.42, sun: [640, 92],  clouds: 0.26, vig: 0.26, vigColor: 0x14203c },
    canyon:      { shadow: [1.00, 0.95, 1.06], tint: [1.08, 1.01, 0.90], sat: 1.12, con: 1.07, bloom: 0.30, thresh: 0.88, shafts: 0.40, sun: [600, 130], clouds: 0.14, haze: 1.0, vig: 0.28, vigColor: 0x3a1c14 },
    canyonNight: { shadow: [0.86, 0.98, 1.16], tint: [0.98, 1.04, 1.06], sat: 1.12, con: 1.06, bloom: 0.75, thresh: 0.46, ambient: 0x8094b8, vig: 0.42, vigColor: 0x02060e },
    cave:        { shadow: [0.88, 0.98, 1.18], tint: [1.00, 1.02, 1.06], sat: 1.22, con: 1.06, bloom: 0.95, thresh: 0.42, ambient: 0x62739c, vig: 0.46, vigColor: 0x01030a },
    fortress:    { shadow: [1.02, 0.90, 1.10], tint: [1.10, 0.99, 0.88], sat: 1.12, con: 1.08, bloom: 0.55, thresh: 0.72, shafts: 0.70, sun: [560, 360], haze: 0.5, vig: 0.36, vigColor: 0x1a0612 },
    castleNight: { shadow: [0.92, 0.92, 1.18], tint: [1.03, 1.00, 1.05], sat: 1.16, con: 1.06, bloom: 0.85, thresh: 0.46, ambient: 0x7f7aa8, vig: 0.44, vigColor: 0x05020e },
    sky:         { shadow: [0.92, 0.98, 1.10], tint: [1.03, 1.01, 0.98], sat: 1.18, con: 1.08, bloom: 0.22, thresh: 0.93, shafts: 0.30, sun: [660, 90],  clouds: 0.12, vig: 0.22, vigColor: 0x1c4a90 },
    machine:     { shadow: [0.90, 0.98, 1.12], tint: [1.07, 1.01, 0.92], sat: 1.10, con: 1.08, bloom: 0.90, thresh: 0.48, ambient: 0x8390a4, haze: 0.35, vig: 0.44, vigColor: 0x04070c },
    jungle:      { shadow: [0.90, 1.02, 1.00], tint: [1.05, 1.05, 0.90], sat: 1.14, con: 1.06, bloom: 0.60, thresh: 0.66, shafts: 0.55, sun: [560, -40], ambient: 0xa9bfa6, clouds: 0.30, vig: 0.36, vigColor: 0x04140a }
};

const CINEMA_HEAD = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 outTexCoord;
uniform sampler2D uMainSampler;
`;

// Keeps only what is bright enough to glow
const CINEMA_FRAG_BRIGHT = CINEMA_HEAD + `
uniform vec2 uTexel;
uniform float uThresh;
void main() {
    vec3 c = texture2D(uMainSampler, outTexCoord + uTexel * vec2(-1.0, -1.0)).rgb
        + texture2D(uMainSampler, outTexCoord + uTexel * vec2(1.0, -1.0)).rgb
        + texture2D(uMainSampler, outTexCoord + uTexel * vec2(-1.0, 1.0)).rgb
        + texture2D(uMainSampler, outTexCoord + uTexel * vec2(1.0, 1.0)).rgb;
    c *= 0.25;
    float l = max(c.r, max(c.g, c.b));
    gl_FragColor = vec4(c * smoothstep(uThresh, uThresh + 0.25, l), 1.0);
}`;

// Smears the bright parts away from the sun: shafts that scenery cuts into
const CINEMA_FRAG_SHAFTS = CINEMA_HEAD + `
uniform vec2 uSun;
uniform float uPower;
void main() {
    vec3 base = texture2D(uMainSampler, outTexCoord).rgb;
    vec2 stepv = (uSun - outTexCoord) / 22.0 * 0.85;
    vec2 p = outTexCoord;
    float decay = 1.0;
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 22; i++) {
        p += stepv;
        sum += texture2D(uMainSampler, clamp(p, 0.0, 1.0)).rgb * decay;
        decay *= 0.93;
    }
    vec2 d = (outTexCoord - uSun) * vec2(1.777, 1.0);
    float fall = 1.0 - smoothstep(0.1, 1.15, length(d));
    gl_FragColor = vec4(base + sum / 22.0 * uPower * fall, 1.0);
}`;

const CINEMA_FRAG_BLUR = CINEMA_HEAD + `
uniform vec2 uDir;
void main() {
    vec4 c = texture2D(uMainSampler, outTexCoord) * 0.227027;
    c += (texture2D(uMainSampler, outTexCoord + uDir * 1.384615) + texture2D(uMainSampler, outTexCoord - uDir * 1.384615)) * 0.316216;
    c += (texture2D(uMainSampler, outTexCoord + uDir * 3.230769) + texture2D(uMainSampler, outTexCoord - uDir * 3.230769)) * 0.070270;
    gl_FragColor = c;
}`;

// Every light in the scene, plus slow cloud shadows, into a small light map.
// Written at half strength so lamps can brighten beyond 1.
const CINEMA_FRAG_LIGHT = CINEMA_HEAD + `
uniform vec4 uLights[${CINEMA_MAX_LIGHTS}];
uniform vec4 uLightColors[${CINEMA_MAX_LIGHTS}];
uniform int uLightCount;
uniform vec3 uAmbient;
uniform float uClouds;
uniform float uTime;
uniform vec2 uScroll;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
    vec2 p = vec2(outTexCoord.x * ${VIEW_W}.0, (1.0 - outTexCoord.y) * ${VIEW_H}.0);
    vec3 light = uAmbient;
    if (uClouds > 0.0) {
        vec2 q = (p + uScroll * 0.6) * vec2(0.0034, 0.008) + vec2(uTime * 0.05, uTime * 0.01);
        float n = noise(q) * 0.65 + noise(q * 2.3 + 7.0) * 0.35;
        float land = smoothstep(230.0, 420.0, p.y);
        light *= 1.0 - uClouds * smoothstep(0.42, 0.72, n) * land;
    }
    for (int i = 0; i < ${CINEMA_MAX_LIGHTS}; i++) {
        if (i >= uLightCount) break;
        vec4 l = uLights[i];
        float d = length(p - l.xy) / l.z;
        float f = clamp(1.0 - d * d, 0.0, 1.0);
        light += uLightColors[i].rgb * (f * f * l.w);
    }
    gl_FragColor = vec4(min(light, vec3(1.45)) * 0.5, 1.0);
}`;

const CINEMA_FRAG_FINAL = CINEMA_HEAD + `
uniform sampler2D uBloomNear;
uniform sampler2D uBloomWide;
uniform sampler2D uLightMap;
uniform sampler2D uSoft;
uniform float uTime;
uniform float uBloom;
uniform float uHaze;
uniform float uSoftMix;
uniform float uFringe;
uniform float uSpeed;
uniform vec2 uFocus;
uniform vec4 uShock[3];
uniform vec3 uShadow;
uniform vec3 uTint;
uniform float uSat;
uniform float uCon;
uniform float uVig;
uniform vec3 uVigColor;
uniform vec4 uFlash;
uniform float uGrain;
const float ASPECT = ${(VIEW_W / VIEW_H).toFixed(5)};
void main() {
    vec2 uv = outTexCoord;
    float fringe = uFringe;
    if (uHaze > 0.0) {
        // Hot air: strongest just above the ground, gone by mid-screen
        float band = (1.0 - smoothstep(0.12, 0.62, uv.y)) * smoothstep(0.02, 0.10, uv.y);
        uv.x += sin(uv.y * 90.0 + uTime * 3.4) * 0.0009 * uHaze * band;
        uv.y += sin(uv.x * 46.0 + uTime * 2.3) * 0.0007 * uHaze * band;
    }
    for (int i = 0; i < 3; i++) {
        vec4 s = uShock[i];
        if (s.w <= 0.0) continue;
        vec2 d = (uv - s.xy) * vec2(ASPECT, 1.0);
        float r = length(d);
        float ring = 1.0 - smoothstep(0.0, 0.07, abs(r - s.z));
        uv -= normalize(d + 0.00001) / vec2(ASPECT, 1.0) * ring * s.w * 0.035;
        fringe += ring * s.w * 0.6;
    }
    vec2 out_ = uv - uFocus;
    float edge = smoothstep(0.12, 0.75, length(out_ * vec2(1.0, 0.8)));
    vec3 c;
    if (uSpeed > 0.01) {
        c = vec3(0.0);
        for (int i = 0; i < 7; i++) {
            c += texture2D(uMainSampler, uv - out_ * (float(i) / 6.0) * 0.055 * uSpeed * edge).rgb;
        }
        c /= 7.0;
    } else {
        c = texture2D(uMainSampler, uv).rgb;
    }
    if (fringe > 0.004) {
        vec2 off = (uv - 0.5) * 0.016 * fringe;
        c.r = texture2D(uMainSampler, uv + off).r;
        c.b = texture2D(uMainSampler, uv - off).b;
    }
    if (uSoftMix > 0.0) c = mix(c, texture2D(uSoft, uv).rgb, uSoftMix);

    c *= texture2D(uLightMap, uv).rgb * 2.0;

    vec3 glow = texture2D(uBloomNear, uv).rgb * 0.6 + texture2D(uBloomWide, uv).rgb * 0.8;
    c += glow * uBloom * (1.0 - c * 0.55);

    // Grade
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(vec3(l), c, uSat);
    c = (c - 0.5) * uCon + 0.5;
    c *= mix(uShadow, uTint, smoothstep(0.1, 0.85, l));
    // Roll bright values off softly instead of clipping them
    c = max(c, 0.0);
    vec3 over = max(c - 0.85, 0.0);
    c = min(c, 0.85) + 0.17 * (1.0 - exp(-over / 0.12));

    vec2 v = outTexCoord - 0.5;
    float vig = smoothstep(0.32, 0.86, length(v * vec2(1.05, 1.0)));
    c = mix(c, uVigColor, vig * uVig * 1.7);
    c = mix(c, uFlash.rgb, uFlash.a);
    float g = fract(sin(dot(outTexCoord * 731.0 + fract(uTime) * 17.0, vec2(12.9898, 78.233))) * 43758.5453);
    c += (g - 0.5) * uGrain;
    gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

// Sizes of the working buffers, relative to the screen: near glow x2, wide
// glow x2, light map, soft focus
const CINEMA_SCALES = [0.25, 0.25, 0.125, 0.125, 0.125, 0.25];

const CinemaPipeline = Phaser.Renderer.WebGL && Phaser.Renderer.WebGL.Pipelines ? class extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
    constructor(game) {
        super({
            game: game,
            name: 'CinemaPipeline',
            renderTarget: [
                { scale: 1, autoResize: true }
            ].concat(CINEMA_SCALES.map(() => ({ width: 1, height: 1 }))),
            shaders: [
                { name: 'final', fragShader: CINEMA_FRAG_FINAL },
                { name: 'bright', fragShader: CINEMA_FRAG_BRIGHT },
                { name: 'shafts', fragShader: CINEMA_FRAG_SHAFTS },
                { name: 'blur', fragShader: CINEMA_FRAG_BLUR },
                { name: 'light', fragShader: CINEMA_FRAG_LIGHT }
            ]
        });
    }

    // Phaser takes a scale for its render targets but allocates them full size,
    // so the small ones are sized here
    fit() {
        const r = this.renderer;
        CINEMA_SCALES.forEach((scale, i) => {
            const t = this.renderTargets[i + 1];
            const w = Math.max(1, Math.round(r.width * scale)), h = Math.max(1, Math.round(r.height * scale));
            if (t.width === w && t.height === h) return;
            r.deleteFramebuffer(t.framebuffer);
            r.deleteTexture(t.texture);
            t.init(w, h);
        });
    }
    onBoot() {
        this.fit();
        this.renderer.on('resize', this.fit, this);
    }
    destroy() {
        if (this.renderer) this.renderer.off('resize', this.fit, this);
        return super.destroy();
    }

    pass(name, source, target, uniforms) {
        const shader = this.shaders.find(s => s.name === name);
        this.setShader(shader);
        if (uniforms) uniforms(shader);
        this.bindAndDraw(source, target, true, false, shader);
    }

    blur(a, b, spread) {      // a -> b -> a
        this.pass('blur', a, b, s => this.set2f('uDir', spread / a.width, 0, s));
        this.pass('blur', b, a, s => this.set2f('uDir', 0, spread / a.height, s));
    }

    onDraw(source) {
        const p = Cinema.params;
        const [, q1, q2, e1, e2, lightMap, soft] = this.renderTargets;
        const gl = this.gl;

        this.pass('light', source, lightMap, s => {
            this.set4fv('uLights', p.lights.slice(), s);
            this.set4fv('uLightColors', p.lightColors.slice(), s);
            this.set1i('uLightCount', p.lightCount, s);
            this.set3f('uAmbient', p.ambient[0], p.ambient[1], p.ambient[2], s);
            this.set1f('uClouds', p.clouds, s);
            this.set1f('uTime', p.time, s);
            this.set2f('uScroll', p.scrollX, p.scrollY, s);
        });

        this.pass('bright', source, q1, s => {
            this.set2f('uTexel', 1 / source.width, 1 / source.height, s);
            this.set1f('uThresh', p.thresh, s);
        });
        let near = q1, spare = q2;
        if (p.shafts > 0.01) {
            this.pass('shafts', q1, q2, s => {
                this.set2f('uSun', p.sun[0] / VIEW_W, 1 - p.sun[1] / VIEW_H, s);
                this.set1f('uPower', p.shafts * 2.6, s);
            });
            near = q2; spare = q1;
        }
        this.blur(near, spare, 1);
        this.pass('blur', near, e1, s => this.set2f('uDir', 1 / near.width, 0, s));
        this.blur(e1, e2, 1.2);
        this.blur(e1, e2, 2.2);

        if (p.soft > 0.01) {
            this.pass('blur', source, soft, s => this.set2f('uDir', 2 / source.width, 0, s));
            this.blur(soft, spare, 1);
            this.blur(soft, spare, 1.8);
        }

        const bind = (unit, target) => {
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, target.texture.webGLTexture);
        };
        this.pass('final', source, null, s => {
            this.set1i('uBloomNear', 1, s);
            this.set1i('uBloomWide', 2, s);
            this.set1i('uLightMap', 3, s);
            this.set1i('uSoft', 4, s);
            bind(1, near); bind(2, e1); bind(3, lightMap); bind(4, p.soft > 0.01 ? soft : near);
            this.set1f('uTime', p.time, s);
            this.set1f('uBloom', p.bloom, s);
            this.set1f('uHaze', p.haze, s);
            this.set1f('uSoftMix', p.soft, s);
            this.set1f('uFringe', p.fringe, s);
            this.set1f('uSpeed', p.speed, s);
            this.set2f('uFocus', p.focus[0] / VIEW_W, 1 - p.focus[1] / VIEW_H, s);
            this.set4fv('uShock', p.shock.slice(), s);
            this.set3f('uShadow', p.shadow[0], p.shadow[1], p.shadow[2], s);
            this.set3f('uTint', p.tint[0], p.tint[1], p.tint[2], s);
            this.set1f('uSat', p.sat, s);
            this.set1f('uCon', p.con, s);
            this.set1f('uVig', p.vig, s);
            this.set3f('uVigColor', p.vigColor[0], p.vigColor[1], p.vigColor[2], s);
            this.set4f('uFlash', p.flash[0], p.flash[1], p.flash[2], p.flash[3], s);
            this.set1f('uGrain', p.grain, s);
        });
        for (let u = 4; u >= 1; u--) {
            gl.activeTexture(gl.TEXTURE0 + u);
            gl.bindTexture(gl.TEXTURE_2D, null);
        }
        gl.activeTexture(gl.TEXTURE0);
    }
} : null;

const Cinema = (() => {
    const rgb = c => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
    const FULL = [1, 1, 1];

    const params = {
        lights: new Float32Array(CINEMA_MAX_LIGHTS * 4), lightColors: new Float32Array(CINEMA_MAX_LIGHTS * 4), lightCount: 0,
        ambient: FULL, clouds: 0, time: 0, scrollX: 0, scrollY: 0,
        thresh: 0.8, bloom: 0.4, shafts: 0, sun: [640, 92],
        haze: 0, soft: 0, fringe: 0, speed: 0, focus: [VIEW_W / 2, VIEW_H / 2],
        shock: new Float32Array(12),
        shadow: FULL, tint: FULL, sat: 1, con: 1, vig: 0.3, vigColor: [0, 0, 0],
        flash: [1, 1, 1, 0], grain: 0.03
    };

    let scene = null, on = false, world = null;
    let lights = [], sparks = [], shocks = [];
    let flash = null, punchAmt = 0, kick = null, baseZoom = 1, zoomTween = null;
    let speedAmt = 0, softAmt = 0, greyAmt = 0;
    let bars = null, wipe = null, held = 0, armed = false, brace = null;

    let calm = localStorage.getItem('jqCalmFx') === 'true';
    const systemCalm = (() => {
        try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
    })();
    const gentle = () => calm || systemCalm;
    const live = () => scene && scene.sys && scene.sys.isActive();
    const low = () => typeof lowFxMode !== 'undefined' && lowFxMode;

    // ---------- setup ----------

    function attach(s) {
        scene = s;
        lights = []; sparks = []; shocks = [];
        flash = null; punchAmt = 0; kick = null; baseZoom = 1;
        if (zoomTween) { zoomTween = null; }
        speedAmt = 0; softAmt = 0; greyAmt = 0; held = 0; brace = null;
        bars = null; wipe = null;
        setWorld('meadow');
        s.tweens.timeScale = 1;
        s.time.timeScale = 1;
        const cam = s.cameras.main;
        on = false;
        if (CinemaPipeline && s.game.renderer.type === Phaser.WEBGL && !low()) {
            const pipes = s.game.renderer.pipelines;
            if (!pipes.postPipelineClasses.has('CinemaPipeline')) pipes.addPostPipeline('CinemaPipeline', CinemaPipeline);
            cam.setPostPipeline('CinemaPipeline');
            on = true;
        }
        s.events.on('postupdate', update);
        s.events.once('shutdown', () => {
            s.events.off('postupdate', update);
            cam.resetPostPipeline();     // frees its buffers and shaders
            if (scene === s) { scene = null; on = false; }
        });
    }

    // Low-FX mode switched on mid-level
    function disable() {
        if (on && scene) scene.cameras.main.removePostPipeline('CinemaPipeline');
        on = false;
    }

    function setWorld(name) {
        world = CINEMA_WORLDS[name] || CINEMA_WORLDS.meadow;
        params.shadow = world.shadow; params.tint = world.tint;
        params.con = world.con; params.thresh = world.thresh;
        params.bloom = world.bloom; params.shafts = world.shafts || 0;
        params.sun = world.sun || [VIEW_W / 2, 0];
        params.clouds = world.clouds || 0;
        params.ambient = world.ambient ? rgb(world.ambient) : FULL;
        params.vigColor = rgb(world.vigColor || 0);
    }

    // ---------- moments ----------

    const shock = (x, y, power, radius) => {
        if (!on || gentle()) return;
        if (shocks.length >= 3) shocks.shift();
        shocks.push({ x, y, power: power === undefined ? 1 : power, radius: radius || 260, t: 0 });
    };
    const punch = amount => { if (!gentle()) punchAmt = Math.max(punchAmt, amount); };
    const flashFn = (color, amount, ms) => {
        flash = { c: rgb(color), a: (amount === undefined ? 0.4 : amount) * (gentle() ? 0.35 : 1), t: 0, ms: ms || 220 };
    };
    const kickFn = (amount, ms) => { if (!gentle()) kick = { a: amount, t: 0, ms: ms || 260 }; };
    function zoomTo(z, ms) {
        if (!live()) return;
        if (zoomTween) zoomTween.stop();
        if (!ms) { baseZoom = z; return; }
        const from = { z: baseZoom };
        zoomTween = scene.tweens.add({ targets: from, z, duration: ms, ease: 'Sine.easeInOut', onUpdate: () => { baseZoom = from.z; } });
    }

    // Hit-stop. The whole simulation stands still: physics, tweens, delayed
    // calls, and game.js skips its update (timers included) while `holding`.
    // Nothing is paused as such, so nothing that listens for a pause reacts.
    function hold(ms) {
        if (!live() || gentle() || low()) return;
        if (held <= 0) armed = false;     // game.js still finishes the frame it began in
        held = Math.max(held, ms);
        scene.physics.world.timeScale = 1e6;
        scene.tweens.timeScale = 0.0001;
        scene.time.timeScale = 0;
    }
    function release() {
        held = 0;
        const w = scene.physics.world;
        w.timeScale = 1;
        w._elapsed = 0;          // or the time held back would be spent in one leap
        scene.tweens.timeScale = 1;
        scene.time.timeScale = 1;
    }

    // Leans in a little for as long as a camera shake lasts, so the edges of
    // screen-fixed backdrops stay out of sight
    function braceFn(amount, ms) {
        if (!brace || brace.a <= amount) brace = { a: amount, t: 0, ms };
    }

    // ---------- lights ----------

    function light(obj, o) {
        const l = { obj, r: o.r || 90, c: rgb(o.color === undefined ? 0xffffff : o.color), power: o.power === undefined ? 0.6 : o.power,
            flicker: o.flicker || 0, dx: o.dx || 0, dy: o.dy || 0, seed: Math.random() * 100 };
        lights.push(l);
        return l;
    }
    function spark(x, y, r, color, ms) {
        if (sparks.length > 10) sparks.shift();
        sparks.push({ x, y, r, c: rgb(color), t: 0, ms: ms || 300 });
    }

    function gatherLights(cam, t) {
        let n = 0;
        const L = params.lights, C = params.lightColors, zoom = cam.zoom, sx = cam.scrollX, sy = cam.scrollY;
        const put = (x, y, fx, fy, r, c, power) => {
            if (n >= CINEMA_MAX_LIGHTS || power <= 0.01) return;
            const px = (x - sx * fx - VIEW_W / 2) * zoom + VIEW_W / 2, py = (y - sy * fy - VIEW_H / 2) * zoom + VIEW_H / 2;
            r *= zoom;
            if (px < -r || px > VIEW_W + r || py < -r || py > VIEW_H + r) return;
            const i = n++ * 4;
            L[i] = px; L[i + 1] = py; L[i + 2] = r; L[i + 3] = power;
            C[i] = c[0]; C[i + 1] = c[1]; C[i + 2] = c[2];
        };
        const dark = !!world.ambient;
        // The hero carries a warm light in dark worlds
        if (dark && player && player.active) {
            put(player.x, player.y - 14, 1, 1, 290, [1, 0.93, 0.8], 0.46);
        }
        for (let i = sparks.length - 1; i >= 0; i--) {
            const s = sparks[i], k = 1 - s.t / s.ms;
            put(s.x, s.y, 1, 1, s.r * (0.7 + 0.3 * k), s.c, k * (dark ? 0.9 : 0.35));
        }
        lights = lights.filter(l => l.obj.scene);
        if (dark) {
            lights.forEach(l => {
                const o = l.obj;
                if (!o.visible || o.alpha <= 0.02) return;
                const f = l.flicker ? 1 - l.flicker * (0.5 + 0.5 * Math.sin(t * 11 + l.seed) * Math.sin(t * 7.3 + l.seed * 2)) : 1;
                put(o.x + l.dx, o.y + l.dy, o.scrollFactorX, o.scrollFactorY, l.r, l.c, l.power * f);
            });
            // Coins last: there can be many, and they are the least missed
            for (let i = 0; i < coinRects.length && n < CINEMA_MAX_LIGHTS; i++) {
                const r = coinRects[i].rect;
                if (r && r.scene && r.alpha > 0.1) put(r.x, r.y, 1, 1, 62, [1, 0.8, 0.35], 0.42 * r.alpha);
            }
        }
        params.lightCount = n;
    }

    // ---------- per frame ----------

    function update() {
        if (!scene) return;
        const dt = Math.min(0.05, scene.game.loop.delta / 1000), ms = dt * 1000;
        const cam = scene.cameras.main;
        const t = params.time = (params.time + dt) % 1000;
        const calmNow = gentle();
        const ease = (v, to, rate) => v + (to - v) * (1 - Math.exp(-rate * dt));

        if (held > 0) {
            armed = true;
            held -= scene.game.loop.delta;
            if (held <= 0) release();
        }

        // Zoom: slow moves plus quick kicks. Never below 1, which would show
        // the edges of screen-fixed backdrops.
        let z = baseZoom;
        if (kick) {
            kick.t += ms;
            const k = Math.min(1, kick.t / kick.ms);
            z += kick.a * Math.sin(Math.min(1, k * 3) * Math.PI / 2) * (1 - k) * (1 - k);
            if (k >= 1) kick = null;
        }
        if (brace) {
            brace.t += ms;
            z = Math.max(z, 1 + brace.a * Math.min(1, brace.t / 40, Math.max(0, 1 + (brace.ms - brace.t) / 160)));
            if (brace.t > brace.ms + 160) brace = null;
        }
        z = Math.max(1, z);
        if (Math.abs(cam.zoom - z) > 0.0001) cam.setZoom(z);

        if (bars) bars.update(dt);

        if (on && low()) disable();
        if (!on) return;

        params.scrollX = cam.scrollX; params.scrollY = cam.scrollY;
        sparks.forEach(s => { s.t += ms; });
        sparks = sparks.filter(s => s.t < s.ms);
        gatherLights(cam, t);

        const S = params.shock;
        S.fill(0);
        shocks.forEach(s => { s.t += dt / 0.55; });
        shocks = shocks.filter(s => s.t < 1);
        shocks.forEach((s, i) => {
            const e = 1 - (1 - s.t) * (1 - s.t);
            S[i * 4] = ((s.x - cam.scrollX - VIEW_W / 2) * cam.zoom + VIEW_W / 2) / VIEW_W;
            S[i * 4 + 1] = 1 - ((s.y - cam.scrollY - VIEW_H / 2) * cam.zoom + VIEW_H / 2) / VIEW_H;
            S[i * 4 + 2] = e * s.radius / VIEW_H;
            S[i * 4 + 3] = s.power * (1 - s.t);
        });

        punchAmt = ease(punchAmt, 0, 7);
        params.fringe = punchAmt;

        // Speed: a dash, a fast run in full flow, or a long fall
        let want = 0;
        if (player && player.body && !isPaused && !gameOver && !levelComplete) {
            const v = Math.abs(player.body.velocity.x);
            if (isDashing) want = 1;
            else if (isPounding) want = 0.7;
            else if (v > 260) want = Math.min(0.8, (v - 260) / 260);
            else if (typeof flowTier !== 'undefined' && flowTier >= 2 && v > 180) want = 0.28;
            params.focus = [
                (player.x - cam.scrollX - VIEW_W / 2) * cam.zoom + VIEW_W / 2,
                (player.y - cam.scrollY - VIEW_H / 2) * cam.zoom + VIEW_H / 2];
        }
        speedAmt = ease(speedAmt, calmNow ? 0 : want, want > speedAmt ? 22 : 7);
        params.speed = speedAmt < 0.01 ? 0 : speedAmt;

        // The world falls out of focus behind menus, and loses its colour on
        // the last life and at game over
        const menuOpen = typeof UI !== 'undefined' && UI.top && UI.top() && UI.top().cinemaBlur !== false && UI.isOpen();
        softAmt = ease(softAmt, menuOpen ? 1 : 0, 9);
        params.soft = softAmt < 0.02 ? 0 : softAmt;
        greyAmt = ease(greyAmt, gameOver ? 0.85 : 0, 3);
        params.sat = world.sat * (1 - greyAmt);
        params.vig = world.vig + greyAmt * 0.25;
        params.haze = calmNow ? 0 : (world.haze || 0);
        params.grain = calmNow ? 0 : 0.02;

        if (flash) {
            flash.t += ms;
            const k = 1 - flash.t / flash.ms;
            if (k <= 0) { flash = null; params.flash = [1, 1, 1, 0]; }
            else params.flash = [flash.c[0], flash.c[1], flash.c[2], flash.a * k * k];
        }
    }

    // ---------- film bars and wipes (HUD camera, so they cover everything) ----------

    function letterbox(show) {
        if (!live()) return;
        if (!bars) {
            if (!show) return;
            const mk = y => wideUI(scene.add.rectangle(VIEW_W / 2, y, VIEW_W + 4, 54, 0x000000)).setScrollFactor(0).setDepth(90);
            const top = mk(-27), bottom = mk(VIEW_H + 27);
            bars = { k: 0, to: 0, update(dt) {
                this.k += (this.to - this.k) * (1 - Math.exp(-7 * dt));
                top.y = -27 + 54 * this.k; bottom.y = VIEW_H + 27 - 54 * this.k;
                top.setVisible(this.k > 0.01); bottom.setVisible(this.k > 0.01);
            } };
        }
        bars.to = show ? 1 : 0;
    }

    // A circle that closes on (or opens from) a screen position
    function iris(s, dir, x, y, done) {
        if (wipe) { wipe.g.destroy(); wipe = null; }
        const g = wideUI(s.add.graphics()).setScrollFactor(0).setDepth(6000);
        const far = Math.hypot(Math.max(x, VIEW_W - x), Math.max(y, VIEW_H - y)) + 10;
        const state = { r: dir === 'close' ? far : 0 };
        const draw = () => {
            g.clear();
            const w = far + 60;
            g.lineStyle(w, 0x05070f, 1);
            g.beginPath();
            g.arc(x, y, state.r + w / 2, 0, Math.PI * 2, false, 0.004);
            g.strokePath();
            if (state.r > 4) {
                g.lineStyle(3, 0xffc93c, 0.9);
                g.strokeCircle(x, y, state.r);
            }
        };
        draw();
        wipe = { g };
        // Runs on the clock, not on tweens: hit-stop must not stretch it
        const total = dir === 'close' ? 330 : 430;
        let at = 0, finished = false;
        const step = () => {
            if (finished) return;
            at += Math.min(50, s.game.loop.delta);
            const k = Math.min(1, at / total);
            state.r = dir === 'close' ? far * (1 - k) * (1 - k) : far * k * k;
            draw();
            if (k < 1) return;
            finished = true;
            s.events.off('postupdate', step);
            if (dir === 'open') { g.destroy(); wipe = null; }
            if (done) done();
        };
        s.events.on('postupdate', step);
        s.events.once('shutdown', () => { finished = true; s.events.off('postupdate', step); });
    }

    return {
        params, attach, disable, setWorld, shock, punch, flash: flashFn, kick: kickFn, zoomTo, hold,
        light, spark, letterbox, iris, brace: braceFn,
        get holding() { return armed && held > 0; },
        get active() { return on; },
        get dark() { return !!(world && world.ambient); },
        get gentle() { return gentle(); },
        get calm() { return calm; },
        setCalm(v) { calm = !!v; localStorage.setItem('jqCalmFx', String(calm)); }
    };
})();
