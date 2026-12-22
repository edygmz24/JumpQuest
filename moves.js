// ========================
// Moves — taught one at a time
// ========================
// The adventure starts with just run and jump. Dash, ground pound and the
// flow meter each arrive at the start of a later level, with a short card
// that names the move and its button. Once a move has been reached it stays
// for good, so going back to an early level with new moves opens up routes
// that were out of reach the first time.
//
// The other modes (endless, daily, speedrun, editor test) always have every
// move.

const MOVE_INTRO_LEVEL = { dash: 1, pound: 2, flow: 3 };

const MOVE_CARDS = {
    dash: { title: 'NEW MOVE: DASH', key: 'SHIFT', touch: 'the dash button',
        text: 'A burst of speed, even in mid-air. Dashing into enemies defeats them.' },
    pound: { title: 'NEW MOVE: GROUND POUND', key: '↓ in mid-air', touch: '▼ in mid-air',
        text: 'Slam straight down. Smashes crates and anything standing nearby.' },
    flow: { title: 'NEW: FLOW', key: null, touch: null,
        text: 'Keep moving fast to fill the yellow bar. A full bar pays extra coins.' }
};

let movesSeen = JSON.parse(localStorage.getItem('jqMovesSeen') || '{}');

function movesStoryMode() {
    if (typeof bonusRound !== 'undefined' && bonusRound) return false;
    if (typeof isTestMode !== 'undefined' && isTestMode) return false;
    if (typeof endlessMode !== 'undefined' && endlessMode) return false;
    if (typeof dailyChallengeMode !== 'undefined' && dailyChallengeMode) return false;
    if (typeof speedrunMode !== 'undefined' && speedrunMode) return false;
    return true;
}

// The furthest level the player has reached in the adventure
function movesFurthestLevel() {
    let furthest = typeof currentLevelIndex !== 'undefined' ? currentLevelIndex : 0;
    if (typeof completedLevels !== 'undefined') {
        for (let i = 0; i < CAMPAIGN_LEVELS.length; i++) {
            if (completedLevels['level' + i]) furthest = Math.max(furthest, i + 1);
        }
    }
    return furthest;
}

function isMoveUnlocked(move) {
    if (!movesStoryMode()) return true;
    return movesFurthestLevel() >= MOVE_INTRO_LEVEL[move];
}

// Wall jumps are taught by a tip at the start of this level (tutorial.js)
const WALL_JUMP_LEVEL = 8;

// Has the player met this suit or object yet? interact.js and suits.js
// record a one-time hint the first time each one turns up.
function controlsSeen(key) {
    return typeof tutorialShown !== 'undefined' && !!tutorialShown[key];
}

// The rows of the Controls popup: only what this player can do so far.
// Story mode adds moves as their levels are reached; suits and objects
// appear once they have been met. Other modes have every move.
function controlsRowsForPlayer() {
    const rows = [['Move', ['←', '→']], ['Jump', ['SPACE']]];
    if (isMoveUnlocked('dash')) rows.push(['Dash', ['SHIFT']]);
    if (isMoveUnlocked('pound')) rows.push(['Pound (in air)', ['↓']]);
    if (!movesStoryMode() || movesFurthestLevel() >= WALL_JUMP_LEVEL) rows.push(['Wall jump (on a wall)', ['SPACE']]);
    if (controlsSeen('ia_door')) rows.push(['Enter door', ['↓']]);
    if (controlsSeen('ia_shell')) rows.push(['Carry / throw shell', ['↓']]);
    if (controlsSeen('ia_suit_cape')) rows.push(['Glide (cape)', ['hold SPACE']]);
    if (controlsSeen('ia_suit_rang')) rows.push(['Boomerang', ['X']]);
    rows.push(['Retry', ['R']], ['Pause', ['ESC']]);
    return rows;
}

// True while there are still story moves left to unlock
function controlsMoreToCome() {
    if (!movesStoryMode()) return false;
    return !isMoveUnlocked('dash') || !isMoveUnlocked('pound') || movesFurthestLevel() < WALL_JUMP_LEVEL;
}

// Shows the card for a move the first time its level is started.
function showMoveIntro(scene) {
    if (!movesStoryMode()) return;
    const move = Object.keys(MOVE_INTRO_LEVEL).find(m =>
        MOVE_INTRO_LEVEL[m] === currentLevelIndex && !movesSeen[m]);
    if (!move) return;
    movesSeen[move] = true;
    localStorage.setItem('jqMovesSeen', JSON.stringify(movesSeen));

    const card = MOVE_CARDS[move];
    const touch = navigator.maxTouchPoints > 0;
    const how = touch ? card.touch : card.key;
    const key = how || null;
    // Moves with a button join the Controls list (pause menu)
    const body = card.key ? card.text + ' Now listed in Pause > Controls.' : card.text;
    // The delay runs on the tween clock, like the old fade-in did
    scene.tweens.addCounter({
        from: 0, to: 1, duration: 900,
        onComplete: () => {
            UI.toast(scene, {
                icon: 'bolt', title: card.title, body: body, key: key,
                position: 'top', belowHud: true, accent: 'gold', duration: 6500
            });
            if (typeof playSound === 'function') playSound('powerup');
        }
    });
}

// A short reminder of the buttons at the start of the first levels. It lists
// only moves the player has; each one leaves once it has been used (hud.js).
function showControlsReminder(scene) {
    if (!movesStoryMode() || currentLevelIndex > 2) return;
    if (navigator.maxTouchPoints > 0) return;   // touch buttons label themselves
    const moving = () => Math.abs(player.body.velocity.x) > 60;
    const jumping = () => jumpHeld && player.body.velocity.y < -150;
    const chips = [{ key: '← →', label: 'MOVE', used: moving }, { key: 'SPACE', label: 'JUMP', used: jumping }];
    if (isMoveUnlocked('dash')) chips.push({ key: 'SHIFT', label: 'DASH', used: () => isDashing });
    if (isMoveUnlocked('pound')) chips.push({ key: '↓ in air', label: 'POUND', used: () => isPounding });
    Hud.hints(chips);
}
