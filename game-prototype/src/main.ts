import './style.css';
import {
  AbstractMesh,
  ArcRotateCamera,
  Color3,
  Color4,
  Engine,
  HemisphericLight,
  MeshBuilder,
  Quaternion,
  Scene,
  StandardMaterial,
  Vector2,
  Vector3,
} from '@babylonjs/core';
import { PhysicsImpostor } from '@babylonjs/core/Physics/physicsImpostor';
import '@babylonjs/core/Physics/physicsEngineComponent';
import '@babylonjs/core/Lights/hemisphericLight';
import { CannonJSPlugin } from '@babylonjs/core/Physics/Plugins/cannonJSPlugin';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { PointParticleEmitter } from '@babylonjs/core/Particles/EmitterTypes/pointParticleEmitter';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import {
  AdvancedDynamicTexture,
  Control,
  Rectangle,
  StackPanel,
  TextBlock,
} from '@babylonjs/gui';
import * as CANNON from 'cannon-es';
import { FloatingTextManager } from './FloatingTextManager';

const TRACKED_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'KeyK', 'KeyL'] as const;
type TrackedKey = (typeof TRACKED_KEYS)[number];
type ActionListener = (key: TrackedKey) => void;

class InputManager {
  private readonly pressedState = new Map<TrackedKey, boolean>();
  private actionListener?: ActionListener;

  private readonly handleKeyDown = (event: KeyboardEvent) => {
    if (!this.isTracked(event.code)) {
      return;
    }

    event.preventDefault();
    const key = event.code as TrackedKey;
    this.pressedState.set(key, true);

    if (!event.repeat && (key === 'KeyJ' || key === 'KeyK' || key === 'KeyL')) {
      console.log(this.resolveActionLabel(key));
      this.actionListener?.(key);
    }
  };

  private readonly handleKeyUp = (event: KeyboardEvent) => {
    if (!this.isTracked(event.code)) {
      return;
    }

    event.preventDefault();
    const key = event.code as TrackedKey;
    this.pressedState.set(key, false);
  };

  private readonly handleWindowBlur = () => {
    this.pressedState.clear();
  };

  constructor() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
  }

  setActionListener(listener: ActionListener) {
    this.actionListener = listener;
  }

  isPressed(key: TrackedKey): boolean {
    return this.pressedState.get(key) ?? false;
  }

  private isTracked(code: string): code is TrackedKey {
    return TRACKED_KEYS.includes(code as TrackedKey);
  }

  private resolveActionLabel(key: TrackedKey): string {
    switch (key) {
      case 'KeyJ':
        return 'Melee Attack';
      case 'KeyK':
        return 'Ranged Attack';
      case 'KeyL':
        return 'Dash';
      default:
        return key;
    }
  }
}

type ParticleEffectName = 'bloodSplatter';

class ParticleManager {
  private readonly pools = new Map<ParticleEffectName, ParticleSystem[]>();
  private readonly releaseTimers = new Map<ParticleSystem, number>();
  private readonly bloodTexture: DynamicTexture;
  private readonly scene: Scene;

  constructor(scene: Scene) {
    this.scene = scene;
    this.bloodTexture = this.createSolidTexture('#ff3333');
    this.pools.set('bloodSplatter', this.createBloodPool());
  }

  play(effect: ParticleEffectName, position: Vector3) {
    const pool = this.pools.get(effect);
    if (!pool) {
      return;
    }

    const system = pool.pop() ?? this.createBloodSystem();
    const existingTimer = this.releaseTimers.get(system);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
    }

    system.emitter = position.clone();
    system.reset();
    system.manualEmitCount = BLOOD_PARTICLE_EMIT_COUNT;
    system.start();

    const timerId = window.setTimeout(() => {
      system.stop();
      system.reset();
      this.release(effect, system);
    }, BLOOD_PARTICLE_DURATION_MS);
    this.releaseTimers.set(system, timerId);
  }

  private release(effect: ParticleEffectName, system: ParticleSystem) {
    const pool = this.pools.get(effect);
    if (!pool) {
      system.dispose();
      return;
    }
    this.releaseTimers.delete(system);
    pool.push(system);
  }

  private createBloodPool() {
    const pool: ParticleSystem[] = [];
    for (let index = 0; index < BLOOD_PARTICLE_POOL_SIZE; index += 1) {
      pool.push(this.createBloodSystem());
    }
    return pool;
  }

  private createBloodSystem() {
    const system = new ParticleSystem(
      'bloodSplatterSystem',
      BLOOD_PARTICLE_CAPACITY,
      this.scene,
    );
    system.particleTexture = this.bloodTexture;
    system.isLocal = true;
    system.disposeOnStop = false;
    system.minSize = 0.002;
    system.maxSize = 0.05;
    system.minLifeTime = BLOOD_PARTICLE_DURATION_MS / 1200;
    system.maxLifeTime = BLOOD_PARTICLE_DURATION_MS / 600;
    system.emitRate = BLOOD_PARTICLE_EMIT_COUNT / (BLOOD_PARTICLE_DURATION_MS / 1000);
    system.minEmitPower = 0.5;
    system.maxEmitPower = 10;
    system.addSizeGradient(0, 1);
    system.addSizeGradient(1, 0.2);
    system.color1 = new Color4(0.9, 0.1, 0.1, 1);
    system.color2 = new Color4(0.65, 0.05, 0.05, 0.9);
    system.gravity = new Vector3(0, -9.81 * 1.5, 0);
    system.minEmitBox = new Vector3(-0.2, -0.1, -0.2);
    system.maxEmitBox = new Vector3(0.2, 0.1, 0.2);
    system.particleEmitterType = this.createBloodEmitter();
    system.updateSpeed = 0.2;
    system.stop();
    return system;
  }

  private createBloodEmitter() {
    const emitter = new PointParticleEmitter();
    emitter.direction1 = new Vector3(-1, 1, -1);
    emitter.direction2 = new Vector3(0.5, 0.5, 0.5);
    return emitter;
  }

  private createSolidTexture(color: string) {
    const texture = new DynamicTexture(
      `particleTexture-${color}`,
      { width: 16, height: 16 },
      this.scene,
      false,
    );
    texture.hasAlpha = true;
    const context = texture.getContext();
    if (context) {
      const size = texture.getSize();
      context.clearRect(0, 0, size.width, size.height);
      context.fillStyle = color;
      context.beginPath();
      context.arc(size.width / 2, size.height / 2, size.width / 2, 0, Math.PI * 2);
      context.fill();
      texture.update(false);
    }
    return texture;
  }
}

type HitboxOwner = 'player' | 'enemy';

type ActiveCameraShake = {
  duration: number;
  remaining: number;
  intensity: number;
};

class CameraShaker {
  private readonly shakes: ActiveCameraShake[] = [];
  private readonly baseOffset: Vector2;
  private readonly camera: ArcRotateCamera;

  constructor(camera: ArcRotateCamera) {
    this.camera = camera;
    this.baseOffset = camera.targetScreenOffset.clone();
  }

  trigger(intensity: number, durationSeconds: number) {
    if (intensity <= 0 || durationSeconds <= 0) {
      return;
    }
    this.shakes.push({
      intensity,
      duration: durationSeconds,
      remaining: durationSeconds,
    });
  }

  update(deltaSeconds: number) {
    if (this.shakes.length === 0) {
      this.camera.targetScreenOffset.copyFrom(this.baseOffset);
      return;
    }

    let activeIntensity = 0;
    for (let index = this.shakes.length - 1; index >= 0; index -= 1) {
      const shake = this.shakes[index];
      shake.remaining = Math.max(0, shake.remaining - deltaSeconds);
      if (shake.remaining === 0) {
        this.shakes.splice(index, 1);
        continue;
      }
      const ratio = shake.remaining / shake.duration;
      activeIntensity = Math.max(activeIntensity, shake.intensity * ratio);
    }

    if (activeIntensity <= 0) {
      this.camera.targetScreenOffset.copyFrom(this.baseOffset);
      return;
    }

    const pixelIntensity = activeIntensity * CAMERA_SHAKE_PIXEL_MULTIPLIER;
    const offsetX = (Math.random() * 2 - 1) * pixelIntensity;
    const offsetY = (Math.random() * 2 - 1) * pixelIntensity;
    this.camera.targetScreenOffset.copyFromFloats(
      this.baseOffset.x + offsetX,
      this.baseOffset.y + offsetY,
    );
  }
}

type ComboAction = 'J' | 'K' | 'L';

type ComboPattern = {
  pattern: ComboAction[];
  handler: () => void;
};

class ComboManager {
  private readonly actionSequence: ComboAction[] = [];
  private readonly combos: ComboPattern[] = [];
  private comboTimer = 0;
  private readonly timeoutSeconds: number;

  constructor(timeoutSeconds: number) {
    this.timeoutSeconds = timeoutSeconds;
  }

  registerCombo(pattern: ComboAction[], handler: () => void) {
    this.combos.push({ pattern, handler });
  }

  recordAction(action: ComboAction): boolean {
    this.actionSequence.push(action);
    if (this.actionSequence.length > 3) {
      this.actionSequence.splice(0, this.actionSequence.length - 3);
    }

    this.comboTimer = this.timeoutSeconds;
    return this.evaluateCombos();
  }

  update(deltaSeconds: number) {
    if (this.actionSequence.length === 0) {
      return;
    }

    if (this.comboTimer <= 0) {
      this.actionSequence.length = 0;
      this.comboTimer = 0;
      return;
    }

    this.comboTimer -= deltaSeconds;
    if (this.comboTimer <= 0) {
      this.actionSequence.length = 0;
      this.comboTimer = 0;
    }
  }

  private evaluateCombos(): boolean {
    for (const combo of this.combos) {
      if (
        combo.pattern.length === this.actionSequence.length &&
        this.matches(combo.pattern)
      ) {
        combo.handler();
        this.actionSequence.length = 0;
        this.comboTimer = 0;
        return true;
      }
    }
    return false;
  }

  private matches(pattern: ComboAction[]): boolean {
    for (let index = 0; index < pattern.length; index += 1) {
      if (this.actionSequence[index] !== pattern[index]) {
        return false;
      }
    }

    return true;
  }
}

interface ActiveHitbox {
  mesh: AbstractMesh;
  hasHit: boolean;
  owner: HitboxOwner;
  damage: number;
  knockback: number;
  direction: Vector3;
}

const HITBOX_LIFETIME_MS = 200;
const HITBOX_OFFSET = 1.6;
const HITBOX_SIZE = { width: 1.2, height: 1.4, depth: 1.2 };
const ENEMY_FLASH_MS = 150;
const MELEE_COOLDOWN_MS = 500;
const BLOOD_PARTICLE_POOL_SIZE = 6;
const BLOOD_PARTICLE_CAPACITY = 120;
const BLOOD_PARTICLE_EMIT_COUNT = 30;
const BLOOD_PARTICLE_DURATION_MS = 2000;
const CAMERA_SHAKE_PIXEL_MULTIPLIER = 100;
const ENEMY_ATTACK_WINDUP_MS = 800;
const ENEMY_DOUBLE_STRIKE_INTERVAL_MS = 800;
const ENEMY_WARNING_TEXT = 'Preparing Attack';
const ENEMY_WARNING_SCREEN_OFFSET = -90;
const ENEMY_HEALTH_PER_WAVE = 3;
const ENEMY_SPEED_PER_WAVE = 0.5;
const COMBO_INPUT_TIMEOUT_SECONDS = 3;
const WHIRLWIND_HITBOX_DIAMETER = 4;
const WHIRLWIND_DAMAGE_MULTIPLIER = 1.5;
const WHIRLWIND_KNOCKBACK_MULTIPLIER = 1.8;
const WHIRLWIND_HITBOX_LIFETIME_MS = 200;
const FAN_SHOT_PROJECTILE_COUNT = 10;
const FAN_SHOT_TOTAL_ARC_DEGREES = 60;
const MELEE_ATTACK_NAMES = ['Left Hook', 'Right Hook', 'Left Straight Kick'] as const;
const RANGED_ATTACK_NAMES = ['Aimed Shot', 'Faith Shot'] as const;
const WHIRLWIND_COMBO_NAME = 'Fierce Tiger Descends';
const FAN_SHOT_COMBO_NAME = 'Martial Virtue Submission';

type PlayerStatKey =
  | 'health'
  | 'maxHealth'
  | 'moveSpeed'
  | 'attackSpeed'
  | 'meleeDamage'
  | 'meleeRange'
  | 'rangedDamage'
  | 'meleeKnockbackForce'
  | 'rangedKnockbackForce';

class PlayerStats {
  private readonly base: Record<PlayerStatKey, number>;
  private readonly bonus: Record<PlayerStatKey, number>;
  currentHealth: number;
  maxMagazine: number;
  currentMagazine: number;

  constructor() {
    this.base = {
      health: 10,
      maxHealth: 10,
      moveSpeed: 6,
      attackSpeed: 1,
      meleeDamage: 1,
      meleeRange: 0,
      rangedDamage: 1,
      meleeKnockbackForce: 1.5,
      rangedKnockbackForce: 2,
    };
    this.bonus = {
      health: 0,
      maxHealth: 0,
      moveSpeed: 0,
      attackSpeed: 0,
      meleeDamage: 0,
      meleeRange: 0,
      rangedDamage: 0,
      meleeKnockbackForce: 0,
      rangedKnockbackForce: 0,
    };
    this.currentHealth = this.base.health;
    this.maxMagazine = DEFAULT_PLAYER_MAGAZINE_CAPACITY;
    this.currentMagazine = this.maxMagazine;
  }

