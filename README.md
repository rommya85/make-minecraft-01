# Ember Spire

[![make.fun make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01)
[![Rank](https://make.fun/badge/make-minecraft-01/rommya85/make-minecraft-01/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard)
[![Reward](https://make.fun/badge/make-minecraft-01/rommya85/make-minecraft-01/reward.svg)](https://make.fun/bounty/make-minecraft-01)

**Mine the island. Outbuild the sea. Light the Beacon.**

A three.js voxel sandbox on a floating island. The ember sea far below climbs one block
every fifteen seconds, and every block it touches melts away — so the only good build is
**up**. Dig eight Ember Ore out of the deep rock or the sky shards, tower and bridge your
way to the Summit Beacon, and press **E** before the sea takes the spire.

## The twist

The world floods from below. A flat base is a countdown; towers, staircases and sky-bridges
are survival. Mining is a race: ember ore sits at the bottom of the island, closest to the
rising sea, and the richest shards float out of reach.

- Sea starts at `y -6`, rises 1 block every 15 s, warns 3 s ahead with a rumble and a pulse.
- Lose by touching the sea, falling into it, or letting it reach the Beacon.
- Win by carrying 8 Ember Ore to the summit and lighting the Beacon.

## Run it

No build step and no network requests: three.js is vendored under `game/vendor/`, and every
texture, cloud and sound is generated in code.

```sh
node serve.ts
# http://localhost:8080
```

`node serve.ts` serves `game/` on port 8080; `?seed=N` grows a different island.

## Controls

**WASD** move · **Shift** sprint · **Space** jump · **drag** orbit · **wheel** zoom ·
**hold LMB** mine (keep holding until the gold ring closes) · **RMB / F** place ·
**1–6** hotbar · **E** light the Beacon · **P** pause · **R** restart · **M** mute

Needs Node 22.18 or newer for `serve.ts` and `main.ts`; the game itself only needs a
desktop browser.

## Layout

```
game/index.html        HUD, screens and import map
game/src/boot.js       renderer, sky, lights, wiring, test hooks
game/src/session.js    rules: mine, place, win, lose, score, restart
game/src/terrain.js    seeded island, ores, trees, shards, spire
game/src/voxel.js      block grid, raycast, sea consumption
game/src/chunkbuilder.js  face-culled chunk meshes
game/src/avatar.js     blocky miner, AABB physics, orbit camera
game/src/eruption.js   the ember sea and its schedule
game/src/controls.js   keyboard and mouse intent
game/src/interface.js  HUD and the four cards
game/src/effects.js    particle bursts and screen shake
game/src/sound.js      WebAudio synth sounds
game/src/paint.js      procedural textures
game/src/scenes.js     ?shot= staging for screenshots
game/src/tuning.js     every shared constant
```

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` into the output directory and writes
`dossier.json` with the vendored make.fun library.
