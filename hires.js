// ========================
// Hi-res rendering
// ========================
// The game is laid out in a 1066x600 space. This file renders that space at
// up to twice the pixel density, so everything stays sharp on large and
// high-DPI screens, without changing a single coordinate in the game:
//
//   - the WebGL canvas and renderer are RES times larger (real pixels);
//   - every camera's matrix is multiplied by RES just while it draws, so
//     game code, physics, scrolling and pointer input never see the scale;
//   - text and code-drawn textures are painted at HIRES_BAKE times their size
//     and still report their original width and height.
//
// RES is picked from the size of the window and can drop while playing if the
// device struggles (visuals.js). `?res=1`, `?res=1.5` or `?res=2` forces it.
// The Canvas renderer always runs at 1.

let hiresScale = 1;            // current render scale
let hiresActive = false;       // WebGL and patched
const HIRES_MAX = 2;

const hiresForced = (() => {
    const v = parseFloat(new URLSearchParams(window.location.search).get('res'));
    return v >= 0.5 && v <= HIRES_MAX ? v : null;
})();

// How much larger textures are painted. Decided once, before any texture is
// made; it does not follow later drops in render scale.
const HIRES_BAKE = (() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get('renderer') === 'canvas' || p.get('canvas') === '1') return 1;
    if (hiresForced !== null) return hiresForced > 1 ? 2 : 1;
    const dpr = window.devicePixelRatio || 1;
    const longSide = Math.max(window.screen ? window.screen.width : 0, window.innerWidth) * dpr;
    const lowMemory = typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 2;
    return longSide > 1200 && !lowMemory ? 2 : 1;
})();

function hiresWanted() {
    if (hiresForced !== null) return hiresForced;
    const dpr = window.devicePixelRatio || 1;
    const fit = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H) * dpr;
    // Quarter steps, so resizing a window does not reallocate buffers all the time
    return Math.max(1, Math.min(HIRES_MAX, Math.ceil(fit * 4 - 0.2) / 4));
}

let hiresCap = HIRES_MAX;      // lowered for good when the device cannot keep up

function setHiresScale(scale) {
    if (!hiresActive) return;
    scale = Math.min(scale, hiresForced !== null ? HIRES_MAX : hiresCap);
    const renderer = game.renderer;
    const w = Math.round(VIEW_W * scale), h = Math.round(VIEW_H * scale);
    hiresScale = w / VIEW_W;
    if (renderer.width === w && renderer.height === h) return;
    game.canvas.width = w;
    game.canvas.height = h;
    renderer.resize(w, h);
}

// For devices that cannot keep up; lasts until the page is reloaded
function capHires(scale) {
    hiresCap = Math.min(hiresCap, scale);
    if (hiresForced === null) setHiresScale(hiresWanted());
}

// Called once from preload(), when the renderer exists
function setupHires() {
    const renderer = game.renderer;
    if (hiresActive || !renderer || renderer.type !== Phaser.WEBGL) return;
    hiresActive = true;

    // The scale manager reports the layout size; the renderer keeps real pixels
    game.scale.off(Phaser.Scale.Events.RESIZE, renderer.onResize, renderer);

    const scaleRect = (camera, fn) => {
        const x = camera._x, y = camera._y, w = camera._width, h = camera._height, s = hiresScale;
        camera._x = Math.round(x * s); camera._y = Math.round(y * s);
        camera._width = Math.round(w * s); camera._height = Math.round(h * s);
        fn();
        camera._x = x; camera._y = y; camera._width = w; camera._height = h;
    };
    const pre = renderer.preRenderCamera, post = renderer.postRenderCamera, render = renderer.render;
    renderer.preRenderCamera = function (camera) {
        scaleRect(camera, () => pre.call(this, camera));
    };
    renderer.postRenderCamera = function (camera) {
        scaleRect(camera, () => post.call(this, camera));
    };
    renderer.render = function (scene, children, camera) {
        const m = camera.matrix.matrix, s = hiresScale;
        const saved = [m[0], m[1], m[2], m[3], m[4], m[5]];
        for (let i = 0; i < 6; i++) m[i] *= s;
        render.call(this, scene, children, camera);
        for (let i = 0; i < 6; i++) m[i] = saved[i];
    };

    let timer = null;
    window.addEventListener('resize', () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
            setHiresScale(hiresWanted());
        }, 250);
    });
    if (typeof lowFxMode !== 'undefined' && lowFxMode) hiresCap = 1;
    setHiresScale(hiresWanted());
}

// Makes a texture painted at `bake` times its size report w x h
function hiresFixFrame(texture, w, h, bake) {
    if (bake === 1) return;
    const f = texture.get();
    f.width = f.cutWidth = w;
    f.height = f.cutHeight = h;
    f.halfWidth = Math.floor(w * 0.5);
    f.halfHeight = Math.floor(h * 0.5);
    f.centerX = Math.floor(w / 2);
    f.centerY = Math.floor(h / 2);
    f.data.sourceSize.w = w;
    f.data.sourceSize.h = h;
    f.data.cut.w = w;
    f.data.cut.h = h;
    f.hiresBake = bake;
}

// graphics.generateTexture(), painted at HIRES_BAKE
function hiresGenerate(graphics, key, w, h) {
    if (HIRES_BAKE === 1) { graphics.generateTexture(key, w, h); return; }
    graphics.setScale(HIRES_BAKE);
    graphics.generateTexture(key, Math.ceil(w * HIRES_BAKE), Math.ceil(h * HIRES_BAKE));
    hiresFixFrame(graphics.scene.sys.textures.get(key), w, h, HIRES_BAKE);
}

// Tile sprites copy their frame into a private canvas; teach them to copy all
// the pixels of a larger texture
(function patchTileSprite() {
    if (HIRES_BAKE === 1) return;
    const proto = Phaser.GameObjects.TileSprite.prototype;
    const base = proto.updateTileTexture;
    proto.updateTileTexture = function () {
        const f = this.displayFrame;
        const k = f && f.hiresBake;
        if (!this.dirty || !k || !this.renderer || !this.renderer.gl) return base.call(this);
        const cw = f.cutWidth, ch = f.cutHeight, pw = this.potWidth, ph = this.potHeight;
        f.cutWidth = cw * k; f.cutHeight = ch * k;
        this.potWidth = pw * k; this.potHeight = ph * k;
        base.call(this);
        f.cutWidth = cw; f.cutHeight = ch;
        this.potWidth = pw; this.potHeight = ph;
    };

    // World text is sharp too, unless a style asks for its own resolution
    const factory = Phaser.GameObjects.GameObjectFactory.prototype;
    const text = factory.text;
    factory.text = function (x, y, str, style) {
        const s = style && style.resolution ? style : Object.assign({}, style, { resolution: HIRES_BAKE });
        return text.call(this, x, y, str, s);
    };
})();
