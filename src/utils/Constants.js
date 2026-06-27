export const GameState = {
  LOADING: 'LOADING',
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  GAME_OVER: 'GAME_OVER'
}

export const CollisionGroups = {
  PLAYER: 0x1,
  ENEMY: 0x2,
  PROJECTILE: 0x4,
  VEHICLE: 0x8,
  ENVIRONMENT: 0x10,
  RAGDOLL: 0x20,
  DEBRIS: 0x40,
  TRIGGER: 0x80
}

export const CollisionMasks = {
  PLAYER: ~CollisionGroups.RAGDOLL & ~CollisionGroups.DEBRIS,
  ENEMY: ~CollisionGroups.RAGDOLL & ~CollisionGroups.DEBRIS,
  PROJECTILE: CollisionGroups.ENEMY | CollisionGroups.ENVIRONMENT | CollisionGroups.VEHICLE | CollisionGroups.PLAYER | CollisionGroups.DEBRIS,
  VEHICLE: CollisionGroups.ENVIRONMENT | CollisionGroups.PLAYER | CollisionGroups.ENEMY | CollisionGroups.DEBRIS,
  ENVIRONMENT: CollisionGroups.PLAYER | CollisionGroups.ENEMY | CollisionGroups.PROJECTILE | CollisionGroups.VEHICLE | CollisionGroups.RAGDOLL | CollisionGroups.DEBRIS,
  RAGDOLL: CollisionGroups.ENVIRONMENT | CollisionGroups.PLAYER | CollisionGroups.VEHICLE | CollisionGroups.DEBRIS,
  DEBRIS: CollisionGroups.ENVIRONMENT | CollisionGroups.PLAYER | CollisionGroups.ENEMY | CollisionGroups.VEHICLE | CollisionGroups.RAGDOLL | CollisionGroups.DEBRIS
}

export const PhysicsMaterials = {
  PLAYER: { name: 'player', friction: 0.4, restitution: 0.1 },
  ENEMY: { name: 'enemy', friction: 0.4, restitution: 0.1 },
  METAL: { name: 'metal', friction: 0.3, restitution: 0.4 },
  WOOD: { name: 'wood', friction: 0.5, restitution: 0.2 },
  FLESH: { name: 'flesh', friction: 0.6, restitution: 0.05 },
  RUBBER: { name: 'rubber', friction: 0.9, restitution: 0.6 },
  CONCRETE: { name: 'concrete', friction: 0.7, restitution: 0.1 },
  ICE: { name: 'ice', friction: 0.05, restitution: 0.2 },
  DEFAULT: { name: 'default', friction: 0.4, restitution: 0.2 }
}

export const PlayerConstants = {
  HEIGHT: 1.8,
  CROUCH_HEIGHT: 1.2,
  CAPSULE_RADIUS: 0.4,
  MASS: 80,
  WALK_SPEED: 5.5,
  SPRINT_SPEED: 9.5,
  CROUCH_SPEED: 2.5,
  JUMP_FORCE: 8.5,
  AIR_CONTROL: 0.3,
  STEP_OFFSET: 0.3,
  SLOPE_LIMIT: Math.PI / 4,
  GRAVITY: -25,
  CAMERA_HEIGHT_OFFSET: 1.6,
  CAMERA_CROUCH_OFFSET: 1.0,
  LEAN_ANGLE: 0.25,
  LEAN_SPEED: 8,
  BOB_FREQUENCY_WALK: 1.8,
  BOB_FREQUENCY_SPRINT: 2.4,
  BOB_AMPLITUDE_WALK: 0.025,
  BOB_AMPLITUDE_SPRINT: 0.04,
  FOV_BASE: 85,
  FOV_SPRINT: 95,
  FOV_TRANSITION_SPEED: 10
}

export const WeaponConstants = {
  PISTOL: {
    damage: 25,
    fireRate: 400,
    range: 50,
    spread: 0.01,
    recoil: { x: 0.4, y: 0.15 },
    magSize: 15,
    reserveAmmo: 90,
    reloadTime: 1.8,
    equipTime: 0.5,
    projectileSpeed: 0,
    type: 'hitscan'
  },
  RIFLE: {
    damage: 30,
    fireRate: 100,
    range: 100,
    spread: 0.02,
    recoil: { x: 0.6, y: 0.25 },
    magSize: 30,
    reserveAmmo: 120,
    reloadTime: 2.5,
    equipTime: 0.6,
    projectileSpeed: 0,
    type: 'hitscan'
  },
  SHOTGUN: {
    damage: 12,
    pellets: 8,
    fireRate: 800,
    range: 20,
    spread: 0.08,
    recoil: { x: 1.2, y: 0.4 },
    magSize: 8,
    reserveAmmo: 40,
    reloadTime: 3.0,
    equipTime: 0.7,
    projectileSpeed: 0,
    type: 'hitscan'
  },
  SNIPER: {
    damage: 120,
    fireRate: 1500,
    range: 200,
    spread: 0.001,
    recoil: { x: 2.0, y: 0.5 },
    magSize: 5,
    reserveAmmo: 20,
    reloadTime: 3.5,
    equipTime: 0.8,
    projectileSpeed: 0,
    type: 'hitscan'
  },
  GRENADE: {
    damage: 150,
    fireRate: 1000,
    range: 30,
    spread: 0,
    recoil: { x: 0.3, y: 0.1 },
    magSize: 1,
    reserveAmmo: 3,
    reloadTime: 2.0,
    equipTime: 0.5,
    projectileSpeed: 25,
    type: 'projectile',
    explosionRadius: 5,
    explosionForce: 5000
  }
}

