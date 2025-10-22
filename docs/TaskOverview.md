# Vibe Coding Requirements Overview

## Project Goal
Build a functional 2.5D side-scrolling fighting game "paper prototype" using Babylon.js and TypeScript. This prototype will use only basic geometric shapes to represent all game elements, focusing on implementing core gameplay loops rather than visual presentation.

## Core Principles

### No Art Assets
Strictly prohibit loading any external models, textures, or audio. All visual elements must be procedurally generated through code.

### Geometric Aesthetics
- **Player**: A green capsule (Capsule)
- **Enemy**: A red cube (Box)
- **Scene**: A large gray ground plane (Plane)
- **Hitbox**: A yellow, semi-transparent wireframe cube (Wireframe Box)

### Fixed 2.5D Perspective
Camera position and angle will be locked to simulate a side-scrolling game observation perspective.

### Core Loop Driven
The ultimate development goal is to implement an infinitely repeatable game loop: **Combat → Victory → Reward Selection → Next Battle**

## Basic Parameters
- **Platform**: Web
- **Engine**: Babylon.js
- **Language**: TypeScript
- **Build Tool**: Vite

## Input Controls
- **W/A/S/D**: Character movement on XZ plane
- **J**: Execute melee attack
- **K**: Execute ranged attack (can be simplified to same logic as melee in prototype)
- **L**: Execute dash dodge

---

# Detailed Task Breakdown

This is a recommended, step-by-step development process. Please execute the following tasks in order.

## Task 1: Project Initialization and Basic Scene Setup

**Goal**: Create a basic scene where a green capsule representing the player stands on a gray ground.

### 1.1 Environment Setup
- Create a new TypeScript project using Vite
- Install @babylonjs/core dependency

### 1.2 Engine and Scene Initialization
- In main file (main.ts), initialize Babylon.js Engine and bind to HTML `<canvas>` element
- Create a Scene object

### 1.3 Scene Element Creation
- Use `MeshBuilder.CreatePlane` to create a large gray ground
- Use `MeshBuilder.CreateCapsule` to create a green capsule representing the player, positioned above the ground
- Create a `HemisphericLight` to ensure scene objects are visible

### 1.4 Setup 2.5D Camera
- Create an `ArcRotateCamera`
- Set its target to point to the player's position
- Lock its alpha (horizontal angle), beta (vertical angle), and radius (distance) parameters to form a fixed 45-degree oblique viewing angle. Disable camera user controls

### 1.5 Start Render Loop
- Call `engine.runRenderLoop` to continuously render the scene

**Expected Result**: Page displays a scene viewed from a fixed oblique side angle, with a green capsule standing still on a gray plane.

## Task 2: Character Control and Input

**Goal**: Implement basic player control of the green capsule.

### 2.1 Input Listening
- Create an InputManager class or directly listen to keydown and keyup events in main logic
- Use a `Map<string, boolean>` to record the pressed state of W, A, S, D, J, K, L keys

### 2.2 Movement Logic
- In the scene's before render loop (`scene.registerBeforeRender`), check key states
- Based on W/A/S/D states, update the player capsule's position on X and Z axes. Ensure movement is based on fixed speed

### 2.3 Action Placeholders
- When J, K, L keys are pressed, temporarily only use `console.log` to print corresponding actions (e.g., "Melee Attack", "Dash")

**Expected Result**: Player can use WASD keys to move the green capsule on the gray ground. When pressing JKL keys, corresponding logs are output to console.

## Task 3: Basic Combat - Attack and Damage Detection

**Goal**: Implement player melee attacks that can "hit" enemies.

### 3.1 Create Enemy
- Use `MeshBuilder.CreateBox` to create a stationary red cube as an enemy in the scene

### 3.2 Implement Melee Attack
- Modify J key logic: when pressed, create a small, yellow, semi-transparent wireframe cube as an attack hitbox in front of the player capsule
- Make this hitbox automatically destroy (dispose) after 200 milliseconds

### 3.3 Collision Detection
- In the before render loop, as long as the hitbox exists, continuously check if it intersects with the enemy's red cube (`hitbox.intersectsMesh(enemyMesh)`)

### 3.4 Hit Feedback
- If intersection is detected, immediately print "HIT!" to console
- To provide visual feedback, make the hit enemy briefly turn white, then return to red

**Expected Result**: Player moves near the red cube, presses J key, a yellow wireframe appears. If the wireframe touches the cube, the cube flashes white while console outputs "HIT!".

## Task 4: Enemy AI and Lifecycle