  getEffectiveStat(stat: PlayerStatKey): number {
    return this.base[stat] + this.bonus[stat];
  }

  getBaseStat(stat: PlayerStatKey): number {
    return this.base[stat];
  }

  getBonusStat(stat: PlayerStatKey): number {
    return this.bonus[stat];
  }

  addBonus(stat: PlayerStatKey, amount: number) {
    this.bonus[stat] += amount;
  }

  applyDamage(amount: number) {
    this.currentHealth = Math.max(0, this.currentHealth - amount);
  }

  heal(amount: number) {
    this.currentHealth = Math.min(this.getEffectiveStat('maxHealth'), this.currentHealth + amount);
  }

  increaseAttack(amount: number) {
    this.bonus.meleeDamage += amount;
    this.bonus.rangedDamage += amount;
  }

  increaseMaxHealth(amount: number) {
    this.base.maxHealth += amount;
    this.base.health += amount;
    this.currentHealth += amount;
    this.currentHealth = Math.min(this.currentHealth, this.getEffectiveStat('maxHealth'));
  }

  resetBonuses() {
    (Object.keys(this.bonus) as PlayerStatKey[]).forEach((key) => {
      this.bonus[key] = 0;
    });
  }
}

interface ActiveProjectile {
  mesh: AbstractMesh;
  velocity: Vector3;
  spawnTime: number;
  direction: Vector3;
  damage: number;
  knockback: number;
}

interface ActiveGrenade {
  mesh: AbstractMesh;
  material: StandardMaterial;
  velocity: Vector3;
  elapsed: number;
  totalTime: number;
  targetPosition: Vector3;
}

interface ScheduledEnemySpawn {
  spawnTime: number;
  count: number;
}

type Equipment = {
  name: string;
  description: string;
  applyStats(stats: PlayerStats): void;
  modifiers?: EquipmentModifiers;
};

type EquipmentModifiers = {
  meleeHitboxScale?: number;
  enableSubmachineGun?: boolean;
  dashDamageMultiplier?: number;
  dashKnockbackMultiplier?: number;
  explosiveGrenade?: boolean;
  wisdomCore?: boolean;
  doubleRowMagazine?: boolean;
};

type AggregatedEquipmentModifiers = {
  meleeHitboxScale: number;
  enableSubmachineGun: boolean;
  dashDamageMultiplier: number;
  dashKnockbackMultiplier: number;
  hasExplosiveGrenade: boolean;
  hasWisdomCore: boolean;
  hasDoubleRowMagazine: boolean;
};

const createPowerGauntlet = (): Equipment => ({
  name: 'Power Gauntlet',
  description: 'Melee damage +2, melee knockback +1.',
  applyStats: (stats: PlayerStats) => {
    stats.addBonus('meleeDamage', 2);
    stats.addBonus('meleeKnockbackForce', 1);
  },
});

const createVelocityBoots = (): Equipment => ({
  name: 'Velocity Boots',
  description: 'Move speed +2 and attack speed +0.3.',
  applyStats: (stats: PlayerStats) => {
    stats.addBonus('moveSpeed', 2);
    stats.addBonus('attackSpeed', 0.3);
  },
});

const createReinforcedPlating = (): Equipment => ({
  name: 'Reinforced Plating',
  description: 'Max health +12.',
  applyStats: (stats: PlayerStats) => {
    stats.addBonus('maxHealth', 12);
  },
});

const createPulseCartridge = (): Equipment => ({
  name: 'Pulse Cartridge',
  description: 'Ranged damage +2.5 and knockback +1.2.',
  applyStats: (stats: PlayerStats) => {
    stats.addBonus('rangedDamage', 2.5);
    stats.addBonus('rangedKnockbackForce', 1.2);
  },
});

const createTacticianCore = (): Equipment => ({
  name: 'Tactician Core',
  description: 'Attack speed +0.5 and move speed +1.',
  applyStats: (stats: PlayerStats) => {
    stats.addBonus('attackSpeed', 0.5);
    stats.addBonus('moveSpeed', 1);
  },
});
const createMeteorHammer = (): Equipment => ({
  name: 'Meteor Hammer',
  description: 'Melee hitbox width and depth increased 2.5x.',
  applyStats: () => {},
  modifiers: { meleeHitboxScale: 2.5 },
});

const createSubmachineGun = (): Equipment => ({
  name: 'Submachine Gun',
  description: 'Hold K to fire every 0.1s; movement speed -80% while firing.',
  applyStats: () => {},
  modifiers: { enableSubmachineGun: true },
});

const createAdrenalineSyringe = (): Equipment => ({
  name: 'Adrenaline Syringe',
  description: 'Dash deals melee damage and heavy knockback.',
  applyStats: () => {},
  modifiers: { dashDamageMultiplier: 1, dashKnockbackMultiplier: 1.5 },
});

const createExplosiveGrenade = (): Equipment => ({
  name: 'Explosive Grenade',
  description: 'Automatically throws an exploding grenade every 5 seconds.',
  applyStats: () => {},
  modifiers: { explosiveGrenade: true },
});

const createWisdomCore = (): Equipment => ({
  name: 'Wisdom Core',
  description: 'Magazine size halved but ranged shots auto-aim at nearest enemy.',
  applyStats: (stats: PlayerStats) => {
    stats.maxMagazine = Math.max(0, Math.floor(stats.maxMagazine * 0.5));
  },
  modifiers: { wisdomCore: true },
});

const createDoubleRowMagazine = (): Equipment => ({
  name: 'Double-Row Magazine',
  description: 'Instantly refills magazine on empty (15s cooldown).',
  applyStats: () => {},
  modifiers: { doubleRowMagazine: true },
});


type EnemyState = 'CHASING' | 'WINDING_UP' | 'SECOND_STRIKE';

interface EnemyInstance {
  mesh: AbstractMesh;
  physicsImpostor?: PhysicsImpostor;
  material: StandardMaterial;
  health: number;
  maxHealth: number;
  baseColor: Color3;
  flashTimeoutId?: number;
  lastAttackTime: number;
  healthBar?: {
    container: Rectangle;
    valueBar: Rectangle;
  };
  isKnockedBack: boolean;
  knockbackEndTime: number;
  isDying: boolean;
  baseLinearDamping: number;
  speedMultiplier: number;
  moveSpeed: number;
  state: EnemyState;
  windupEndTime: number;
  nextStrikeTime: number;
  pendingStrikes: number;
  warningLabel?: TextBlock;
}

const ENEMY_INITIAL_HEALTH = 3;
const ENEMY_MOVE_SPEED_UNITS_PER_SECOND = 12;
const ENEMY_ATTACK_RANGE = 1.6;
const ENEMY_ATTACK_COOLDOWN_MS = 1500;
const PROJECTILE_SPEED_UNITS_PER_SECOND = 18;
const PROJECTILE_LIFETIME_MS = 2000;
const RANGED_COOLDOWN_MS = 400;
const SUBMACHINE_GUN_FIRE_INTERVAL_MS = 100;
const DASH_SPEED_UNITS_PER_SECOND = 24;
const DASH_DURATION_SECONDS = 0.2;
const DASH_COOLDOWN_MS = 1000;
const DASH_DECAY_PER_SECOND = 6;
const RANGED_RECOIL_IMPULSE_STRENGTH = 1.2;
const RANGED_RECOIL_BASE_SPEED = 10;
const RANGED_RECOIL_DURATION_SECONDS = 0.18;
const RANGED_RECOIL_DECAY_PER_SECOND = 5;
const MAGAZINE_RELOAD_DELAY_SECONDS = 5;
const MAGAZINE_RELOAD_INTERVAL_SECONDS = 0.2;
const RELOAD_PROMPT_COOLDOWN_MS = 600;
const DEFAULT_PLAYER_MAGAZINE_CAPACITY = 10;
const GRENADE_THROW_INTERVAL_SECONDS = 5;
const GRENADE_HORIZONTAL_SPEED = 9;
const GRENADE_GRAVITY = 9.81;
const GRENADE_EXPLOSION_RADIUS = 3;
const GRENADE_DAMAGE = 3;
const GRENADE_START_HEIGHT = 1.2;
const GRENADE_MIN_FLIGHT_TIME = 0.8;
const GRENADE_EXPLOSION_DURATION_MS = 400;
const DOUBLE_ROW_MAGAZINE_COOLDOWN_SECONDS = 15;
const ENEMY_ATTACK_DAMAGE = 1;
const ENEMY_ATTACK_KNOCKBACK = 1.2;
const ENEMY_HEALTH_BAR_WIDTH = 64;
const ENEMY_HEALTH_BAR_HEIGHT = 8;
const ENEMY_HEALTH_BAR_SCREEN_OFFSET = -60;
const PLAYER_HEALTH_BAR_SCREEN_OFFSET = -60;
const PLAYER_MAGAZINE_BAR_SCREEN_OFFSET = PLAYER_HEALTH_BAR_SCREEN_OFFSET + 18;
const PLAYER_MAGAZINE_BAR_HEIGHT = 6;
const PLAYER_MAGAZINE_BAR_BACKGROUND = 'rgba(60, 60, 60, 0.85)';
const PLAYER_MAGAZINE_BAR_COLOR = '#C7CDD1';
const ENEMY_BATCH_INTERVAL_MS = 10000;
const ENEMY_MAX_SPAWN_DURATION_MS = 40000;
const ENEMY_MIN_BATCH_SIZE = 5;
const ENEMY_MAX_BATCHES = Math.max(1, Math.floor(ENEMY_MAX_SPAWN_DURATION_MS / ENEMY_BATCH_INTERVAL_MS));
const MAX_EQUIPMENT_SLOTS = 6;
const ENEMY_KNOCKBACK_DURATION_MS = 350;
const ENEMY_DEATH_DURATION_MS = 200;
const ENEMY_KNOCKBACK_IMPULSE_SCALE = 4;
const ENEMY_KNOCKBACK_VERTICAL_SCALE = 0.25;
const ENEMY_BASE_LINEAR_DAMPING = 0.2;
const ENEMY_KNOCKBACK_LINEAR_DAMPING = 0.85;
const ENEMY_KNOCKBACK_HORIZONTAL_DECAY = 0.88;
const ARENA_HALF_SIZE = 15;
const ARENA_WALL_HEIGHT = 4;
const ARENA_WALL_THICKNESS = 0.5;
const PLAYER_BOUNDARY_LIMIT = ARENA_HALF_SIZE - 0.5;

const setLinearDamping = (impostor: PhysicsImpostor | undefined, damping: number) => {
  const body = impostor?.physicsBody as CANNON.Body | undefined;
  if (body) {
    body.linearDamping = damping;
    body.wakeUp();
  }
};

const setAngularDamping = (impostor: PhysicsImpostor | undefined, damping: number) => {
  const body = impostor?.physicsBody as CANNON.Body | undefined;
  if (body) {
    body.angularDamping = damping;
    body.wakeUp();
  }
};

const setHorizontalVelocity = (
  impostor: PhysicsImpostor | undefined,
  direction: Vector3,
  speed: number,
) => {
  const body = impostor?.physicsBody as CANNON.Body | undefined;
  const planar = new Vector3(direction.x, 0, direction.z);
  if (body) {
    if (planar.lengthSquared() > 0 && speed > 0) {
      const normalized = Vector3.Normalize(planar);
      body.velocity.x = normalized.x * speed;
      body.velocity.z = normalized.z * speed;
    } else {
      body.velocity.x = 0;
      body.velocity.z = 0;
    }
    body.velocity.y = 0;
    body.wakeUp();
    return;
  }

  if (!impostor) {
    return;
  }
  if (planar.lengthSquared() <= 0 || speed <= 0) {
    impostor.setLinearVelocity(Vector3.Zero());
    return;
  }
  const fallbackDirection = Vector3.Normalize(planar);
  impostor.setLinearVelocity(fallbackDirection.scale(speed));
};

const getRandomEdgeSpawnPosition = (): Vector3 => {
  const edge = Math.floor(Math.random() * 4);
  const offsetRange = ARENA_HALF_SIZE - 1;
  const spawnHeight = 0.75;
  switch (edge) {
    case 0:
      return new Vector3(
        (Math.random() * 2 - 1) * offsetRange,
        spawnHeight,
        ARENA_HALF_SIZE - 0.5,
      );
    case 1:
      return new Vector3(
        (Math.random() * 2 - 1) * offsetRange,
        spawnHeight,
        -ARENA_HALF_SIZE + 0.5,
      );
    case 2:
      return new Vector3(
        ARENA_HALF_SIZE - 0.5,
        spawnHeight,
        (Math.random() * 2 - 1) * offsetRange,
      );
    default:
      return new Vector3(
        -ARENA_HALF_SIZE + 0.5,
        spawnHeight,
        (Math.random() * 2 - 1) * offsetRange,
      );
  }
};

type GameState = 'COMBAT' | 'REWARD';

class GameManager {
  currentWave = 0;
  currentState: GameState = 'COMBAT';
  private readonly showRewardUI: () => void;
  private readonly hideRewardUI: () => void;
  private readonly spawnWave: (waveNumber: number) => void;

  constructor(
    showRewardUI: () => void,
    hideRewardUI: () => void,
    spawnWave: (waveNumber: number) => void,
  ) {
    this.showRewardUI = showRewardUI;
    this.hideRewardUI = hideRewardUI;
    this.spawnWave = spawnWave;
  }

