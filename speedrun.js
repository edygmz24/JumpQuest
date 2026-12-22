// ========================
// JumpQuest Speedrun Mode
// Dedicated timing, PB splits, visible ghost racing, and quick restarts.
// ========================

const SPEEDRUN_RECORDS_KEY = 'jqSpeedrunRecords';

let speedrunMode = false;
let showingSpeedrunSelect = false;
let speedrunRecords = {};
let speedrunRecordsLoaded = false;
let speedrunSplits = [];
let speedrunRestarting = false;

function loadSpeedrunRecords() {
    try {
        speedrunRecords = JSON.parse(localStorage.getItem(SPEEDRUN_RECORDS_KEY)) || {};
    } catch (e) {
        speedrunRecords = {};
    }
    speedrunRecordsLoaded = true;
    return speedrunRecords;
}

function saveSpeedrunRecords() {
    localStorage.setItem(SPEEDRUN_RECORDS_KEY, JSON.stringify(speedrunRecords));
}

function getSpeedrunRecord(levelIndex) {
    if (!speedrunRecordsLoaded) loadSpeedrunRecords();
    return speedrunRecords['level' + levelIndex] || null;
}

function formatSpeedrunTime(ms) {
    if (ms === null || ms === undefined || !isFinite(ms)) return '--:--.--';
    const safeMs = Math.max(0, Math.floor(ms));
    const minutes = Math.floor(safeMs / 60000);
    const seconds = Math.floor((safeMs % 60000) / 1000);
    const hundredths = Math.floor((safeMs % 1000) / 10);
    return minutes + ':' +
        (seconds < 10 ? '0' : '') + seconds + '.' +
        (hundredths < 10 ? '0' : '') + hundredths;
}

function formatSpeedrunDelta(ms) {
    if (ms === null || ms === undefined || !isFinite(ms)) return '';
    const sign = ms <= 0 ? '-' : '+';
    return sign + formatSpeedrunTime(Math.abs(ms));
}

function resetSpeedrunRunState() {
    speedrunSplits = [];
    speedrunRestarting = false;
}

function beginSpeedrun(scene) {
    resetSpeedrunRunState();
    loadSpeedrunRecords();

    // A speedrun attempt ends on the first hit. This keeps auto-restart useful
    // and makes checkpoint comparisons consistent across attempts.
    lives = 1;
    Hud.setLives(1);
    const record = getSpeedrunRecord(currentLevelIndex);
    Hud.speedrun(record ? formatSpeedrunTime(record.time) : '--:--.--');
}

function updateSpeedrunHUD(timeMs) {
    if (!speedrunMode) return;
    const record = getSpeedrunRecord(currentLevelIndex);
    const ahead = record && record.time ? timeMs <= record.time : null;
    Hud.setRun(formatSpeedrunTime(timeMs), ahead === null ? 0xffffff : (ahead ? 0x7dff9b : 0xff8a8a));
}

function recordSpeedrunCheckpoint(scene, checkpointIndex, timeMs) {
    if (!speedrunMode || speedrunSplits[checkpointIndex] !== undefined) return;
    speedrunSplits[checkpointIndex] = timeMs;

    const record = getSpeedrunRecord(currentLevelIndex);
    const pbSplit = record && Array.isArray(record.splits) ? record.splits[checkpointIndex] : null;
    const delta = pbSplit === null || pbSplit === undefined ? null : timeMs - pbSplit;
    const deltaText = delta === null ? 'FIRST' : formatSpeedrunDelta(delta);
    const color = delta === null || delta <= 0 ? '#7dff9b' : '#ff8a8a';

    // The last three splits, each green or red against the record
    const rows = [];
    for (let i = Math.max(0, checkpointIndex - 2); i <= checkpointIndex; i++) {
        if (speedrunSplits[i] === undefined) continue;
        const prior = record && Array.isArray(record.splits) ? record.splits[i] : null;
        const splitDelta = prior === null || prior === undefined ? null : speedrunSplits[i] - prior;
        rows.push({
            text: 'CP' + (i + 1) + '  ' + formatSpeedrunTime(speedrunSplits[i]) + '  ' +
                (splitDelta === null ? 'FIRST' : formatSpeedrunDelta(splitDelta)),
            color: splitDelta === null || splitDelta <= 0 ? 0x7dff9b : 0xff8a8a
        });
    }
    Hud.splits(rows);
    Hud.banner('CHECKPOINT ' + (checkpointIndex + 1) + '  ' + deltaText, color, 30);
}

function completeSpeedrun(levelIndex, timeMs) {
    const key = 'level' + levelIndex;
    const previous = getSpeedrunRecord(levelIndex);
    const isNewBest = !previous || timeMs < previous.time;

    if (isNewBest) {
        speedrunRecords[key] = {
            time: Math.floor(timeMs),
            splits: speedrunSplits.map(value => Math.floor(value)),
            date: Date.now()
        };
        saveSpeedrunRecords();
    }

    return {
        isNewBest: isNewBest,
        previousTime: previous ? previous.time : null,
        time: timeMs,
        splits: speedrunSplits.slice()
    };
}

