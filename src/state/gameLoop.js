// src/state/gameLoop.js

import { useGameStore, SCREEN } from "../../store/gameStore.js"

import { startState } from "./startState.js"
import { resetWeaponVisuals } from "./resetWeaponVisuals.js"

import playerControlSystem from "../ecs/systems/playerControlSystem.js"
import { movementSystem } from "../ecs/systems/movement.js"
import { boundsSystem } from "../ecs/systems/bounds.js"
import { collisionSystem } from "../ecs/systems/collisionSystem.js"
import { octopusBossSystem } from "../ecs/systems/octopusBossSystem.js"
import { trailSystem } from "../ecs/systems/trailSystem.js"
import { invulnerabilitySystem } from "../ecs/systems/invulnerabilitySystem.js"
import { statusEffectSystem } from "../ecs/systems/statusEffectSystem.js"
import { encounterSystem } from "../ecs/systems/encounterSystem.js"

import { asteroidBehaviourSystem } from "../ecs/asteroids/asteroidBehaviourSystem.js"
import { updateBossController } from "../ecs/bosses/bossController.js"
import { waveSystem } from "../ecs/waves/waveSystem.js"

import { combatSystem } from "../ecs/combat/combatSystem.js"
import { updateCombatScoring } from "../ecs/combat/combatScoring.js"
import { nearMissSystem } from "../ecs/combat/nearMissSystem.js"
import { updateImpactFeedback } from "../ecs/combat/impactFeedback.js"

import { laserSystem } from "../ecs/weapons/weaponSystems/laserSystem.js"
import { missileSystem } from "../ecs/weapons/weaponSystems/missileSystem.js"
import { throwerSystem } from "../ecs/weapons/weaponSystems/throwerSystem.js"

import { exhaustEmitter } from "../fx/gpu/exhaustEmitter.js"
import { updateEffects } from "../fx/index.js"

import { clearSpatialGrids, insertAsteroid, insertBoss } from "../ecs/constants/spatialGrid.js"

import { activeAsteroids } from "../ecs/pools/asteroidPool.js"
import { bossQuery } from "../ecs/constants/queries.js"
import { hazardSystem } from "../ecs/systems/hazardSystem.js"

function playing() {
    const { screen, paused } = useGameStore.getState()
    return screen === SCREEN.PLAY && !paused
}

function fighting() {
    return startState.encounterPhase === "active" && playing()
}

function rebuildSpatialGrid() {
    clearSpatialGrids()

    for (let i = 0; i < activeAsteroids.length; i++) {
        insertAsteroid(activeAsteroids[i])
    }

    const bosses = bossQuery()

    for (let i = 0; i < bosses.length; i++) {
        insertBoss(bosses[i])
    }
}

function updateVisualEffects(dt) {
    trailSystem()
    exhaustEmitter()
    updateEffects(dt)
}

function updateClearingPhase(dt) {
    resetWeaponVisuals()

    movementSystem()
    boundsSystem()

    updateVisualEffects(dt)
    encounterSystem(dt)
}

function updateActivePhase(shootState, dt) {
    updateCombatScoring(dt)

    invulnerabilitySystem()
    playerControlSystem(shootState)
    updateBossController()
    asteroidBehaviourSystem()

    if (!fighting()) return

    missileSystem()

    hazardSystem(useGameStore.getState().level, dt)

    movementSystem()
    boundsSystem()
    octopusBossSystem()

    if (!fighting()) return

    rebuildSpatialGrid()

    const positionsChanged = collisionSystem()

    if (!fighting()) return

    nearMissSystem(dt)

    if (positionsChanged) {
        boundsSystem()
        rebuildSpatialGrid()
    }

    combatSystem()

    if (fighting()) laserSystem()
    if (fighting()) throwerSystem()
    if (fighting()) statusEffectSystem()

    if (playing()) updateVisualEffects(dt)
}

export function gameLoop(shootState, dt) {
    if (!playing()) return

    updateImpactFeedback(dt)
    waveSystem()

    if (startState.encounterPhase === "clearing") {
        updateClearingPhase(dt)
    } else if (fighting()) {
        updateActivePhase(shootState, dt)
    }
}