  startGame() {
    this.startNextCombat();
  }

  startNextCombat() {
    this.currentState = 'COMBAT';
    this.hideRewardUI();
    this.currentWave += 1;
    this.spawnWave(this.currentWave);
  }

  onCombatCleared() {
    if (this.currentState !== 'COMBAT') {
      return;
    }
    this.currentState = 'REWARD';
    this.showRewardUI();
  }
}

const spawnEnemy = (
  scene: Scene,
  position: Vector3,
  attributes: { moveSpeed: number; maxHealth: number },
): EnemyInstance => {
  const { moveSpeed, maxHealth } = attributes;
  const speedMultiplier = Math.max(
    0.1,
    moveSpeed / Math.max(0.1, ENEMY_MOVE_SPEED_UNITS_PER_SECOND),
  );
  const mesh = MeshBuilder.CreateBox('enemy', { size: 1.5 }, scene);
  mesh.position = position.clone();
  mesh.rotationQuaternion = Quaternion.Identity();
  const material = new StandardMaterial('enemyMaterial', scene);
  const baseColor = new Color3(0.8, 0.1, 0.1);
  material.diffuseColor = baseColor.clone();
  mesh.material = material;
  const physicsImpostor = new PhysicsImpostor(
    mesh,
    PhysicsImpostor.BoxImpostor,
    { mass: 2, restitution: 0.05, friction: 0.8 },
    scene,
  );
  physicsImpostor.setLinearVelocity(Vector3.Zero());
  physicsImpostor.setAngularVelocity(Vector3.Zero());
  setLinearDamping(physicsImpostor, ENEMY_BASE_LINEAR_DAMPING);
  setAngularDamping(physicsImpostor, 1);

  const physicsBody = physicsImpostor.physicsBody as CANNON.Body | undefined;
  if (physicsBody) {
    physicsBody.angularVelocity.set(0, 0, 0);
    physicsBody.angularFactor.set(0, 0, 0);
    physicsBody.fixedRotation = true;
    physicsBody.updateMassProperties();
  }

  return {
    mesh,
    physicsImpostor,
    material,
    health: maxHealth,
    maxHealth,
    baseColor,
    lastAttackTime: 0,
    isKnockedBack: false,
    knockbackEndTime: 0,
    isDying: false,
    baseLinearDamping: ENEMY_BASE_LINEAR_DAMPING,
    speedMultiplier,
    moveSpeed,
    state: 'CHASING',
    windupEndTime: 0,
    nextStrikeTime: 0,
    pendingStrikes: 0,
  };
};

const flashEnemy = (enemy: EnemyInstance) => {
  if (enemy.flashTimeoutId !== undefined) {
    window.clearTimeout(enemy.flashTimeoutId);
  }
  enemy.material.diffuseColor = new Color3(1, 1, 1);
  enemy.flashTimeoutId = window.setTimeout(() => {
    enemy.material.diffuseColor = enemy.baseColor.clone();
    enemy.flashTimeoutId = undefined;
  }, ENEMY_FLASH_MS);
};

const disposeEnemy = (enemy: EnemyInstance) => {
  if (enemy.flashTimeoutId !== undefined) {
    window.clearTimeout(enemy.flashTimeoutId);
    enemy.flashTimeoutId = undefined;
  }
  if (enemy.healthBar) {
    enemy.healthBar.container.dispose();
    enemy.healthBar.valueBar.dispose();
    enemy.healthBar = undefined;
  }
  if (enemy.warningLabel) {
    enemy.warningLabel.dispose();
    enemy.warningLabel = undefined;
  }
  if (enemy.physicsImpostor) {
    enemy.physicsImpostor.dispose();
    enemy.physicsImpostor = undefined;
  }
  enemy.mesh.dispose();
  enemy.material.dispose();
};

type DebugOverlay = {
  log: (...values: unknown[]) => void;
  error: (...values: unknown[]) => void;
};

const createDebugOverlay = (root: HTMLElement): DebugOverlay => {
  const container = document.createElement('div');
  container.id = 'debugOverlay';
  container.style.position = 'absolute';
  container.style.right = '12px';
  container.style.bottom = '12px';
  container.style.maxHeight = '40%';
  container.style.width = '420px';
  container.style.padding = '8px 10px';
  container.style.backgroundColor = 'rgba(0, 0, 0, 0.75)';
  container.style.color = '#fff';
  container.style.fontFamily = 'Consolas, Menlo, Monaco, Courier, monospace';
  container.style.fontSize = '12px';
  container.style.overflowY = 'auto';
  container.style.borderRadius = '6px';
  container.style.pointerEvents = 'none';
  container.style.whiteSpace = 'pre-wrap';
  container.style.boxShadow = '0 0 12px rgba(0, 0, 0, 0.4)';

  const title = document.createElement('div');
  title.textContent = 'Debug Overlay';
  title.style.fontWeight = 'bold';
  title.style.marginBottom = '4px';
  container.appendChild(title);

  const messageList = document.createElement('div');
  container.appendChild(messageList);

  const messages: string[] = [];
  const MAX_MESSAGES = 60;

  const stringify = (value: unknown): string => {
    if (typeof value === 'string') {
      return value;
    }
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return String(value);
    }
  };

  const appendMessage = (type: 'LOG' | 'ERROR', values: unknown[]) => {
    const timestamp = new Date().toLocaleTimeString();
    const text = values.map(stringify).join(' ');
    messages.push(`[${timestamp}] ${type}: ${text}`);
    if (messages.length > MAX_MESSAGES) {
      messages.splice(0, messages.length - MAX_MESSAGES);
    }
    messageList.textContent = messages.join('\n');
    container.scrollTop = container.scrollHeight;
  };

  root.appendChild(container);

  return {
    log: (...values: unknown[]) => appendMessage('LOG', values),
    error: (...values: unknown[]) => appendMessage('ERROR', values),
  };
};