**Goal**: Make enemies automatically chase the player and attack, and be defeatable.

### 4.1 Enemy State Management
- Create a simple Enemy class for enemies, containing mesh and health properties (e.g., initial value of 3)
- Modify Task 3's hit logic: each hit reduces enemy health by 1

### 4.2 Enemy Death
- When enemy health is less than or equal to 0, call `enemy.mesh.dispose()` to remove it from the scene

### 4.3 Chase Behavior
- In the before render loop, make each enemy calculate the direction vector towards the player capsule
- Based on this vector, update the enemy's position at a constant speed to automatically chase the player

### 4.4 Delayed Attack
- Detect distance between enemy and player. If less than a certain attack range (e.g., 1.5 units):
  - Enemy stops moving
  - Wait for a brief delay (e.g., 1 second)
  - After delay ends, like the player, create a hitbox in front of the enemy and detect if it hits the player. If hit, print "PLAYER HIT!" to console

**Expected Result**: Red cubes in the scene automatically chase the player. When the player is caught up, the cube stops and attempts to attack. Player can eliminate cubes through repeated attacks.

## Task 5: Core Game Loop Implementation

**Goal**: Connect combat, victory, and next battle into a complete loop.

### 5.1 Game State Management
- Create a GameManager object to manage game state, e.g., `currentState: 'COMBAT' | 'REWARD'`

### 5.2 Enemy Spawning
- Create a `spawnEnemies(count)` function to generate a specified number of enemies in the scene. At game start, call `spawnEnemies(1)`

### 5.3 Victory Detection
- In the before render loop, continuously check if enemies still exist in the scene
- If all enemies are eliminated, switch `currentState` to 'REWARD'

### 5.4 Rewards and Loop
- When state changes to 'REWARD':
  - Use Babylon.js GUI system or simple HTML DOM elements to display a "Victory! Click to enter next level" button on screen
  - Add click event listener to this button
  - When player clicks the button:
    - Hide the button
    - Call `spawnEnemies(currentWave + 1)` to generate more enemies
    - Switch `currentState` back to 'COMBAT'

**Expected Result**: After player defeats the first enemy, a button appears on screen. After clicking the button, the button disappears and two new enemies appear. This process can repeat infinitely.

## Task 6: Equipment and Numerical System (Minimal Implementation)

**Goal**: Add the simplest numerical growth to the game loop to simulate "build" experience.

### 6.1 Player Stats
- Add a damage property to the player, initial value of 1
- Modify hit logic so each hit deals damage equal to the player's damage value

### 6.2 Reward Selection
- Modify Task 5's reward interface: now display two buttons: "Attack +1" and "Health +5" (health system can be temporarily unimplemented, just UI placeholder)

### 6.3 Numerical Growth
- When player clicks "Attack +1" button, add 1 to player's damage property
- Then automatically enter next level (reuse Task 5.4 logic)

# Advanced Prototype Requirements

## Project Goal
Evolve the existing "paper prototype" into a more feature-rich demo. Development focus shifts from "implementing loops" to "deepening experience" by introducing robust numerical systems, diverse player abilities, realistic physics feedback, and specific equipment content to significantly enhance game playability.

## Core Principles

### Maintain Geometric Aesthetics
Inherit and continue the prototype's visual style. All new elements (such as bullets, effects) still use basic geometric shapes for procedural generation.

### System-Driven Development
Prioritize building flexible underlying systems (numerical, equipment), then fill with specific content (meteor hammer, submachine gun) to ensure future scalability.

### Focus on Combat Feel
Polish strike feedback (knockback, effects, damage numbers) as the core experience, making geometry-based combat feel dynamic and engaging.

---

# Advanced Task Breakdown

## Task 7: Character Stats System and Ability Expansion

**Goal**: Introduce a complete numerical system for the player and implement new core combat abilities: ranged shooting and dodging.

### 7.1 Create `PlayerStats` Manager
- Create a `PlayerStats` class to manage all player attributes
- Define base attributes in this class: `health`, `maxHealth`, `moveSpeed`, `attackSpeed`, `meleeDamage`, `rangedDamage`, `meleeKnockbackForce`, `rangedKnockbackForce`
- For each attribute, create a corresponding `bonus` attribute (e.g., `bonusMoveSpeed`) to accumulate equipment bonuses
- Provide a `getEffectiveStat(statName)` method that returns base value + bonus value

