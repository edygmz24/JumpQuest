// ========================
// UI kit: the shared look and behaviour of every menu ("storybook arcade")
// ========================
// One global, `UI`. Everything it draws is code-drawn (no image or font
// files), sits on the HUD camera in full-width 1066x600 coordinates
// (obj.wideUI = true, scrollFactor 0, see view.js) and works on the Canvas
// renderer too (no postFX / preFX).
//
// ---- Screens -----------------------------------------------------------
//   const s = UI.screen(scene, {
//       id: 'shop',             // name, for tests and debugging
//       depth: 2000,            // base depth; parts use depth .. depth+9
//       backdrop: 'solid',      // 'dim' (level shows through), 'solid', or false
//       modal: true,            // swallow clicks behind it (default true)
//       onBack: () => s.close(() => showMainMenu(scene)),   // Esc, and back buttons
//       onKey: (event) => false,   // optional: runs before default navigation,
//                                  // return true when it handled the key
//       enter: 'slide'          // 'slide' (default), 'fade' or 'pop'
//   });
//   s.title(VIEW_W / 2, 48, 'SHOP', { ribbon: true });
//   s.panel(VIEW_W / 2, 300, 520, 360, { header: 'COLORS', accent: 'nav' });
//   s.button(VIEW_W / 2, 520, 'Back', { role: 'neutral', icon: 'back', onClick: () => s.onBack() });
//   s.hintBar([['ARROWS', 'Move'], ['ENTER', 'Select'], ['ESC', 'Back']]);
//   s.open();                   // call right after building
//   menuObjects.push({ destroy: () => s.destroy() });   // so clearMenuObjects() closes it too
//
//   All x, y are the CENTRE of the element, in 1066x600 screen coordinates
//   (VIEW_W / 2 is the middle). Labels take opts.align 'left' | 'center' | 'right'.
//
// ---- Builders (each adds the object to the screen and returns it) -------
//   s.panel(x, y, w, h, { header, accent: role, fill: 'dark' })
//   s.title(x, y, text, { ribbon: true, size, color })  -> .setText(t)
//   s.label(x, y, text, { style: 'body'|'small'|'caps'|'value'|'mono',
//                         color: role or css colour, align, size, wrap: px })   -> Phaser Text
//   s.button(x, y, text, { role: 'go'|'nav'|'mode'|'danger'|'neutral',
//                          size: 'xl'|'lg'|'md'|'sm', icon, iconColor, width, enabled,
//                          locked (grey with a lock icon), default: true, onClick(button) })
//        -> a Container with setLabel(t), setRole(r), setEnabled(b), setVisible(b), .record
//        default: true marks the item focused first (else the first enabled one)
//   s.iconButton(x, y, icon, { role, size: px, label: 'Close', enabled, default, onClick })
//        round key; `label` names it for tests and the inventory
//   s.toggle(x, y, label, value, onChange(bool), { width })    -> .value, .setValue(v)
//   s.slider(x, y, w, value01, onChange(v), { label, showValue })  -> .value, .setValue(v)
//        drag the handle, click the track, or Left / Right (5% steps) while focused
//   s.tabs(x, y, ['A', 'B'], activeIndex, onChange(i), { label })  -> .index, .setActive(i)
//        (its focus record is labelled opts.label or 'A / B'; each tab is clickable)
//        Left / Right switch tabs while the strip is focused
//   s.card(x, y, w, h, { label, sub, icon, iconColor, right, state: 'normal'|'selected'|'locked'|'owned',
//                        enabled, default, onClick(card) })
//        -> Container; card.add(child) puts your own objects inside (local coords,
//           0,0 = card centre); card.setState(s); card.setEnabled(b)
//        A 'locked' card is focusable but its onClick does not run (enabled false)
//        unless you pass enabled: true.
//   s.stat(x, y, icon, text, { color, mono, align })   icon + value chip   -> .setText(t)
//   s.icon(x, y, name, size, color)         see UI.ICONS; returns an Image
//   s.scrollList(x, y, w, h, { rowHeight, gap })
//        -> list.addRow(label, { sub, icon, right, rightColor, state, onClick }) -> card
//           list.addCard(h, cardOpts) -> card (empty, fill it with card.add)
//           list.clear(); list.scrollToRow(i)
//        Mouse wheel, Up / Down keep the focused row in view, scroll bar on the right.
//   s.hintBar('text' or [['ESC', 'Back'], ...])
//   s.onUpdate((t, dt) => {})       runs every frame until the screen is destroyed
//                                   (t = ms the screen has existed, dt in seconds)
//   s.add(anyPhaserObject, layer, { noAnim: true })
//                                   adopt a custom object (wideUI, scrollFactor 0,
//                                   destroyed with the screen); returns it. noAnim keeps
//                                   it out of the enter / leave animation. Layer is
//                                   added to the screen depth: 0 backdrop, 1 panels,
//                                   3 text and icons (default), 4 controls, 5 hint bar, 6 rings
//   s.focusable(obj, { label, onActivate, onFocus, onBlur, onLeft, onRight, default })
//        register a custom object for keyboard focus (the kit draws the gold ring)
//
// ---- Lifecycle ---------------------------------------------------------
//   s.open()        enter animation, then input is enabled
//   s.onBack()      runs opts.onBack (what Esc does)
//   s.close(cb)     leave animation (120 ms), destroys everything, then cb()
//   s.destroy()     remove at once, no animation (safe to call twice)
//   s.setFocus(el)  el = a builder result or its record
//   s.rebuild(fn)   swap content with a cross-fade: objects made inside the
//                   previous rebuild(fn) fade out, fn() builds the new ones
//   Elements added after open() animate in by themselves and join focus.
//   s.opaque = true tells the kit the screen covers the world completely, so the
//   main camera is not drawn while it is open ('solid' backdrops set it).
//   s.id, s.focusables (records: { label, enabled, visible, x, y, kind }),
//   s.focused (the focused record) are readable from tests.
//
// ---- Input -------------------------------------------------------------
//   Arrows move focus to the nearest item that way (wrapping); Space / Enter
//   activate; Esc calls onBack. The mouse moves the same focus. Only the top
//   screen gets keys and clicks; closing it returns focus to where it was.
//   Input is ignored while a screen animates in or out.
//
// ---- Other -------------------------------------------------------------
//   UI.theme        colours, fonts, sizes, depths, timings (the only place they live)
//   UI.theme.motion false with ?nomotion=1 or prefers-reduced-motion: no tweens
//   UI.toast(scene, { icon, iconColor, title, body, key, position: 'top'|'bottom',
//                     duration, accent, belowHud: true (clear the gameplay HUD row),
//                     offsetY, onClose() }) -> { close() }   non-modal banner;
//                     the key chip grows with its text
//   UI.icon(scene, name, size, color) -> Image (code-drawn once into a cached texture)
//   UI.drawIcon(graphics, name, size, color, x, y) draws one into your own Graphics
//   UI.later(scene, ms, fn)   run fn after ms (at once when motion is off): timed reveals
//   UI.burst(scene, x, y, color, count, speed, depth)   confetti at a screen position
//   UI.quiet()      true when ambient motion should rest (motion off, or Cinema.gentle)
//   UI.paint(scene, key, w, h, draw(ctx))   cached canvas texture with 0,0 in its centre
//   UI.isOpen()     true while any modal kit screen is open (or closing)
//   UI.top()        the top screen or null
//   UI.reset(scene) called from create(): drops every screen, toast and listener
//   UI.showStyleSheet(scene)   every component (open with ?uikit=1)
//
// ---- Notes for converting a screen ---------------------------------------
//   - game.js already ignores Esc / R and skips update() while UI.isOpen(),
//     and closing a screen sets wasJumpPressed so a held Space does not jump.
//   - The legacy 800px menu camera (view.js) draws before the HUD camera, so
//     old-style objects always appear BELOW kit screens whatever their depth.
//     Convert a screen together with the popups it opens. While a modal kit
//     screen is open the kit turns off input on that camera.
//   - Camera fade / shake / zoom on the main camera do not move kit screens.
//     The world blurs behind an open modal screen (cinema.js); set
//     screen.cinemaBlur = false to keep it sharp.
//   - Panels, buttons, cards and icons are painted once per size and state into
//     cached textures (UI.paint); only small parts that change are live Graphics.

