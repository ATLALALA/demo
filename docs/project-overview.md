# Project Overview

This document keeps the development team aligned on the Babylon.js paper prototype and the immediate execution plan.

## Vision
Deliver a playable 2.5D side-scrolling combat prototype that demonstrates the full combat -> victory -> reward loop using only procedurally generated geometry.

## Technology Mandate
- Build with Vite-managed TypeScript.
- Use Babylon.js for all runtime behavior.
- Generate every visual with `MeshBuilder`; do not import external assets.

## Core Paper Prototype Specs
- Player: green capsule.
- Enemy: red box.
- Ground: large gray plane.
- Hitboxes: yellow, semi-transparent wireframe boxes that auto-dispose after ~200ms.
- Camera: locked ArcRotateCamera providing a fixed 2.5D view with controls disabled.
- Inputs: `W/A/S/D` movement, `J` melee, `K` ranged, `L` dash.

## Current Progress
- Task 1 completed: Vite + TypeScript project scaffolded with Babylon.js engine, fixed camera, lighting, ground plane, and green capsule player. Build command validated.
- Task 2 completed: Input manager captures `W/A/S/D/J/K/L`, applies normalized XZ movement, and logs melee, ranged, and dash placeholders inside the render loop.
- Task 3 completed: Player melee attack spawns timed yellow wireframe hitboxes, detects intersections with a stationary red enemy cube, logs `HIT!`, and flashes the enemy white on contact.
- Task 4 completed: Enemy cubes now track health, chase the player, wind up attacks when in range, emit temporary hitboxes with `PLAYER HIT!` feedback, and despawn when health reaches zero.
- Task 5 completed: Game manager advances combat and reward states, respawns larger enemy waves per victory, and overlays a "Victory" button to enter the next level.
- Task 6 completed: Player stats now track damage and placeholder health, reward UI offers Attack +1 or Health +5 choices, and selecting either immediately launches the next wave.
- Task 7 completed: PlayerStats manager now drives movement, melee, and ranged numbers while enabling projectile shooting and dash mobility tied to effective stats.
- Task 8 completed: Babylon GUI HUD now shows live player stats, equipment slots, enemy health bars, and animated floating damage numbers.
- Task 9 completed: Equipment pool now offers three random choices after victories, supports slot management with replacement flow, and recalculates player stat bonuses via applyStats.
- Task 10 completed: Enemies now use physics impostors, receive impulse knockback with chase interruption, and play a white-flash death effect before removal.
- Task 11 completed: New Meteor Hammer, Submachine Gun, and Adrenaline Syringe gear alter melee size, auto-fire logic, and dash hitbox damage.
- Task 12 completed: Invisible physics walls now clamp all actors inside the arena and player movement is clamped to the playfield.

## Development Roadmap
1. **Task 1 - Scene Bootstrap (done)**: Initialize the Vite + TypeScript project, configure the Babylon.js engine, and render the player capsule on a gray plane under fixed lighting and camera.
2. **Task 2 - Player Control (done)**: Wire key listeners for `W/A/S/D/J/K/L`, move the capsule on the XZ plane, and log placeholder actions for attacks and dash.
3. **Task 3 - Player Attack Loop (done)**: Spawn a stationary red enemy cube, spawn temporary yellow hitboxes on melee, detect collisions, and flash the enemy on hits.
4. **Task 4 - Enemy Behavior (done)**: Introduce an enemy class with health, implement chase movement, basic attack timing, and enemy death on zero health.
5. **Task 5 - Core Game Loop (done)**: Track combat/reward states, respawn escalating enemy waves, and surface a victory-to-next-level button through Babylon GUI or DOM.
6. **Task 6 - Progression Hooks (done)**: Add player damage stats and reward buttons to increment attack or placeholder health before spawning the next wave.
7. **Task 7 - Stats & Ability Expansion (done)**: Introduce PlayerStats manager, ranged projectiles, and dash impulse driven by effective stats.
8. **Task 8 - UI & Feedback (done)**: Surface player HUD, equipment slots, enemy health bars, and floating damage numbers via Babylon GUI.
9. **Task 9 - Equipment System (done)**: Offer randomized post-combat equipment choices, manage slots, and recalculate stats on equip.
10. **Task 10 - Enemy Feedback Enhancements (done)**: Add knockback physics, AI interruption handling, and improved death effects with unified hitbox logic.
11. **Task 11 - Signature Equipment (done)**: Implement Meteor Hammer, Submachine Gun, and Adrenaline Syringe effects that modify J/K/L behaviors.
12. **Task 12 - Arena Boundaries (done)**: Surround the field with invisible physics walls to keep all actors within bounds.

## Execution Checklist
- Review `docs/project-rules.md` before coding to stay within asset and gameplay constraints.
- Update this overview and `docs/TaskOverview.md` whenever task scope or ordering changes.
- Record manual verification notes when automated tests are absent.

## Reference Files
- `docs/project-rules.md`: Authoritative ruleset.
- `docs/TaskOverview.md`: Detailed task instructions and acceptance criteria.