### 7.2 Implement Ranged Attack (K Key)
- When `K` key is pressed, create a small white cube as a **bullet** in the direction the player is facing
- Give the bullet an initial velocity to make it fly in a straight line
- When the bullet collides with an enemy, deal `rangedDamage` and apply `rangedKnockbackForce`, then destroy the bullet
- If the bullet flies a certain distance or time without hitting anything, it should also auto-destroy

### 7.3 Implement Dodge Action (L Key)
- When `L` key is pressed, get the player's current facing direction
- Immediately apply a brief but powerful **impulse** to the player in that direction, making them quickly move a short distance

### 7.4 Link Stats with Behavior
- Modify all existing player movement speed, melee damage logic to get effective values from the `PlayerStats` manager

**Expected Result**: Player can now fire bullets at enemies with the `K` key and perform quick displacement with the `L` key. A complete numerical system drives these behaviors in the background.

## Task 8 (Revised): UI and Combat Feedback Enhancement

**Goal**: Establish a comprehensive information feedback system including player status HUD, real-time enemy status (health bars), and immediate damage feedback (floating numbers), making combat information interaction clearer and more impactful.

### 8.1 Initialize GUI
- Use `Babylon.js GUI` (`AdvancedDynamicTexture`) to create a full-screen UI canvas

### 8.2 Create Player Stats Display Panel (HUD)
- Create a panel in the bottom-left corner to display player's core stats in format "Stat Name: Base Value (+Bonus Value)". This panel data needs real-time updates

### 8.3 Create Equipment Bar
- Create 6 rectangular frames in the bottom-right corner as equipment slots to display names of equipped items

### 8.4 [New] Implement Enemy World-Space Health Bars
- **Function**: Dynamically create health bars that follow each enemy unit's movement
- **Implementation Steps**:
  1. Create a `createEnemyHealthBar(enemy)` function
  2. Within this function, use GUI to create a black `Rectangle` as the **health bar background**
  3. Inside the background, create another red `Rectangle` as the **current health**
  4. Use `healthBarContainer.linkWithMesh(enemy.mesh)` and set `linkOffsetY` to fix the health bar above the enemy model's head
  5. Create an `updateEnemyHealthBar(enemy)` function that adjusts the red health bar's `width` or `scaleX` based on `enemy.health / enemy.maxHealth` ratio. Background width remains unchanged
  6. Must call this update function when enemy takes damage
  7. When enemy is destroyed, must also `dispose()` its associated health bar GUI controls