const UI = (() => {
    const params = new URLSearchParams(window.location.search);
    let reducedMotion = false;
    try {
        reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) { /* old browser */ }

    const role = (base, light, lip, ink, text) => ({ base, light, lip, ink, text: text || '#ffffff' });

    const theme = {
        motion: params.get('nomotion') !== '1' && !reducedMotion,
        font: '"Trebuchet MS", "Segoe UI", system-ui, sans-serif',
        fontMono: '"Consolas", "Menlo", "DejaVu Sans Mono", monospace',
        textResolution: 2,
        roles: {
            go: role(0x43b649, 0x5ccf62, 0x2a7d32, '#1d5a24'),
            nav: role(0x3b82e0, 0x5a9cf2, 0x2457a3, '#173f7a'),
            mode: role(0xf0a030, 0xffb94e, 0xb26d12, '#7a4705'),
            danger: role(0xe04a4a, 0xf26464, 0x9e2c30, '#6e1a1d'),
            neutral: role(0x5b6b88, 0x7183a3, 0x3a4660, '#262f42'),
            disabled: role(0x464e5e, 0x4d5667, 0x2f3542, '#20252f', '#8d97a8')
        },
        color: {
            gold: 0xffc93c, goldDeep: 0xc98a12,
            pink: 0xff6fae, cyan: 0x5fe0ff,
            ink: 0x0a1226,                 // outlines, shadows, icon outlines
            backdrop: 0x0b1533,
            panel: 0x1c2b4f, panelHi: 0x2f4677, panelDark: 0x131f3b, panelOutline: 0x0a1226,
            card: 0x25375f, cardHi: 0x2f4575, cardLocked: 0x1a2440,
            ribbon: 0xc8394a, ribbonDark: 0x8c2333,
            chip: 0x0d1730,
            white: 0xffffff, black: 0x000000,
            keyCap: 0xe8eefb, keyCapEdge: 0x8a9bbb,          // key hint chips
            track: 0x2a3654, trackOff: 0x3a4660,             // slider track, switch when off
            knobShade: 0xd5ddeb, scrollThumb: 0x8fa6d1,
            iconDisabled: 0x9aa3b2, lockBadge: 0xc9d2e3,
            ferrule: 0xd7dde8, clockFace: 0xf1f5ff, pin: 0xe04a4a, mapPaper: 0xe9d9a6   // icon details
        },
        text: {
            light: '#f1f5ff', dim: '#aebddb', caps: '#b7caea', dark: '#0a1226', white: '#ffffff', black: '#000000',
            off: '#9aa6bd',
            gold: '#ffc93c', pink: '#ff6fae', cyan: '#5fe0ff',
            go: '#6fe075', nav: '#7cb4ff', mode: '#ffbf5a', danger: '#ff7a7a', neutral: '#b6c2d9'
        },
        size: {
            title: 44, ribbon: 30, body: 17, small: 14, caps: 13, value: 22, mono: 18,
            header: 18, tab: 16, stat: 18, sliderValue: 16, switchText: 12, keyChip: 12, iconName: 10,
            cardLabel: 14, rowLabel: 17, cardSub: 13, rowRight: 16, toastTitle: 19, toastBody: 15
        },
        button: {
            xl: { h: 68, font: 31, minW: 300, r: 19, lip: 7, icon: 30, pad: 34 },
            lg: { h: 56, font: 24, minW: 240, r: 14, lip: 6, icon: 24, pad: 28 },
            md: { h: 46, font: 19, minW: 180, r: 12, lip: 5, icon: 20, pad: 22 },
            sm: { h: 36, font: 15, minW: 110, r: 10, lip: 4, icon: 16, pad: 16 }
        },
        radius: { panel: 14, card: 12, chip: 16, row: 12, tab: 11, list: 12, keyChip: 6 },
        touchMinHit: 44,
        depth: { menu: 2000, popup: 2010, toast: 2500 },
        toastBelowHud: 50,
        time: {
            backdrop: 150, enter: 220, stagger: 25, leave: 120, fade: 150, pulse: 560,
            sink: 50, press: 90, bounce: 160, knob: 140, scroll: 160, deny: 45,
            toastIn: 320, toastOut: 200, toast: 3000, drift: 16000, spring: 260, sheen: 700, sheenGap: 2200
        },
        lift: 3
    };

    const ICONS = ['star', 'starEmpty', 'coin', 'gem', 'gemEmpty', 'lock', 'trophy', 'gear', 'brush', 'clock',
        'bolt', 'infinity', 'sun', 'play', 'back', 'close', 'check', 'heart', 'map', 'crown', 'speaker', 'speakerOff'];

    // ---------- small helpers ----------

    const css = n => '#' + (n >>> 0).toString(16).padStart(6, '0').slice(-6);
    const isTouch = () => typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
    const calmFx = () => typeof Cinema !== 'undefined' && !!Cinema.gentle;
    const quiet = () => !theme.motion || calmFx();
    const sound = name => { if (typeof playSound === 'function') playSound(name); };
    const roleOf = name => theme.roles[name] || theme.roles.neutral;
    const textColor = c => {
        if (c === undefined || c === null) return theme.text.light;
        if (typeof c === 'number') return css(c);
        if (theme.text[c]) return theme.text[c];
        return c;
    };
    const numColor = c => {
        if (typeof c === 'number') return c;
        if (theme.color[c] !== undefined) return theme.color[c];
        if (theme.roles[c]) return theme.roles[c].base;
        if (typeof c === 'string' && c[0] === '#') return parseInt(c.slice(1), 16);
        return theme.color.white;
    };
    const shade = (c, f) => {      // f < 0 darkens, > 0 lightens
        const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
        const m = v => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)));
        return (m(r) << 16) | (m(g) << 8) | m(b);
    };
    const clampR = (r, w, h) => Math.max(0, Math.min(r, w / 2, h / 2));

    function textStyle(size, color, extra) {
        return Object.assign({
            fontFamily: theme.font, fontSize: size + 'px', fontStyle: 'bold',
            color: textColor(color), resolution: theme.textResolution
        }, extra || {});
    }

    // Sets scroll factor 0 on an object and everything inside it (input hit
    // tests on container children use the child's own scroll factor).
    function fix(obj) {
        if (!obj) return obj;
        if (obj.setScrollFactor) obj.setScrollFactor(0, 0);
        if (obj.list && obj.type === 'Container') obj.list.forEach(fix);
        return obj;
    }

    // A container whose add() also fixes the scroll factor of what is added
    function box(scene, x, y) {
        const c = scene.add.container(x, y);
        const add = c.add.bind(c);
        c.add = (child) => { add(child); (Array.isArray(child) ? child : [child]).forEach(fix); return c; };
        return c;
    }

    // ---------- icons ----------

    // A pen draws each shape twice: pass 0 is the dark outline (shapes grown
    // by `o`), pass 1 the colour. Details only draw in pass 1.
    function pen(g, s, color, pass) {
        const o = Math.max(1.2, s / 14), ink = theme.color.ink;
        const col = c => pass === 0 ? ink : (c === undefined ? color : c);
        const p = {
            o: o, pass: pass,
            poly(pts, c) {
                g.fillStyle(col(c), 1);
                g.fillPoints(pts, true);
                if (pass === 0) { g.lineStyle(o * 2, ink, 1); g.strokePoints(pts, true, true); }
            },
            circle(x, y, r, c) { g.fillStyle(col(c), 1); g.fillCircle(x, y, pass === 0 ? r + o : r); },
            rect(x, y, w, h, r, c) {
                const e = pass === 0 ? o : 0;
                g.fillStyle(col(c), 1);
                g.fillRoundedRect(x - e, y - e, w + 2 * e, h + 2 * e, clampR((r || 0) + e, w + 2 * e, h + 2 * e));
            },
            line(x1, y1, x2, y2, w, c) {
                const ww = pass === 0 ? w + 2 * o : w;
                g.lineStyle(ww, col(c), 1);
                g.lineBetween(x1, y1, x2, y2);
                g.fillStyle(col(c), 1);
                g.fillCircle(x1, y1, ww / 2);
                g.fillCircle(x2, y2, ww / 2);
            },
            polyline(pts, w, c) { for (let i = 0; i < pts.length - 1; i++) p.line(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, w, c); },
            arc(x, y, r, a1, a2, w, c) {
                const ww = pass === 0 ? w + 2 * o : w;
                g.lineStyle(ww, col(c), 1);
                g.beginPath(); g.arc(x, y, r, a1, a2, false); g.strokePath();
                g.fillStyle(col(c), 1);
                g.fillCircle(x + Math.cos(a1) * r, y + Math.sin(a1) * r, ww / 2);
                g.fillCircle(x + Math.cos(a2) * r, y + Math.sin(a2) * r, ww / 2);
            },
            ring(x, y, r, w, c) {
                g.lineStyle(pass === 0 ? w + 2 * o : w, col(c), 1);
                g.strokeCircle(x, y, r);
            },
            detail(fn) { if (pass === 1) fn(); }
        };
        return p;
    }

    const V = (x, y) => ({ x: x, y: y });
    function starPts(r, inner) {
        const pts = [];
        for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 === 0 ? r : r * inner;
            pts.push(V(Math.cos(a) * rr, Math.sin(a) * rr + r * 0.06));
        }
        return pts;
    }
    function gemPts(r) {
        return [V(-0.5 * r, -0.62 * r), V(0.5 * r, -0.62 * r), V(0.95 * r, -0.15 * r), V(0, 0.9 * r), V(-0.95 * r, -0.15 * r)];
    }
    function heartPts(r) {
        const pts = [];
        for (let i = 0; i < 40; i++) {
            const t = i / 40 * Math.PI * 2;
            const x = 16 * Math.pow(Math.sin(t), 3);
            const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
            pts.push(V(x / 17 * r, (y + 1.5) / 17 * r));
        }
        return pts;
    }

    // Each icon: (pen, r = half size, color). Drawn centred on 0,0.
    const DRAW = {
        star(P, r) { P.poly(starPts(r, 0.5)); P.detail(() => P.poly(starPts(r * 0.42, 0.5).map(p => V(p.x - r * 0.12, p.y - r * 0.14)), shade(P.c, 0.45))); },
        starEmpty(P, r) {
            const pts = starPts(r * 0.9, 0.5);
            P.poly(pts, theme.color.ink);
            P.detail(() => { P.g.lineStyle(Math.max(1.5, r / 5), P.c, 1); P.g.strokePoints(pts, true, true); });
        },
        coin(P, r) {
            P.circle(0, 0, r);
            P.detail(() => {
                P.circle(0, 0, r * 0.7, shade(P.c, -0.18));
                P.g.fillStyle(shade(P.c, 0.35), 1);
                P.g.fillRoundedRect(-r * 0.13, -r * 0.42, r * 0.26, r * 0.84, r * 0.12);
            });
        },
        gem(P, r) {
            P.poly(gemPts(r));
            P.detail(() => {
                P.poly([V(-0.5 * r, -0.62 * r), V(0.5 * r, -0.62 * r), V(0.95 * r, -0.15 * r), V(-0.95 * r, -0.15 * r)], shade(P.c, 0.35));
                P.poly([V(-0.3 * r, -0.15 * r), V(0.3 * r, -0.15 * r), V(0, 0.9 * r)], shade(P.c, 0.15));
            });
        },
        gemEmpty(P, r) {
            const pts = gemPts(r * 0.9);
            P.poly(pts, theme.color.ink);
            P.detail(() => { P.g.lineStyle(Math.max(1.5, r / 5), P.c, 1); P.g.strokePoints(pts, true, true); });
        },
        lock(P, r) {
            P.arc(0, -0.2 * r, 0.42 * r, Math.PI, 0, r * 0.22);
            P.line(-0.42 * r, -0.2 * r, -0.42 * r, 0, r * 0.22);
            P.line(0.42 * r, -0.2 * r, 0.42 * r, 0, r * 0.22);
            P.rect(-0.75 * r, -0.08 * r, 1.5 * r, 1.0 * r, r * 0.2);
            P.detail(() => { P.circle(0, 0.32 * r, 0.15 * r, theme.color.ink); P.line(0, 0.35 * r, 0, 0.6 * r, r * 0.14, theme.color.ink); });
        },
        trophy(P, r) {
            P.arc(-0.55 * r, -0.4 * r, 0.3 * r, Math.PI * 0.5, Math.PI * 1.5, r * 0.16);
            P.arc(0.55 * r, -0.4 * r, 0.3 * r, -Math.PI * 0.5, Math.PI * 0.5, r * 0.16);
            P.poly([V(-0.65 * r, -0.85 * r), V(0.65 * r, -0.85 * r), V(0.5 * r, -0.05 * r), V(0.12 * r, 0.25 * r), V(-0.12 * r, 0.25 * r), V(-0.5 * r, -0.05 * r)]);
            P.rect(-0.14 * r, 0.2 * r, 0.28 * r, 0.4 * r, 0);
            P.rect(-0.55 * r, 0.55 * r, 1.1 * r, 0.32 * r, r * 0.08);
            P.detail(() => P.poly([V(-0.42 * r, -0.72 * r), V(-0.2 * r, -0.72 * r), V(-0.24 * r, -0.2 * r), V(-0.34 * r, -0.28 * r)], shade(P.c, 0.45)));
        },
        gear(P, r) {
            const pts = [], teeth = 8;
            for (let i = 0; i < teeth * 4; i++) {
                const a = (i / (teeth * 4)) * Math.PI * 2 - Math.PI / (teeth * 4) * 1.5;
                const rr = (i % 4 === 0 || i % 4 === 1) ? r : r * 0.74;
                pts.push(V(Math.cos(a) * rr, Math.sin(a) * rr));
            }
            P.poly(pts);
            P.detail(() => P.circle(0, 0, r * 0.3, theme.color.ink));
        },
        brush(P, r) {
            P.line(0.72 * r, -0.72 * r, 0.05 * r, -0.05 * r, r * 0.26, theme.color.goldDeep);
            P.poly([V(-0.05 * r, -0.25 * r), V(0.25 * r, 0.05 * r), V(-0.05 * r, 0.42 * r), V(-0.45 * r, 0.05 * r)], theme.color.ferrule);
            P.poly([V(-0.4 * r, 0.02 * r), V(0.0, 0.4 * r), V(-0.35 * r, 0.85 * r), V(-0.92 * r, 0.92 * r), V(-0.85 * r, 0.35 * r)]);
        },
        clock(P, r) {
            P.circle(0, 0, r);
            P.detail(() => {
                P.circle(0, 0, r * 0.78, theme.color.clockFace);
                P.line(0, 0, 0, -r * 0.5, r * 0.16, theme.color.ink);
                P.line(0, 0, r * 0.38, r * 0.1, r * 0.16, theme.color.ink);
            });
        },
        bolt(P, r) { P.poly([V(0.25 * r, -r), V(-0.6 * r, 0.12 * r), V(-0.05 * r, 0.12 * r), V(-0.3 * r, r), V(0.62 * r, -0.2 * r), V(0.06 * r, -0.2 * r)]); },
        infinity(P, r) {
            const pts = [];
            for (let i = 0; i <= 48; i++) {
                const t = i / 48 * Math.PI * 2, d = 1 + Math.sin(t) * Math.sin(t);
                pts.push(V(r * 0.95 * Math.cos(t) / d, r * 0.95 * Math.sin(t) * Math.cos(t) / d));
            }
            P.polyline(pts, r * 0.26);
        },
        sun(P, r) {
            for (let i = 0; i < 8; i++) {
                const a = i * Math.PI / 4;
                P.line(Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66, Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, r * 0.2);
            }
            P.circle(0, 0, r * 0.48);
        },
        play(P, r) { P.poly([V(-0.5 * r, -0.75 * r), V(0.8 * r, 0), V(-0.5 * r, 0.75 * r)]); },
        back(P, r) { P.poly([V(-0.9 * r, 0), V(-0.1 * r, -0.75 * r), V(-0.1 * r, -0.3 * r), V(0.85 * r, -0.3 * r), V(0.85 * r, 0.3 * r), V(-0.1 * r, 0.3 * r), V(-0.1 * r, 0.75 * r)]); },
        close(P, r) { P.line(-0.6 * r, -0.6 * r, 0.6 * r, 0.6 * r, r * 0.34); P.line(0.6 * r, -0.6 * r, -0.6 * r, 0.6 * r, r * 0.34); },
        check(P, r) { P.polyline([V(-0.7 * r, 0.02 * r), V(-0.2 * r, 0.52 * r), V(0.72 * r, -0.5 * r)], r * 0.32); },
        heart(P, r) { P.poly(heartPts(r)); P.detail(() => P.circle(-0.42 * r, -0.3 * r, r * 0.16, shade(P.c, 0.5))); },
        map(P, r) {
            const t = -0.72 * r, b = 0.72 * r, xs = [-0.95, -0.32, 0.32, 0.95].map(v => v * r), d = 0.16 * r;
            P.poly([V(xs[0], t + d), V(xs[1], t - d), V(xs[2], t + d), V(xs[3], t - d), V(xs[3], b - d), V(xs[2], b + d), V(xs[1], b - d), V(xs[0], b + d)]);
            P.detail(() => {
                P.poly([V(xs[1], t - d), V(xs[2], t + d), V(xs[2], b + d), V(xs[1], b - d)], shade(P.c, -0.22));
                P.circle(0.1 * r, -0.12 * r, r * 0.3, theme.color.pin);
                P.poly([V(-0.12 * r, 0), V(0.32 * r, 0), V(0.1 * r, 0.45 * r)], theme.color.pin);
                P.circle(0.1 * r, -0.12 * r, r * 0.11, theme.color.white);
            });
        },
        crown(P, r) {
            P.poly([V(-0.9 * r, -0.35 * r), V(-0.45 * r, 0.05 * r), V(0, -0.65 * r), V(0.45 * r, 0.05 * r), V(0.9 * r, -0.35 * r), V(0.75 * r, 0.6 * r), V(-0.75 * r, 0.6 * r)]);
            P.circle(-0.9 * r, -0.42 * r, r * 0.14); P.circle(0, -0.72 * r, r * 0.14); P.circle(0.9 * r, -0.42 * r, r * 0.14);
            P.detail(() => P.rect(-0.75 * r, 0.38 * r, 1.5 * r, 0.22 * r, 0, shade(P.c, -0.2)));
        },
        speaker(P, r) {
            P.poly([V(-0.9 * r, -0.3 * r), V(-0.45 * r, -0.3 * r), V(0.1 * r, -0.8 * r), V(0.1 * r, 0.8 * r), V(-0.45 * r, 0.3 * r), V(-0.9 * r, 0.3 * r)]);
            if (!P.off) {
                P.arc(0.15 * r, 0, 0.42 * r, -Math.PI / 3.2, Math.PI / 3.2, r * 0.14);
                P.arc(0.15 * r, 0, 0.78 * r, -Math.PI / 3.2, Math.PI / 3.2, r * 0.14);
            }
        },
        speakerOff(P, r) {
            P.off = true; DRAW.speaker(P, r);
            P.line(0.42 * r, -0.32 * r, 0.95 * r, 0.32 * r, r * 0.17);
            P.line(0.95 * r, -0.32 * r, 0.42 * r, 0.32 * r, r * 0.17);
        }
    };
    const ICON_COLOR = { star: 'gold', starEmpty: 'gold', coin: 'gold', gem: 'pink', gemEmpty: 'pink', trophy: 'gold',
        crown: 'gold', clock: 'cyan', bolt: 'gold', sun: 'gold', heart: 'danger', map: 'mapPaper' };

    // Draws icon `name` into graphics g, centred on (x, y)
    function drawIcon(g, name, size, color, x, y) {
        const fn = DRAW[name] || DRAW.star;
        const c = numColor(color !== undefined ? color : (ICON_COLOR[name] !== undefined ? ICON_COLOR[name] : 'white'));
        const r = size / 2;
        for (let pass = 0; pass < 2; pass++) {
            g.save && g.save();
            g.translateCanvas && g.translateCanvas(x || 0, y || 0);
            const P = pen(g, size, c, pass);
            P.g = g; P.c = c;
            fn(P, r);
            g.restore && g.restore();
        }
    }

    // Brightens the top of an icon and deepens its foot. Multiplying keeps the
    // dark outline dark.
    function lightIcon(tex, size) {
        const ctx = tex && tex.getContext && tex.getContext();
        if (!ctx) return;
        const img = ctx.getImageData(0, 0, size, size), d = img.data;
        for (let y = 0; y < size; y++) {
            const k = 1.28 - 0.52 * Math.max(0, Math.min(1, (y / size - 0.16) / 0.68));
            for (let i = y * size * 4, e = i + size * 4; i < e; i += 4) {
                d[i] *= k; d[i + 1] *= k; d[i + 2] *= k;
            }
        }
        ctx.putImageData(img, 0, 0);
        tex.refresh();
    }

    // Icons are drawn once into a cached texture at twice their size (crisp
    // when the canvas is scaled up, and cheap to render every frame).
    function iconTexture(scene, name, size, color) {
        const key = 'uiicon_' + name + '_' + size + '_' + (color === undefined ? 'd' : String(color));
        if (!scene.textures.exists(key)) {
            const k = 2, box = Math.ceil(size * 1.5) * k;
            const g = scene.make.graphics({ add: false });
            drawIcon(g, name, size * k, color, box / 2, box / 2);
            g.generateTexture(key, box, box);
            g.destroy();
            lightIcon(scene.textures.get(key), box);
        }
        return key;
    }
    function makeIcon(scene, name, size, color) {
        size = size || 24;
        return scene.add.image(0, 0, iconTexture(scene, name, size, color)).setScale(0.5);
    }

    // ---------- painted textures (cached, persist across restarts) ----------

    const rgba = (c, a) => `rgba(${c >> 16 & 255},${c >> 8 & 255},${c & 255},${a})`;
    const even = v => Math.ceil(v / 2) * 2;

    // A cached texture painted with 0,0 in its centre
    function paintCentred(scene, key, w, h, draw) {
        w = even(w); h = even(h);
        return hdTexture(scene, key, w, h, ctx => { ctx.translate(w / 2, h / 2); draw(ctx, w, h); });
    }
    // Canvas shadows ignore the drawing scale, so the blur is given in layout px here
    function castShadow(ctx, blur, dy, color, alpha) {
        ctx.shadowColor = rgba(color, alpha);
        ctx.shadowBlur = blur * HIRES_BAKE;
        ctx.shadowOffsetY = dy * HIRES_BAKE;
    }
    function rr(ctx, x, y, w, h, r) {
        const c = typeof r === 'number' ? [r, r, r, r] : r;      // tl, tr, br, bl
        const m = Math.min(w, h) / 2, [a, b, d, e] = c.map(v => Math.max(0, Math.min(m, v)));
        ctx.beginPath();
        ctx.moveTo(x + a, y);
        ctx.arcTo(x + w, y, x + w, y + h, b); ctx.arcTo(x + w, y + h, x, y + h, d);
        ctx.arcTo(x, y + h, x, y, e); ctx.arcTo(x, y, x + w, y, a);
        ctx.closePath();
    }
    function vfill(ctx, y0, y1, stops) {
        const g = ctx.createLinearGradient(0, y0, 0, y1);
        stops.forEach(([t, c, a]) => g.addColorStop(t, a === undefined ? css(c) : rgba(c, a)));
        return g;
    }

    function ensureTextures(scene) {
        const ink = theme.color.ink;
        hdTexture(scene, 'ui_vignette', 533, 300, ctx => {
            const g = ctx.createRadialGradient(266, 150, 60, 266, 150, 330);
            g.addColorStop(0, rgba(ink, 0)); g.addColorStop(0.55, rgba(ink, 0.18)); g.addColorStop(1, rgba(ink, 0.78));
            ctx.fillStyle = g; ctx.fillRect(0, 0, 533, 300);
        }, 2);
        hdTexture(scene, 'ui_pattern', 96, 96, ctx => {
            ctx.fillStyle = css(theme.color.white);
            [[12, 14, 1.2], [60, 30, 0.8], [36, 70, 1.1], [82, 82, 0.8], [80, 8, 0.6]].forEach(d => {
                ctx.beginPath(); ctx.arc(d[0], d[1], d[2], 0, Math.PI * 2); ctx.fill();
            });
            [[48, 48, 5], [14, 86, 4]].forEach(([sx, sy, sr]) => {
                ctx.beginPath();
                for (let i = 0; i < 8; i++) {
                    const a = i * Math.PI / 4, r = i % 2 ? sr * 0.24 : sr;
                    ctx.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
                }
                ctx.closePath(); ctx.fill();
            });
        });
        hdTexture(scene, 'ui_glow', 128, 128, ctx => {
            const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
            [[0, 1], [0.2, 0.62], [0.45, 0.24], [0.72, 0.06], [1, 0]].forEach(([t, a]) => g.addColorStop(t, `rgba(255,255,255,${a})`));
            ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
        });
        // slanted band of light, for sweeps across keys and banners
        hdTexture(scene, 'ui_sheen', 48, 64, ctx => {
            ctx.transform(1, 0, -0.35, 1, 11, 0);
            const g = ctx.createLinearGradient(0, 0, 48, 0);
            [[0, 0], [0.35, 0.55], [0.5, 1], [0.6, 0.55], [1, 0]].forEach(([t, a]) => g.addColorStop(t, `rgba(255,255,255,${a})`));
            ctx.fillStyle = g; ctx.fillRect(0, 0, 48, 64);
        });
        hdTexture(scene, 'ui_glint', 150, 12, ctx => {
            ctx.translate(75, 6); ctx.scale(1, 0.05);
            const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 75);
            g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(200,225,255,0.5)'); g.addColorStop(1, 'rgba(160,200,255,0)');
            ctx.fillStyle = g; ctx.fillRect(-75, -120, 150, 240);
        });
    }

    // The hall behind full-screen menus: a night sky over hills and the tower
    function paintHall(scene) {
        return hdTexture(scene, 'ui_hall', VIEW_W, VIEW_H, (ctx, W, H) => {
            ctx.fillStyle = vfill(ctx, 0, H, [[0, 0x0a1030], [0.42, 0x16255a], [0.78, 0x2a3a78], [1, 0x1c2a58]]);
            ctx.fillRect(0, 0, W, H);
            const glow = (x, y, r, c, a) => {
                const g = ctx.createRadialGradient(x, y, 0, x, y, r);
                g.addColorStop(0, rgba(c, a)); g.addColorStop(1, rgba(c, 0));
                ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
            };
            glow(W / 2, H * 0.92, 560, 0x6f7be0, 0.42);
            glow(W * 0.5, 60, 420, 0x3d5fc0, 0.28);
            const rnd = hdRandom(77);
            for (let i = 0; i < 170; i++) {
                ctx.fillStyle = `rgba(215,228,255,${0.15 + rnd() * 0.55})`;
                ctx.beginPath(); ctx.arc(rnd() * W, Math.pow(rnd(), 1.3) * H * 0.8, 0.4 + rnd() * 0.9, 0, 7); ctx.fill();
            }
            // the tower, far off, lit from within
            const tower = (x, base, w, h, c) => {
                ctx.fillStyle = vfill(ctx, base - h, base, [[0, c, 1], [1, c, 0.35]]);
                ctx.beginPath(); ctx.moveTo(x - w, base); ctx.lineTo(x - w * 0.62, base - h); ctx.lineTo(x + w * 0.62, base - h); ctx.lineTo(x + w, base); ctx.fill();
                for (let y = base - h; y < base - 30; y += h / 7) ctx.fillRect(x - w * 0.86, y, w * 1.72, 7);
                for (let y = base - h + 18; y < base - 60; y += 22) for (let k = -1; k <= 1; k++) {
                    if (rnd() < 0.45) continue;
                    ctx.fillStyle = `rgba(255,214,130,${0.25 + rnd() * 0.4})`; ctx.fillRect(x + k * w * 0.32 - 1.5, y, 3, 6);
                }
            };
            tower(W * 0.86, 590, 44, 620, 0x263673);
            tower(W * 0.1, 600, 20, 250, 0x263673);
            [[0x1b2a5e, 455, 46, 3, 3], [0x14204b, 505, 38, 9, 4], [0x0d1636, 555, 26, 14, 5]].forEach(([c, base, amp, seed, k]) => {
                const n = hdRidge(seed, W, k === 3);
                ctx.fillStyle = vfill(ctx, base - amp, H, [[0, shade(c, 0.12)], [0.4, c], [1, shade(c, -0.25)]]);
                ctx.beginPath(); ctx.moveTo(0, H);
                for (let x = 0; x <= W; x += 4) ctx.lineTo(x, base + n(x) * amp);
                ctx.lineTo(W, H); ctx.fill();
            });
        });
    }

    // Panel: soft shadow, bevelled rim, a pool of light at the top, fine
    // weave, and a thin gold inlay on the larger ones
    const PANEL_PAD = 26;
    function paintPanel(scene, w, h, opts) {
        const C = theme.color, R = theme.radius.panel, dark = opts.fill === 'dark';
        const hc = opts.header ? (opts.accent ? roleOf(opts.accent) : { base: C.panelHi, light: shade(C.panelHi, 0.15), lip: C.panelDark }) : null;
        const key = ['uipanel', w, h, opts.fill || '', opts.header ? (opts.accent || 'plain') : ''].join('_');
        return paintCentred(scene, key, w + PANEL_PAD * 2, h + PANEL_PAD * 2, ctx => {
            const x = -w / 2, y = -h / 2;
            ctx.save();
            castShadow(ctx, 18, 9, 0x030716, 0.6);
            ctx.fillStyle = css(C.panelOutline);
            rr(ctx, x - 1, y - 1, w + 2, h + 2, R + 1); ctx.fill();
            ctx.restore();
            // rim
            ctx.fillStyle = vfill(ctx, y, y + h, dark ? [[0, 0x54699c], [0.25, 0x2c3d6b], [1, 0x1c294d]]
                : [[0, 0x9db8f2], [Math.min(0.3, 40 / h), 0x5570b0], [1, 0x263665]]);
            rr(ctx, x + 1.5, y + 1.5, w - 3, h - 3, R - 1); ctx.fill();
            // body
            const b = 3.2;
            ctx.save();
            rr(ctx, x + b, y + b, w - b * 2, h - b * 2, R - 2); ctx.clip();
            ctx.fillStyle = vfill(ctx, y, y + h, dark ? [[0, 0x1b294e], [1, 0x0f1935]] : [[0, 0x2f4681], [0.4, 0x20325f], [1, 0x15213f]]);
            ctx.fillRect(x, y, w, h);
            ctx.save();
            ctx.translate(0, y); ctx.scale(1, Math.min(0.6, h * 0.8 / w));
            const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.62);
            pool.addColorStop(0, rgba(0x86a9ff, dark ? 0.16 : 0.3)); pool.addColorStop(1, rgba(0x86a9ff, 0));
            ctx.fillStyle = pool; ctx.fillRect(x, 0, w, w);
            ctx.restore();
            ctx.strokeStyle = 'rgba(190,212,255,0.028)'; ctx.lineWidth = 1;
            ctx.beginPath();
            for (let k = x - h; k < x + w; k += 9) { ctx.moveTo(k, y + h); ctx.lineTo(k + h, y); }
            ctx.stroke();
            ctx.fillStyle = vfill(ctx, y + h - 34, y + h, [[0, 0x050a1c, 0], [1, 0x050a1c, 0.38]]);
            ctx.fillRect(x, y + h - 34, w, 34);
            if (hc) {
                const hh = 40;
                ctx.fillStyle = vfill(ctx, y, y + hh, [[0, shade(hc.light, 0.12)], [0.5, hc.base], [1, shade(hc.base, -0.16)]]);
                ctx.fillRect(x, y, w, hh);
                ctx.fillStyle = 'rgba(255,255,255,0.13)'; rr(ctx, x + 6, y + 5, w - 12, 14, [9, 9, 5, 5]); ctx.fill();
                ctx.fillStyle = css(hc.lip); ctx.fillRect(x, y + hh, w, 3);
                ctx.fillStyle = vfill(ctx, y + hh + 3, y + hh + 15, [[0, 0x050a1c, 0.5], [1, 0x050a1c, 0]]);
                ctx.fillRect(x, y + hh + 3, w, 12);
            }
            ctx.restore();
            // gold inlay with a stud in each corner
            if (!dark && h > 96) {
                const i = 8, top = hc ? 50 : i;
                ctx.strokeStyle = vfill(ctx, y, y + h, [[0, 0xffdf94, 0.5], [0.5, 0xd9a94a, 0.2], [1, 0xffdf94, 0.34]]);
                ctx.lineWidth = 1;
                rr(ctx, x + i, y + top, w - i * 2, h - top - i, hc ? 5 : R - 6); ctx.stroke();
                ctx.fillStyle = 'rgba(255,217,130,0.75)';
                [[x + i, y + top], [x + w - i, y + top], [x + i, y + h - i], [x + w - i, y + h - i]].forEach(([px, py]) => {
                    const ex = px < 0 ? 2.4 : -2.4, ey = py === y + top ? 2.4 : -2.4;
                    ctx.beginPath(); ctx.moveTo(px + ex, py + ey - 3.4); ctx.lineTo(px + ex + 3.4, py + ey); ctx.lineTo(px + ex, py + ey + 3.4); ctx.lineTo(px + ex - 3.4, py + ey); ctx.fill();
                });
            }
        });
    }

    // Keys: the lip stays put, the face rides on it
    const KEY_PAD = 14;
    function paintKeyLip(scene, name, w, h, r, lip, rc) {
        return paintCentred(scene, ['uilip', name, w, h].join('_'), w + KEY_PAD * 2, h + KEY_PAD * 2 + lip * 2, ctx => {
            ctx.save();
            castShadow(ctx, 9, 5, 0x030716, 0.6);
            ctx.fillStyle = css(theme.color.ink);
            rr(ctx, -w / 2 - 2, -h / 2 - 2 + lip, w + 4, h + 4, r + 2); ctx.fill();
            ctx.restore();
            ctx.fillStyle = vfill(ctx, h / 2 - r, h / 2 + lip, [[0, rc.lip], [0.7, shade(rc.lip, -0.12)], [1, shade(rc.lip, -0.35)]]);
            rr(ctx, -w / 2, -h / 2 + lip, w, h, r); ctx.fill();
        });
    }
    function paintKeyFace(scene, name, w, h, r, rc, bright) {
        return paintCentred(scene, ['uiface', name, w, h, bright ? 1 : 0].join('_'), w + 8, h + 8, ctx => {
            const x = -w / 2, y = -h / 2;
            ctx.fillStyle = css(theme.color.ink); rr(ctx, x - 2, y - 2, w + 4, h + 4, r + 2); ctx.fill();
            // rim: bright above, deep below
            ctx.fillStyle = vfill(ctx, y, y + h, [[0, shade(rc.light, 0.6)], [0.3, rc.light], [1, shade(rc.lip, -0.05)]]);
            rr(ctx, x, y, w, h, r); ctx.fill();
            const up = bright ? 0.14 : 0;
            ctx.fillStyle = vfill(ctx, y, y + h, [[0, shade(rc.light, 0.1 + up)], [0.48, shade(rc.base, up)], [1, shade(rc.base, -0.2 + up)]]);
            rr(ctx, x + 1.6, y + 1.8, w - 3.2, h - 3.4, r - 1.6); ctx.fill();
            // gloss: a soft arc across the upper half
            ctx.save();
            rr(ctx, x + 1.6, y + 1.8, w - 3.2, h - 3.4, r - 1.6); ctx.clip();
            ctx.fillStyle = vfill(ctx, y, y + h * 0.52, [[0, 0xffffff, bright ? 0.42 : 0.32], [1, 0xffffff, 0.05]]);
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h * 0.36);
            ctx.quadraticCurveTo(0, y + h * 0.6, x, y + h * 0.36); ctx.fill();
            // light bouncing back up from below
            ctx.save(); ctx.translate(0, y + h); ctx.scale(1, h * 0.55 / (w * 0.5));
            const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.5);
            g.addColorStop(0, rgba(shade(rc.light, 0.35), 0.5)); g.addColorStop(1, rgba(rc.light, 0));
            ctx.fillStyle = g; ctx.fillRect(x, -w / 2, w, w / 2);
            ctx.restore();
            ctx.restore();
        });
    }

    // Focus: a crisp gold line inside a soft halo
    const RING_PAD = 22;
    function paintRing(scene, w, h, r) {
        w = Math.round(w); h = Math.round(h);
        return paintCentred(scene, ['uiring', w, h, Math.round(r)].join('_'), w + RING_PAD * 2, h + RING_PAD * 2, ctx => {
            // halo outside the shape only, so it never washes over the label
            ctx.save();
            ctx.beginPath(); ctx.rect(-w / 2 - RING_PAD, -h / 2 - RING_PAD, w + RING_PAD * 2, h + RING_PAD * 2);
            const x = -w / 2, y = -h / 2;
            ctx.moveTo(x + r, y); ctx.arcTo(x, y, x, y + h, r); ctx.arcTo(x, y + h, x + w, y + h, r);
            ctx.arcTo(x + w, y + h, x + w, y, r); ctx.arcTo(x + w, y, x, y, r); ctx.closePath();
            ctx.clip('evenodd');
            castShadow(ctx, 16, 0, 0xffb52e, 1);
            ctx.fillStyle = css(theme.color.gold);
            rr(ctx, x, y, w, h, r); ctx.fill(); ctx.fill();
            ctx.restore();
            ctx.strokeStyle = vfill(ctx, y, y + h, [[0, 0xfff3c4], [0.5, 0xffd050], [1, 0xf5a91e]]);
            ctx.lineWidth = 2.6; rr(ctx, x, y, w, h, r); ctx.stroke();
        });
    }

    // Cards and list rows
    function paintCard(scene, w, h, R, look) {
        const C = theme.color, sel = look.indexOf('selected') === 0, locked = look.indexOf('locked') === 0, hot = /hot$/.test(look);
        return paintCentred(scene, ['uicard', w, h, look].join('_'), w + 28, h + 28, ctx => {
            const x = -w / 2, y = -h / 2;
            ctx.save();
            castShadow(ctx, sel ? 10 : 7, sel ? 0 : 4, sel ? 0x4fe06a : 0x030716, sel ? 0.75 : 0.5);
            ctx.fillStyle = css(sel ? theme.roles.go.lip : C.ink);
            rr(ctx, x - 1.5, y - 1.5, w + 3, h + 3, R + 1.5); ctx.fill();
            ctx.restore();
            const top = locked ? 0x222e52 : (hot ? 0x4666a8 : 0x334b84), low = locked ? 0x151d38 : (hot ? 0x2a4076 : 0x1e2e59);
            ctx.fillStyle = sel ? vfill(ctx, y, y + h, [[0, 0xa8f5ae], [0.5, theme.roles.go.base], [1, 0x2f9438]])
                : vfill(ctx, y, y + h, [[0, shade(top, locked ? 0.12 : 0.42)], [0.35, shade(top, 0.08)], [1, shade(low, -0.1)]]);
            rr(ctx, x, y, w, h, R); ctx.fill();
            const i = sel ? 3 : 1.5;
            ctx.save();
            rr(ctx, x + i, y + i, w - i * 2, h - i * 2, Math.max(2, R - i)); ctx.clip();
            ctx.fillStyle = vfill(ctx, y, y + h, [[0, top], [1, low]]); ctx.fillRect(x, y, w, h);
            if (!locked) {
                ctx.fillStyle = 'rgba(255,255,255,0.05)';
                ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * 0.62, y); ctx.lineTo(x + w * 0.62 - h * 0.7, y + h); ctx.lineTo(x, y + h); ctx.fill();
            }
            ctx.restore();
        });
    }

    // A sunken tray: scroll lists, tab strips, switches
    function paintWell(scene, w, h, r) {
        return paintCentred(scene, ['uiwell', w, h, r].join('_'), w + 12, h + 12, ctx => {
            const x = -w / 2, y = -h / 2;
            ctx.fillStyle = vfill(ctx, y, y + h, [[0, 0x060b1c], [0.5, 0x1a2850], [1, 0x54699c]]);
            rr(ctx, x - 2, y - 2, w + 4, h + 4, r + 2); ctx.fill();
            ctx.save();
            rr(ctx, x, y, w, h, r); ctx.clip();
            ctx.fillStyle = vfill(ctx, y, y + h, [[0, 0x0c142c], [1, 0x141f40]]); ctx.fillRect(x, y, w, h);
            ctx.fillStyle = vfill(ctx, y, y + 12, [[0, 0x000000, 0.45], [1, 0x000000, 0]]); ctx.fillRect(x, y, w, 12);
            ctx.restore();
        });
    }
    function paintSwitch(scene, on, w, h) {
        return paintCentred(scene, 'uiswitch_' + (on ? 1 : 0), w + 20, h + 20, ctx => {
            const x = -w / 2, y = -h / 2, rc = theme.roles.go;
            if (on) { ctx.save(); castShadow(ctx, 9, 0, rc.light, 0.75); }
            ctx.fillStyle = css(theme.color.ink); rr(ctx, x - 2, y - 2, w + 4, h + 4, h / 2 + 2); ctx.fill();
            if (on) ctx.restore();
            ctx.fillStyle = on ? vfill(ctx, y, y + h, [[0, rc.lip], [0.4, rc.base], [1, rc.light]]) : vfill(ctx, y, y + h, [[0, 0x1b2540], [1, 0x3a4768]]);
            rr(ctx, x, y, w, h, h / 2); ctx.fill();
        });
    }
    function paintKnob(scene, r) {
        return paintCentred(scene, 'uiknob_' + r, r * 2 + 12, r * 2 + 12, ctx => {
            ctx.save(); castShadow(ctx, 5, 2, 0x000000, 0.6);
            ctx.fillStyle = css(theme.color.ink); ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.restore();
            ctx.fillStyle = vfill(ctx, -r, r, [[0, 0xffffff], [1, 0xb9c6e2]]); ctx.beginPath(); ctx.arc(0, 0, r - 1.6, 0, 7); ctx.fill();
            ctx.fillStyle = vfill(ctx, -r, r, [[0, 0xdfe7f7], [1, 0xffffff]]); ctx.beginPath(); ctx.arc(0, 0, r - 4.6, 0, 7); ctx.fill();
        });
    }
    function paintKeyCap(scene, w, h, r) {
        return paintCentred(scene, ['uikeycap', w, h].join('_'), w + 6, h + 6, ctx => {
            const x = -w / 2, y = -h / 2, C = theme.color;
            ctx.fillStyle = css(C.ink); rr(ctx, x - 1, y - 1, w + 2, h + 3, r + 1); ctx.fill();
            ctx.fillStyle = css(C.keyCapEdge); rr(ctx, x, y + 1, w, h, r); ctx.fill();
            ctx.fillStyle = vfill(ctx, y, y + h, [[0, 0xffffff], [1, 0xcfdaf0]]); rr(ctx, x, y, w, h - 2, r); ctx.fill();
        });
    }

    // Title ribbon: folded tails, silk sheen, gold piping
    function paintRibbon(scene, w, h) {
        const C = theme.color, tail = 38, drop = 9;
        return paintCentred(scene, ['uiribbon', w, h].join('_'), w + tail * 2 + 40, h + 50, ctx => {
            const L = -w / 2, R = w / 2, T = -h / 2, B = h / 2;
            [-1, 1].forEach(sx => {
                const xo = sx < 0 ? L : R, xe = xo + sx * tail;
                const path = () => {
                    ctx.beginPath(); ctx.moveTo(xo - sx * 14, T + drop); ctx.lineTo(xe + sx * 10, T + drop); ctx.lineTo(xe - sx * 4, drop);
                    ctx.lineTo(xe + sx * 10, B + drop); ctx.lineTo(xo - sx * 14, B + drop); ctx.closePath();
                };
                ctx.save(); castShadow(ctx, 9, 5, 0x030716, 0.55);
                path(); ctx.fillStyle = css(C.ink); ctx.strokeStyle = css(C.ink); ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
                const g = ctx.createLinearGradient(xo, 0, xe, 0);
                g.addColorStop(0, css(shade(C.ribbonDark, -0.45))); g.addColorStop(0.6, css(C.ribbonDark)); g.addColorStop(1, css(shade(C.ribbonDark, 0.12)));
                path(); ctx.fillStyle = g; ctx.fill();
                ctx.fillStyle = css(shade(C.ribbonDark, -0.62));
                ctx.beginPath(); ctx.moveTo(xo, B); ctx.lineTo(xo - sx * 14, B + drop); ctx.lineTo(xo, B + drop); ctx.fill();
            });
            ctx.save(); castShadow(ctx, 10, 5, 0x030716, 0.6);
            ctx.fillStyle = css(C.ink); rr(ctx, L - 3, T - 3, w + 6, h + 6, 10); ctx.fill(); ctx.restore();
            ctx.fillStyle = vfill(ctx, T, B, [[0, 0xf26a72], [0.12, 0xd9434f], [0.6, 0xbb2f3f], [1, 0x8f2031]]);
            rr(ctx, L, T, w, h, 8); ctx.fill();
            ctx.save(); rr(ctx, L, T, w, h, 8); ctx.clip();
            const silk = ctx.createLinearGradient(L, 0, R, 0);
            [[0, 0x000000, 0.28], [0.12, 0xffffff, 0.1], [0.3, 0xffffff, 0], [0.5, 0xffffff, 0.16], [0.7, 0xffffff, 0], [0.88, 0xffffff, 0.1], [1, 0x000000, 0.28]]
                .forEach(([t, c, a]) => silk.addColorStop(t, rgba(c, a)));
            ctx.fillStyle = silk; ctx.fillRect(L, T, w, h);
            ctx.restore();
            ctx.strokeStyle = vfill(ctx, T, B, [[0, 0xffe7a0], [0.5, 0xe0a83c], [1, 0xffd878]]);
            ctx.lineWidth = 1.6;
            [T + 5.5, B - 5.5].forEach(y => { ctx.beginPath(); ctx.moveTo(L + 8, y); ctx.lineTo(R - 8, y); ctx.stroke(); });
        });
    }

    function paintToast(scene, w, h, accent) {
        const C = theme.color;
        return paintCentred(scene, ['uitoast', w, h, accent].join('_'), w + 44, h + 44, ctx => {
            const x = -w / 2, y = -h / 2;
            ctx.save(); castShadow(ctx, 15, 6, 0x030716, 0.7);
            ctx.fillStyle = css(C.ink); rr(ctx, x - 2, y - 2, w + 4, h + 4, 16); ctx.fill(); ctx.restore();
            ctx.fillStyle = vfill(ctx, y, y + h, [[0, shade(accent, 0.55)], [0.4, accent], [1, shade(accent, -0.5)]]);
            rr(ctx, x, y, w, h, 14); ctx.fill();
            ctx.save(); rr(ctx, x + 2, y + 2, w - 4, h - 4, 12); ctx.clip();
            ctx.fillStyle = vfill(ctx, y, y + h, [[0, 0x31488a], [1, 0x16223f]]); ctx.fillRect(x, y, w, h);
            const g = ctx.createRadialGradient(x + 38, 0, 0, x + 38, 0, 210);
            g.addColorStop(0, rgba(accent, 0.45)); g.addColorStop(1, rgba(accent, 0));
            ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
            ctx.restore();
            ctx.fillStyle = css(shade(accent, -0.35)); ctx.beginPath(); ctx.arc(x + 38, 0, 24, 0, 7); ctx.fill();
            ctx.fillStyle = vfill(ctx, -22, 22, [[0, shade(accent, 0.5)], [1, shade(accent, -0.15)]]); ctx.beginPath(); ctx.arc(x + 38, 0, 22.5, 0, 7); ctx.fill();
            ctx.fillStyle = vfill(ctx, -20, 20, [[0, 0x101a38], [1, 0x263763]]); ctx.beginPath(); ctx.arc(x + 38, 0, 19.5, 0, 7); ctx.fill();
        });
    }

    // ---------- screen stack and global input ----------

    let stack = [];          // open screens, bottom first
    let toasts = [];
    let boundScene = null;
    let keyHandler = null;
    let shutdownHandler = null;

    function topScreen() { return stack.length ? stack[stack.length - 1] : null; }

    // Only the top-most hint bar shows: the bars are see-through, so a
    // popup's hints would otherwise mix with the covered screen's
    function syncHintBars() {
        let covered = false;
        for (let i = stack.length - 1; i >= 0; i--) {
            const bar = stack[i]._hintBar;
            if (bar && bar.active) { bar.setVisible(!covered); covered = true; }
        }
    }

    // An opaque screen hides the world, so the main camera can rest
    function syncWorldCamera() {
        const cam = boundScene && boundScene.cameras && boundScene.cameras.main;
        if (cam) cam.setVisible(!stack.some(s => s.opaque && s.state === 'open'));
    }

    function syncUiCameraInput() {
        // The on-screen pad would sit on top of the buttons and eat their taps
        const pad = document.getElementById('touch-controls');
        if (pad) pad.classList.toggle('menu-open', stack.some(s => s.modal));
        // The legacy 800px menu camera sits above the main camera, so it would
        // win clicks over a kit screen. Turn its input off under a modal screen.
        if (typeof uiCamera !== 'undefined' && uiCamera) {
            const covered = stack.some(s => s.modal);
            uiCamera.inputEnabled = !covered;
            // That camera draws after the main one, so its in-level HUDs
            // (speedrun timer, boss bar) would sit on top of a kit screen
            uiCamera.setVisible(!covered);
        }
        syncHintBars();
    }

    function onKeyDown(event) {
        const s = topScreen();
        if (s) s._handleKey(event);
    }

    function bindScene(scene) {
        if (boundScene === scene && keyHandler) return;
        unbindScene();
        boundScene = scene;
        keyHandler = onKeyDown;
        if (scene.input && scene.input.keyboard) scene.input.keyboard.on('keydown', keyHandler);
        shutdownHandler = () => resetAll(true);
        scene.events.once('shutdown', shutdownHandler);
        ensureTextures(scene);
    }
    function unbindScene() {
        if (boundScene) {
            try { if (boundScene.input && boundScene.input.keyboard && keyHandler) boundScene.input.keyboard.off('keydown', keyHandler); } catch (e) { /* scene gone */ }
            try { if (shutdownHandler) boundScene.events.off('shutdown', shutdownHandler); } catch (e) { /* scene gone */ }
        }
        boundScene = null; keyHandler = null; shutdownHandler = null;
    }
    function resetAll(fromShutdown) {
        stack.slice().reverse().forEach(s => s.destroy(true));
        stack = [];
        toasts.slice().forEach(t => t.close(true));
        toasts = [];
        if (fromShutdown) unbindScene();
    }

    // ---------- the screen ----------

    function dropTweens(rec) {
        ['_pulseTween', '_sheenTween'].forEach(k => { if (rec[k]) { rec[k].stop(); rec[k] = null; } });
    }

    let screenCounter = 0;

    class Screen {
        constructor(scene, opts) {
            opts = opts || {};
            bindScene(scene);
            this.scene = scene;
            this.id = opts.id || ('screen' + (++screenCounter));
            this.depth = opts.depth !== undefined ? opts.depth : theme.depth.menu;
            this.modal = opts.modal !== false;
            this.onBackFn = opts.onBack || null;
            this.onKey = opts.onKey || null;
            this.enterStyle = opts.enter || 'slide';
            this.state = 'new';          // new | opening | open | closing | closed
            this.inputEnabled = false;
            this.objects = [];           // every top-level object owned by the screen
            this.focusables = [];        // focus records
            this.focused = null;
            this.lists = [];
            this._group = 0;             // rebuild group being built
            this._groups = 0;
            this._openedAt = 0;
            this._press = null;
            this._busy = false;
            this._hoverHidden = false;
            this._timers = [];
            this._listeners = [];
            this._ticks = [];
            this._glints = [];
            this._born = 0;
            this._updater = () => this._update();
            scene.events.on('postupdate', this._updater);

            if (this.modal) {
                const z = scene.add.zone(0, 0, VIEW_W, VIEW_H).setOrigin(0, 0);
                z.setInteractive();
                this._adopt(z, 0, { noAnim: true });
                this.blocker = z;
            }
            if (opts.backdrop) this._makeBackdrop(opts.backdrop);
        }

        // ----- object ownership -----

        _adopt(obj, layer, info) {
            obj.wideUI = true;
            fix(obj);
            if (obj.setDepth) obj.setDepth(this.depth + (layer || 0));
            obj._ui = Object.assign({ screen: this, group: this._group, layer: layer || 0 }, info || {});
            this.objects.push(obj);
            if (this.state === 'opening' || this.state === 'open') this._animateLate(obj);
            return obj;
        }

        add(obj, layer, info) { return this._adopt(obj, layer === undefined ? 3 : layer, info); }

        onUpdate(fn) { this._ticks.push(fn); }

        _later(ms, fn) {
            const t = this.scene.time.delayedCall(ms, () => {
                this._timers = this._timers.filter(x => x !== t);
                if (this.state !== 'closed') fn();
            });
            this._timers.push(t);
            return t;
        }

        // 'dim': the blurred world, darkened towards the edges. 'solid': a night
        // sky over the tower, with drifting light and rising motes.
        _makeBackdrop(kind) {
            const scene = this.scene, C = theme.color;
            const full = (key, alpha) => {
                const i = scene.add.image(0, 0, key).setOrigin(0, 0).setDisplaySize(VIEW_W, VIEW_H);
                if (alpha !== undefined) i.setAlpha(alpha);
                return this._adopt(i, 0, { backdrop: true });
            };
            if (kind !== 'solid') {
                const g = scene.add.graphics();
                g.fillStyle(C.backdrop, 0.5);
                g.fillRect(0, 0, VIEW_W, VIEW_H);
                this._adopt(g, 0, { backdrop: true });
                full('ui_vignette');
                return;
            }
            this.opaque = true;
            full(paintHall(scene));
            const t = scene.add.tileSprite(0, 0, VIEW_W, VIEW_H, 'ui_pattern').setOrigin(0, 0).setAlpha(0.1);
            this._adopt(t, 0, { backdrop: true, keepAlpha: true });
            this._pattern = t;
            const glows = [[250, 150, 0x3f6bff, 0.2, 6.2], [820, 210, 0x9a4bff, 0.17, 5], [560, 560, 0x22b8d8, 0.12, 5.6]].map(([x, y, tint, a, size], i) => {
                const m = scene.add.image(x, y, 'ui_glow').setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setScale(size).setAlpha(a);
                this._adopt(m, 0, { backdrop: true });
                return { m, x, y, i };
            });
            full('ui_vignette', 0.8);
            if (typeof lowFxMode !== 'undefined' && lowFxMode || quiet()) return;
            const motes = [];
            for (let i = 0; i < 16; i++) {
                const m = scene.add.image(0, 0, 'ui_glow').setBlendMode(Phaser.BlendModes.ADD)
                    .setTint(i % 3 ? 0x9fc4ff : 0xffd98a).setScale(0.05 + (i % 5) * 0.022).setAlpha(0);
                this._adopt(m, 0, { noAnim: true });
                motes.push({ m, x: (i * 197) % VIEW_W, y: (i * 131) % VIEW_H, v: 7 + (i * 5) % 13, p: i * 1.7 });
            }
            this.onUpdate((t) => {
                const s = t / 1000;
                glows.forEach(g => g.m.setPosition(g.x + Math.sin(s * 0.13 + g.i * 2) * 90, g.y + Math.cos(s * 0.17 + g.i) * 46));
                const shown = this.state === 'open' ? 1 : 0;
                motes.forEach(o => {
                    const y = o.y - s * o.v, wrap = ((y % 620) + 620) % 620;
                    o.m.setPosition(o.x + Math.sin(s * 0.5 + o.p) * 18, wrap - 10)
                        .setAlpha(shown * Math.min(1, s) * (0.25 + 0.3 * Math.sin(s * 1.3 + o.p)));
                });
            });
        }

        // ----- focus records -----

        _register(obj, o) {
            const screen = this;
            const rec = {
                obj: obj,
                kind: o.kind || 'custom',
                label: o.label || '',
                enabled: o.enabled !== false,
                isDefault: !!o.default,
                onActivate: o.onActivate || null,
                onFocus: o.onFocus || null,
                onBlur: o.onBlur || null,
                onLeft: o.onLeft || null,
                onRight: o.onRight || null,
                look: o.look || null,           // (state) => void, state = { focused, pressed }
                bounce: o.bounce !== false,     // play the release bounce before acting
                list: o.list || null,
                group: this._group,
                get visible() {
                    for (let p = obj; p; p = p.parentContainer) if (!p.visible || !p.active) return false;
                    return !obj._uiHidden;
                },
                get x() { return screen._center(rec).x; },
                get y() { return screen._center(rec).y; }
            };
            obj._uiRec = rec;
            obj.uiLabel = rec.label;
            this.focusables.push(rec);
            if (!rec.look) {
                // custom object: the kit draws a ring around it
                rec.look = (st) => this._customRing(rec, st);
            }
            this._wirePointer(rec, o.hit || obj);
            if (this.state === 'open' && !this.focused) this._initialFocus();
            return rec;
        }

        focusable(obj, o) {
            o = o || {};
            if (!obj._ui) this.add(obj, 4);
            if (!obj.input && obj.setInteractive) {
                try { obj.setInteractive(); } catch (e) { /* no size */ }
            }
            return this._register(obj, Object.assign({ kind: 'custom', bounce: false }, o));
        }

        _center(rec) {
            const o = rec.obj;
            if (o._uiCenter) return o._uiCenter();
            if (o.getWorldTransformMatrix && o.type === 'Container') {
                const m = o.getWorldTransformMatrix();
                return { x: m.tx, y: m.ty };
            }
            const b = o.getBounds();
            return { x: b.centerX, y: b.centerY };
        }

        _customRing(rec, st) {
            if (!rec._ring) {
                rec._ring = this.scene.add.graphics();
                this._adopt(rec._ring, 6, { noAnim: true });
            }
            const g = rec._ring;
            g.clear();
            if (st.focused) {
                const b = rec.obj.getBounds();
                g.lineStyle(3, theme.color.gold, 1);
                g.strokeRoundedRect(b.x - 5, b.y - 5, b.width + 10, b.height + 10, 10);
                this._pulse(rec, g, true);
            } else {
                this._pulse(rec, g, false);
            }
        }

        _pulse(rec, ring, on) {
            if (rec._pulseTween) { rec._pulseTween.stop(); rec._pulseTween = null; }
            ring.setAlpha(on ? 1 : 0);
            if (on && theme.motion) {
                rec._pulseTween = this.scene.tweens.add({
                    targets: ring, alpha: 0.62, duration: theme.time.pulse, yoyo: true, repeat: -1, ease: 'Sine.easeInOut'
                });
            }
        }

        _wirePointer(rec, hit) {
            const screen = this;
            if (!hit || !hit.on) return;
            const ok = (p) => screen._acceptsPointer() && screen._inClip(rec, p);
            hit.on('pointerover', (p) => {
                if (!ok(p)) return;
                screen._hoverHidden = false;
                screen.setFocus(rec, { source: 'pointer' });
            });
            hit.on('pointerdown', (p) => {
                if (!ok(p)) return;
                screen.setFocus(rec, { source: 'pointer', silent: screen.focused === rec });
                screen._press = rec;
                screen._look(rec, { pressed: true });
            });
            hit.on('pointerout', () => {
                if (screen._press === rec) { screen._press = null; screen._look(rec); }
            });
            hit.on('pointerup', (p) => {
                if (screen._press !== rec) return;
                screen._press = null;
                if (!ok(p)) { screen._look(rec); return; }
                screen._activate(rec);
                if (p && p.wasTouch && screen._focusSource === 'pointer') {
                    // no hover look stuck on a touch screen
                    screen._hoverHidden = true;
                    screen._look(rec);
                }
            });
        }

        _inClip(rec, p) {
            if (!rec.list || !p) return true;
            const c = rec.list._clip();
            return p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h;
        }

        _acceptsPointer() {
            return this.state === 'open' && this.inputEnabled && topScreen() === this && !this._busy;
        }

        _look(rec, extra) {
            if (this.state === 'closed') return;      // a click can close the screen under its own button
            if (!rec || !rec.look) return;
            const focused = rec === this.focused && !this._hoverHidden;
            rec.look(Object.assign({ focused: focused, pressed: false, enabled: rec.enabled }, extra || {}), rec);
        }

        setFocus(target, o) {
            o = o || {};
            const rec = target && (target._uiRec || (target.record && target.record._uiRec ? target.record : null) || target.record || target);
            if (!rec || this.focusables.indexOf(rec) === -1) return;
            const prev = this.focused;
            this._focusSource = o.source || 'key';
            if (prev === rec) { this._look(rec); return; }
            this.focused = rec;
            if (prev) { this._look(prev); if (prev.onBlur) prev.onBlur(); }
            this._look(rec);
            if (rec.list) rec.list._ensureVisible(rec);
            if (rec.onFocus) rec.onFocus();
            if (!o.silent && this.state === 'open') sound('menuHover');
        }

        _initialFocus() {
            const vis = this.focusables.filter(r => r.visible);
            const pick = vis.find(r => r.isDefault) || vis.find(r => r.enabled) || vis[0];
            if (pick) this.setFocus(pick, { silent: true });
        }

        // ----- keyboard -----

        _handleKey(event) {
            if (this.state !== 'open' || !this.inputEnabled || this._busy) return;
            // a key pressed before this screen opened (e.g. the Esc that opened it)
            if (event.timeStamp && event.timeStamp < this._openedAt) return;
            if (this.onKey && this.onKey(event)) return;
            const k = event.key;
            const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
            if (dir) {
                if (event.preventDefault) event.preventDefault();
                this._hoverHidden = false;
                const f = this.focused;
                if (f && f.visible) {
                    if (dir[0] < 0 && f.onLeft && f.onLeft() !== false) return;
                    if (dir[0] > 0 && f.onRight && f.onRight() !== false) return;
                }
                this._move(dir[0], dir[1]);
                return;
            }
            if (event.repeat) return;
            if (k === ' ' || k === 'Enter' || k === 'Spacebar') {
                if (event.preventDefault) event.preventDefault();
                if (this.focused && this.focused.visible) {
                    this._hoverHidden = false;
                    this._activate(this.focused, { key: true });
                }
                return;
            }
            if (k === 'Escape' || k === 'Esc') {
                if (this.onBackFn) { sound('menuClick'); this.onBackFn(); }
            }
        }

        onBack() { if (this.onBackFn) this.onBackFn(); }

        _candidates(from) {
            return this.focusables.filter(r => {
                if (r === from || !r.visible) return false;
                // rows scrolled out of view are only reached from inside the list
                if (r.list && !r.list._rowInView(r) && (!from || from.list !== r.list)) return false;
                return true;
            });
        }

        _move(dx, dy) {
            const cur = this.focused;
            if (!cur || !cur.visible) { this._initialFocus(); return; }
            const c = this._center(cur);
            const cands = this._candidates(cur);
            let best = null, bestScore = Infinity;
            cands.forEach(r => {
                const p = this._center(r), vx = p.x - c.x, vy = p.y - c.y;
                const along = vx * dx + vy * dy, ortho = Math.abs(vx * dy - vy * dx);
                if (along <= 4) return;
                const score = along + ortho * (ortho > along ? 4 : 2);
                if (score < bestScore) { bestScore = score; best = r; }
            });
            if (!best) {
                // wrap: the item on the far side, as level with this one as possible
                cands.forEach(r => {
                    const p = this._center(r), vx = p.x - c.x, vy = p.y - c.y;
                    const along = vx * dx + vy * dy, ortho = Math.abs(vx * dy - vy * dx);
                    if (along >= -4) return;
                    const score = ortho * 3 + along * 0.25;   // along is negative: farther wins
                    if (score < bestScore) { bestScore = score; best = r; }
                });
            }
            if (best) this.setFocus(best);
        }

        // ----- activation -----

        _activate(rec, o) {
            o = o || {};
            if (this._busy || this.state !== 'open') return;
            if (!rec.enabled) {
                this._look(rec);
                this._deny(rec);
                return;
            }
            sound('menuClick');
            const run = () => {
                this._busy = false;
                if (this.state === 'closed') return;
                this._look(rec);
                if (rec.onActivate) rec.onActivate();
            };
            if (theme.motion && rec.bounce) {
                this._busy = true;
                this._look(rec, { pressed: true });
                this._later(theme.time.sink, () => {
                    this._look(rec, { bounce: true });
                    this._later(theme.time.press, run);
                });
            } else {
                run();
            }
        }

        _deny(rec) {
            const o = rec.obj;
            if (!theme.motion || o._denying) return;
            o._denying = true;
            const x0 = o.x;
            this.scene.tweens.add({
                targets: o, x: x0 + 5, duration: theme.time.deny, yoyo: true, repeat: 2, ease: 'Sine.easeInOut',
                onComplete: () => { o.x = x0; o._denying = false; }
            });
        }

        // ----- lifecycle -----

        open() {
            if (this.state !== 'new') return this;
            stack.push(this);
            syncUiCameraInput();
            this.state = 'opening';
            this._openedAt = (typeof performance !== 'undefined') ? performance.now() : 0;
            this._opener = null;
            const below = stack[stack.length - 2];
            if (below) {
                this._opener = below.focused;
                if (below._press) { below._press = null; }
                // one highlight on screen: the covered screen hides its focus look
                below._hoverHidden = true;
                if (below.focused) below._look(below.focused);
            }
            this._initialFocus();
            const total = this._animateIn();
            const done = () => {
                if (this.state !== 'opening') return;
                this.state = 'open';
                this.inputEnabled = true;
                syncWorldCamera();
                if (!this.focused) this._initialFocus();
                else this._look(this.focused);
            };
            if (total > 0) this._later(total, done); else done();
            return this;
        }

        _restPose(o) {
            if (!o._uiRest) o._uiRest = { x: o.x, y: o.y, alpha: o.alpha, sx: o.scaleX, sy: o.scaleY };
            return o._uiRest;
        }

        // Panels first, then what stands on them from top to bottom
        _animateIn() {
            if (!theme.motion) return 0;
            const T = theme.time, tw = this.scene.tweens;
            let end = 0, n = 0;
            const pop = this.enterStyle === 'pop', fade = this.enterStyle === 'fade';
            const centre = this._popCentre();
            this.objects.forEach(o => {
                if (o._ui.noAnim) return;
                const rest = this._restPose(o);
                if (o._ui.backdrop) {
                    o.setAlpha(0);
                    tw.add({ targets: o, alpha: rest.alpha, duration: T.backdrop });
                    end = Math.max(end, T.backdrop);
                    return;
                }
                const isCtl = o._ui.layer >= 4 && o._uiRec;
                const delay = isCtl ? Math.min(240, 60 + (n++) * T.stagger)
                    : (o._ui.panel || pop ? 0 : Math.min(150, 30 + rest.y * 0.2));
                o.setAlpha(0);
                const to = { alpha: { value: rest.alpha, ease: 'Quad.easeOut' } };
                if (pop) {
                    o.x = centre.x + (rest.x - centre.x) * 0.82; o.y = centre.y + (rest.y - centre.y) * 0.82;
                    o.setScale(rest.sx * 0.82, rest.sy * 0.82);
                    Object.assign(to, { x: rest.x, y: rest.y, scaleX: rest.sx, scaleY: rest.sy });
                } else if (!fade) {
                    o.y = rest.y + (o._ui.panel ? 34 : 22);
                    to.y = rest.y;
                    if (isCtl || o._ui.panel) {
                        const k = isCtl ? 0.86 : 0.97;
                        o.setScale(rest.sx * k, rest.sy * k);
                        Object.assign(to, { scaleX: rest.sx, scaleY: rest.sy });
                    }
                }
                tw.add(Object.assign({
                    targets: o, duration: T.enter, delay: delay,
                    ease: fade ? 'Quad.easeOut' : 'Back.easeOut', easeParams: fade ? undefined : [1.7]
                }, to));
                end = Math.max(end, delay + T.enter);
            });
            if (this._pattern) this._driftPattern();
            return end;
        }

        _driftPattern() {
            if (quiet() || !this._pattern) return;
            this.scene.tweens.add({ targets: this._pattern, tilePositionX: 96, tilePositionY: -96, duration: theme.time.drift, repeat: -1 });
        }

        _popCentre() {
            const p = this.objects.find(o => o._ui.panel);
            return p ? { x: p.x, y: p.y } : { x: VIEW_W / 2, y: VIEW_H / 2 };
        }

        _animateLate(o) {
            if (!theme.motion || o._ui.noAnim) return;
            const rest = this._restPose(o);
            o.setAlpha(0);
            const to = { alpha: rest.alpha };
            if (!o._ui.backdrop && !o._ui.fadeOnly) { o.y = rest.y + 12; to.y = rest.y; }
            this.scene.tweens.add(Object.assign({ targets: o, duration: theme.time.enter, ease: 'Back.easeOut', easeParams: [1.3] }, to));
        }

        close(cb) {
            if (this.state === 'closing' || this.state === 'closed') return;
            if (this.state === 'new') { this.destroy(); if (cb) cb(); return; }
            this.state = 'closing';
            syncWorldCamera();
            this.inputEnabled = false;
            const finish = () => {
                this.destroy();
                if (cb) cb();
            };
            if (!theme.motion) { finish(); return; }
            const T = theme.time, tw = this.scene.tweens;
            const pop = this.enterStyle === 'pop';
            this.objects.forEach(o => {
                if (!o.active || o._ui.noAnim) return;
                tw.killTweensOf(o);
                const to = { alpha: 0 };
                if (!o._ui.backdrop) {
                    if (pop || o._uiRec) { to.scaleX = o.scaleX * 0.92; to.scaleY = o.scaleY * 0.92; }
                    if (!pop) to.y = o.y + (o._ui.panel ? 14 : -10);
                }
                tw.add(Object.assign({ targets: o, duration: T.leave, ease: 'Quad.easeIn' }, to));
            });
            // blocker and rings vanish with the rest
            this.objects.forEach(o => { if (o._ui.noAnim && o !== this.blocker && o.setAlpha) o.setAlpha(0); });
            this._timers.push(this.scene.time.delayedCall(T.leave, finish));
        }

        destroy(silent) {
            if (this.state === 'closed') return;
            const wasOpen = this.state !== 'new';
            this.state = 'closed';
            this.inputEnabled = false;
            const scene = this.scene;
            try { scene.events.off('postupdate', this._updater); } catch (e) { /* scene gone */ }
            this._timers.forEach(t => { try { t.remove(false); } catch (e) { /* gone */ } });
            this._timers = [];
            this._listeners.forEach(l => { try { l.target.off(l.event, l.fn); } catch (e) { /* gone */ } });
            this._listeners = [];
            this.focusables.forEach(r => { dropTweens(r); });
            this.lists.forEach(l => l._destroyMask());
            this.objects.forEach(o => {
                try { if (scene.tweens) scene.tweens.killTweensOf(o); } catch (e) { /* gone */ }
                if (o.destroy && o.active !== false) o.destroy();
            });
            this.objects = [];
            const idx = stack.indexOf(this);
            if (idx !== -1) stack.splice(idx, 1);
            syncWorldCamera();
            syncUiCameraInput();
            if (wasOpen && !silent) {
                // a held Space / Up must not jump on the first gameplay frame
                if (typeof wasJumpPressed !== 'undefined') wasJumpPressed = true;
                const top = topScreen();
                if (top && idx === stack.length) {
                    // focus goes back to the item that opened this screen
                    top._hoverHidden = false;
                    if (this._opener && top.focusables.indexOf(this._opener) !== -1 && this._opener.visible) {
                        top.setFocus(this._opener, { silent: true });
                    } else if (top.focused) top._look(top.focused);
                }
            }
        }

        _update() {
            this.lists.forEach(l => l._sync());
            const delta = this.scene.game.loop.delta;
            this._born += delta;
            const t = this._born;
            // a glint of light slides along the top edge of each panel in turn
            if (this._glints.length && !quiet()) {
                this._glints.forEach((g, i) => {
                    const p = (t * 0.00011 + i * 0.23) % 1 / 0.3;
                    if (p < 1) g.x = -g._half + p * g._half * 2;
                    g.setAlpha(p < 1 ? Math.sin(p * Math.PI) * 0.9 : 0);
                });
            }
            for (let i = 0; i < this._ticks.length; i++) this._ticks[i](t, Math.min(0.05, delta / 1000));
        }

        // The kit's springy key: `top` lifts under focus, sinks when pressed
        _spring(top, st, lip, enabled) {
            const tw = this.scene.tweens;
            tw.killTweensOf(top);
            const up = st.focused && enabled;
            const y = st.pressed ? lip - 1 : (up ? -theme.lift : 0);
            const sx = st.pressed ? 0.985 : (up ? 1.025 : 1), sy = st.pressed ? 0.96 : sx;
            if (!theme.motion || this.state === 'closed') { top.setPosition(0, y).setScale(1); return; }
            if (st.bounce) { top.y = lip - 1; top.setScale(1.03, 0.9); }
            if (top.y === y && top.scaleX === sx && top.scaleY === sy) return;
            tw.add({ targets: top, y: y, scaleX: sx, scaleY: sy, duration: st.pressed ? theme.time.sink : theme.time.spring,
                ease: st.pressed ? 'Quad.easeOut' : 'Back.easeOut', easeParams: st.pressed ? undefined : [st.bounce ? 4 : 2.6] });
        }

        // A band of light crosses a focused key, then waits
        _sheen(rec, img, w, on) {
            if (rec._sheenTween) {
                if (on) return;
                rec._sheenTween.stop(); rec._sheenTween = null;
            }
            img.setAlpha(0);
            if (!on || quiet()) return;
            const half = w / 2 - 16;
            rec._sheenTween = this.scene.tweens.addCounter({
                from: 0, to: 1, duration: theme.time.sheen, repeat: -1, repeatDelay: theme.time.sheenGap, ease: 'Sine.easeInOut',
                onUpdate: (t) => { const v = t.getValue(); img.setX(-half + v * half * 2).setAlpha(Math.sin(v * Math.PI) * 0.55); }
            });
        }

        // Replace the content made by the previous rebuild(fn) with a cross-fade
        rebuild(fn) {
            const oldGroup = this._lastGroup || 0;
            const old = oldGroup ? this.objects.filter(o => o._ui.group === oldGroup) : [];
            const oldFocused = this.focused;
            const keepLabel = oldFocused && oldFocused.group === oldGroup && oldGroup ? oldFocused.label : null;
            const keepKind = oldFocused ? oldFocused.kind : null;
            // drop the old group's records now so focus cannot land on them
            const oldRecs = this.focusables.filter(r => oldGroup && r.group === oldGroup);
            oldRecs.forEach(r => { dropTweens(r); });
            this.focusables = this.focusables.filter(r => oldRecs.indexOf(r) === -1);
            this.lists = this.lists.filter(l => {
                if (oldGroup && l.group === oldGroup) { l._destroyMask(); return false; }
                return true;
            });
            if (oldRecs.indexOf(this.focused) !== -1) this.focused = null;

            const g = ++this._groups;
            this._group = g;
            const live = this.state === 'opening' || this.state === 'open';
            const prevState = this.state;
            if (live) this.state = 'rebuilding';     // suppress the per-object late animation
            try { fn(); } finally { if (live) this.state = prevState; this._group = 0; }
            // later builder calls belong to the permanent set again, but the
            // next rebuild replaces group g
            this._group = 0;
            this._lastGroup = g;
            const fresh = this.objects.filter(o => o._ui.group === g);

            const T = theme.time;
            this.objects = this.objects.filter(o => old.indexOf(o) === -1);
            if (live && theme.motion) {
                old.forEach(o => {
                    if (!o.active) return;
                    this.scene.tweens.killTweensOf(o);
                    this.scene.tweens.add({ targets: o, alpha: 0, duration: T.fade, onComplete: () => o.destroy() });
                });
                fresh.forEach(o => {
                    if (o._ui.noAnim) return;
                    const a = this._restPose(o).alpha;
                    o.setAlpha(0);
                    this.scene.tweens.add({ targets: o, alpha: a, duration: T.fade, delay: 60 });
                });
            } else {
                old.forEach(o => { if (o.active) o.destroy(); });
            }
            if (!this.focused || this.focusables.indexOf(this.focused) === -1) {
                const freshRecs = this.focusables.filter(r => r.group === g && r.visible);
                const pick = (keepLabel && freshRecs.find(r => r.label === keepLabel && r.kind === keepKind)) ||
                    freshRecs.find(r => r.isDefault) || freshRecs.find(r => r.enabled) || null;
                this.focused = null;
                if (pick) this.setFocus(pick, { silent: true });
                else this._initialFocus();
            }
            return this;
        }

        // The group id rebuild() gives new objects: objects made by later
        // builder calls inside fn join it.
        get _currentGroup() { return this._group; }

        // ----- builders -----

        panel(x, y, w, h, o) {
            o = o || {};
            const c = box(this.scene, x, y);
            c.add(this.scene.add.image(0, 0, paintPanel(this.scene, w, h, o)));
            if (o.header) {
                const t = this.scene.add.text(0, -h / 2 + 22, String(o.header).toUpperCase(),
                    textStyle(theme.size.header, 'light', { stroke: css(theme.color.ink), strokeThickness: 4 })).setOrigin(0.5);
                if (t.setLetterSpacing) t.setLetterSpacing(1.5);
                c.add(t);
            }
            const gl = this.scene.add.image(0, -h / 2 + 2, 'ui_glint').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
            gl._half = Math.max(0, w / 2 - 82);
            c.add(gl);
            this._glints.push(gl);
            c.on('destroy', () => { this._glints = this._glints.filter(g => g !== gl); });
            c.setSize(w, h);
            c.panelW = w; c.panelH = h;
            return this._adopt(c, 1, { panel: true });
        }

        title(x, y, text, o) {
            o = o || {};
            const scene = this.scene, C = theme.color;
            const c = box(scene, x, y);
            const size = o.size || (o.ribbon ? theme.size.ribbon : theme.size.title);
            const t = scene.add.text(0, 0, text, textStyle(size, o.color || 'gold', {
                stroke: css(C.ink), strokeThickness: Math.round(size / 5),
                shadow: { offsetX: 0, offsetY: 4, color: theme.text.black, blur: 0, fill: true, stroke: true }
            })).setOrigin(0.5, 0.5);
            if (t.setLetterSpacing) t.setLetterSpacing(o.ribbon ? 2 : 1);
            // lit from above: pale at the top, deep at the foot
            const base = numColor(textColor(o.color || 'gold'));
            const g = t.context.createLinearGradient(0, t.height * 0.2, 0, t.height * 0.8);
            g.addColorStop(0, css(shade(base, 0.62))); g.addColorStop(0.45, css(base)); g.addColorStop(1, css(shade(base, -0.16)));
            t.setFill(g);
            let rib = null;
            const drawRibbon = () => { if (rib) rib.setTexture(paintRibbon(scene, even(Math.max(220, t.width + 90)), size + 26)); };
            if (o.ribbon) { rib = scene.add.image(0, 0, 'ui_glow'); c.add(rib); drawRibbon(); t.y = -1; }
            c.add(t);
            c.text = t;
            c.setText = (s) => { t.setText(s); drawRibbon(); return c; };
            return this._adopt(c, 3);
        }

        label(x, y, text, o) {
            o = o || {};
            const st = o.style || 'body';
            const size = o.size || theme.size[st] || theme.size.body;
            const defColor = { body: 'light', small: 'dim', caps: 'caps', value: 'gold', mono: 'cyan' }[st];
            const extra = {};
            if (st === 'mono') extra.fontFamily = theme.fontMono;
            if (st === 'value' || o.outline) { extra.stroke = css(theme.color.ink); extra.strokeThickness = 4; }
            if (o.wrap) { extra.wordWrap = { width: o.wrap, useAdvancedWrap: true }; extra.align = o.align || 'center'; }
            if (st === 'body' || st === 'small') extra.fontStyle = o.bold === false ? 'normal' : 'bold';
            const t = this.scene.add.text(x, y, st === 'caps' ? String(text).toUpperCase() : text,
                textStyle(size, o.color || defColor, extra));
            if (st === 'caps' && t.setLetterSpacing) t.setLetterSpacing(1.5);
            const ax = { left: 0, center: 0.5, right: 1 }[o.align || 'center'];
            t.setOrigin(ax, 0.5);
            return this._adopt(t, 3);
        }

        icon(x, y, name, size, color) {
            const g = makeIcon(this.scene, name, size || 24, color);
            g.setPosition(x, y);
            return this._adopt(g, 3);
        }

        stat(x, y, iconName, text, o) {
            o = o || {};
            const scene = this.scene, C = theme.color;
            const c = box(scene, x, y);
            const bg = scene.add.graphics();
            const ic = makeIcon(scene, iconName, 20, o.iconColor);
            const t = scene.add.text(0, 0, String(text), textStyle(theme.size.stat, o.color || 'light',
                o.mono ? { fontFamily: theme.fontMono } : {})).setOrigin(0, 0.5);
            c.add([bg, ic, t]);
            const layout = () => {
                const w = 14 + 22 + 8 + t.width + 14, h = 32, r = theme.radius.chip;
                const ox = o.align === 'left' ? w / 2 : (o.align === 'right' ? -w / 2 : 0);
                bg.x = ox; ic.x = 0;
                bg.clear();
                bg.fillStyle(C.ink, 0.35); bg.fillRoundedRect(-w / 2 - 2, -h / 2 + 1, w + 4, h + 4, r + 2);
                bg.fillStyle(C.ink, 1); bg.fillRoundedRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4, r + 2);
                bg.fillStyle(shade(C.panelHi, 0.22), 1); bg.fillRoundedRect(-w / 2, -h / 2, w, h, r);
                bg.fillStyle(C.chip, 1); bg.fillRoundedRect(-w / 2 + 1.2, -h / 2 + 1.5, w - 2.4, h - 2.5, r - 1);
                bg.fillStyle(C.cardHi, 0.55); bg.fillRoundedRect(-w / 2 + 5, -h / 2 + 3, w - 10, 10, 5);
                ic.setPosition(ox - w / 2 + 14 + 11, 0);
                t.setPosition(ox - w / 2 + 14 + 22 + 8, 0);
                c.setSize(w, h);
            };
            layout();
            c.setText = (s) => { t.setText(String(s)); layout(); return c; };
            c.text = t;
            return this._adopt(c, 3);
        }

        hintBar(items) {
            const scene = this.scene, C = theme.color;
            const c = box(scene, VIEW_W / 2, VIEW_H - 18);
            c.add(scene.add.image(0, 0, hdTexture(scene, 'ui_hintbar', VIEW_W, 36, ctx => {
                ctx.fillStyle = vfill(ctx, 0, 36, [[0, 0x0a1226, 0.66], [1, 0x050a18, 0.9]]); ctx.fillRect(0, 0, VIEW_W, 36);
                const g = ctx.createLinearGradient(0, 0, VIEW_W, 0);
                g.addColorStop(0, 'rgba(150,185,255,0)'); g.addColorStop(0.5, 'rgba(170,200,255,0.55)'); g.addColorStop(1, 'rgba(150,185,255,0)');
                ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, 1);
            })));
            const parts = [];
            if (typeof items === 'string') {
                parts.push(scene.add.text(0, 0, items, textStyle(theme.size.small, 'dim')).setOrigin(0, 0.5));
            } else {
                (items || []).forEach(([key, label]) => {
                    const kt = scene.add.text(0, 0, key, textStyle(theme.size.keyChip, 'dark')).setOrigin(0.5);
                    const kw = Math.max(26, kt.width + 14), kr = theme.radius.keyChip;
                    const kg = scene.add.image(0, 0, paintKeyCap(scene, Math.ceil(kw), 22, kr));
                    const chip = scene.add.container(0, 0, [kg, kt]);
                    chip.chipW = kw;
                    kt.y = -1;
                    const lt = scene.add.text(0, 0, label, textStyle(theme.size.small, 'dim')).setOrigin(0, 0.5);
                    parts.push(chip, lt);
                });
            }
            let total = 0;
            const widths = parts.map((p, i) => {
                const w = p.chipW || p.width;
                const gap = p.chipW ? 7 : (i < parts.length - 1 ? 22 : 0);
                total += w + gap;
                return [w, gap];
            });
            let px = -total / 2;
            parts.forEach((p, i) => {
                const [w, gap] = widths[i];
                p.x = p.chipW ? px + w / 2 : px;
                px += w + gap;
                c.add(p);
            });
            this._hintBar = c;
            const out = this._adopt(c, 5);
            syncHintBars();
            return out;
        }

        button(x, y, text, o) {
            o = o || {};
            const scene = this.scene;
            const S = theme.button[o.size || 'md'] || theme.button.md;
            const c = box(scene, x, y);
            const lipI = scene.add.image(0, 0, 'ui_glow');
            const top = scene.add.container(0, 0);
            const face = scene.add.image(0, 0, 'ui_glow');
            const sheen = scene.add.image(0, 0, 'ui_sheen').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
            const ring = scene.add.image(0, 0, 'ui_glow').setAlpha(0);
            const label = scene.add.text(0, 0, text, textStyle(S.font, 'light', {
                stroke: theme.text.black, strokeThickness: 3
            })).setOrigin(0.5, 0.5);
            let ic = null;
            top.add([face, sheen, label]);
            c.add([lipI, ring, top]);
            let roleName = o.role || 'go';
            let enabled = o.enabled !== false;
            let iconName = o.locked ? 'lock' : o.icon;
            let w = 0;
            const h = S.h;
            const st = { focused: false, pressed: false, bounce: false };

            const rc = () => enabled ? roleOf(roleName) : theme.roles.disabled;
            const layout = () => {
                if (ic) { ic.destroy(); ic = null; }
                const iconW = iconName ? S.icon + 8 : 0;
                w = even(o.width || Math.max(S.minW, Math.ceil(label.width) + S.pad * 2 + iconW));
                if (iconName) {
                    ic = makeIcon(scene, iconName, S.icon, enabled ? (o.iconColor !== undefined ? o.iconColor : theme.color.white) : theme.color.iconDisabled);
                    top.add(ic);
                    fix(ic);
                }
                const groupW = iconW + label.width;
                if (ic) ic.setPosition(-groupW / 2 + S.icon / 2, 0);
                label.setPosition(-groupW / 2 + iconW + label.width / 2, -1);
                label.setColor(rc().text);
                label.setStroke(rc().ink, 4);
                sheen.setDisplaySize(44, h - 5);
                lipI.setTexture(paintKeyLip(scene, enabled ? roleName : 'disabled', w, h, S.r, S.lip, rc()));
                ring.setTexture(paintRing(scene, w + 7, h + S.lip + 7, S.r + 3.5));
                ring.y = S.lip / 2;
                const hitH = Math.max(h + S.lip, isTouch() ? theme.touchMinHit : 0);
                c.setSize(w + 4, hitH);
                if (c.input && c.input.hitArea) {
                    c.input.hitArea.setTo(0, 0, w + 4, hitH);
                }
                paint();
            };
            const paint = () => {
                const bright = enabled && (st.focused || st.pressed);
                face.setTexture(paintKeyFace(scene, enabled ? roleName : 'disabled', w, h, S.r, rc(), bright));
                this._spring(top, st, S.lip, enabled);
            };
            c._uiCenter = () => { const m = c.getWorldTransformMatrix(); return { x: m.tx, y: m.ty }; };
            layout();
            c.setInteractive({ useHandCursor: true });
            this._adopt(c, 4);
            const rec = this._register(c, {
                kind: 'button', label: text, enabled: enabled, default: o.default,
                onActivate: () => { if (o.onClick) o.onClick(c); },
                look: (s, r) => {
                    st.focused = s.focused; st.pressed = s.pressed; st.bounce = !!s.bounce;
                    paint();
                    this._pulse(r, ring, s.focused);
                    this._sheen(r, sheen, w, s.focused && enabled && !s.pressed);
                }
            });
            c.record = rec;
            c.setLabel = (s) => { label.setText(s); rec.label = s; c.uiLabel = s; layout(); return c; };
            c.setRole = (r) => { roleName = r; layout(); return c; };
            c.setEnabled = (b) => { enabled = b !== false; rec.enabled = enabled; if (o.locked && enabled) iconName = o.icon; layout(); return c; };
            const setVis = c.setVisible.bind(c);
            c.setVisible = (v) => {
                setVis(v);
                if (!v && this.focused === rec) { this.focused = null; this._move(0, 1); if (!this.focused) this._initialFocus(); }
                return c;
            };
            c.label = label;
            return c;
        }

        iconButton(x, y, iconName, o) {
            o = o || {};
            const scene = this.scene;
            const d = even(o.size || 44), lip = 4, on = o.enabled !== false;
            const c = box(scene, x, y);
            const top = scene.add.container(0, 0), ring = scene.add.image(0, lip / 2, paintRing(scene, d + 8, d + lip + 8, d / 2 + 4)).setAlpha(0);
            const name = on ? (o.role || 'neutral') : 'disabled';
            const rc = on ? roleOf(name) : theme.roles.disabled;
            const face = scene.add.image(0, 0, paintKeyFace(scene, name, d, d, d / 2, rc, false));
            const ic = makeIcon(scene, iconName, Math.round(d * 0.46), on ? (o.iconColor !== undefined ? o.iconColor : theme.color.white) : theme.color.iconDisabled);
            top.add([face, ic]);
            c.add([scene.add.image(0, 0, paintKeyLip(scene, name, d, d, d / 2, lip, rc)), ring, top]);
            const st = { focused: false, pressed: false, bounce: false };
            const hit = Math.max(d + lip, isTouch() ? theme.touchMinHit : 0);
            c.setSize(hit, hit);
            c.setInteractive({ useHandCursor: true });
            c._uiCenter = () => { const m = c.getWorldTransformMatrix(); return { x: m.tx, y: m.ty }; };
            this._adopt(c, 4);
            const rec = this._register(c, {
                kind: 'iconButton', label: o.label || iconName, default: o.default, enabled: on,
                onActivate: () => { if (o.onClick) o.onClick(c); },
                look: (s, r) => {
                    st.focused = s.focused; st.pressed = s.pressed; st.bounce = !!s.bounce;
                    face.setTexture(paintKeyFace(scene, name, d, d, d / 2, rc, on && (s.focused || s.pressed)));
                    this._spring(top, st, lip, on);
                    this._pulse(r, ring, s.focused);
                }
            });
            c.record = rec;
            return c;
        }

        toggle(x, y, labelText, value, onChange, o) {
            o = o || {};
            const scene = this.scene, C = theme.color;
            const w = even(o.width || 300), h = 44, rowH = 38;
            const c = box(scene, x, y);
            const bg = scene.add.image(0, 0, 'ui_glow'), ring = scene.add.image(0, 0, paintRing(scene, w + 8, rowH + 8, 15)).setAlpha(0);
            const SW = 60, SH = 30, sx = w / 2 - 16 - SW / 2;
            const sw = scene.add.image(sx, 0, 'ui_glow'), knob = scene.add.image(0, 0, paintKnob(scene, SH / 2 - 1));
            const t = scene.add.text(-w / 2 + 16, 0, labelText, textStyle(theme.size.body, 'light')).setOrigin(0, 0.5);
            const stateT = scene.add.text(0, 0, '', textStyle(theme.size.switchText, 'light')).setOrigin(0.5);
            c.add([bg, ring, t, sw, stateT, knob]);
            let val = !!value;
            const st = { focused: false };
            const paint = (animate) => {
                bg.setTexture(paintCard(scene, w, rowH, theme.radius.row, st.focused ? 'normal_hot' : 'normal')).setAlpha(st.focused ? 1 : 0.8);
                sw.setTexture(paintSwitch(scene, val, SW, SH));
                stateT.setText(val ? 'ON' : 'OFF');
                stateT.setPosition(val ? sx - SW / 2 + 17 : sx + SW / 2 - 18, 0);
                stateT.setColor(val ? theme.text.white : theme.text.off);
                const kx = val ? sx + SW / 2 - SH / 2 : sx - SW / 2 + SH / 2;
                scene.tweens.killTweensOf(knob);
                knob.setScale(1);
                if (animate && theme.motion) {
                    scene.tweens.add({ targets: knob, x: kx, duration: theme.time.knob * 1.6, ease: 'Back.easeOut', easeParams: [2.4] });
                    scene.tweens.add({ targets: knob, scaleX: 1.25, scaleY: 0.86, duration: 70, yoyo: true });
                } else knob.x = kx;
            };
            paint(false);
            c.setSize(w, Math.max(h, isTouch() ? theme.touchMinHit : 0));
            c.setInteractive({ useHandCursor: true });
            c._uiCenter = () => { const m = c.getWorldTransformMatrix(); return { x: m.tx, y: m.ty }; };
            this._adopt(c, 4);
            const rec = this._register(c, {
                kind: 'toggle', label: labelText, bounce: false, default: o.default,
                onActivate: () => { val = !val; paint(true); if (onChange) onChange(val); },
                look: (s, r) => { const was = st.focused; st.focused = s.focused; if (was !== s.focused) paint(false); this._pulse(r, ring, s.focused); }
            });
            c.record = rec;
            Object.defineProperty(c, 'value', { get: () => val });
            c.setValue = (v) => { val = !!v; paint(false); return c; };
            return c;
        }

        slider(x, y, w, value01, onChange, o) {
            o = o || {};
            const scene = this.scene;
            const H = 12, HR = 14;
            const c = box(scene, x, y);
            const well = scene.add.image(0, 0, paintWell(scene, even(w), H, H / 2)), fill = scene.add.graphics(), handle = scene.add.container(0, 0);
            const ring = scene.add.image(0, 0, paintRing(scene, HR * 2 + 8, HR * 2 + 8, HR + 4)).setAlpha(0);
            const dot = scene.add.graphics();
            dot.fillStyle(theme.roles.nav.base, 1); dot.fillCircle(0, 0, 4.5);
            dot.fillStyle(theme.roles.nav.light, 1); dot.fillCircle(-0.8, -1.2, 2.4);
            handle.add([ring, scene.add.image(0, 0, paintKnob(scene, HR)), dot]);
            const valT = o.showValue === false ? null :
                scene.add.text(w / 2 + 16, 0, '', textStyle(theme.size.sliderValue, 'light')).setOrigin(0, 0.5);
            let val = Math.max(0, Math.min(1, value01 || 0));
            const st = { focused: false, dragging: false };
            const items = [well, fill, handle];
            if (valT) items.push(valT);
            c.add(items);
            const paint = () => {
                const rc = theme.roles.nav, fw = Math.max(H, w * val);
                fill.clear();
                fill.fillStyle(rc.lip, 1); fill.fillRoundedRect(-w / 2, -H / 2, fw, H, H / 2);
                fill.fillStyle(st.focused ? shade(rc.light, 0.15) : rc.light, 1); fill.fillRoundedRect(-w / 2 + 1, -H / 2 + 1, fw - 2, H - 4, (H - 4) / 2);
                fill.fillStyle(theme.color.white, 0.45); fill.fillRoundedRect(-w / 2 + 4, -H / 2 + 2, Math.max(0, fw - 8), 2.5, 1.2);
                handle.x = -w / 2 + w * val;
                if (valT) valT.setText(Math.round(val * 100) + '%');
                handle.setScale(st.focused ? 1.12 : 1);
            };
            const set = (v, fire) => {
                v = Math.max(0, Math.min(1, Math.round(v * 100) / 100));
                if (v === val) return;
                val = v; paint();
                if (fire && onChange) onChange(val);
            };
            paint();
            // hit area: the whole track plus the handle
            const hitH = Math.max(HR * 2 + 6, isTouch() ? theme.touchMinHit : 0);
            const hitW = w + HR * 2 + 6;
            c.setSize(hitW, hitH);
            c.setInteractive({ useHandCursor: true, draggable: true });
            c._uiCenter = () => { const m = c.getWorldTransformMatrix(); return { x: m.tx, y: m.ty }; };
            const fromPointer = (p) => {
                const m = c.getWorldTransformMatrix();
                set((p.x - (m.tx - w / 2)) / w, true);
            };
            c.on('pointerdown', (p) => { if (this._acceptsPointer()) { st.dragging = true; fromPointer(p); } });
            c.on('drag', (p) => { if (st.dragging && this._acceptsPointer()) fromPointer(p); });
            c.on('dragend', () => { st.dragging = false; });
            c.on('pointerup', () => { st.dragging = false; });
            this._adopt(c, 4);
            const rec = this._register(c, {
                kind: 'slider', label: o.label || 'Slider', bounce: false, default: o.default,
                onActivate: null,
                onLeft: () => { set(val - 0.05, true); sound('menuHover'); return true; },
                onRight: () => { set(val + 0.05, true); sound('menuHover'); return true; },
                look: (s, r) => { st.focused = s.focused; paint(); this._pulse(r, ring, s.focused); }
            });
            c.record = rec;
            Object.defineProperty(c, 'value', { get: () => val });
            c.setValue = (v) => { set(v, false); return c; };
            return c;
        }

        tabs(x, y, labels, activeIndex, onChange, o) {
            o = o || {};
            const scene = this.scene;
            const c = box(scene, x, y);
            const texts = labels.map(l => scene.add.text(0, 0, l, textStyle(theme.size.tab, 'light')).setOrigin(0.5));
            const TW = even(Math.max(...texts.map(t => t.width)) + 36), H = 38, gap = 6, padX = 5;
            const total = labels.length * TW + (labels.length - 1) * gap + padX * 2;
            // the pill (lit key plus its focus ring) slides between the tabs
            const pill = scene.add.container(0, 0), face = scene.add.image(0, -1, 'ui_glow');
            const ring = scene.add.image(0, -1, paintRing(scene, TW + 7, H + 6, theme.radius.tab + 3)).setAlpha(0);
            pill.add([ring, face]);
            c.add([scene.add.image(0, 0, paintWell(scene, even(total), H + 10, 14)), pill]);
            const zones = [];
            let idx = Math.max(0, Math.min(labels.length - 1, activeIndex || 0));
            const st = { focused: false };
            texts.forEach((t, i) => {
                t.x = -total / 2 + padX + i * (TW + gap) + TW / 2;
                c.add(t);
                const z = scene.add.zone(t.x, 0, TW, Math.max(H, isTouch() ? theme.touchMinHit : 0));
                z.setInteractive({ useHandCursor: true });
                z.uiLabel = labels[i];
                zones.push(z);
                c.add(z);
            });
            const paint = (slide) => {
                const rc = roleOf('nav');
                face.setTexture(paintKeyFace(scene, 'nav', TW, H - 2, theme.radius.tab, rc, st.focused));
                texts.forEach((t, i) => {
                    if (i === idx) { t.setColor(theme.text.white); t.setStroke(rc.ink, 4); t.y = -2; }
                    else { t.setColor(theme.text.caps); t.setStroke(theme.text.black, 0); t.y = 0; }
                });
                scene.tweens.killTweensOf(pill);
                if (slide && theme.motion) scene.tweens.add({ targets: pill, x: texts[idx].x, duration: 240, ease: 'Back.easeOut', easeParams: [1.6] });
                else pill.x = texts[idx].x;
            };
            paint();
            c.setSize(total, H + 10);
            c._uiCenter = () => { const m = c.getWorldTransformMatrix(); return { x: m.tx, y: m.ty }; };
            this._adopt(c, 4);
            const change = (i, fire) => {
                i = (i + labels.length) % labels.length;
                if (i === idx) return;
                idx = i; paint(true);
                if (fire && onChange) onChange(idx);
            };
            const rec = this._register(c, {
                kind: 'tabs', label: o.label || labels.join(' / '), bounce: false, default: o.default, hit: null,
                onActivate: null,
                onLeft: () => { change(idx - 1, true); sound('menuClick'); return true; },
                onRight: () => { change(idx + 1, true); sound('menuClick'); return true; },
                look: (s, r) => { const was = st.focused; st.focused = s.focused; if (was !== s.focused) paint(); this._pulse(r, ring, s.focused); }
            });
            zones.forEach((z, i) => {
                z.on('pointerover', () => { if (this._acceptsPointer()) { this._hoverHidden = false; this.setFocus(rec, { source: 'pointer' }); } });
                z.on('pointerup', (p) => {
                    if (!this._acceptsPointer()) return;
                    if (i !== idx) { sound('menuClick'); change(i, true); }
                    if (p && p.wasTouch) { this._hoverHidden = true; this._look(rec); }
                });
            });
            c.record = rec;
            Object.defineProperty(c, 'index', { get: () => idx });
            c.setActive = (i) => { change(i, false); return c; };
            return c;
        }

        _buildCard(c, w, h, o, layer) {
            const scene = this.scene, C = theme.color;
            w = even(w); h = even(h);
            const R = Math.min(theme.radius.card, h / 2 - 2);
            const bg = scene.add.image(0, 0, 'ui_glow'), badge = scene.add.graphics();
            const ring = scene.add.image(0, 0, paintRing(scene, w + 9, h + 9, R + 4.5)).setAlpha(0);
            const content = scene.add.container(0, 0);
            c.add([bg, ring, content, badge]);
            const parts = [ring, bg, content, badge];
            let state = o.state || 'normal';
            let enabled = o.enabled !== undefined ? o.enabled !== false : state !== 'locked';
            const st = { focused: false, pressed: false };
            const paint = (bounce) => {
                const locked = state === 'locked', sel = state === 'selected', owned = state === 'owned';
                const lift = st.pressed ? 1.5 : (st.focused && !locked ? -theme.lift : 0);
                bg.setTexture(paintCard(scene, w, h, R, (locked ? 'locked' : sel ? 'selected' : 'normal') + (st.focused && !locked ? '_hot' : '')));
                content.setAlpha(locked ? 0.75 : 1);
                badge.clear();
                const bx = w / 2 - 12, by = -h / 2 + 12;
                if (sel || owned || locked) {
                    const bc = sel ? theme.roles.go.base : owned ? C.gold : C.trackOff;
                    badge.fillStyle(C.ink, 1); badge.fillCircle(bx, by, 11);
                    badge.fillStyle(shade(bc, 0.4), 1); badge.fillCircle(bx, by, 9.2);
                    badge.fillStyle(bc, 1); badge.fillCircle(bx, by + 0.8, 8.4);
                    if (locked) drawIcon(badge, 'lock', 11, C.lockBadge, bx, by + 0.5);
                    else drawIcon(badge, 'check', 11, C.white, bx, by);
                }
                scene.tweens.killTweensOf(parts);
                if (!theme.motion) parts.forEach(t => { t.y = lift; });
                else {
                    if (bounce) parts.forEach(t => { t.y = 2; });
                    if (content.y !== lift) scene.tweens.add({ targets: parts, y: lift, duration: theme.time.spring, ease: 'Back.easeOut', easeParams: [bounce ? 4 : 2.4] });
                }
            };
            if (o.icon) {
                const hasText = !!o.label;
                const ic = makeIcon(scene, o.icon, Math.min(34, h * 0.42), o.iconColor);
                ic.setPosition(o.layout === 'row' ? -w / 2 + 28 : 0, o.layout === 'row' ? 0 : (hasText ? -h * 0.14 : 0));
                content.add(ic);
            }
            if (o.label) {
                const row = o.layout === 'row';
                const lx = row ? -w / 2 + (o.icon ? 54 : 16) : 0;
                const ly = row ? (o.sub ? -9 : 0) : (o.icon ? h * 0.26 : (o.sub ? -9 : 0));
                const lt = scene.add.text(lx, ly, o.label, textStyle(row ? theme.size.rowLabel : theme.size.cardLabel, 'light')).setOrigin(row ? 0 : 0.5, 0.5);
                content.add(lt);
                c.labelText = lt;
                if (o.sub) {
                    const sy = row ? 10 : ly + 18;
                    content.add(scene.add.text(lx, sy, o.sub, textStyle(theme.size.cardSub, 'dim')).setOrigin(row ? 0 : 0.5, 0.5));
                }
            }
            if (o.right !== undefined) {
                const rt = scene.add.text(w / 2 - 16, 0, String(o.right), textStyle(theme.size.rowRight, o.rightColor || 'gold',
                    o.rightMono ? { fontFamily: theme.fontMono } : {})).setOrigin(1, 0.5);
                content.add(rt);
                c.rightText = rt;
            }
            paint();
            c.setSize(w, Math.max(h, isTouch() ? theme.touchMinHit : 0));
            c.setInteractive({ useHandCursor: true });
            c._uiCenter = () => { const m = c.getWorldTransformMatrix(); return { x: m.tx, y: m.ty }; };
            const cadd = c.add;
            c.add = (child) => { content.add(child); (Array.isArray(child) ? child : [child]).forEach(fix); return c; };
            c._addRaw = cadd;
            c.content = content;
            const info = { c, paint, st, get state() { return state; }, setState: (s) => { state = s; paint(); },
                get enabled() { return enabled; }, setEnabled: (b) => { enabled = b; } };
            const rec = {
                kind: 'card', label: o.label || 'card', default: o.default,
                onActivate: () => { if (o.onClick) o.onClick(c); },
                look: (s) => { st.focused = s.focused; st.pressed = s.pressed; paint(s.bounce); }
            };
            return { info, rec, ring };
        }

        card(x, y, w, h, o) {
            o = o || {};
            const c = box(this.scene, x, y);
            const { info, rec, ring } = this._buildCard(c, w, h, o);
            this._adopt(c, 4);
            const look = rec.look;
            rec.look = (s, rr) => { look(s); this._pulse(rr, ring, s.focused); };
            const r = this._register(c, Object.assign(rec, { enabled: info.enabled }));
            this._finishCard(c, r, info);
            return c;
        }

        _finishCard(c, r, info) {
            c.record = r;
            c.setState = (s) => {
                info.setState(s);
                if (s === 'locked') r.enabled = false; else if (!r._forcedEnabled) r.enabled = true;
                return c;
            };
            c.setEnabled = (b) => { r.enabled = b !== false; r._forcedEnabled = true; return c; };
            Object.defineProperty(c, 'state', { get: () => info.state });
        }

        scrollList(x, y, w, h, o) {
            o = o || {};
            const scene = this.scene, C = theme.color, screen = this;
            const rowH = o.rowHeight || 52, gap = o.gap !== undefined ? o.gap : 8, pad = 8, barW = 8;
            const c = box(scene, x, y);
            const bg = scene.add.image(0, 0, paintWell(scene, w, h, theme.radius.list));
            const content = scene.add.container(0, 0);
            const bar = scene.add.graphics();
            c.add([bg, content, bar]);
            const maskG = scene.make.graphics({ add: false });
            maskG.setScrollFactor(0, 0);
            const mask = maskG.createGeometryMask();
            content.setMask(mask);
            this._adopt(c, 4, {});
            const rows = [];
            let scroll = 0, target = 0, contentH = pad;
            const rowW = w - pad * 2 - barW - 6;
            const list = {
                group: this._group,
                container: c,
                rows: rows,
                _clip() {
                    const m = c.getWorldTransformMatrix();
                    return { x: m.tx - w / 2, y: m.ty - h / 2, w: w, h: h };
                },
                _maxScroll() { return Math.max(0, contentH - h); },
                _rowInView(rec) {
                    const card = rec.obj;
                    const top = card.y - card._rowH / 2 - scroll, bot = card.y + card._rowH / 2 - scroll;
                    return bot > -h / 2 + 2 && top < h / 2 - 2;
                },
                _apply() {
                    content.y = -scroll;
                    rows.forEach(card => {
                        const top = card.y - card._rowH / 2 - scroll, bot = card.y + card._rowH / 2 - scroll;
                        const vis = bot > -h / 2 + 4 && top < h / 2 - 4;
                        if (card.input) card.input.enabled = vis;
                    });
                    bar.clear();
                    const max = this._maxScroll();
                    if (max > 0) {
                        const bx = w / 2 - pad - barW / 2 - 1, th = h - pad * 2;
                        const thumb = Math.max(28, th * h / contentH), ty = -h / 2 + pad + (th - thumb) * (scroll / max);
                        bar.fillStyle(theme.color.black, 0.35); bar.fillRoundedRect(bx - barW / 2, -h / 2 + pad, barW, th, barW / 2);
                        bar.fillStyle(C.scrollThumb, 1); bar.fillRoundedRect(bx - barW / 2, ty, barW, thumb, barW / 2);
                        bar.fillStyle(C.white, 0.4); bar.fillRoundedRect(bx - barW / 2 + 1.5, ty + 3, 2, thumb - 6, 1);
                    }
                },
                _sync() {
                    const cl = this._clip();
                    maskG.clear();
                    maskG.fillStyle(theme.color.white, 1);
                    maskG.fillRect(cl.x + 2, cl.y + 2, cl.w - 4, cl.h - 4);
                },
                _scrollTo(v, animate) {
                    target = Math.max(0, Math.min(this._maxScroll(), v));
                    scene.tweens.killTweensOf(proxy);
                    if (animate && theme.motion) {
                        proxy.v = scroll;
                        scene.tweens.add({ targets: proxy, v: target, duration: theme.time.scroll, ease: 'Quad.easeOut',
                            onUpdate: () => { scroll = proxy.v; this._apply(); } });
                    } else { scroll = target; this._apply(); }
                },
                _ensureVisible(rec) {
                    const card = rec.obj;
                    const top = card.y - card._rowH / 2, bot = card.y + card._rowH / 2;
                    const viewTop = target - h / 2 + pad, viewBot = target + h / 2 - pad;
                    if (top < viewTop) this._scrollTo(target - (viewTop - top), true);
                    else if (bot > viewBot) this._scrollTo(target + (bot - viewBot), true);
                },
                _destroyMask() { try { content.clearMask(); maskG.destroy(); } catch (e) { /* gone */ } },
                addCard(rh, co) {
                    co = co || {};
                    const card = scene.add.container(-w / 2 + pad + rowW / 2, -h / 2 + contentH + rh / 2);
                    card._rowH = rh;
                    content.add(card);
                    const { info, rec, ring } = screen._buildCard(card, rowW, rh, Object.assign({ layout: 'row' }, co));
                    fix(card);
                    card._uiCenter = () => {
                        const m = card.getWorldTransformMatrix();
                        return { x: m.tx, y: m.ty };
                    };
                    const look = rec.look;
                    rec.look = (s, rr) => { look(s); screen._pulse(rr, ring, s.focused); };
                    const r = screen._register(card, Object.assign(rec, { enabled: info.enabled, list: list }));
                    screen._finishCard(card, r, info);
                    rows.push(card);
                    contentH += rh + gap;
                    this._apply();
                    if (screen.state === 'open' && theme.motion) {
                        card.setAlpha(0);
                        scene.tweens.add({ targets: card, alpha: 1, duration: theme.time.fade });
                    }
                    return card;
                },
                addRow(label, ro) { return this.addCard(rowH, Object.assign({ label: label }, ro || {})); },
                clear() {
                    rows.forEach(card => {
                        const r = card._uiRec;
                        if (r) dropTweens(r);
                        screen.focusables = screen.focusables.filter(f => f !== r);
                        if (screen.focused === r) screen.focused = null;
                        card.destroy();
                    });
                    rows.length = 0; contentH = pad; scroll = target = 0; this._apply();
                },
                scrollToRow(i) { if (rows[i]) this._ensureVisible(rows[i]._uiRec); }
            };
            const proxy = { v: 0 };
            c.list_ = list;
            Object.assign(c, {
                addRow: list.addRow.bind(list), addCard: list.addCard.bind(list),
                clear: list.clear.bind(list), scrollToRow: list.scrollToRow.bind(list), rows: rows
            });
            const onWheel = (p, over, dx, dy) => {
                if (!screen._acceptsPointer()) return;
                const cl = list._clip();
                if (p.x < cl.x || p.x > cl.x + cl.w || p.y < cl.y || p.y > cl.y + cl.h) return;
                list._scrollTo(target + dy * 0.6, true);
            };
            scene.input.on('wheel', onWheel);
            this._listeners.push({ target: scene.input, event: 'wheel', fn: onWheel });
            this.lists.push(list);
            list._sync();
            list._apply();
            return c;
        }
    }

    // ---------- toast ----------

    function toast(scene, o) {
        o = o || {};
        bindScene(scene);
        const C = theme.color;
        const w = o.width || 470;
        const pos = o.position === 'bottom' ? 'bottom' : 'top';
        const c = scene.add.container(VIEW_W / 2, 0);
        c.wideUI = true;
        const accent = o.accent ? numColor(o.accent) : C.gold;
        const ic = makeIcon(scene, o.icon || 'star', 28, o.iconColor !== undefined ? o.iconColor : accent).setPosition(-w / 2 + 38, 0);
        const tx = -w / 2 + 70;
        const title = scene.add.text(tx, 0, o.title || '', textStyle(theme.size.toastTitle, 'gold', { stroke: css(C.ink), strokeThickness: 4 })).setOrigin(0, 0);
        // The key chip is as wide as its text; the body wraps in what is left
        const kt = o.key ? scene.add.text(0, -1, o.key, textStyle(theme.size.keyChip + 1, 'dark')).setOrigin(0.5) : null;
        const kw = kt ? Math.max(34, kt.width + 16) : 0;
        const body = o.body ? scene.add.text(tx, 0, o.body, textStyle(theme.size.toastBody, 'light', {
            fontStyle: 'bold', wordWrap: { width: w - 90 - (kt ? kw + 22 : 0), useAdvancedWrap: true }
        })).setOrigin(0, 0) : null;
        const h = Math.max(70, 18 + title.height + (body ? body.height + 4 : 0) + 16);
        title.y = -h / 2 + 15;
        if (body) body.y = title.y + title.height + 3;
        const g = scene.add.image(0, 0, paintToast(scene, w, Math.ceil(h), accent));
        const halo = scene.add.image(-w / 2 + 38, 0, 'ui_glow').setTint(accent).setBlendMode(Phaser.BlendModes.ADD).setScale(0.62).setAlpha(0.5);
        const parts = [g, halo, ic, title];
        if (body) parts.push(body);
        if (kt) {
            const kr = theme.radius.keyChip + 1, kx = w / 2 - 18 - kw / 2;
            const kg = scene.add.image(kx, 0, paintKeyCap(scene, Math.ceil(kw), 25, kr));
            kt.x = kx;
            parts.push(kg, kt);
        }
        c.add(parts);
        fix(c);
        c.setDepth(o.depth !== undefined ? o.depth : theme.depth.toast);
        // belowHud keeps a top toast clear of the gameplay HUD row
        const shift = (o.offsetY || 0) + (o.belowHud && pos === 'top' ? theme.toastBelowHud : 0);
        const restY = (pos === 'top' ? 16 + h / 2 : VIEW_H - 16 - h / 2) + shift;
        const offY = pos === 'top' ? -h / 2 - 20 : VIEW_H + h / 2 + 20;
        let closed = false, timer = null;
        const t = {
            container: c,
            close(now) {
                if (closed) return;
                closed = true;
                toasts = toasts.filter(x => x !== t);
                if (timer) { try { timer.remove(false); } catch (e) { /* gone */ } }
                const kill = () => {
                    if (c.active) c.destroy();
                    if (o.onClose) { const f = o.onClose; o.onClose = null; f(); }
                };
                if (now || !theme.motion || !c.active) { kill(); return; }
                scene.tweens.killTweensOf(c);
                scene.tweens.add({ targets: c, y: offY, alpha: 0, duration: theme.time.toastOut, ease: 'Quad.easeIn', onComplete: kill });
            }
        };
        if (theme.motion) {
            c.y = offY;
            c.setScale(0.9);
            scene.tweens.add({ targets: c, y: restY, scale: 1, duration: theme.time.toastIn, ease: 'Back.easeOut', easeParams: [1.8] });
            // the medal arrives a beat later and a glint crosses the banner
            const s0 = ic.scale;
            ic.setScale(0);
            scene.tweens.add({ targets: ic, scale: s0, angle: { from: -40, to: 0 }, delay: 180, duration: 420, ease: 'Back.easeOut', easeParams: [3] });
            if (!quiet()) {
                const gl = scene.add.image(0, 0, 'ui_sheen').setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(46, h - 6).setAlpha(0);
                fix(gl); c.addAt(gl, 1);
                scene.tweens.add({ targets: gl, x: { from: -w / 2 + 34, to: w / 2 - 34 }, delay: 320, duration: 800, ease: 'Sine.easeInOut',
                    onUpdate: (tw, o2) => o2.setAlpha(Math.sin(tw.progress * Math.PI) * 0.45) });
            }
        } else c.y = restY;
        const dur = o.duration === undefined ? theme.time.toast : o.duration;
        if (dur > 0) timer = scene.time.delayedCall(dur, () => t.close());
        toasts.push(t);
        return t;
    }

    // ---------- small helpers for screens ----------

    // Run fn after ms on the tween clock (at once when motion is off). Used to
    // reveal a screen's lines in sequence.
    function later(scene, ms, fn) {
        if (!theme.motion || ms <= 0) { fn(); return null; }
        return scene.tweens.addCounter({ from: 0, to: 1, duration: ms, onComplete: fn });
    }

    // A small burst of confetti squares at a screen position
    function burst(scene, x, y, color, count, speed, depth) {
        if (!theme.motion) return;
        const n = (typeof lowFxMode !== 'undefined' && lowFxMode) ? Math.min(count, 4) : count;
        for (let i = 0; i < n; i++) {
            const size = 3 + Math.random() * 5;
            const p = scene.add.rectangle(x, y, size, size, numColor(color));
            p.wideUI = true;
            p.setScrollFactor(0).setDepth(depth !== undefined ? depth : theme.depth.toast);
            const angle = Math.random() * Math.PI * 2;
            const vel = speed * (0.5 + Math.random() * 0.5);
            scene.tweens.add({
                targets: p, x: x + Math.cos(angle) * vel, y: y + Math.sin(angle) * vel - 20,
                alpha: 0, scaleX: 0, scaleY: 0, duration: 400 + Math.random() * 300,
                onComplete: () => p.destroy()
            });
        }
    }

    // ---------- style sheet ----------

    function showStyleSheet(scene) {
        const D = theme.depth.menu;
        const s = new Screen(scene, {
            id: 'uikit', depth: D, backdrop: 'solid',
            onBack: () => s.close(() => { if (typeof showMainMenu === 'function') showMainMenu(scene); })
        });
        const status = (msg) => statusLabel.setText(msg);
        s.title(VIEW_W / 2, 38, 'UI KIT', { ribbon: true });
        const statusLabel = s.label(VIEW_W - 24, 38, 'Style sheet', { style: 'small', align: 'right' });
        s.label(24, 38, 'storybook arcade', { style: 'caps', align: 'left' });

        // column A: buttons
        const AX = 188;
        s.panel(AX, 318, 340, 470, { header: 'Buttons', accent: 'go' });
        s.button(AX, 160, 'Play', { role: 'go', size: 'lg', icon: 'play', default: true, onClick: () => status('Play') });
        s.button(AX - 82, 224, 'Map', { role: 'nav', size: 'sm', icon: 'map', width: 140, onClick: () => status('Map') });
        s.button(AX + 82, 224, 'Speedrun', { role: 'mode', size: 'sm', icon: 'bolt', width: 140, onClick: () => status('Speedrun') });
        s.button(AX - 82, 272, 'Quit', { role: 'danger', size: 'sm', width: 140, onClick: () => status('Quit') });
        s.button(AX + 82, 272, 'Locked', { role: 'go', size: 'sm', locked: true, enabled: false, width: 140, onClick: () => status('should not run') });
        s.button(AX, 326, 'Settings', { role: 'neutral', size: 'md', icon: 'gear', width: 304, onClick: () => status('Settings') });
        s.button(AX, 380, 'Back', { role: 'neutral', size: 'sm', icon: 'back', onClick: () => s.onBack() });
        s.label(AX, 416, 'icon buttons', { style: 'caps' });
        [['close', 'Close', 'neutral'], ['gear', 'Gear', 'neutral'], ['speaker', 'Speaker', 'nav'], ['heart', 'Heart', 'danger'], ['trophy', 'Trophy', 'mode']]
            .forEach(([ic, lab, rl], i) => s.iconButton(AX - 112 + i * 56, 450, ic, { label: lab, role: rl, onClick: () => status(lab) }));
        s.button(AX - 82, 512, 'Popup', { role: 'nav', size: 'sm', width: 140, onClick: () => openPopup() });
        s.button(AX + 82, 512, 'Toast', { role: 'mode', size: 'sm', width: 140,
            onClick: () => UI.toast(scene, { icon: 'trophy', title: 'Achievement unlocked', body: 'Combo King: reach a 10x combo in one level.', key: 'NEW' }) });

        // column B: controls
        const BX = 533;
        s.panel(BX, 318, 330, 470, { header: 'Controls', accent: 'nav' });
        s.tabs(BX, 154, ['Colors', 'Trails', 'Hats'], 0, (i) => status('Tab ' + i));
        s.toggle(BX, 206, 'Mute All', false, (v) => status('Mute ' + v), { width: 290 });
        s.toggle(BX, 256, 'Colorblind', true, (v) => status('Colorblind ' + v), { width: 290 });
        s.label(BX - 145, 292, 'Music', { style: 'caps', align: 'left' });
        s.slider(BX - 20, 314, 220, 0.6, (v) => status('Music ' + Math.round(v * 100)), { label: 'Music' });
        s.label(BX - 145, 342, 'Sound', { style: 'caps', align: 'left' });
        s.slider(BX - 20, 364, 220, 0.85, (v) => status('Sound ' + Math.round(v * 100)), { label: 'Sound' });
        const cardDefs = [['normal', 'brush', 'Paint'], ['selected', 'crown', 'Crown'], ['owned', 'star', 'Star'], ['locked', 'heart', '500']];
        const cards = cardDefs.map(([state, ic, lab], i) => s.card(BX - 111 + i * 74, 422, 64, 66, {
            icon: ic, label: lab, state: state, onClick: (c) => {
                cards.forEach(k => { if (k.state === 'selected') k.setState('owned'); });
                c.setState('selected');
                status('Card ' + lab);
            }
        }));
        s.stat(BX - 145, 488, 'coin', '1840', { color: 'gold', align: 'left' });
        s.stat(BX + 145, 488, 'star', '24 / 72', { color: 'gold', align: 'right' });
        s.stat(BX - 145, 528, 'gem', '7', { color: 'pink', align: 'left' });
        s.stat(BX + 145, 528, 'clock', '1:04.30', { color: 'cyan', mono: true, align: 'right' });

        // column C: list, labels, icons
        const CX = 877;
        s.panel(CX, 318, 334, 470, { header: 'List and icons', accent: 'mode' });
        const list = s.scrollList(CX, 214, 304, 164, { rowHeight: 46, gap: 6 });
        for (let i = 0; i < 12; i++) {
            const st = i === 1 ? 'selected' : (i >= 9 ? 'locked' : 'normal');
            list.addRow('Level ' + (Math.floor(i / 4) + 1) + '-' + (i % 4 + 1), {
                sub: i >= 9 ? 'Locked' : (i % 3 === 0 ? 'Best 0:41.20' : ''), icon: i >= 9 ? 'lock' : 'star',
                iconColor: i >= 9 ? theme.color.iconDisabled : undefined,
                right: i >= 9 ? '' : '★'.repeat(3 - (i % 3)), state: st,
                onClick: () => status('Row ' + (i + 1))
            });
        }
        s.label(CX - 150, 316, 'Body text', { style: 'body', align: 'left' });
        s.label(CX - 150, 338, 'Small dim text', { style: 'small', align: 'left' });
        s.label(CX + 150, 316, '12,450', { style: 'value', align: 'right' });
        s.label(CX + 150, 340, '0:41.20', { style: 'mono', align: 'right' });
        ICONS.forEach((name, i) => {
            const col = i % 6, row = Math.floor(i / 6);
            const ix = CX - 135 + col * 54, iy = 372 + row * 46;
            s.icon(ix, iy, name, 22);
            s.label(ix, iy + 20, name, { style: 'small', size: theme.size.iconName });
        });

        s.hintBar([['←↑↓→', 'Move'], ['ENTER', 'Select'], ['←→', 'Slider / tabs'], ['ESC', 'Back']]);

        function openPopup() {
            const p = new Screen(scene, { id: 'uikit-popup', depth: D + 20, backdrop: 'dim', enter: 'pop', onBack: () => p.close() });
            p.panel(VIEW_W / 2, 300, 440, 250, { header: 'Stacked popup', accent: 'danger' });
            p.iconButton(VIEW_W / 2 + 196, 196, 'close', { label: 'Close', size: 36, onClick: () => p.close() });
            p.icon(VIEW_W / 2, 252, 'trophy', 40);
            p.label(VIEW_W / 2, 296, 'Only this popup takes input.\nEsc or No closes it.', { style: 'body', wrap: 380 });
            p.button(VIEW_W / 2 - 100, 368, 'Yes', { role: 'go', size: 'md', width: 170, default: true, onClick: () => p.close(() => status('Yes')) });
            p.button(VIEW_W / 2 + 100, 368, 'No', { role: 'neutral', size: 'md', width: 170, onClick: () => p.close(() => status('No')) });
            p.open();
            UI._lastPopup = p;
        }
        s.open();
        if (typeof menuObjects !== 'undefined') menuObjects.push({ destroy: () => s.destroy() });
        return s;
    }

    // ---------- public API ----------

    return {
        theme: theme,
        ICONS: ICONS,
        css: css,
        screen: (scene, opts) => new Screen(scene, opts),
        toast: toast,
        later: later,
        burst: burst,
        quiet: quiet,
        shade: shade,
        paint: paintCentred,
        icon: makeIcon,
        drawIcon: drawIcon,
        isOpen: () => stack.some(s => s.modal),
        top: topScreen,
        stack: () => stack.slice(),
        reset: (scene) => { resetAll(false); unbindScene(); if (scene) bindScene(scene); },
        showStyleSheet: showStyleSheet
    };
})();