const bootstrapScene = () => {
  const appRoot = document.querySelector<HTMLDivElement>('#app');
  if (!appRoot) {
    throw new Error('Unable to find root app container.');
  }

  const canvas = document.createElement('canvas');
  canvas.id = 'renderCanvas';
  appRoot.appendChild(canvas);

  appRoot.style.position = 'relative';

  const uiLayer = document.createElement('div');
  uiLayer.style.position = 'absolute';
  uiLayer.style.top = '0';
  uiLayer.style.left = '0';
  uiLayer.style.width = '100%';
  uiLayer.style.height = '100%';
  uiLayer.style.display = 'none';
  uiLayer.style.alignItems = 'center';
  uiLayer.style.justifyContent = 'center';
  uiLayer.style.flexDirection = 'column';
  uiLayer.style.gap = '1rem';
  uiLayer.style.backgroundColor = 'rgba(0, 0, 0, 0.4)';

  const rewardTitle = document.createElement('div');
  rewardTitle.textContent = 'Victory! Choose an equipment upgrade:';
  rewardTitle.style.fontSize = '1.4rem';
  rewardTitle.style.color = '#fff';
  rewardTitle.style.textAlign = 'center';
  rewardTitle.style.pointerEvents = 'auto';

  const rewardButtonsContainer = document.createElement('div');
  rewardButtonsContainer.style.display = 'flex';
  rewardButtonsContainer.style.flexDirection = 'column';
  rewardButtonsContainer.style.gap = '0.75rem';
  rewardButtonsContainer.style.pointerEvents = 'auto';
  rewardButtonsContainer.style.alignItems = 'stretch';
  rewardButtonsContainer.style.width = '420px';

  uiLayer.appendChild(rewardTitle);
  uiLayer.appendChild(rewardButtonsContainer);
  appRoot.appendChild(uiLayer);

  const debugOverlay = createDebugOverlay(appRoot);
  const originalConsoleLog = console.log.bind(console);
  console.log = (...values: unknown[]) => {
    debugOverlay.log(...values);
    originalConsoleLog(...values);
  };
  const originalConsoleError = console.error.bind(console);
  console.error = (...values: unknown[]) => {
    debugOverlay.error(...values);
    originalConsoleError(...values);
  };

  window.addEventListener('error', (event) => {
    debugOverlay.error(event.message ?? 'Unknown error', event.error?.stack ?? '');
  });

  window.addEventListener('unhandledrejection', (event) => {
    debugOverlay.error('Unhandled rejection', event.reason ?? '');
  });

  const setRewardVisible = (visible: boolean) => {
    uiLayer.style.display = visible ? 'flex' : 'none';
    uiLayer.style.pointerEvents = visible ? 'auto' : 'none';
  };

  const engine = new Engine(canvas, true);
  const scene = new Scene(engine);
  scene.enablePhysics(new Vector3(0, -9.81, 0), new CannonJSPlugin(true, 10, CANNON));
  const particleManager = new ParticleManager(scene);
  const uiTexture = AdvancedDynamicTexture.CreateFullscreenUI('game-ui', true, scene);
  FloatingTextManager.initialize(scene, uiTexture);
  const floatingTextManager = FloatingTextManager.getInstance();

  const light = new HemisphericLight('hemisphericLight', new Vector3(0, 1, 0), scene);
  light.intensity = 0.9;

  const ground = MeshBuilder.CreateGround(
    'ground',
    { width: ARENA_HALF_SIZE * 2, height: ARENA_HALF_SIZE * 2 },
    scene,
  );
  const groundMaterial = new StandardMaterial('groundMaterial', scene);
  groundMaterial.diffuseColor = new Color3(0.4, 0.4, 0.4);
  ground.material = groundMaterial;
  ground.physicsImpostor = new PhysicsImpostor(
    ground,
    PhysicsImpostor.PlaneImpostor,
    { mass: 0, restitution: 0.1, friction: 1 },
    scene,
  );
  ground.receiveShadows = false;

  const createArenaBoundaries = () => {
    const wallLength = ARENA_HALF_SIZE * 2 + ARENA_WALL_THICKNESS * 2;
    const wallHeight = ARENA_WALL_HEIGHT;
    const wallThickness = ARENA_WALL_THICKNESS;

    const walls = [
      {
        name: 'arenaNorthWall',
        position: new Vector3(0, wallHeight / 2, ARENA_HALF_SIZE + wallThickness / 2),
        options: { width: wallLength, height: wallHeight, depth: wallThickness },
      },
      {
        name: 'arenaSouthWall',
        position: new Vector3(0, wallHeight / 2, -ARENA_HALF_SIZE - wallThickness / 2),
        options: { width: wallLength, height: wallHeight, depth: wallThickness },
      },
      {
        name: 'arenaEastWall',
        position: new Vector3(ARENA_HALF_SIZE + wallThickness / 2, wallHeight / 2, 0),
        options: { width: wallThickness, height: wallHeight, depth: wallLength },
      },
      {
        name: 'arenaWestWall',
        position: new Vector3(-ARENA_HALF_SIZE - wallThickness / 2, wallHeight / 2, 0),
        options: { width: wallThickness, height: wallHeight, depth: wallLength },
      },
    ];

    walls.forEach(({ name, position, options }) => {
      const wall = MeshBuilder.CreateBox(name, options, scene);
      wall.position = position;
      wall.visibility = 0;
      wall.isPickable = false;
      wall.physicsImpostor = new PhysicsImpostor(
        wall,
        PhysicsImpostor.BoxImpostor,
        { mass: 0, restitution: 0.1, friction: 1 },
        scene,
      );
    });
  };

  createArenaBoundaries();

  const player = MeshBuilder.CreateCapsule(
    'player',
    { height: 2, radius: 0.5, subdivisions: 6 },
    scene,
  );
  player.position = new Vector3(0, 1, 0);
  const playerMaterial = new StandardMaterial('playerMaterial', scene);
  playerMaterial.diffuseColor = new Color3(0.2, 0.8, 0.3);
  player.material = playerMaterial;
  player.physicsImpostor = new PhysicsImpostor(
    player,
    PhysicsImpostor.CylinderImpostor,
    { mass: 2, restitution: 0.05, friction: 1 },
    scene,
  );
  const playerPhysicsBody = player.physicsImpostor.physicsBody as CANNON.Body | undefined;
  if (playerPhysicsBody) {
    playerPhysicsBody.angularFactor.set(0, 0, 0);
    playerPhysicsBody.linearFactor.set(1, 0, 1);
    playerPhysicsBody.position.set(player.position.x, player.position.y, player.position.z);
    playerPhysicsBody.velocity.set(0, 0, 0);
  }

  const camera = new ArcRotateCamera('camera', 0, Math.PI / 3, 16, player.position, scene);
  camera.lowerAlphaLimit = camera.upperAlphaLimit = camera.alpha;
  camera.lowerBetaLimit = camera.upperBetaLimit = camera.beta;
  camera.lowerRadiusLimit = camera.upperRadiusLimit = camera.radius;
  camera.lockedTarget = player;
  camera.attachControl(canvas, false);
  camera.inputs.clear();
  const cameraShaker = new CameraShaker(camera);

  const inputManager = new InputManager();
  const playerStats = new PlayerStats();
  const activeHitboxes: ActiveHitbox[] = [];
  const activeProjectiles: ActiveProjectile[] = [];
  const comboManager = new ComboManager(COMBO_INPUT_TIMEOUT_SECONDS);
  let lastFacingDirection = new Vector3(0, 0, 1);
  let lastMeleeAttackTime = 0;
  let lastRangedAttackTime = 0;
  let lastDashTriggerTime = -Infinity;
  let dashVelocity = new Vector3(0, 0, 0);
  let dashTimeRemainingSeconds = 0;
  let timeSinceLastMagazineUseSeconds = 0;
  let magazineReloadAccumulatorSeconds = 0;
  let lastReloadPromptTime = 0;
  let rangedRecoilVelocity = new Vector3(0, 0, 0);
  let rangedRecoilTimeRemainingSeconds = 0;
  const enemies: EnemyInstance[] = [];
  const equippedItems: Equipment[] = [];
  const activeEquipmentModifiers: AggregatedEquipmentModifiers = {
    meleeHitboxScale: 1,
    enableSubmachineGun: false,
    dashDamageMultiplier: 0,
    dashKnockbackMultiplier: 0,
    hasExplosiveGrenade: false,
    hasWisdomCore: false,
    hasDoubleRowMagazine: false,
  };
  const equipmentFactories: Array<() => Equipment> = [
    createPowerGauntlet,
    createVelocityBoots,
    createReinforcedPlating,
    createPulseCartridge,
    createTacticianCore,
    createMeteorHammer,
    createSubmachineGun,
    createAdrenalineSyringe,
    createExplosiveGrenade,
    createWisdomCore,
    createDoubleRowMagazine,
  ];
  const activeGrenades: ActiveGrenade[] = [];
  let grenadeTimerSeconds = 0;
  let doubleRowCooldownRemainingSeconds = 0;
  let gameManager: GameManager;
  const scheduledEnemySpawns: ScheduledEnemySpawn[] = [];
  let totalEnemiesThisWave = 0;
  let enemiesSpawnedThisWave = 0;
  let enemiesEliminatedThisWave = 0;
  let waveSpawnStartTime = 0;

  const spawnEnemyBatch = (count: number, waveIndex: number) => {
    const waveOffset = Math.max(0, waveIndex - 1);
    const maxHealth = ENEMY_INITIAL_HEALTH + ENEMY_HEALTH_PER_WAVE * waveOffset;
    const moveSpeed = ENEMY_MOVE_SPEED_UNITS_PER_SECOND + ENEMY_SPEED_PER_WAVE * waveOffset;
    for (let index = 0; index < count; index += 1) {
      const enemy = spawnEnemy(scene, getRandomEdgeSpawnPosition(), {
        moveSpeed,
        maxHealth,
      });
      createEnemyHealthBar(enemy);
      updateEnemyHealthBar(enemy);
      enemies.push(enemy);
      enemiesSpawnedThisWave += 1;
    }
    updateWaveStatus();
  };

  const spawnEnemyWave = (waveNumber: number) => {
    totalEnemiesThisWave = Math.max(ENEMY_MIN_BATCH_SIZE, 5 + (waveNumber - 1) * 10);
    enemiesSpawnedThisWave = 0;
    enemiesEliminatedThisWave = 0;
    scheduledEnemySpawns.length = 0;
    waveSpawnStartTime = performance.now();

    const requiredBatches = Math.ceil(totalEnemiesThisWave / ENEMY_MIN_BATCH_SIZE);
    const batchCount = Math.min(ENEMY_MAX_BATCHES, Math.max(1, requiredBatches));
    let remaining = totalEnemiesThisWave;

    for (let batchIndex = 0; batchIndex < batchCount; batchIndex += 1) {
      const batchesLeft = batchCount - batchIndex - 1;
      const minReserve = ENEMY_MIN_BATCH_SIZE * batchesLeft;
      let batchSize: number;
      if (batchesLeft === 0) {
        batchSize = remaining;
      } else {
        batchSize = Math.max(ENEMY_MIN_BATCH_SIZE, remaining - minReserve);
      }
      const spawnTime = waveSpawnStartTime + batchIndex * ENEMY_BATCH_INTERVAL_MS;
      scheduledEnemySpawns.push({ spawnTime, count: batchSize });
      remaining -= batchSize;
    }

    updateWaveStatus();
  };

  const playerHudPanel = new StackPanel('playerHudPanel');
  playerHudPanel.isVertical = true;
  playerHudPanel.width = '240px';
  playerHudPanel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  playerHudPanel.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
  playerHudPanel.paddingLeft = 20;
  playerHudPanel.paddingBottom = 20;
  playerHudPanel.spacing = 4;
  playerHudPanel.background = 'rgba(0, 0, 0, 0.35)';
  playerHudPanel.color = 'white';

  const hudTitle = new TextBlock('playerHudTitle', 'Player Stats');
  hudTitle.height = '28px';
  hudTitle.color = '#FFFFFF';
  hudTitle.fontSize = 20;
  hudTitle.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  playerHudPanel.addControl(hudTitle);

  const playerHealthText = new TextBlock('playerHealthText');
  playerHealthText.color = '#FFFFFF';
  playerHealthText.fontSize = 18;
  playerHealthText.height = '24px';
  playerHealthText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  playerHudPanel.addControl(playerHealthText);
  const playerHeadBar = createPlayerHealthBar(player, uiTexture);
  const playerMagazineBar = createPlayerMagazineBar(player, uiTexture);
  let lastDisplayedPlayerHealth = Number.NaN;
  let lastDisplayedPlayerMaxHealth = Number.NaN;
  let lastDisplayedPlayerMagazine = Number.NaN;
  let lastDisplayedPlayerMaxMagazine = Number.NaN;
  const playerHealthBarLabel = new TextBlock('playerHealthBarLabel', '(Head bar reflects current HP)');
  playerHealthBarLabel.color = '#7CFC00';
  playerHealthBarLabel.fontSize = 14;
  playerHealthBarLabel.height = '20px';
  playerHealthBarLabel.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  playerHudPanel.addControl(playerHealthBarLabel);

  const playerStatDisplayOrder: Array<{ key: PlayerStatKey; label: string }> = [
    { key: 'moveSpeed', label: 'Move Speed' },
    { key: 'attackSpeed', label: 'Attack Speed' },
    { key: 'meleeDamage', label: 'Melee Damage' },
    { key: 'meleeRange', label: 'Melee Range' },
    { key: 'rangedDamage', label: 'Ranged Damage' },
    { key: 'meleeKnockbackForce', label: 'Melee Knockback' },
    { key: 'rangedKnockbackForce', label: 'Ranged Knockback' },
  ];

  const playerStatTextBlocks = new Map<PlayerStatKey, TextBlock>();

  playerStatDisplayOrder.forEach(({ key, label }) => {
    const textBlock = new TextBlock(`playerStat-${key}`);
    textBlock.color = '#FFFFFF';
    textBlock.fontSize = 16;
    textBlock.height = '22px';
    textBlock.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
    textBlock.text = `${label}: 0`;
    playerHudPanel.addControl(textBlock);
  playerStatTextBlocks.set(key, textBlock);
});

uiTexture.addControl(playerHudPanel);

  const playerActionPanel = new StackPanel('playerActionPanel');
  playerActionPanel.isVertical = true;
  playerActionPanel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
  playerActionPanel.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  playerActionPanel.paddingTop = '20px';
  playerActionPanel.spacing = 6;
  playerActionPanel.width = '320px';
  playerActionPanel.isPointerBlocker = false;
  uiTexture.addControl(playerActionPanel);

  const controlHint = new TextBlock('controlHint', 'J: Melee | K: Ranged | L: Dash');
  controlHint.color = '#FFFFFF';
  controlHint.fontSize = 24;
  controlHint.outlineColor = '#000000';
  controlHint.outlineWidth = 4;
  controlHint.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
  playerActionPanel.addControl(controlHint);

const waveStatusText = new TextBlock('waveStatusText');
waveStatusText.color = '#FFFFFF';
waveStatusText.fontSize = 22;
waveStatusText.height = '36px';
waveStatusText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
waveStatusText.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
waveStatusText.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
waveStatusText.top = '20px';
uiTexture.addControl(waveStatusText);

  const updatePlayerHud = () => {
    const currentHealth = Math.max(0, playerStats.currentHealth);
    const maxHealth = Math.max(0, playerStats.getEffectiveStat('maxHealth'));
    playerHealthText.text = `Health: ${Math.round(currentHealth)}/${Math.round(maxHealth)}`;

    const healthRatio = maxHealth > 0 ? Math.min(1, currentHealth / maxHealth) : 0;
    playerHeadBar.value.width = `${ENEMY_HEALTH_BAR_WIDTH * healthRatio}px`;
    lastDisplayedPlayerHealth = currentHealth;
    lastDisplayedPlayerMaxHealth = maxHealth;

    const currentMagazine = Math.max(0, playerStats.currentMagazine);
    const maxMagazine = Math.max(0, playerStats.maxMagazine);
    const magazineRatio = maxMagazine > 0 ? Math.min(1, currentMagazine / maxMagazine) : 0;
    playerMagazineBar.value.width = `${ENEMY_HEALTH_BAR_WIDTH * magazineRatio}px`;
    lastDisplayedPlayerMagazine = currentMagazine;
    lastDisplayedPlayerMaxMagazine = maxMagazine;

    playerStatDisplayOrder.forEach(({ key, label }) => {
      const textBlock = playerStatTextBlocks.get(key);
      if (!textBlock) {
        return;
      }
      const base = playerStats.getBaseStat(key);
      const bonus = playerStats.getBonusStat(key);
      const bonusDisplay = bonus !== 0 ? ` (+${bonus.toFixed(2)})` : '';
      textBlock.text = `${label}: ${base.toFixed(2)}${bonusDisplay}`;
    });
  };

updatePlayerHud();

const updateWaveStatus = () => {
  if (!gameManager) {
    waveStatusText.text = '';
    return;
  }
  const queued = Math.max(0, totalEnemiesThisWave - enemiesSpawnedThisWave);
  const alive = Math.max(0, enemiesSpawnedThisWave - enemiesEliminatedThisWave);
  const remaining = Math.max(0, totalEnemiesThisWave - enemiesEliminatedThisWave);
  waveStatusText.text = `Wave ${gameManager.currentWave}: Remaining ${remaining} (Alive ${alive} / Queued ${queued})`;
};

const equipmentPanel = new StackPanel('equipmentPanel');
  equipmentPanel.isVertical = true;
  equipmentPanel.width = '200px';
  equipmentPanel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  equipmentPanel.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
  equipmentPanel.paddingRight = 20;
  equipmentPanel.paddingBottom = 20;
  equipmentPanel.spacing = 6;

  const equipmentTitle = new TextBlock('equipmentTitle', 'Equipment');
  equipmentTitle.color = '#FFFFFF';
  equipmentTitle.fontSize = 20;
  equipmentTitle.height = '28px';
  equipmentTitle.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  equipmentPanel.addControl(equipmentTitle);

  const equipmentSlotLabels: TextBlock[] = [];

  for (let slotIndex = 0; slotIndex < 6; slotIndex += 1) {
    const slotContainer = new Rectangle(`equipmentSlot-${slotIndex}`);
    slotContainer.width = '180px';
    slotContainer.height = '28px';
    slotContainer.thickness = 1;
    slotContainer.color = '#FFFFFF';
    slotContainer.background = 'rgba(0, 0, 0, 0.35)';
    slotContainer.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;

    const slotLabel = new TextBlock(`equipmentSlotLabel-${slotIndex}`, 'Empty');
    slotLabel.color = '#FFFFFF';
    slotLabel.fontSize = 16;
    slotLabel.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    slotContainer.addControl(slotLabel);
    equipmentPanel.addControl(slotContainer);
    equipmentSlotLabels.push(slotLabel);
  }

  uiTexture.addControl(equipmentPanel);

  const setEquipmentSlotText = (slotIndex: number, text: string) => {
    const slotLabel = equipmentSlotLabels[slotIndex];
    if (slotLabel) {
      slotLabel.text = text;
    }
  };

  const refreshEquipmentSlots = () => {
    for (let slotIndex = 0; slotIndex < MAX_EQUIPMENT_SLOTS; slotIndex += 1) {
      const item = equippedItems[slotIndex];
      setEquipmentSlotText(slotIndex, item ? item.name : 'Empty');
    }
  };

  const recalculatePlayerBonuses = () => {
    playerStats.resetBonuses();
    activeEquipmentModifiers.meleeHitboxScale = 1;
    activeEquipmentModifiers.enableSubmachineGun = false;
    activeEquipmentModifiers.dashDamageMultiplier = 0;
    activeEquipmentModifiers.dashKnockbackMultiplier = 0;
    activeEquipmentModifiers.hasExplosiveGrenade = false;
    activeEquipmentModifiers.hasWisdomCore = false;
    activeEquipmentModifiers.hasDoubleRowMagazine = false;
    playerStats.maxMagazine = DEFAULT_PLAYER_MAGAZINE_CAPACITY;

    equippedItems.forEach((equipment) => {
      equipment.applyStats(playerStats);
      const modifiers = equipment.modifiers;
      if (modifiers?.meleeHitboxScale) {
        activeEquipmentModifiers.meleeHitboxScale = Math.max(
          activeEquipmentModifiers.meleeHitboxScale,
          modifiers.meleeHitboxScale,
        );
      }
      if (modifiers?.enableSubmachineGun) {
        activeEquipmentModifiers.enableSubmachineGun = true;
      }
      if (modifiers?.dashDamageMultiplier) {
        activeEquipmentModifiers.dashDamageMultiplier = Math.max(
          activeEquipmentModifiers.dashDamageMultiplier,
          modifiers.dashDamageMultiplier,
        );
      }
      if (modifiers?.dashKnockbackMultiplier) {
        activeEquipmentModifiers.dashKnockbackMultiplier = Math.max(
          activeEquipmentModifiers.dashKnockbackMultiplier,
          modifiers.dashKnockbackMultiplier,
        );
      }
      if (modifiers?.explosiveGrenade) {
        activeEquipmentModifiers.hasExplosiveGrenade = true;
      }
      if (modifiers?.wisdomCore) {
        activeEquipmentModifiers.hasWisdomCore = true;
      }
      if (modifiers?.doubleRowMagazine) {
        activeEquipmentModifiers.hasDoubleRowMagazine = true;
      }
    });

    playerStats.currentHealth = Math.min(
      playerStats.currentHealth,
      playerStats.getEffectiveStat('maxHealth'),
    );
    playerStats.maxMagazine = Math.max(0, Math.floor(playerStats.maxMagazine));
    if (playerStats.maxMagazine <= 0) {
      playerStats.currentMagazine = 0;
    } else {
      playerStats.currentMagazine = Math.min(
        Math.max(0, Math.floor(playerStats.currentMagazine)),
        playerStats.maxMagazine,
      );
    }
    updatePlayerHud();
  };

  const clearRewardOptions = () => {
    rewardButtonsContainer.innerHTML = '';
  };

  const createEquipmentCard = (
    equipment: Equipment,
    buttonLabel?: string,
    onSelect?: () => void,
  ) => {
    const card = document.createElement('div');
    card.style.display = 'flex';
    card.style.flexDirection = 'column';
    card.style.gap = '0.5rem';
    card.style.padding = '1rem';
    card.style.background = 'rgba(15, 15, 20, 0.9)';
    card.style.border = '1px solid rgba(255, 255, 255, 0.3)';
    card.style.borderRadius = '8px';
    card.style.color = '#ffffff';

    const nameElement = document.createElement('div');
    nameElement.textContent = equipment.name;
    nameElement.style.fontSize = '1.1rem';
    nameElement.style.fontWeight = 'bold';

    const descriptionElement = document.createElement('div');
    descriptionElement.textContent = equipment.description;
    descriptionElement.style.fontSize = '0.95rem';
    descriptionElement.style.opacity = '0.85';

    card.appendChild(nameElement);
    card.appendChild(descriptionElement);

    if (buttonLabel && onSelect) {
      const actionButton = document.createElement('button');
      actionButton.textContent = buttonLabel;
      actionButton.style.alignSelf = 'flex-end';
      actionButton.style.padding = '0.5rem 1rem';
      actionButton.style.cursor = 'pointer';
      actionButton.addEventListener('click', () => onSelect());
      card.appendChild(actionButton);
    }

    return card;
  };

  const equipItem = (equipment: Equipment, slotIndex?: number) => {
    if (slotIndex !== undefined) {
      equippedItems[slotIndex] = equipment;
    } else if (equippedItems.length < MAX_EQUIPMENT_SLOTS) {
      equippedItems.push(equipment);
    }
    refreshEquipmentSlots();
    recalculatePlayerBonuses();
  };

  const pickEquipmentOptions = (count: number): Equipment[] => {
    const factories = [...equipmentFactories];
    for (let i = factories.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [factories[i], factories[j]] = [factories[j], factories[i]];
    }
    return factories.slice(0, Math.min(count, factories.length)).map((factory) => factory());
  };

  const renderReplacementPrompt = (incoming: Equipment) => {
    rewardTitle.textContent = `Inventory full. Replace an item to equip ${incoming.name}.`;
    clearRewardOptions();

    const incomingCard = createEquipmentCard(incoming);
    rewardButtonsContainer.appendChild(incomingCard);

    const instruction = document.createElement('div');
    instruction.textContent = 'Select an equipped item below to replace:';
    instruction.style.color = '#ffffff';
    instruction.style.textAlign = 'center';
    instruction.style.padding = '0.5rem 0';
    rewardButtonsContainer.appendChild(instruction);

    equippedItems.forEach((item, index) => {
      const card = createEquipmentCard(
        item,
        `Replace Slot ${index + 1}`,
        () => {
          equipItem(incoming, index);
          completeRewardSelection();
        },
      );
      rewardButtonsContainer.appendChild(card);
    });
  };

  const renderEquipmentChoices = (options: Equipment[]) => {
    rewardTitle.textContent = 'Victory! Choose an equipment upgrade:';
    clearRewardOptions();
    options.forEach((option) => {
      const card = createEquipmentCard(option, 'Equip', () => handleEquipmentSelection(option));
      rewardButtonsContainer.appendChild(card);
    });
  };

  const handleEquipmentSelection = (equipment: Equipment) => {
    if (equippedItems.length < MAX_EQUIPMENT_SLOTS) {
      equipItem(equipment);
      completeRewardSelection();
    } else {
      renderReplacementPrompt(equipment);
    }
  };

  const presentEquipmentChoices = () => {
    const options = pickEquipmentOptions(3);
    renderEquipmentChoices(options);
  };

  const showRewardOverlay = () => {
    setRewardVisible(true);
    presentEquipmentChoices();
  };

  const hideRewardOverlay = () => {
    setRewardVisible(false);
    clearRewardOptions();
    rewardTitle.textContent = 'Victory! Choose an equipment upgrade:';
  };

  const completeRewardSelection = () => {
    hideRewardOverlay();
    if (gameManager) {
      gameManager.startNextCombat();
    }
  };

  refreshEquipmentSlots();
  recalculatePlayerBonuses();
  gameManager = new GameManager(showRewardOverlay, hideRewardOverlay, spawnEnemyWave);
  gameManager.startGame();

  const createMeleeHitbox = () => {
    const facing =
      lastFacingDirection.lengthSquared() > 0
        ? lastFacingDirection.normalizeToNew()
        : new Vector3(0, 0, 1);
    const meleeScale = activeEquipmentModifiers.meleeHitboxScale;
    const meleeRangeBonus = Math.max(0, playerStats.getEffectiveStat('meleeRange'));
    const offsetDistance = HITBOX_OFFSET + (meleeScale - 1) * 0.5 + meleeRangeBonus * 0.5;

    const spawnPosition = player.position.clone();
    spawnPosition.addInPlace(facing.scale(offsetDistance));
    spawnPosition.y = 1;

    const hitbox = MeshBuilder.CreateBox(
      'playerMeleeHitbox',
      {
        width: HITBOX_SIZE.width * meleeScale + meleeRangeBonus,
        height: HITBOX_SIZE.height,
        depth: HITBOX_SIZE.depth * meleeScale + meleeRangeBonus,
      },
      scene,
    );
    hitbox.position = spawnPosition;
    hitbox.isPickable = false;

    const hitboxMaterial = new StandardMaterial('playerHitboxMaterial', scene);
    hitboxMaterial.diffuseColor = new Color3(1, 1, 0);
    hitboxMaterial.emissiveColor = new Color3(1, 1, 0);
    hitboxMaterial.alpha = 0.35;
    hitboxMaterial.wireframe = true;
    hitbox.material = hitboxMaterial;

    const damage = playerStats.getEffectiveStat('meleeDamage');
    const knockback = playerStats.getEffectiveStat('meleeKnockbackForce');

    activeHitboxes.push({
      mesh: hitbox,
      hasHit: false,
      owner: 'player',
      damage,
      knockback,
      direction: facing.clone(),
    });

    window.setTimeout(() => {
      hitbox.dispose();
    }, HITBOX_LIFETIME_MS);
  };

  const createEnemyAttackHitbox = (enemy: EnemyInstance, direction: Vector3) => {
    const spawnPosition = enemy.mesh.position.clone();
    spawnPosition.addInPlace(direction.scale(HITBOX_OFFSET));
    spawnPosition.y = enemy.mesh.position.y;

    const hitbox = MeshBuilder.CreateBox('enemyAttackHitbox', HITBOX_SIZE, scene);
    hitbox.position = spawnPosition;
    hitbox.isPickable = false;

    const hitboxMaterial = new StandardMaterial('enemyHitboxMaterial', scene);
    hitboxMaterial.diffuseColor = new Color3(1, 1, 0);
    hitboxMaterial.emissiveColor = new Color3(1, 1, 0);
    hitboxMaterial.alpha = 0.35;
    hitboxMaterial.wireframe = true;
    hitbox.material = hitboxMaterial;

    activeHitboxes.push({
      mesh: hitbox,
      hasHit: false,
      owner: 'enemy',
      damage: ENEMY_ATTACK_DAMAGE,
      knockback: ENEMY_ATTACK_KNOCKBACK,
      direction: direction.clone(),
    });

    window.setTimeout(() => {
      hitbox.dispose();
    }, HITBOX_LIFETIME_MS);
  };

  const applyRangedRecoil = (forwardDirection: Vector3) => {
    const normalizedForward =
      forwardDirection.lengthSquared() > 0
        ? forwardDirection.normalizeToNew()
        : new Vector3(0, 0, 1);
    const recoilDirection = normalizedForward.scale(-1);
    const impulse = recoilDirection.scale(RANGED_RECOIL_IMPULSE_STRENGTH);
    if (player.physicsImpostor) {
      player.physicsImpostor.applyImpulse(impulse, player.getAbsolutePosition());
    }
    const recoilVelocity = recoilDirection.normalizeToNew().scale(RANGED_RECOIL_BASE_SPEED);
    recoilVelocity.y = 0;
    rangedRecoilVelocity.copyFrom(recoilVelocity);
    rangedRecoilTimeRemainingSeconds = RANGED_RECOIL_DURATION_SECONDS;
  };

  const spawnPlayerProjectile = (direction: Vector3) => {
    const normalizedDirection =
      direction.lengthSquared() > 0 ? direction.normalizeToNew() : new Vector3(0, 0, 1);

    const spawnPosition = player.position.clone();
    spawnPosition.addInPlace(normalizedDirection.scale(1.2));
    spawnPosition.y = 1;

    const projectile = MeshBuilder.CreateBox('playerProjectile', { size: 0.35 }, scene);
    projectile.position = spawnPosition;
    projectile.isPickable = false;

    const projectileMaterial = new StandardMaterial('playerProjectileMaterial', scene);
    projectileMaterial.diffuseColor = new Color3(1, 1, 1);
    projectileMaterial.emissiveColor = new Color3(0.8, 0.8, 0.8);
    projectile.material = projectileMaterial;

    const damage = playerStats.getEffectiveStat('rangedDamage');
    const knockback = playerStats.getEffectiveStat('rangedKnockbackForce');

    activeProjectiles.push({
      mesh: projectile,
      velocity: normalizedDirection.scale(PROJECTILE_SPEED_UNITS_PER_SECOND),
      spawnTime: performance.now(),
      direction: normalizedDirection.clone(),
      damage,
      knockback,
    });

    return normalizedDirection;
  };

  const showReloadPrompt = (timestamp: number) => {
    if (timestamp - lastReloadPromptTime < RELOAD_PROMPT_COOLDOWN_MS) {
      return;
    }
    lastReloadPromptTime = timestamp;
    const textPosition = player.position.clone();
    textPosition.y += 2.4;
    floatingTextManager.showText(
      'Reloading',
      textPosition,
      { color: new Color3(0.85, 0.85, 0.85), duration: 1, upwardSpeed: 1.1, size: 1.3 },
    );
  };

  const tryTriggerDoubleRowMagazine = (): boolean => {
    if (!activeEquipmentModifiers.hasDoubleRowMagazine) {
      return false;
    }
    if (playerStats.maxMagazine <= 0 || playerStats.currentMagazine > 0) {
      return false;
    }
    if (doubleRowCooldownRemainingSeconds > 0) {
      return false;
    }
    playerStats.currentMagazine = playerStats.maxMagazine;
    timeSinceLastMagazineUseSeconds = 0;
    magazineReloadAccumulatorSeconds = 0;
    doubleRowCooldownRemainingSeconds = DOUBLE_ROW_MAGAZINE_COOLDOWN_SECONDS;
    const textPosition = player.position.clone();
    textPosition.y += 2.6;
    floatingTextManager.showText(
      'Quick Reload!',
      textPosition,
      { color: new Color3(0.9, 0.95, 1), duration: 1.2, upwardSpeed: 1.3, size: 1.5 },
    );
    updatePlayerHud();
    return true;
  };

  const consumeMagazineCharge = () => {
    if (playerStats.maxMagazine <= 0) {
      return;
    }
    playerStats.currentMagazine = Math.max(0, playerStats.currentMagazine - 1);
    timeSinceLastMagazineUseSeconds = 0;
    magazineReloadAccumulatorSeconds = 0;
    if (playerStats.currentMagazine === 0) {
      const triggered = tryTriggerDoubleRowMagazine();
      if (!triggered) {
        updatePlayerHud();
      }
    } else {
      updatePlayerHud();
    }
  };

  const findNearestEnemyDirection = (): Vector3 | undefined => {
    let closestDirection: Vector3 | undefined;
    let closestDistanceSq = Number.POSITIVE_INFINITY;
    for (const enemyInstance of enemies) {
      if (enemyInstance.mesh.isDisposed() || enemyInstance.isDying) {
        continue;
      }
      const offset = enemyInstance.mesh.position.subtract(player.position);
      offset.y = 0;
      const distanceSq = offset.lengthSquared();
      if (distanceSq < 0.0001 || distanceSq >= closestDistanceSq) {
        continue;
      }
      closestDistanceSq = distanceSq;
      closestDirection = offset.normalizeToNew();
    }
    return closestDirection;
  };

  const spawnExplosiveGrenade = () => {
    const startPosition = player.position.clone();
    startPosition.y += GRENADE_START_HEIGHT;

    const targetPosition = new Vector3(
      (Math.random() * 2 - 1) * PLAYER_BOUNDARY_LIMIT,
      1,
      (Math.random() * 2 - 1) * PLAYER_BOUNDARY_LIMIT,
    );

    const horizontalOffset = new Vector3(
      targetPosition.x - startPosition.x,
      0,
      targetPosition.z - startPosition.z,
    );
    const horizontalDistance = horizontalOffset.length();
    const horizontalDirection =
      horizontalDistance > 0.0001 ? horizontalOffset.normalizeToNew() : new Vector3(0, 0, 1);

    let totalFlightTime = horizontalDistance / GRENADE_HORIZONTAL_SPEED;
    if (!Number.isFinite(totalFlightTime) || totalFlightTime < GRENADE_MIN_FLIGHT_TIME) {
      totalFlightTime = GRENADE_MIN_FLIGHT_TIME;
    }

    const initialVelocity = horizontalDirection.scale(GRENADE_HORIZONTAL_SPEED);
    initialVelocity.y =
      (targetPosition.y - startPosition.y + 0.5 * GRENADE_GRAVITY * totalFlightTime * totalFlightTime) /
      totalFlightTime;

    const grenadeMesh = MeshBuilder.CreateSphere('explosiveGrenade', { diameter: 0.6 }, scene);
    grenadeMesh.position.copyFrom(startPosition);
    grenadeMesh.isPickable = false;

    const grenadeMaterial = new StandardMaterial('explosiveGrenadeMaterial', scene);
    grenadeMaterial.diffuseColor = new Color3(1, 0.7, 0.2);
    grenadeMaterial.emissiveColor = new Color3(1, 0.4, 0);
    grenadeMesh.material = grenadeMaterial;

    activeGrenades.push({
      mesh: grenadeMesh,
      material: grenadeMaterial,
      velocity: initialVelocity,
      elapsed: 0,
      totalTime: totalFlightTime,
      targetPosition,
    });
  };

  const detonateGrenade = (grenade: ActiveGrenade) => {
    const explosionMesh = MeshBuilder.CreateSphere(
      'grenadeExplosion',
      { diameter: GRENADE_EXPLOSION_RADIUS * 2 },
      scene,
    );
    explosionMesh.position.copyFrom(grenade.targetPosition);
    explosionMesh.isPickable = false;

    const explosionMaterial = new StandardMaterial('grenadeExplosionMaterial', scene);
    explosionMaterial.diffuseColor = new Color3(1, 0.65, 0.2);
    explosionMaterial.alpha = 0.25;
    explosionMaterial.wireframe = true;
    explosionMesh.material = explosionMaterial;

    let hitSomething = false;
    for (const enemyInstance of enemies) {
      if (enemyInstance.mesh.isDisposed() || enemyInstance.isDying) {
        continue;
      }
      if (!explosionMesh.intersectsMesh(enemyInstance.mesh, false)) {
        continue;
      }
      hitSomething = true;
      flashEnemy(enemyInstance);
      enemyInstance.health -= GRENADE_DAMAGE;
      updateEnemyHealthBar(enemyInstance);

      const damagePosition = enemyInstance.mesh.position.clone();
      damagePosition.y += 1.6;
      particleManager.play('bloodSplatter', damagePosition);
      floatingTextManager.showText(
        `${GRENADE_DAMAGE}`,
        damagePosition,
        { color: new Color3(1, 0.85, 0.4), duration: 0.9, upwardSpeed: 1.1, size: 1.3 },
      );

      const knockbackDirection = enemyInstance.mesh.position.subtract(grenade.targetPosition);
      knockbackDirection.y = 0;
      if (knockbackDirection.lengthSquared() === 0) {
        knockbackDirection.copyFromFloats(0, 0, 1);
      }
      applyKnockbackToEnemy(enemyInstance, knockbackDirection, GRENADE_DAMAGE);

      if (enemyInstance.health <= 0) {
        scheduleEnemyDeath(enemyInstance);
      }
    }

    if (hitSomething) {
      const textPosition = grenade.targetPosition.clone();
      textPosition.y += 1.5;
      floatingTextManager.showText(
        'Explosion!',
        textPosition,
        { color: new Color3(1, 0.8, 0.3), duration: 1, upwardSpeed: 1.2, size: 1.6 },
      );
    }

    window.setTimeout(() => {
      explosionMesh.dispose();
      explosionMaterial.dispose();
    }, GRENADE_EXPLOSION_DURATION_MS);
  };

  const fireStandardRangedAttack = () => {
    let facing =
      lastFacingDirection.lengthSquared() > 0
        ? lastFacingDirection.normalizeToNew()
        : new Vector3(0, 0, 1);

    if (activeEquipmentModifiers.hasWisdomCore) {
      const autoAimDirection = findNearestEnemyDirection();
      if (autoAimDirection) {
        facing = autoAimDirection;
      }
    }

    lastFacingDirection.copyFrom(facing);

    spawnPlayerProjectile(facing);
    cameraShaker.trigger(0.006, 0.08);
    applyRangedRecoil(facing);
  };

  const createDashHitbox = (direction: Vector3) => {
    const dashDamageMultiplier = activeEquipmentModifiers.dashDamageMultiplier;
    if (dashDamageMultiplier <= 0) {
      return;
    }

    const normalizedDirection =
      direction.lengthSquared() > 0 ? direction.normalizeToNew() : new Vector3(0, 0, 1);

    const spawnPosition = player.position.clone();
    spawnPosition.addInPlace(normalizedDirection.scale(HITBOX_OFFSET));
    spawnPosition.y = 1;

    const hitbox = MeshBuilder.CreateBox(
      'playerDashHitbox',
      { width: HITBOX_SIZE.width, height: HITBOX_SIZE.height, depth: HITBOX_SIZE.depth },
      scene,
    );
    hitbox.position = spawnPosition;
    hitbox.isPickable = false;

    const hitboxMaterial = new StandardMaterial('playerDashHitboxMaterial', scene);
    hitboxMaterial.diffuseColor = new Color3(1, 0.6, 0);
    hitboxMaterial.emissiveColor = new Color3(1, 0.6, 0);
    hitboxMaterial.alpha = 0.35;
    hitboxMaterial.wireframe = true;
    hitbox.material = hitboxMaterial;

    const damage =
      playerStats.getEffectiveStat('meleeDamage') * dashDamageMultiplier;
    const knockback =
      playerStats.getEffectiveStat('meleeKnockbackForce') *
      (activeEquipmentModifiers.dashKnockbackMultiplier > 0
        ? activeEquipmentModifiers.dashKnockbackMultiplier
        : 1);

    activeHitboxes.push({
      mesh: hitbox,
      hasHit: false,
      owner: 'player',
      damage,
      knockback,
      direction: normalizedDirection,
    });

    window.setTimeout(() => {
      hitbox.dispose();
    }, HITBOX_LIFETIME_MS);
  };

  const performDash = () => {
    const facing =
      lastFacingDirection.lengthSquared() > 0
        ? lastFacingDirection.normalizeToNew()
        : new Vector3(0, 0, 1);

    dashVelocity = facing.scale(DASH_SPEED_UNITS_PER_SECOND);
    dashTimeRemainingSeconds = DASH_DURATION_SECONDS;
    createDashHitbox(facing);
  };

  function createPlayerHealthBar(
    mesh: AbstractMesh,
    ui: AdvancedDynamicTexture,
  ): { container: Rectangle; value: Rectangle } {
    const container = new Rectangle('playerHealthBar');
    container.width = `${ENEMY_HEALTH_BAR_WIDTH}px`;
    container.height = `${ENEMY_HEALTH_BAR_HEIGHT}px`;
    container.thickness = 0;
    container.background = 'rgba(0, 0, 0, 0.6)';
    container.alpha = 0.95;
    container.isPointerBlocker = false;
    container.adaptWidthToChildren = false;
    container.adaptHeightToChildren = false;
    container.linkWithMesh(mesh);
    container.linkOffsetY = PLAYER_HEALTH_BAR_SCREEN_OFFSET;
    container.zIndex = 20;

    const valueBar = new Rectangle('playerHealthBarValue');
    valueBar.height = '100%';
    valueBar.width = `${ENEMY_HEALTH_BAR_WIDTH}px`;
    valueBar.thickness = 0;
    valueBar.background = '#4CAF50';
    valueBar.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
    valueBar.isPointerBlocker = false;

    container.addControl(valueBar);
    ui.addControl(container);

    return { container, value: valueBar };
  }

  function createPlayerMagazineBar(
    mesh: AbstractMesh,
    ui: AdvancedDynamicTexture,
  ): { container: Rectangle; value: Rectangle } {
    const container = new Rectangle('playerMagazineBar');
    container.width = `${ENEMY_HEALTH_BAR_WIDTH}px`;
    container.height = `${PLAYER_MAGAZINE_BAR_HEIGHT}px`;
    container.thickness = 0;
    container.background = PLAYER_MAGAZINE_BAR_BACKGROUND;
    container.alpha = 0.85;
    container.isPointerBlocker = false;
    container.adaptWidthToChildren = false;
    container.adaptHeightToChildren = false;
    container.linkWithMesh(mesh);
    container.linkOffsetY = PLAYER_MAGAZINE_BAR_SCREEN_OFFSET;
    container.zIndex = 18;

    const valueBar = new Rectangle('playerMagazineBarValue');
    valueBar.height = '100%';
    valueBar.width = `${ENEMY_HEALTH_BAR_WIDTH}px`;
    valueBar.thickness = 0;
    valueBar.background = PLAYER_MAGAZINE_BAR_COLOR;
    valueBar.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
    valueBar.isPointerBlocker = false;

    container.addControl(valueBar);
    ui.addControl(container);

    return { container, value: valueBar };
  }

  function createEnemyHealthBar(enemy: EnemyInstance) {
    const container = new Rectangle(`enemyHealth-${enemy.mesh.uniqueId}`);
    container.width = `${ENEMY_HEALTH_BAR_WIDTH}px`;
    container.height = `${ENEMY_HEALTH_BAR_HEIGHT}px`;
    container.thickness = 0;
    container.background = 'rgba(0, 0, 0, 0.6)';
    container.alpha = 0.9;
    container.isPointerBlocker = false;
    container.adaptWidthToChildren = false;
    container.adaptHeightToChildren = false;
    container.linkWithMesh(enemy.mesh);
    container.linkOffsetY = ENEMY_HEALTH_BAR_SCREEN_OFFSET;
    container.zIndex = 10;

    const valueBar = new Rectangle(`enemyHealthValue-${enemy.mesh.uniqueId}`);
    valueBar.height = '100%';
    valueBar.width = `${ENEMY_HEALTH_BAR_WIDTH}px`;
    valueBar.thickness = 0;
    valueBar.background = '#f44336';
    valueBar.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
    valueBar.isPointerBlocker = false;

    container.addControl(valueBar);
    uiTexture.addControl(container);

    enemy.healthBar = { container, valueBar };
  }

  function updateEnemyHealthBar(enemy: EnemyInstance) {
    if (!enemy.healthBar) {
      return;
    }
    const ratio = Math.max(0, Math.min(1, enemy.health / enemy.maxHealth));
    enemy.healthBar.valueBar.width = `${ENEMY_HEALTH_BAR_WIDTH * ratio}px`;
  }

  const ensureEnemyWarningLabel = (enemy: EnemyInstance) => {
    if (enemy.warningLabel) {
      return enemy.warningLabel;
    }
    const label = new TextBlock(`enemyWarning-${enemy.mesh.uniqueId}`);
    label.text = ENEMY_WARNING_TEXT;
    label.color = '#FFD966';
    label.outlineColor = '#000000';
    label.outlineWidth = 4;
    label.fontSize = 26;
    label.zIndex = 30;
    label.isVisible = false;
    label.isPointerBlocker = false;
    label.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    label.textVerticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    label.linkWithMesh(enemy.mesh);
    label.linkOffsetY = ENEMY_WARNING_SCREEN_OFFSET;
    uiTexture.addControl(label);
    enemy.warningLabel = label;
    return label;
  };

  const showEnemyWarning = (enemy: EnemyInstance, text: string) => {
    const label = ensureEnemyWarningLabel(enemy);
    label.text = text;
    label.isVisible = true;
  };

  const hideEnemyWarning = (enemy: EnemyInstance) => {
    if (enemy.warningLabel) {
      enemy.warningLabel.isVisible = false;
    }
  };

  const getRandomElement = <T>(list: readonly T[]): T => {
    if (list.length === 0) {
      throw new Error('Unable to select from an empty list.');
    }
    const index = Math.floor(Math.random() * list.length);
    return list[index];
  };

  const applyKnockbackToEnemy = (enemy: EnemyInstance, direction: Vector3, strength: number) => {
    const physics = enemy.physicsImpostor;
    if (!physics) {
      return;
    }

    const planarDirection = new Vector3(direction.x, 0, direction.z);
    const horizontalDirection =
      planarDirection.lengthSquared() > 0 ? planarDirection.normalizeToNew() : new Vector3(0, 0, 1);
    const impulse = horizontalDirection.scale(strength * ENEMY_KNOCKBACK_IMPULSE_SCALE);
    impulse.y = strength * ENEMY_KNOCKBACK_VERTICAL_SCALE;

    physics.setLinearVelocity(Vector3.Zero());
    physics.setAngularVelocity(Vector3.Zero());
    setLinearDamping(physics, ENEMY_KNOCKBACK_LINEAR_DAMPING);

    physics.applyImpulse(impulse, enemy.mesh.getAbsolutePosition());
    enemy.isKnockedBack = true;
    enemy.knockbackEndTime = performance.now() + ENEMY_KNOCKBACK_DURATION_MS;
    enemy.state = 'CHASING';
    enemy.pendingStrikes = 0;
    enemy.windupEndTime = 0;
    enemy.nextStrikeTime = 0;
    hideEnemyWarning(enemy);
  };

  const scheduleEnemyDeath = (enemy: EnemyInstance) => {
    if (enemy.isDying) {
      return;
    }
    enemy.isDying = true;
    hideEnemyWarning(enemy);
    updateEnemyHealthBar(enemy);
    enemy.physicsImpostor?.setLinearVelocity(Vector3.Zero());
    enemy.physicsImpostor?.setMass(0);
    enemy.material.diffuseColor = new Color3(1, 1, 1);
    enemy.material.emissiveColor = new Color3(1, 1, 1);

    window.setTimeout(() => {
      enemy.material.diffuseColor = enemy.baseColor.clone();
      enemy.material.emissiveColor = Color3.Black();
      disposeEnemy(enemy);
      const index = enemies.indexOf(enemy);
      if (index !== -1) {
        enemies.splice(index, 1);
      }
      enemiesEliminatedThisWave += 1;
      updateWaveStatus();
    }, ENEMY_DEATH_DURATION_MS);
  };

  const executeWhirlwindAttack = () => {
    const whirlwindHitbox = MeshBuilder.CreateSphere(
      'whirlwindComboHitbox',
      { diameter: WHIRLWIND_HITBOX_DIAMETER },
      scene,
    );
    whirlwindHitbox.position = player.position.clone();
    whirlwindHitbox.isPickable = false;

    const hitboxMaterial = new StandardMaterial('whirlwindComboMaterial', scene);
    hitboxMaterial.diffuseColor = new Color3(0.9, 0.9, 0.4);
    hitboxMaterial.emissiveColor = new Color3(0.7, 0.7, 0.2);
    hitboxMaterial.alpha = 0.3;
    hitboxMaterial.wireframe = true;
    whirlwindHitbox.material = hitboxMaterial;

    cameraShaker.trigger(0.006, 0.08);
    const whirlwindTextPosition = player.position.clone();
    whirlwindTextPosition.y += 2.4;
    floatingTextManager.showText(
      WHIRLWIND_COMBO_NAME,
      whirlwindTextPosition,
      { color: new Color3(1, 0.85, 0.25), duration: 1.5, upwardSpeed: 1, size: 1.8 },
    );

    const damage = playerStats.getEffectiveStat('meleeDamage') * WHIRLWIND_DAMAGE_MULTIPLIER;
    const knockback =
      playerStats.getEffectiveStat('meleeKnockbackForce') * WHIRLWIND_KNOCKBACK_MULTIPLIER;

    for (let index = enemies.length - 1; index >= 0; index -= 1) {
      const enemyInstance = enemies[index];
      if (enemyInstance.mesh.isDisposed() || enemyInstance.isDying) {
        continue;
      }

      if (whirlwindHitbox.intersectsMesh(enemyInstance.mesh, false)) {
        flashEnemy(enemyInstance);
        enemyInstance.health -= damage;
        updateEnemyHealthBar(enemyInstance);

        const knockbackDirection = enemyInstance.mesh.position.subtract(player.position);
        if (knockbackDirection.lengthSquared() > 0) {
          knockbackDirection.normalize();
        } else {
          knockbackDirection.copyFromFloats(0, 0, 1);
        }
        applyKnockbackToEnemy(enemyInstance, knockbackDirection, knockback);

        const damagePosition = enemyInstance.mesh.position.clone();
        damagePosition.y += 1.6;
        particleManager.play('bloodSplatter', damagePosition);
        floatingTextManager.showText(
          `${Math.round(damage)}`,
          damagePosition,
          { color: new Color3(1, 1, 1), duration: 0.8, upwardSpeed: 1.2, size: 1.3 },
        );

        if (enemyInstance.health <= 0) {
          scheduleEnemyDeath(enemyInstance);
        }
      }
    }

    window.setTimeout(() => {
      whirlwindHitbox.dispose();
      hitboxMaterial.dispose();
    }, WHIRLWIND_HITBOX_LIFETIME_MS);
  };

  const executeFanShot = () => {
    const baseDirection =
      lastFacingDirection.lengthSquared() > 0
        ? lastFacingDirection.normalizeToNew()
        : new Vector3(0, 0, 1);

    const totalArcRadians = (FAN_SHOT_TOTAL_ARC_DEGREES * Math.PI) / 180;
    const startAngle = -totalArcRadians / 2;
    const step =
      FAN_SHOT_PROJECTILE_COUNT > 1
        ? totalArcRadians / (FAN_SHOT_PROJECTILE_COUNT - 1)
        : 0;

    for (let index = 0; index < FAN_SHOT_PROJECTILE_COUNT; index += 1) {
      const angle = startAngle + step * index;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const rotatedDirection = new Vector3(
        baseDirection.x * cos - baseDirection.z * sin,
        baseDirection.y,
        baseDirection.x * sin + baseDirection.z * cos,
      );
      spawnPlayerProjectile(rotatedDirection);
    }

    cameraShaker.trigger(0.006, 0.08);
    const fanShotTextPosition = player.position.clone();
    fanShotTextPosition.y += 2.4;
    floatingTextManager.showText(
      FAN_SHOT_COMBO_NAME,
      fanShotTextPosition,
      { color: new Color3(0.7, 0.9, 1), duration: 1.5, upwardSpeed: 1, size: 1.8 },
    );
  };

  comboManager.registerCombo(['J', 'J', 'L'], executeWhirlwindAttack);
  comboManager.registerCombo(['K', 'J', 'L'], executeWhirlwindAttack);
  comboManager.registerCombo(['J', 'K', 'L'], executeFanShot);
  comboManager.registerCombo(['K', 'K', 'L'], executeFanShot);

  inputManager.setActionListener((key) => {
    const now = performance.now();

    if (key === 'KeyJ') {
      const attackSpeed = Math.max(0.1, playerStats.getEffectiveStat('attackSpeed'));
      const meleeCooldownMs = MELEE_COOLDOWN_MS / attackSpeed;
      if (now - lastMeleeAttackTime < meleeCooldownMs) {
        return;
      }
      lastMeleeAttackTime = now;
      createMeleeHitbox();
      const comboTriggered = comboManager.recordAction('J');
      if (!comboTriggered) {
        const textPosition = player.position.clone();
        textPosition.y += 2.4;
        floatingTextManager.showText(
          getRandomElement(MELEE_ATTACK_NAMES),
          textPosition,
          { color: new Color3(1, 0.75, 0.3), duration: 1, upwardSpeed: 1.2, size: 1.4 },
        );
      }
    } else if (key === 'KeyK') {
      const attackSpeed = Math.max(0.1, playerStats.getEffectiveStat('attackSpeed'));
      const rangedCooldownMs = RANGED_COOLDOWN_MS / attackSpeed;
      if (now - lastRangedAttackTime < rangedCooldownMs) {
        return;
      }

      const comboTriggered = comboManager.recordAction('K');
      if (playerStats.currentMagazine <= 0) {
        if (!comboTriggered) {
          showReloadPrompt(now);
        }
        return;
      }

      lastRangedAttackTime = now;
      fireStandardRangedAttack();
      consumeMagazineCharge();

      if (!comboTriggered) {
        const textPosition = player.position.clone();
        textPosition.y += 2.4;
        floatingTextManager.showText(
          getRandomElement(RANGED_ATTACK_NAMES),
          textPosition,
          { color: new Color3(0.6, 0.85, 1), duration: 1, upwardSpeed: 1.2, size: 1.4 },
        );
      }
    } else if (key === 'KeyL') {
      if (now - lastDashTriggerTime < DASH_COOLDOWN_MS) {
        return;
      }
      lastDashTriggerTime = now;
      performDash();
      comboManager.recordAction('L');
    }
  });

  scene.onBeforeRenderObservable.add(() => {
    const deltaSeconds = engine.getDeltaTime() / 1000;
    const now = performance.now();

    cameraShaker.update(deltaSeconds);
    timeSinceLastMagazineUseSeconds += deltaSeconds;
    if (doubleRowCooldownRemainingSeconds > 0) {
      doubleRowCooldownRemainingSeconds = Math.max(
        0,
        doubleRowCooldownRemainingSeconds - deltaSeconds,
      );
    }

    if (playerStats.maxMagazine > 0 && playerStats.currentMagazine < playerStats.maxMagazine) {
      if (timeSinceLastMagazineUseSeconds >= MAGAZINE_RELOAD_DELAY_SECONDS) {
        magazineReloadAccumulatorSeconds += deltaSeconds;
        let magazineIncreased = false;
        while (
          magazineReloadAccumulatorSeconds >= MAGAZINE_RELOAD_INTERVAL_SECONDS &&
          playerStats.currentMagazine < playerStats.maxMagazine
        ) {
          playerStats.currentMagazine += 1;
          magazineReloadAccumulatorSeconds -= MAGAZINE_RELOAD_INTERVAL_SECONDS;
          magazineIncreased = true;
        }
        if (playerStats.currentMagazine >= playerStats.maxMagazine) {
          magazineReloadAccumulatorSeconds = 0;
        }
        if (magazineIncreased) {
          updatePlayerHud();
        }
      } else {
        magazineReloadAccumulatorSeconds = 0;
      }
    } else {
      magazineReloadAccumulatorSeconds = 0;
      if (playerStats.currentMagazine >= playerStats.maxMagazine) {
        timeSinceLastMagazineUseSeconds = MAGAZINE_RELOAD_DELAY_SECONDS;
      }
    }

    if (activeEquipmentModifiers.hasExplosiveGrenade) {
      grenadeTimerSeconds += deltaSeconds;
      while (grenadeTimerSeconds >= GRENADE_THROW_INTERVAL_SECONDS) {
        grenadeTimerSeconds -= GRENADE_THROW_INTERVAL_SECONDS;
        spawnExplosiveGrenade();
      }
    } else {
      grenadeTimerSeconds = 0;
    }

    for (let index = scheduledEnemySpawns.length - 1; index >= 0; index -= 1) {
      const scheduled = scheduledEnemySpawns[index];
      if (now >= scheduled.spawnTime) {
        const currentWaveIndex = gameManager ? gameManager.currentWave : 1;
        spawnEnemyBatch(scheduled.count, currentWaveIndex);
        scheduledEnemySpawns.splice(index, 1);
      }
    }

    playerHeadBar.container.linkWithMesh(player);
    playerHeadBar.container.linkOffsetY = PLAYER_HEALTH_BAR_SCREEN_OFFSET;
    playerMagazineBar.container.linkWithMesh(player);
    playerMagazineBar.container.linkOffsetY = PLAYER_MAGAZINE_BAR_SCREEN_OFFSET;
    if (
      playerStats.currentHealth !== lastDisplayedPlayerHealth ||
      playerStats.getEffectiveStat('maxHealth') !== lastDisplayedPlayerMaxHealth ||
      playerStats.currentMagazine !== lastDisplayedPlayerMagazine ||
      playerStats.maxMagazine !== lastDisplayedPlayerMaxMagazine
    ) {
      updatePlayerHud();
    }
    const inputX =
      (inputManager.isPressed('KeyD') ? 1 : 0) - (inputManager.isPressed('KeyA') ? 1 : 0);
    const inputZ =
      (inputManager.isPressed('KeyW') ? 1 : 0) - (inputManager.isPressed('KeyS') ? 1 : 0);

    let direction = Vector3.Zero();
    if (inputX !== 0 || inputZ !== 0) {
      const forward = camera.getForwardRay().direction.clone();
      forward.y = 0;
      if (forward.lengthSquared() === 0) {
        forward.copyFromFloats(0, 0, 1);
      } else {
        forward.normalize();
      }
      const right = Vector3.Cross(Vector3.Up(), forward).normalize();
      direction = right.scale(inputX).addInPlace(forward.scale(inputZ));
    }

    let moveSpeed = playerStats.getEffectiveStat('moveSpeed');
    if (activeEquipmentModifiers.enableSubmachineGun && inputManager.isPressed('KeyK')) {
      moveSpeed *= 0.2;
    }

    if (!direction.equals(Vector3.Zero())) {
      direction.normalize();
      lastFacingDirection.copyFrom(direction);
      const displacement = direction.scale(moveSpeed * deltaSeconds);
      player.position.addInPlace(displacement);
    }

    if (dashTimeRemainingSeconds > 0) {
      player.position.addInPlace(dashVelocity.scale(deltaSeconds));
      dashTimeRemainingSeconds = Math.max(0, dashTimeRemainingSeconds - deltaSeconds);
      const decayFactor = Math.max(0, 1 - DASH_DECAY_PER_SECOND * deltaSeconds);
      dashVelocity.scaleInPlace(decayFactor);
    } else if (!dashVelocity.equals(Vector3.Zero())) {
      dashVelocity.scaleInPlace(0);
    }

    if (rangedRecoilTimeRemainingSeconds > 0) {
      player.position.addInPlace(rangedRecoilVelocity.scale(deltaSeconds));
      rangedRecoilTimeRemainingSeconds = Math.max(
        0,
        rangedRecoilTimeRemainingSeconds - deltaSeconds,
      );
      const recoilDecayFactor = Math.max(0, 1 - RANGED_RECOIL_DECAY_PER_SECOND * deltaSeconds);
      rangedRecoilVelocity.scaleInPlace(recoilDecayFactor);
    } else if (rangedRecoilVelocity.lengthSquared() > 0.0001) {
      rangedRecoilVelocity.scaleInPlace(0);
    }

    player.position.x = Math.max(
      -PLAYER_BOUNDARY_LIMIT,
      Math.min(PLAYER_BOUNDARY_LIMIT, player.position.x),
    );
    player.position.z = Math.max(
      -PLAYER_BOUNDARY_LIMIT,
      Math.min(PLAYER_BOUNDARY_LIMIT, player.position.z),
    );
    player.position.y = 1;
    const playerBody = player.physicsImpostor?.physicsBody as CANNON.Body | undefined;
    if (playerBody) {
      playerBody.position.set(player.position.x, player.position.y, player.position.z);
      playerBody.velocity.set(0, 0, 0);
      playerBody.angularVelocity.set(0, 0, 0);
    }

    updatePlayerHud();

    if (
      activeEquipmentModifiers.enableSubmachineGun &&
      inputManager.isPressed('KeyK')
    ) {
      const attackSpeed = Math.max(0.1, playerStats.getEffectiveStat('attackSpeed'));
      const autoCooldownMs = SUBMACHINE_GUN_FIRE_INTERVAL_MS / attackSpeed;
      if (now - lastRangedAttackTime >= autoCooldownMs) {
        const comboTriggered = comboManager.recordAction('K');
        if (playerStats.currentMagazine <= 0) {
          if (!comboTriggered) {
            showReloadPrompt(now);
          }
        } else {
          lastRangedAttackTime = now;
          fireStandardRangedAttack();
          consumeMagazineCharge();

          if (!comboTriggered) {
            const textPosition = player.position.clone();
            textPosition.y += 2.4;
            floatingTextManager.showText(
              getRandomElement(RANGED_ATTACK_NAMES),
              textPosition,
              { color: new Color3(0.6, 0.85, 1), duration: 1, upwardSpeed: 1.2, size: 1.4 },
            );
          }
        }
      }
    }

    for (let grenadeIndex = activeGrenades.length - 1; grenadeIndex >= 0; grenadeIndex -= 1) {
      const grenade = activeGrenades[grenadeIndex];
      if (grenade.mesh.isDisposed()) {
        grenade.material.dispose();
        activeGrenades.splice(grenadeIndex, 1);
        continue;
      }
      grenade.elapsed += deltaSeconds;
      grenade.velocity.y -= GRENADE_GRAVITY * deltaSeconds;
      grenade.mesh.position.addInPlace(grenade.velocity.scale(deltaSeconds));
      if (grenade.elapsed >= grenade.totalTime) {
        grenade.mesh.position.copyFrom(grenade.targetPosition);
        detonateGrenade(grenade);
        grenade.mesh.dispose();
        grenade.material.dispose();
        activeGrenades.splice(grenadeIndex, 1);
      }
    }

    for (let projectileIndex = activeProjectiles.length - 1; projectileIndex >= 0; projectileIndex--) {
      const projectile = activeProjectiles[projectileIndex];
      if (projectile.mesh.isDisposed()) {
        activeProjectiles.splice(projectileIndex, 1);
        continue;
      }

      projectile.mesh.position.addInPlace(projectile.velocity.scale(deltaSeconds));

      if (now - projectile.spawnTime > PROJECTILE_LIFETIME_MS) {
        projectile.mesh.dispose();
        activeProjectiles.splice(projectileIndex, 1);
        continue;
      }

      let hasCollided = false;
      for (let enemyIndex = enemies.length - 1; enemyIndex >= 0; enemyIndex--) {
        const enemyInstance = enemies[enemyIndex];
        if (enemyInstance.mesh.isDisposed()) {
          enemies.splice(enemyIndex, 1);
          continue;
        }

        if (enemyInstance.isDying) {
          continue;
        }

        if (projectile.mesh.intersectsMesh(enemyInstance.mesh, false)) {
          hasCollided = true;
          enemyInstance.health -= projectile.damage;
          updateEnemyHealthBar(enemyInstance);
          applyKnockbackToEnemy(enemyInstance, projectile.direction, projectile.knockback);
          flashEnemy(enemyInstance);
          const damagePosition = enemyInstance.mesh.position.clone();
          damagePosition.y += 1.6;
          particleManager.play('bloodSplatter', damagePosition);
          floatingTextManager.showText(
            `${Math.round(projectile.damage)}`,
            damagePosition,
            { color: new Color3(1, 1, 1), duration: 0.8, upwardSpeed: 1.2, size: 1.1 },
          );
          projectile.mesh.dispose();

          if (enemyInstance.health <= 0) {
            scheduleEnemyDeath(enemyInstance);
          }

          break;
        }
      }

      if (hasCollided) {
        activeProjectiles.splice(projectileIndex, 1);
      }
    }

    for (let enemyIndex = enemies.length - 1; enemyIndex >= 0; enemyIndex--) {
      const enemyInstance = enemies[enemyIndex];
      if (enemyInstance.mesh.isDisposed()) {
        enemies.splice(enemyIndex, 1);
        continue;
      }

      const physics = enemyInstance.physicsImpostor;
      enemyInstance.mesh.rotationQuaternion?.copyFromFloats(0, 0, 0, 1);
      if (enemyInstance.healthBar) {
        enemyInstance.healthBar.container.linkWithMesh(enemyInstance.mesh);
        enemyInstance.healthBar.container.linkOffsetY = ENEMY_HEALTH_BAR_SCREEN_OFFSET;
      }
      if (enemyInstance.warningLabel) {
        enemyInstance.warningLabel.linkWithMesh(enemyInstance.mesh);
        enemyInstance.warningLabel.linkOffsetY = ENEMY_WARNING_SCREEN_OFFSET;
      }
      const enemySpeed =
        enemyInstance.moveSpeed > 0
          ? enemyInstance.moveSpeed
          : ENEMY_MOVE_SPEED_UNITS_PER_SECOND * Math.max(0.1, enemyInstance.speedMultiplier);

      if (enemyInstance.health <= 0) {
        scheduleEnemyDeath(enemyInstance);
        continue;
      }

      if (enemyInstance.isDying) {
        physics?.setLinearVelocity(Vector3.Zero());
        continue;
      }

      if (enemyInstance.isKnockedBack) {
        if (now >= enemyInstance.knockbackEndTime) {
          enemyInstance.isKnockedBack = false;
          const currentVelocity = physics?.getLinearVelocity() ?? Vector3.Zero();
          if (physics) {
            const residualDirection = new Vector3(currentVelocity.x, 0, currentVelocity.z);
            if (residualDirection.lengthSquared() > 0) {
              setHorizontalVelocity(
                physics,
                residualDirection,
                Math.min(residualDirection.length(), enemySpeed * 0.2),
              );
            } else {
              setHorizontalVelocity(physics, Vector3.Zero(), 0);
            }
          }
          setLinearDamping(physics, enemyInstance.baseLinearDamping);
        } else {
          if (physics) {
            const velocity = physics.getLinearVelocity() ?? Vector3.Zero();
            const dampedVelocity = new Vector3(
              velocity.x * ENEMY_KNOCKBACK_HORIZONTAL_DECAY,
              Math.max(0, velocity.y * 0.5),
              velocity.z * ENEMY_KNOCKBACK_HORIZONTAL_DECAY,
            );
            physics.setLinearVelocity(dampedVelocity);
          }
          continue;
        }
      }

      const toPlayer = player.position.subtract(enemyInstance.mesh.position);
      const distanceToPlayer = toPlayer.length();
      const directionToPlayer =
        distanceToPlayer > 0 ? toPlayer.normalizeToNew() : new Vector3(0, 0, 1);

      switch (enemyInstance.state) {
        case 'CHASING': {
          if (distanceToPlayer > ENEMY_ATTACK_RANGE) {
            hideEnemyWarning(enemyInstance);
            enemyInstance.pendingStrikes = 0;
            if (physics) {
              setHorizontalVelocity(physics, directionToPlayer, enemySpeed);
              setLinearDamping(physics, enemyInstance.baseLinearDamping);
            } else {
              enemyInstance.mesh.position.addInPlace(
                directionToPlayer.scale(enemySpeed * deltaSeconds),
              );
            }
          } else {
            if (physics) {
              setHorizontalVelocity(physics, Vector3.Zero(), 0);
              setLinearDamping(physics, enemyInstance.baseLinearDamping);
            }
            if (now - enemyInstance.lastAttackTime >= ENEMY_ATTACK_COOLDOWN_MS) {
              enemyInstance.state = 'WINDING_UP';
              enemyInstance.pendingStrikes = 2;
              enemyInstance.windupEndTime = now + ENEMY_ATTACK_WINDUP_MS;
              enemyInstance.nextStrikeTime = 0;
              showEnemyWarning(enemyInstance, ENEMY_WARNING_TEXT);
            }
          }
          break;
        }
        case 'WINDING_UP': {
          if (physics) {
            setHorizontalVelocity(physics, Vector3.Zero(), 0);
            setLinearDamping(physics, enemyInstance.baseLinearDamping);
          }
          if (now >= enemyInstance.windupEndTime) {
            hideEnemyWarning(enemyInstance);
            enemyInstance.windupEndTime = 0;
            const attackDirectionVector = player.position.subtract(enemyInstance.mesh.position);
            const attackDirection =
              attackDirectionVector.lengthSquared() > 0
                ? attackDirectionVector.normalizeToNew()
                : new Vector3(0, 0, 1);
            createEnemyAttackHitbox(enemyInstance, attackDirection);
            enemyInstance.pendingStrikes = Math.max(0, enemyInstance.pendingStrikes - 1);
            if (enemyInstance.pendingStrikes > 0) {
              enemyInstance.state = 'SECOND_STRIKE';
              enemyInstance.nextStrikeTime = now + ENEMY_DOUBLE_STRIKE_INTERVAL_MS;
            } else {
              enemyInstance.state = 'CHASING';
              enemyInstance.lastAttackTime = now;
            }
          }
          break;
        }
        case 'SECOND_STRIKE': {
          if (physics) {
            setHorizontalVelocity(physics, Vector3.Zero(), 0);
            setLinearDamping(physics, enemyInstance.baseLinearDamping);
          }
          if (now >= enemyInstance.nextStrikeTime) {
            const attackDirectionVector = player.position.subtract(enemyInstance.mesh.position);
            const attackDirection =
              attackDirectionVector.lengthSquared() > 0
                ? attackDirectionVector.normalizeToNew()
                : new Vector3(0, 0, 1);
            createEnemyAttackHitbox(enemyInstance, attackDirection);
            enemyInstance.pendingStrikes = Math.max(0, enemyInstance.pendingStrikes - 1);
            enemyInstance.state = 'CHASING';
            enemyInstance.lastAttackTime = now;
            enemyInstance.nextStrikeTime = 0;
          }
          break;
        }
      }
    }

    for (let index = activeHitboxes.length - 1; index >= 0; index--) {
      const hitbox = activeHitboxes[index];
      if (hitbox.mesh.isDisposed()) {
        activeHitboxes.splice(index, 1);
        continue;
      }

      if (hitbox.owner === 'player') {
        if (hitbox.hasHit) {
          continue;
        }

        for (let enemyIndex = enemies.length - 1; enemyIndex >= 0; enemyIndex--) {
          const enemyInstance = enemies[enemyIndex];
          if (enemyInstance.mesh.isDisposed()) {
            enemies.splice(enemyIndex, 1);
            continue;
          }

          if (enemyInstance.isDying) {
            continue;
          }

          if (hitbox.mesh.intersectsMesh(enemyInstance.mesh, false)) {
            hitbox.hasHit = true;
            console.log('HIT!');
            flashEnemy(enemyInstance);
            enemyInstance.health -= hitbox.damage;
            updateEnemyHealthBar(enemyInstance);
            applyKnockbackToEnemy(enemyInstance, hitbox.direction, hitbox.knockback);
            const damagePosition = enemyInstance.mesh.position.clone();
            damagePosition.y += 1.6;
            particleManager.play('bloodSplatter', damagePosition);
            floatingTextManager.showText(
              `${Math.round(hitbox.damage)}`,
              damagePosition,
              { color: new Color3(1, 1, 1), duration: 0.8, upwardSpeed: 1.2, size: 1.1 },
            );

            if (enemyInstance.health <= 0) {
              scheduleEnemyDeath(enemyInstance);
            }

            break;
          }
        }
      } else if (!hitbox.hasHit && hitbox.mesh.intersectsMesh(player, false)) {
        hitbox.hasHit = true;
        playerStats.applyDamage(hitbox.damage);
        player.position.addInPlace(hitbox.direction.scale(hitbox.knockback * 0.5));
        console.log(
          `PLAYER HIT! HP: ${playerStats.currentHealth}/${playerStats.getEffectiveStat('maxHealth')}`,
        );
      }
    }

    if (
      gameManager.currentState === 'COMBAT' &&
      enemies.length === 0 &&
      scheduledEnemySpawns.length === 0 &&
      enemiesSpawnedThisWave >= totalEnemiesThisWave
    ) {
      gameManager.onCombatCleared();
    }
  });

  engine.runRenderLoop(() => {
    scene.render();
  });

  window.addEventListener('resize', () => {
    engine.resize();
  });
};

bootstrapScene();
