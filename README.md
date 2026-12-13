# best-turn-based-tactics-game-20261213-1600

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/n1kaid0ush1nku/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/n1kaid0ush1nku/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Ashen Banner** — a turn-based tactics game in the browser. Five heroes (Banner Knight, Thorn Archer, Ember Mage, Dawn Cleric, Wren Scout) carry their banner across three maps — a sunken ford, the ruins of Vesskar, and the Ashen Herald's pyre — against an enemy force that hunts your back line, finishes your wounded, and brands clustered heroes.

Every move is previewed: blue movement tiles priced by terrain, red weapon range, and a combat panel showing hit %, damage, crit, the counterattack, and *why* a shot might miss (forest cover, ruins, speed). Terrain changes the plan — forests hide, hills extend ranged weapons, ruins blunt blades, the river only yields at the ford. Abilities combine: Shield Bash stuns the brute, Volley splashes the pack, Emberfall burns a cross, Mend keeps the line standing, and Wren dashes out after the cut. Wounds carry between maps; the fallen rise at half strength.

All art is drawn in code on canvas and all sound is synthesised with WebAudio — no image or audio files, no network requests, no build step.

## Run it

```sh
node serve.ts
# then open http://localhost:8080/
```

Or serve the `game/` folder with any static file server and open `index.html`.

## How to play

- **Click** a hero, then a blue tile to move; hover an enemy for the damage preview, click to strike
- Each unit moves once and acts once, in either order — **Tab** cycles ready units, **W** waits, **Enter** ends the turn
- **H** help · **M** mute · **R** restart map · **Esc** deselect
- Rout every enemy on all three maps; the Herald punishes heroes who stand together

---

<sub>Entered on [make.fun](https://make.fun/?ref=89k0z65b&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