function quickRestartSpeedrun(scene) {
    if (speedrunRestarting) return;
    speedrunRestarting = true;
    gameOver = true;
    scene.physics.pause();

    Hud.banner('RUN RESET', '#ff7777');
    scene.time.delayedCall(220, () => scene.scene.restart());
}

function getGhostReplayAlpha() {
    return speedrunMode ? 0.45 : 0.25;
}

function showSpeedrunLevelSelect(scene) {
    showingMenu = false;
    showingLevelSelect = false;
    showingSpeedrunSelect = true;
    speedrunMode = false;
    loadSpeedrunRecords();
    clearMenuObjects();

    const T = UI.theme;
    const CX = VIEW_W / 2;
    const s = UI.screen(scene, {
        id: 'speedrun-select', depth: T.depth.menu, backdrop: 'solid',
        onBack: () => {
            showingSpeedrunSelect = false;
            speedrunMode = false;
            s.close(() => showMainMenu(scene));
        }
    });

    s.title(CX, 42, 'SPEEDRUN', { ribbon: true });
    s.label(CX, 90, 'Race your ghost  ·  checkpoint splits  ·  one-hit quick restart', { style: 'small', color: 'mode' });

    // Level grid: all levels across the full width
    const n = levels.length;
    const COLS = 8, GAP_X = 12, GAP_Y = 12;
    const rows = Math.ceil(n / COLS);
    const gridTop = 112, gridBottom = 478;
    const cardW = Math.floor((VIEW_W - 38 - GAP_X * (COLS - 1)) / COLS);
    const cardH = Math.min(112, Math.floor((gridBottom - gridTop - GAP_Y * (rows - 1)) / rows));
    const x0 = CX - (COLS * cardW + (COLS - 1) * GAP_X) / 2 + cardW / 2;
    const txt = (x, y, str, size, color, extra) => scene.add.text(x, y, str, Object.assign({
        fontFamily: T.font, fontSize: size + 'px', fontStyle: 'bold', color: color, resolution: T.textResolution
    }, extra || {})).setOrigin(0.5);

    // default focus: the last played level if it is unlocked, else the first unlocked one
    let focusIndex = -1;
    if (typeof currentLevelIndex === 'number' && currentLevelIndex >= 0 && currentLevelIndex < n &&
        isLevelUnlocked(currentLevelIndex)) focusIndex = currentLevelIndex;
    if (focusIndex === -1) {
        for (let i = 0; i < n; i++) { if (isLevelUnlocked(i)) { focusIndex = i; break; } }
    }

    for (let i = 0; i < n; i++) {
        const col = i % COLS;
        const row = Math.floor(i / COLS);
        const x = x0 + col * (cardW + GAP_X);
        const y = gridTop + cardH / 2 + row * (cardH + GAP_Y);
        const unlocked = isLevelUnlocked(i);
        const record = getSpeedrunRecord(i);
        const name = levels[i].name.replace(/Level \d+ - /, '');

        const card = s.card(x, y, cardW, cardH, {
            label: levelLabel(i),
            state: unlocked ? 'normal' : 'locked',
            default: i === focusIndex,
            onClick: () => {
                if (!unlocked) return;
                clearMenuObjects();
                currentLevelIndex = i;
                speedrunMode = true;
                showingSpeedrunSelect = false;
                showingMenu = false;
                showingLevelSelect = false;
                if (typeof endlessMode !== 'undefined') endlessMode = false;
                if (typeof dailyChallengeMode !== 'undefined') dailyChallengeMode = false;
                if (typeof restartWithTransition === 'function') restartWithTransition(scene);
                else scene.scene.restart();
            }
        });
        if (card.labelText) {
            card.labelText.setFontSize(T.size.value);
            card.labelText.y = -cardH / 2 + 22;
        }
        card.add(txt(0, -2, name, T.size.cardSub, T.text.dim, {
            align: 'center', wordWrap: { width: cardW - 12, useAdvancedWrap: true }
        }));
        let pb;
        if (!unlocked) pb = 'LOCKED';
        else pb = 'PB ' + (record ? formatSpeedrunTime(record.time) : '--');
        card.add(txt(0, cardH / 2 - 20, pb, T.size.small, record && unlocked ? T.text.cyan : T.text.off, {
            fontFamily: T.fontMono
        }));
    }

    s.button(CX, 516, 'Back', { role: 'neutral', size: 'sm', icon: 'back', onClick: () => s.onBack() });
    s.hintBar([['←↑↓→', 'Move'], ['ENTER', 'Start run'], ['ESC', 'Back']]);
    s.open();
    menuObjects.push({ destroy: () => s.destroy() });
}
