# Visual overhaul plan

Branch `claude/serene-hypatia-het21y`. Goal: the most immersive picture this
engine can draw, in one pull request. Presentation only: no change to physics,
scoring, levels or saves.

Rules for every part: works on Canvas (`?renderer=canvas`), in low-effects
mode (`?lowfx=1`) and with `?look=classic`; respects `Cinema.calm` and
`?nomotion=1`; sprites pooled, nothing allocated per frame.

| # | Part | Files | Built by | Check |
|---|---|---|---|---|
| 1 | Sharp rendering, lighting and lens pipeline, HUD camera, screenshot tool | hires.js, cinema.js, view.js, visuals.js, tools/shoot-levels.js | main session: sets the pattern the rest uses | shoot-levels, all worlds |
| 2 | Particles and big moments (coin, stomp, pound, hit, boss, goal) | juice.js, game.js call sites, goal.js | main session: depends on 1, many small edits | shoot-levels `--eval` |
| 3 | In-level HUD | hud.js, HUD code in game.js, flow.js, campaign.js, moves.js, endless/speedrun/daily/modifiers HUD lines, goal.js clock | implementer | shoot-levels, shoot-menus |
| 4 | Menus and world map | menu.js, worldmap.js, ui.js, story.js, index.html styles | implementer | shoot-menus, inventory unchanged |
| 5 | Living world | alive.js, hdlook.js, hdbiomes.js, hdscenery.js, hdcreatures.js | implementer | shoot-levels, all worlds |
| 6 | Independent review, at most two rounds | none | reviewer subagent | written verdict |
| 7 | Docs, full checks, pull request | CLAUDE.md, FEATURES.md | main session | check-levels, walk-levels |

Order: 1, 2, then 3, 4 and 5 in parallel (no shared files), then 6 and 7.

## Status

All parts done; pull request #18 open. Review verdict after round 2: goal met.

Left to check by hand: frame rate and touch on a real phone (caves and the
machine world are the heaviest).