### 8.5 [New] Implement Floating Damage Numbers
- **Function**: When enemy takes damage, a dynamic text showing specific damage value "jumps" out from above the enemy's head
- **Implementation Steps**:
  1. Create a `showDamageNumber(damage, position)` function, call it in damage detection logic
  2. Within this function, create a GUI `TextBlock` with damage value as content, set color to white, and set appropriate initial font size
  3. Create a tiny, invisible `TransformNode` as an **anchor** and place it at the passed `position` (enemy's head). Use `damageText.linkWithMesh(anchor)` to bind damage number to anchor
  4. **Animation Logic**: Start a brief animation for this anchor and text. In `scene.registerBeforeRender`:
     - Give the anchor an initial upward velocity (`initialVelocity.y`), value can reference player's `moveSpeed`
     - Over approximately 0.2 seconds lifetime, gradually reduce `TextBlock`'s `fontSize` or `scale` to make it smoothly shrink
     - After animation ends (timer reaches 0.2 seconds or fully shrunk), must `dispose()` the `TextBlock` and its associated anchor

**Expected Result**: Each enemy will have a real-time updating health bar above their head. Every time an enemy takes damage, a white damage number will "jump" out from above the enemy's head and disappear.

## Task 9: Complete Equipment System Implementation

**Goal**: Implement the complete flow of equipment selection after combat victory, equipping to slots, and replacement.

### 9.1 Create `Equipment` Base Class
- Create an `Equipment` class containing `name` (string) and `applyStats(playerStats)` method

### 9.2 Upgrade Reward Interface
- When combat is won, randomly select 3 pieces of equipment from a preset equipment pool
- Display these 3 equipment names and effect descriptions in the center of the screen, with 3 corresponding selection buttons

### 9.3 Equipment Logic
- When player selects a piece of equipment, check if equipment bar has empty slots
- **Has empty slot**: Add equipment object to a `player.equipment` array and display its name in the corresponding UI equipment bar position
- **No empty slot**: Pop up a new UI interface showing current 6 equipped items and the newly selected equipment. Player must click one of the already equipped items for replacement

### 9.4 Stat Application
- Whenever equipment changes (addition or replacement), recalculate player's total attributes, iterate through all equipped items, call their `applyStats` method, and accumulate bonuses to `PlayerStats`' `bonus` attributes

**Expected Result**: After combat ends, player can choose one piece from three equipment. Equipment automatically fills UI slots. When slots are full, forces player to make replacement choices. After selection, player's panel stats immediately update.

## Task 10: Combat Feedback and Enemy AI Enhancement

**Goal**: Significantly enhance combat "impact feel" and align enemy behavior patterns with player.

### 10.1 Implement Knockback Physics Effects
- Add physics properties (Physics Impostor) to all enemies
- When enemy takes damage, based on attack's `knockbackForce` value, apply an `applyImpulse` to the enemy in the attack source direction. This force should include a small Y-axis component to create a slight airborne effect

### 10.2 AI State Interruption
- Add a "being knocked back" (`isKnockedBack`) state to enemy AI. When enemy is in this state, their chase and attack logic must pause

### 10.3 Optimize Death Performance
- Modify enemy death logic: before `dispose` the model, trigger a strong hit effect (e.g., rapid white flashing) lasting about 100-200 milliseconds

### 10.4 Unify Enemy Attack Patterns
- Refactor enemy attack methods to be consistent with player logic: when attacking, also generate a hitbox with damage and knockback detection in front of them

**Expected Result**: When attacking enemies, they will obviously fly backward and upward then land, unable to act during this time. Enemy death performance is no longer instant disappearance.

## Task 11: Implement Three Core Equipment Effects

**Goal**: Verify equipment system effectiveness and scalability by implementing three representative equipment from the design document.

### 11.1 Implement "Meteor Hammer"
- Create a `MeteorHammer` class inheriting from `Equipment`
- Modify player melee attack logic: if player is equipped with "Meteor Hammer", the generated melee hitbox size (X and Z axes) becomes 2-3 times the original

### 11.2 Implement "Submachine Gun"
- Create a `SubmachineGun` class
- Modify ranged attack input logic: if player is equipped with "Submachine Gun", `K` key can be held down. While held, automatically fire a bullet every 0.1 seconds, while player move speed reduces by 80%

### 11.3 Implement "Adrenaline Syringe"
- Create an `AdrenalineSyringe` class
- Modify `L` key dodge logic: if player is equipped with "Adrenaline Syringe", during dodge action, the player themselves becomes a hitbox that can deal melee damage and knockback

**Expected Result**: After player obtains and equips these items, their corresponding `J`, `K`, `L` key behaviors will fundamentally change.

## Task 12: Boundary Condition Handling

**Goal**: Ensure game experience stability and prevent characters from moving outside the game area.

### 12.1 Create Physics Boundaries
- Around the gray ground, create four large but invisible cube walls (`visibility = 0`)

### 12.2 Add Physics Constraints
- Add static physics properties (`mass = 0`) to these walls. Ensure player and all enemies also have physics properties so they will be blocked by invisible walls

**Expected Result**: No character can leave the effective range of the gray ground.

# Advanced Prototype Requirements II

**Project Goal:** Building upon the existing demo, further refine the core combat's "feel" and "depth". By introducing dynamic physics and visual effects, make every attack feel powerful and impactful. Simultaneously, build a foundational combo system to provide players with higher-level combat techniques and strategies.

**Core Principles:**
*   **Feedback Priority:** Treat immediate feedback from player actions (visual, audio, physics) as the highest priority to ensure "satisfaction".
*   **Systematic Combos:** Build an extensible input sequence detection system to lay the foundation for future combo combinations.

---

# Advanced Task Breakdown II

### Task 13: Advanced Combat Feedback and Effects
**Goal:** Greatly enhance the visual and physical impact of attacks through particle effects, camera shake, and physics recoil.

*   **13.1. Implement Particle Splash Effects:**
    *   **Function:** When enemies are hit, red particles burst from the impact point to simulate blood effects.
    *   **Implementation Steps:**
        1.  Create a `ParticleManager` class for managing and reusing particle effects.
        2.  Use Babylon.js's `ParticleSystem` to create a preset "blood" particle effect. Set particle material to red, small size, and give it a short lifespan (e.g., 0.5 seconds).
        3.  Set the emitter as a point emitter (`PointParticleEmitter`) and configure an outward emission direction range.
        4.  Apply downward gravity to give particles a parabolic trajectory.
        5.  In the enemy damage logic, call `particleManager.play("bloodSplatter", impactPosition)` to play a one-time particle burst effect at the specific damage location.

*   **13.2. Implement Camera Shake and Player Recoil:**
    *   **Function:** Provide camera shake and physics recoil feedback when the player performs ranged attacks.
    *   **Implementation Steps:**
        1.  Create a reusable `CameraShaker` class or function `triggerCameraShake(intensity, duration)`. This function will add small, random offsets to the camera position for a short time (e.g., 0.1 seconds), then restore to original position.
        2.  Modify **ranged attack (K key)** logic:
            *   When generating bullets, call `triggerCameraShake(0.1, 0.1)` to execute a small camera shake.
            *   Simultaneously, get the **opposite vector** of the player's facing direction.
            *   Use `player.physicsImpostor.applyImpulse()` to apply a small impulse in that opposite vector direction, causing the player to perform a clear backward movement.

*   **13.3. Optimize Enemy Hit Physics Feedback (J Key):**
    *   **Function:** Strengthen the physics performance of melee hits to make them feel more impactful and powerful.
    *   **Implementation Steps:**
        1.  Add a `damping` property to the `Enemy` class (e.g., `linearDamping = 5.0`) to control natural speed decay. Apply this parameter when creating the enemy's `PhysicsImpostor`.
        2.  Rewrite **melee damage** physics logic:
            *   When an enemy is hit by melee, calculate the impulse vector in the hit direction.
            *   Decompose this vector into two parts: a main **horizontal component** (X/Z axes) and a smaller **vertical component** (Y axis).
            *   Use `enemy.physicsImpostor.applyImpulse()` to apply this combined impulse vector.
            *   The physics engine will automatically handle the complete process of the enemy being knocked back, slightly airborne, then speed exponentially decaying to landing based on impulse and `damping` parameters.

**Expected Result:** Combat is now full of dynamic details: enemies "bleed" when shot, the screen shakes and player recoils when firing, melee attacks can send enemies airborne and sliding with speed decay.

### Task 14: Combo System
**Goal:** Build a system that can recognize consecutive key input sequences and trigger powerful special attacks based on specific patterns.

*   **14.1. Create Input Sequence Manager (`ComboManager`):**
    *   **Function:** Record the player's effective attack key presses within a short time and detect if combos exist.
    *   **Implementation Steps:**
        1.  Create a `ComboManager` class.
        2.  Internally maintain an array `actionSequence` to store key press records (e.g., `['J', 'J']`) and a timer `comboTimer`.
        3.  Create a public method `recordAction(action)`. Call this method when the player successfully executes a melee attack (`J`) or dodge (`L`).
        4.  **Recording Logic:**
            *   Each time `recordAction` is called, push the action (e.g., 'J') into the `actionSequence` array.
            *   Immediately reset `comboTimer` to 2 seconds.
            *   In `scene.registerBeforeRender`, decrease `comboTimer` each frame. If `comboTimer` drops to 0, clear the `actionSequence` array.
        5.  **Detection Logic:** After each `recordAction`, check if `actionSequence` content matches defined combos.

*   **14.2. Implement J-J-J Combo: Whirlwind Slash**
    *   **Function:** Three consecutive melee attacks trigger a centered area-of-effect attack.
    *   **Implementation Steps:**
        1.  In `ComboManager`'s detection logic, add judgment for `['J', 'J', 'J']` sequence.
        2.  If match succeeds:
            *   Immediately **clear** `actionSequence` and reset timer to complete this combo.
            *   Execute `executeWhirlwindAttack()` function.
            *   In this function, create a large **spherical** `Mesh` (`MeshBuilder.CreateSphere`) as Hitbox, with its center point coinciding with the player.
            *   Iterate through all enemies in the scene, detect `sphereHitbox.intersectsMesh(enemy)`.
            *   Deal damage and knockback to all enemies within range.
            *   Call `triggerCameraShake(0.2, 0.2)` to trigger a stronger camera shake.
            *   Destroy the spherical Hitbox after a brief delay (~200ms).

*   **14.3. Implement J-J-L Combo: Fan Shot**
    *   **Function:** Two melee attacks followed by dodge triggers a large-range fan-shaped ranged attack.
    *   **Implementation Steps:**
        1.  In `ComboManager`'s detection logic, add judgment for `['J', 'J', 'L']` sequence.
        2.  If match succeeds:
            *   Immediately **clear** `actionSequence` and reset timer.
            *   Execute `executeFanShot()` function.
            *   In this function, get the player's current facing direction vector.
            *   Through rotating this vector, calculate 10 different directions within a **60-degree angle**. For example, from -30 degrees to +30 degrees, approximately every 6.67 degrees.
            *   Loop 10 times, generating a **bullet** in each calculated direction (reuse Task 7.2 logic).
            *   Call `triggerCameraShake(0.3, 0.2)` to trigger an intense camera shake.

**Expected Result:** Players can execute spectacular special moves through rhythmic key presses. J-J-J can clear surrounding enemies, while J-J-L can deal devastating bullet barrage damage to enemies ahead, greatly enriching combat strategy and spectacle.

# Advanced Prototype Requirements III

**Project Goal:** Comprehensively enhance enemy threat and challenge, and through rich UI feedback and prompts, make the player's combat experience more immersive and clear.

**Core Principles:**
*   **Dynamic Difficulty:** Introduce enemy growth mechanisms to make game challenges dynamically increase as the player progresses.
*   **Information Clarity:** Externalize game mechanics (such as combos, controls) through UI to reduce player learning costs and enhance sense of achievement.

---

# Advanced Task Breakdown III

### Task 15: Enemy AI and Numerical Enhancement
**Goal:** Enhance enemy attack patterns and growth to make them more threatening opponents.

*   **15.1. Upgrade Enemy Attack Patterns:**
    *   **Function:** Enemy attacks are no longer single strikes, but rapid double strikes with clear warnings.
    *   **Implementation Steps:**
        1.  In the `Enemy` AI state machine, add a new `WINDING_UP` (attack preparation) state.
        2.  When enemies enter attack range, switch from `CHASING` to `WINDING_UP` state.
        3.  In this state:
            *   **Show Warning:** Create a `TextBlock` linked to the enemy's head, displaying text "Preparing Attack".
            *   **Start Timer:** Begin a 0.8-second timer.
        4.  After timer ends:
            *   Remove "Preparing Attack" text.
            *   Execute **first** melee attack (generate Hitbox).
            *   Immediately start a second 0.8-second attack interval timer.
        5.  After second timer ends:
            *   Execute **second** melee attack.
            *   Switch AI state back to `CHASING`, restart enemy search.

*   **15.2. Implement Enemy Wave Growth:**
    *   **Function:** Enemy core attributes (health, speed) will enhance as game waves progress.
    *   **Implementation Steps:**
        1.  Ensure `GameManager` has a variable `currentWave` to track current wave, initial value 1.
        2.  Modify `spawnEnemies(count, wave)` function to receive current wave as parameter.
        3.  When creating `Enemy` instances, calculate initial attributes based on wave:
            *   `maxHealth = baseHealth + (3 * (wave - 1))`
            *   `moveSpeed = baseSpeed + (0.5 * (wave - 1))`
        4.  Ensure that when each victory enters next level, increment `currentWave` by 1.

**Expected Result:** Enemy attacks become more dangerous and rhythmic, players need to learn to observe warnings and dodge. Meanwhile, as the game progresses, enemies become increasingly "tanky" and faster, providing continuous challenge.

### Task 16: Advanced UI Feedback and Prompts
**Goal:** Add dynamic text in screen space and world space to provide immediate, rich visual feedback for player actions and game states.

*   **16.1. Create Universal Player Head Text Display System:**
    *   **Function:** Establish a reusable function for displaying short text above the player's head with fixed duration.
    *   **Implementation Steps:**
        1.  Create a function `showPlayerActionText(text, duration)`.
        2.  This function is responsible for creating a `TextBlock`, setting its text content and style.
        3.  Use `textControl.linkWithMesh(player.mesh)` and adjust `linkOffsetY` to position it above the player's head.
        4.  Start a timer to automatically `dispose()` the `TextBlock` after `duration` seconds.

*   **16.2. Add Combo Name Feedback:**
    *   **Function:** When player successfully triggers combos, display cool move names above their head.
    *   **Implementation Steps:**
        1.  In `ComboManager`, when successfully detecting combo sequences:
            *   For **J-J-J** combo, call `showPlayerActionText("Fierce Tiger Descends", 1.5)`.
            *   For **J-J-L** combo, call `showPlayerActionText("Martial Virtue Submission", 1.5)`.

*   **16.3. Add Normal Attack "Easter Egg" Text:**
    *   **Function:** Player's normal attacks also randomly display different names to increase fun.
    *   **Implementation Steps:**
        1.  Modify **J key melee attack** execution logic: when a normal melee attack (non-combo finisher) triggers, randomly select from array `["Left Hook", "Right Hook", "Left Straight Kick"]` and call `showPlayerActionText(randomName, 1)`.
        2.  Modify **K key ranged attack** execution logic: when a ranged attack triggers, randomly select from array `["Aimed Shot", "Faith Shot"]` and call `showPlayerActionText(randomName, 1)`.

*   **16.4. Add Static Operation Prompts:**
    *   **Function:** Always display core operation guide at screen top for player reference.
    *   **Implementation Steps:**
        1.  During main GUI initialization, create a `TextBlock`.
        2.  Set its text to `"J: Melee | K: Ranged | L: Dash"`.
        3.  Set its alignment to top center (`verticalAlignment = TOP`, `horizontalAlignment = CENTER`).
        4.  Add `paddingTop = "20px"` to maintain distance from screen top.

**Expected Result:** Game interface information becomes richer. Screen top has fixed operation prompts. Whether players perform normal attacks or execute combos in combat, corresponding move names will pop up above their head, greatly enhancing sense of achievement and expressiveness of operations.

### Advanced Prototype Requirements - Stage 4

Building upon the current functionally complete combat prototype, this stage aims to introduce deeper system mechanisms and strategic dimensions. We will first develop a universal UI tool for displaying dynamic text in world space, to unify and simplify future information feedback development. Subsequently, we will introduce "magazine" resource limitations and automatic reloading mechanisms for the ranged attack system, forcing players to engage in resource management. Finally, we will add three pieces of equipment with unique logic that will deeply interact with the new magazine system and provide players with entirely new tactical choices.

**Core Principles:**
1.  **Unity and Reusability:** Develop an independent `FloatingTextManager` to handle all floating text requirements above characters or at specified positions, avoiding code duplication.
2.  **Resource Management:** Change ranged attacks from unlimited casting to a "magazine"-based resource consumption system, increasing combat strategy.
3.  **Mechanism Depth:** New equipment should possess complex logic beyond simple numerical increases/decreases, such as periodic triggers, conditional triggers, and attack pattern changes.
4.  **System Integration:** New equipment and combo modifications must seamlessly integrate with the newly introduced magazine system, creating interesting chemical reactions.

### Advanced Task Breakdown

---
#### **Task 17: Implement Universal Floating Text Tool (FloatingTextManager)**

*   **Goal:** Create a unified, reusable manager for generating dynamic floating text (such as damage numbers, status prompts, etc.) at any position in 3D world space, and refactor existing code to use this tool.

*   **Implementation Steps:**
    1.  Create a new `FloatingTextManager.ts` class.
    2.  Implement a core method `showText(text: string, position: Vector3, options?: { color?: Color3, size?: number, duration?: number })` in this class.
    3.  Internal logic of this method:
        *   Create a small `Plane` mesh at the passed `position`.
        *   Use `DynamicTexture` to draw the passed `text` onto the plane.
        *   Ensure the plane always faces the camera (can use `billboardMode = Mesh.BILLBOARDMODE_ALL`).
        *   Within `duration` (default 1 second), add upward floating and fade-out (alpha transparency from 1 to 0) animation to the plane.
        *   After animation ends, completely destroy (dispose) the plane and its related resources to prevent memory leaks.
    4.  **Code Refactoring:** Find all places in the project that have implemented floating text functionality (such as floating damage numbers, "PLAYER HIT!", etc.) and replace their logic entirely with calls to `FloatingTextManager.showText()`.
    5.  **Global Access:** Set the manager instance as a globally accessible singleton for easy calling by any module in the project.

*   **Expected Result:**
    *   Can pop up animated text at any position in the scene with one line of code `FloatingTextManager.getInstance().showText(...)`.
    *   All old floating text logic in the project has been uniformly replaced, making code cleaner.

---
#### **Task 18: Ranged Attack Magazine and Reload System**

*   **Goal:** Introduce magazine capacity limitations and automatic reloading mechanisms for player ranged attacks (`K` key), with corresponding UI feedback.

*   **Implementation Steps:**
    1.  **Data Layer:** Add two new properties to the `PlayerStats` manager: `maxMagazine: number = 10` and `currentMagazine: number = 10`.
    2.  **UI Layer:**
        *   In the player's HUD, create a new gray rectangle below the existing health bar as the background for the "magazine capacity bar".
        *   Create another rectangle on top representing current capacity, with its width percentage bound to `currentMagazine / maxMagazine`.
        *   This UI component needs to follow the player's head HUD movement.
    3.  **Logic Layer (Attack):**
        *   Modify the logic handling the `K` key in the input manager. Now, players can only fire bullets when `currentMagazine > 0`.
        *   Each successful bullet firing reduces `currentMagazine` by 1.
        *   If the player presses `K` when `currentMagazine <= 0`, they cannot fire bullets and should call `FloatingTextManager` to display prompt text above the player's head: "Reloading".
    4.  **Logic Layer (Reloading):**
        *   Introduce a timer in the player state manager to track time since last bullet firing.
        *   When this timer exceeds 5 seconds, start a loop timer that adds 1 point to `currentMagazine` every 0.2 seconds until it recovers to `maxMagazine`.
        *   Any shooting initiated by the `K` key resets this 5-second timer.
    5.  **Rule Clarification:** This magazine system only limits regular `K` key shooting and should not affect any bullet firing triggered by combos (such as `JJK`).

*   **Expected Result:**
    *   A real-time updating gray magazine capacity bar appears below the player's health bar.
    *   Players consume ammunition when pressing `K`, cannot shoot when ammunition is depleted and receive prompts.
    *   After stopping shooting for 5 seconds, the magazine automatically and gradually recovers.

---
#### **Task 19: Add Three Unique Functional Equipment**

*   **Goal:** Add three new pieces of equipment to the equipment pool: "Explosive Grenade", "Wisdom Core", and "Double-Row Magazine", and implement their unique game logic.

*   **Implementation Steps:**
    1.  **Explosive Grenade:**
        *   **Trigger:** When the player equips this item, start a global timer that triggers every 5 seconds.
        *   **Throwing Logic:**
            *   When the timer triggers, generate a small sphere mesh representing the grenade at the player's current position.
            *   Randomly select a target point `(targetX, targetZ)` within map boundaries.
            *   Calculate the total flight time `T` based on the ground distance between the grenade and target point and fixed ground flight speed.
            *   Calculate the initial Y-axis velocity that allows the grenade to land precisely based on total flight time `T` and gravity acceleration, forming a parabolic trajectory.
            *   Use animation or manually update grenade position in the render loop to make it move along this parabola.
        *   **Explosion Effect:** After the grenade reaches the target point, create a temporary, large spherical `Mesh` as a damage detection area, detecting collisions with all enemies. Deal damage to all enemies within range, then destroy the grenade and damage area mesh.
    2.  **Wisdom Core:**
        *   **Passive Penalty:** In the `applyStats` method, when equipping this item, multiply the player's `maxMagazine` by 0.5 (rounded down). Ensure restoration when unequipping.
        *   **Active Effect:** Modify the logic handling `K` key shooting. If the player is equipped with this item, before firing bullets, the system automatically finds the enemy closest to the player and forces the bullet's firing direction to adjust toward that enemy. If there are no enemies in the scene, fire in the player's original facing direction.
    3.  **Double-Row Magazine:**
        *   **Trigger Condition:** Add a detection in the main game loop. If the player is equipped with this item and `currentMagazine` has just become 0, trigger the effect.
        *   **Effect Logic:** After triggering, immediately restore `currentMagazine` to `maxMagazine`.
        *   **Cooldown Mechanism:** This effect has a built-in 15-second cooldown. After triggering once, enter cooldown, during which the effect won't trigger even if the magazine is depleted again.
        *   **UI Feedback:** When the effect successfully triggers, immediately call `FloatingTextManager` to display above the player's head: "Quick Reload!".

*   **Expected Result:**
    *   Players can randomly obtain these three new pieces of equipment in victory rewards.
    *   Explosive Grenades will periodically auto-throw and cause area damage.
    *   Wisdom Core sacrifices magazine capacity in exchange for automatic aiming ability for ranged attacks.
    *   Double-Row Magazine can provide one free instant full magazine opportunity at critical moments.

---
#### **Task 20: JJK Combo Effect Upgrade**

*   **Goal:** Modify the effect of the `JJK` combo so that it can immediately refill the player's magazine after completing the attack.

*   **Implementation Steps:**
    1.  Locate the code block in `ComboManager` that handles successful `JJK` combo triggering and executes its effects.
    2.  In this code block, immediately after the bullet firing logic, add a line of code that directly sets `playerStats.currentMagazine` to `playerStats.maxMagazine`.
    3.  Ensure this modification is immediately reflected in the player's magazine UI bar.

*   **Expected Result:**
    *   After players successfully execute the `JJK` combo, they not only fire a special attack that doesn't consume ammunition, but their magazine capacity also immediately recovers to full, providing powerful sustainability.