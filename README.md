# THE LAST WARD

A browser-based first-person psychological horror prototype built with React, TypeScript, Three.js, and Vite.

## Requirements

- Bun (the repository commits `bun.lock` and CI uses frozen Bun installs)
- A modern desktop browser with WebGL2 support

## Run locally

```bash
bun install --frozen-lockfile
bun run dev
```

Vite prints the local development URL after the server starts.

## Controls

| Input | Action |
| --- | --- |
| WASD | Move |
| Mouse | Look around |
| Shift | Sprint |
| E | Interact / read or close a document |
| F | Toggle flashlight |
| M | Mute / unmute |
| Escape or P | Pause (P also resumes) |

Click the game canvas to reacquire pointer lock after closing a document or releasing the mouse.

## Current gameplay loop

1. Explore the West Patient Wing and collect the security keycard.
2. Reach the Electrical Room and restore auxiliary power.
3. Return to Reception and unlock the North Security Door. Both prerequisites are required.
4. Enter the Restricted Security Corridor.
5. Reach the emergency exit to start the escape sequence.

The three environmental documents are optional. The current apparition is a one-shot scripted scare; autonomous enemy pathfinding and chase AI are not part of this milestone.

## Project structure

- `src/game/Game.ts`: game lifecycle and subsystem orchestration
- `src/game/World.ts`: procedural hospital environment, lighting, and scene blockers
- `src/game/LevelData.ts`: room, wall, prop, door, and trigger configuration
- `src/game/GameState.ts`: authoritative progression and game phases
- `src/game/PlayerController.ts` / `CollisionSystem.ts`: first-person movement and XZ collision
- `src/game/InteractionSystem.ts`: center-screen interaction raycasts and occlusion
- `src/game/DoorController.ts`: hinged doors and dynamic door colliders
- `src/game/ScareController.ts`: visibility-gated scripted apparition
- `src/game/AudioManager.ts`: procedural Web Audio effects
- `src/components/`: React menus, HUD, documents, pause, and ending UI

## Validation

```bash
bun run typecheck
bun test
bun run build
```

GitHub Actions runs these checks for pushes and pull requests targeting `main`.

Unit tests cover progression prerequisites, objective transitions, one-shot scare state, exit-state gating, optional documents, collision, and interaction occlusion. They do not replace a manual browser playthrough; pointer lock, visual navigation, audio quality, door movement, and the complete 3D route still need to be checked in the live browser.
