# Ember Spire

[![make.fun make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01)
[![Rank](https://make.fun/badge/make-minecraft-01/rommya85/make-minecraft-01/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard)
[![Reward](https://make.fun/badge/make-minecraft-01/rommya85/make-minecraft-01/reward.svg)](https://make.fun/bounty/make-minecraft-01)

A three.js voxel sandbox on a floating island. The lava sea below climbs one block every
15 seconds, eating the island as it rises. Mine 8 Ember Ore, climb the Summit terraces,
then reach the Summit Beacon and press **E** to light it before the sea takes the summit.

## Run it

Open `game/index.html` directly, or serve the folder:

```sh
node serve.ts
# http://localhost:8080
```

No build step and no network requests: three.js is vendored under `game/vendor/`, and
every texture and sound is generated in code.

## Controls

**WASD** move · **Shift** sprint · **Space** jump · **Drag** orbit · **Wheel** zoom ·
**Hold LMB** mine · **RMB / F** place · **1–6** hotbar · **E** light the Beacon ·
**P** pause · **R** restart · **M** mute
