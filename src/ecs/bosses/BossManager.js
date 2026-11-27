// src/ecs/bosses/BossManager.js

import {
  addEntity,
  addComponent,
  entityExists,
  removeEntity,
} from "bitecs"

import { world } from "../constants/world.js"

import {
  Position,
  Velocity,
  Rotation,
  Health,
  BossTag,
  BossAI,
  BossType,
  StatusEffect,
} from "../constants/components.js"

import {
  BOSSES,
  BOSS_INDEX_BY_KEY,
} from "../constants/bosses.js"

import { bossQuery } from "../constants/queries.js"
import { getGunTypeById } from "../weapons/config/gunConfigs.js"
import { resetOctopusBoss } from "../systems/octopusBossSystem.js"

// ============================================================
// CONFIGURATION
// ============================================================

const DEFAULT_BOSS_HEALTH = 300

const BOSS_COMPONENTS = [
  Position,
  Velocity,
  Rotation,
  Health,
  BossTag,
  BossAI,
  BossType,
  StatusEffect,
]

// ============================================================
// HELPERS
// ============================================================

function initializeComponents(id) {
  for (const component of BOSS_COMPONENTS) {
    addComponent(world, id, component)
  }
}

function initializeTransform(id) {
  Position.x[id] = 0
  Position.y[id] = 0

  Velocity.x[id] = 0
  Velocity.y[id] = 0

  Rotation[id] = 0
}

function initializeHealth(id, config) {
  const health = config?.health ?? DEFAULT_BOSS_HEALTH

  Health.current[id] = health
  Health.max[id] = health
}

function initializeStatusEffects(id) {
  StatusEffect.frozen[id] = 0

  StatusEffect.corrosionDamage[id] = 0
  StatusEffect.corrosionRemaining[id] = 0
}

function initializeWeapon(id, config) {
  const gunType = config?.gun
    ? getGunTypeById(config.gun.typeId)
    : null

  BossAI.weapon[id] = gunType?.weaponId ?? 0
}

function initializeAI(id) {
  BossAI.shootTimer[id] = 0
  BossAI.beamActive[id] = 0

  BossAI.targetRotation[id] = Rotation[id]
  BossAI.state[id] = 0

  BossAI.decisionCooldown[id] = 0
}

// ============================================================
// SPAWN BOSS
// ============================================================

export function spawnBoss(bossKey = "shotgun") {
    const bossIndex = BOSS_INDEX_BY_KEY[bossKey]
    const config = BOSSES[bossIndex]

    if (!config) {
        console.error(
            "[BossManager] Invalid boss configuration:",
            bossKey
        )

        return -1
    }

    const id = addEntity(world)

    initializeComponents(id)
    initializeTransform(id)
    initializeHealth(id, config)
    initializeStatusEffects(id)
    initializeWeapon(id, config)
    initializeAI(id)

    BossType.typeIndex[id] = bossIndex

    BossType.spawnVersion[id] =
        (BossType.spawnVersion[id] + 1) >>> 0

    // Specialized bosses
    if (config.key === "octopus") {
        resetOctopusBoss(id)
    }

    // Temporary debugging
    console.table({
        requestedBoss: bossKey,
        bossIndex,
        actualBoss: config.key,
        entityId: id,
        gunType: config.gun?.typeId,
        weaponId: BossAI.weapon[id],
        storedTypeIndex: BossType.typeIndex[id],
    })

    return id
}

// ============================================================
// BOSS VALIDATION
// ============================================================

export function isBossAlive(id) {
  if (
    !Number.isInteger(id) ||
    id < 0 ||
    !entityExists(world, id)
  ) {
    return false
  }

  return (
    bossQuery().includes(id) &&
    Health.current[id] > 0
  )
}

// ============================================================
// DESTROY BOSS
// ============================================================

export function destroyBoss(id) {
  if (
    !Number.isInteger(id) ||
    id < 0 ||
    !entityExists(world, id) ||
    !bossQuery().includes(id)
  ) {
    return null
  }

  const vx = Velocity.x[id]
  const vy = Velocity.y[id]

  const snapshot = {
    id,

    type: BossType.typeIndex[id],
    weaponId: BossAI.weapon[id],

    x: Position.x[id],
    y: Position.y[id],

    direction:
      vx === 0 && vy === 0
        ? Math.random() * Math.PI * 2
        : Math.atan2(vy, vx),
  }

  removeEntity(world, id)

  return snapshot
}