export const EnemyConstants = {
  GRUNT: {
    health: 100,
    speed: 4,
    detectionRange: 30,
    attackRange: 25,
    damage: 15,
    attackCooldown: 1.5,
    score: 100
  },
  HEAVY: {
    health: 300,
    speed: 2.5,
    detectionRange: 25,
    attackRange: 20,
    damage: 35,
    attackCooldown: 2.0,
    score: 300
  },
  DRONE: {
    health: 60,
    speed: 8,
    detectionRange: 35,
    attackRange: 30,
    damage: 10,
    attackCooldown: 1.0,
    score: 150
  },
  MUTANT: {
    health: 200,
    speed: 6,
    detectionRange: 20,
    attackRange: 3,
    damage: 40,
    attackCooldown: 1.8,
    score: 200
  }
}

export const VehicleConstants = {
  TECHNICAL: {
    mass: 1200,
    chassisWidth: 1.8,
    chassisHeight: 0.8,
    chassisDepth: 3.5,
    wheelRadius: 0.4,
    wheelWidth: 0.3,
    suspensionStiffness: 30,
    suspensionRestLength: 0.4,
    maxSuspensionTravel: 0.3,
    frictionSlip: 4.5,
    dampingRelaxation: 2.3,
    dampingCompression: 4.4,
    maxEngineForce: 3000,
    maxBrakeForce: 1500,
    maxSteeringValue: 0.6,
    steeringIncrement: 0.04,
    steeringClamp: 0.5
  },
  MOTORCYCLE: {
    mass: 250,
    chassisWidth: 0.8,
    chassisHeight: 0.6,
    chassisDepth: 2.0,
    wheelRadius: 0.35,
    wheelWidth: 0.15,
    suspensionStiffness: 25,
    suspensionRestLength: 0.3,
    maxSuspensionTravel: 0.25,
    frictionSlip: 5.0,
    dampingRelaxation: 2.5,
    dampingCompression: 5.0,
    maxEngineForce: 1500,
    maxBrakeForce: 800,
    maxSteeringValue: 0.8,
    steeringIncrement: 0.05,
    steeringClamp: 0.7
  }
}

export const EffectConstants = {
  DECAL_LIFETIME: 30,
  MAX_DECALS: 1000,
  BULLET_TRAIL_LIFETIME: 0.15,
  MUZZLE_FLASH_LIFETIME: 0.05,
  HIT_MARKER_LIFETIME: 0.3,
  SHELL_EJECT_LIFETIME: 5,
  PARTICLE_POOL_SIZE: 2000
}

export const AudioConstants = {
  MASTER_VOLUME: 0.8,
  SFX_VOLUME: 0.7,
  MUSIC_VOLUME: 0.5,
  FOOTSTEP_INTERVAL_WALK: 0.45,
  FOOTSTEP_INTERVAL_SPRINT: 0.25,
  FOOTSTEP_INTERVAL_CROUCH: 0.6,
  MAX_AUDIO_SOURCES: 32,
  DISTANCE_MODEL: 'exponential',
  ROLLOFF_FACTOR: 1.2,
  REF_DISTANCE: 1,
  MAX_DISTANCE: 100
}

export const WaveConfig = [
  { wave: 1, enemies: [{ type: 'GRUNT', count: 5 }], duration: 60 },
  { wave: 2, enemies: [{ type: 'GRUNT', count: 8 }], duration: 70 },
  { wave: 3, enemies: [{ type: 'GRUNT', count: 10 }, { type: 'DRONE', count: 2 }], duration: 90, vehicleSpawn: true },
  { wave: 4, enemies: [{ type: 'GRUNT', count: 12 }, { type: 'DRONE', count: 3 }], duration: 100 },
  { wave: 5, enemies: [{ type: 'GRUNT', count: 8 }, { type: 'HEAVY', count: 1 }, { type: 'DRONE', count: 2 }], duration: 120 },
  { wave: 6, enemies: [{ type: 'GRUNT', count: 10 }, { type: 'HEAVY', count: 2 }, { type: 'DRONE', count: 4 }], duration: 130 },
  { wave: 7, enemies: [{ type: 'GRUNT', count: 8 }, { type: 'MUTANT', count: 3 }, { type: 'DRONE', count: 5 }], duration: 150 },
  { wave: 8, enemies: [{ type: 'GRUNT', count: 12 }, { type: 'HEAVY', count: 2 }, { type: 'MUTANT', count: 2 }, { type: 'DRONE', count: 3 }], duration: 180 },
  { wave: 9, enemies: [{ type: 'GRUNT', count: 10 }, { type: 'HEAVY', count: 3 }, { type: 'MUTANT', count: 4 }, { type: 'DRONE', count: 4 }], duration: 200 },
  { wave: 10, enemies: [{ type: 'GRUNT', count: 15 }, { type: 'HEAVY', count: 4 }, { type: 'MUTANT', count: 5 }, { type: 'DRONE', count: 6 }, { type: 'BOSS', count: 1 }], duration: 300, bossWave: true }
]