//src/ecs/constants/components.js

const MAX = 10000;

export const Position = {
    x: new Float32Array(MAX),
    y: new Float32Array(MAX),
};

export const Velocity = {
    x: new Float32Array(MAX),
    y: new Float32Array(MAX),
};

export const Rotation = new Float32Array(MAX);

export const Health = {
    current: new Float32Array(MAX),
    max: new Float32Array(MAX),
};

export const Invulnerability = {
    remaining: new Float32Array(MAX),
};

export const Lifetime = {
    remaining: new Float32Array(MAX),
};

export const Asteroid = {
    active: new Uint8Array(MAX),
    radius: new Float32Array(MAX),
    scale: new Float32Array(MAX),

    // Asteroid classification
    type: new Uint8Array(MAX),

    // AI state
    behaviourTimer: new Float32Array(MAX),
    targetAngle: new Float32Array(MAX),
    behaviourPhase: new Uint8Array(MAX),
    turnRate: new Float32Array(MAX),
    acceleration: new Float32Array(MAX),
    maxSpeed: new Float32Array(MAX),

    // Stable appearance per entity
    visualRotation: new Float32Array(MAX),
    spinSpeed: new Float32Array(MAX),

    // Splitting
    generation: new Uint8Array(MAX),
    spawnVersion: new Uint32Array(MAX),

    // Weapon impact feedback
    hitFlash: new Float32Array(MAX),
    hitIntensity: new Float32Array(MAX),
}

export const BossAI = {
    weapon: new Uint8Array(MAX),
    shootTimer: new Float32Array(MAX),
    beamActive: new Uint8Array(MAX),
    targetRotation: new Float32Array(MAX),
    state: new Uint8Array(MAX),
    decisionCooldown: new Float32Array(MAX),
}

export const BossType = {
    typeIndex: new Uint8Array(MAX),
    spawnVersion: new Uint32Array(MAX),
}

export const Bullet = {
    type: new Uint8Array(MAX),
    owner: new Uint8Array(MAX),
    source: new Int32Array(MAX),

    colorR: new Float32Array(MAX),
    colorG: new Float32Array(MAX),
    colorB: new Float32Array(MAX),

    active: new Uint8Array(MAX),
    deflected: new Uint8Array(MAX),

    // Homing target state
    targetId: new Int32Array(MAX),
    targetVersion: new Uint32Array(MAX),
    targetTimer: new Float32Array(MAX),
}

export const BULLET_OWNER = {
    PLAYER: 0,
    ENEMY: 1
}

export const StatusEffect = {
    frozen: new Float32Array(MAX),
    corrosionRemaining: new Float32Array(MAX),
    corrosionDamage: new Float32Array(MAX),
};

export const PlayerTag = {};
export const BulletTag = {};
export const AsteroidTag = {};
export const BossTag = {};