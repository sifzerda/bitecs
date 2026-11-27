// src/ecs/bosses/bossController.js

import { world } from "../constants/world.js"

import {
    Rotation,
    Health,
    StatusEffect,
    BossAI,
    BossType,
} from "../constants/components.js"

import {
    bossAIQuery,
    playerQuery,
} from "../constants/queries.js"

import { BOSSES } from "../constants/bosses.js"
import { getWeapon } from "../weapons/config/weapons.js"

import {
    getBossCombatPhase,
    resolveBossPattern,
} from "./bossPhases.js"

import {
    getBossMovementStrategy,
    steerBoss,
} from "./bossMovement.js"

import {
    aimAtPlayer,
    rotateToward,
    updateBossTelegraph,
} from "./bossTelegraphs.js"

import { executeBossAttack } from "./bossAttacks.js"

import {
    bossFightState as state,
    resetBossAI,
    clearBossWeapons,
} from "./bossState.js"

import { startState } from "../../state/startState.js"
import { useGameStore, SCREEN } from "../../../store/gameStore.js"

// ============================================================
// CONFIGURATION
// ============================================================

const BASE = {
    range: 8,
    speed: 4.2,
    orbit: 2.3,

    warning: 0.4,
    attack: 0.8,
    recover: 0.9,

    shots: 2,
    gap: 0.28,

    turn: 4.5,
    attackTurn: 2.5,

    lead: 0.2,
    sweep: 0,
    predictionStrength: 0.8,
}

export const BOSS_PATTERNS = {
    shotgun: {
        range: 5.5, speed: 4.5,
        warning: 0.38, attack: 0.65, recover: 0.95,
        shots: 2, gap: 0.32,
        turn: 5.5, lead: 0.15, sweep: 0.15,
    },

    machinegun: {
        range: 8, speed: 4.5,
        warning: 0.32, attack: 0.8, recover: 0.85,
        shots: 7, gap: 0.1,
        turn: 6, attackTurn: 3.2,
        sweep: 0.65, lead: 0.22,
    },

    cryogun: {
        range: 3.8, speed: 3.8,
        warning: 0.45, attack: 1, recover: 1.1,
        turn: 5, attackTurn: 2, lead: 0,
    },

    grenadegun: {
        range: 8,
        warning: 0.55, attack: 0.8, recover: 1.2,
        shots: 2, gap: 0.45,
        lead: 0.45, turn: 4.5, sweep: 0.25,
    },

    acidthrowergun: {
        range: 3.8, speed: 4.2,
        warning: 0.4, attack: 1.1, recover: 0.95,
        attackTurn: 2.7, lead: 0,
    },

    missilegun: {
        range: 9,
        warning: 0.55, attack: 0.65, recover: 1.3,
        shots: 2, gap: 0.3,
        turn: 4.2, sweep: 0.6, lead: 0,
    },

    flamethrowergun: {
        range: 4.3, speed: 4.5,
        warning: 0.45, attack: 1.25, recover: 1,
        turn: 5.5, attackTurn: 2.8, lead: 0,
    },

    lasergun: {
        range: 10,
        warning: 0.7, attack: 0.9, recover: 1.15,
        turn: 4.5, attackTurn: 1.4, lead: 0,
    },

    plasmagun: {
        range: 10,
        warning: 0.5, attack: 1.1, recover: 1,
        attackTurn: 2, lead: 0,
    },
}

const TURN_MULTIPLIERS = {
    approach: 1,
    warning: 1.25,
    recover: 0.7,
}

const REVERSE_CHANCE = [0, 0.5, 0.65, 0.8]

const AI_STATE = {
    attack: 0,
    recover: 1,
}

const nextPhase = {
    entrance: "approach",
    approach: "warning",
    warning: "attack",
    attack: "recover",
    recover: "approach",
}

// Reused contexts avoid temporary allocations every step.

const context = {
    id: -1,
    playerId: -1,
    weapon: null,
    state,
    dt: 0,
}

const movementContext = {
    id: -1,
    playerId: -1,
    pattern: null,
    state,
    dt: 0,
    strategy: "orbit",
}

// ============================================================
// INITIALIZATION
// ============================================================

function initializeBoss(id, type, weaponId, boss, weapon) {
    resetBossAI()

    state.eid = id
    state.type = type
    state.weaponId = weaponId

    state.basePattern = {
        ...BASE,
        ...BOSS_PATTERNS[boss?.key],
        ...boss?.ai,
    }

    state.combatPhase = getBossCombatPhase(
        Health.current[id],
        Health.max[id]
    )

    state.pattern = resolveBossPattern(
        state.basePattern,
        state.combatPhase,
        weapon.category
    )

    state.movementStrategy = getBossMovementStrategy(boss?.key)
    state.orbitDirection = type % 2 ? 1 : -1
    state.aim = state.lockedAngle = Rotation[id]
}

function updateCombatPhase(id, weapon) {
    // Do not change a pattern halfway through an attack.

    if (
        state.phase === "warning" ||
        state.phase === "attack"
    ) return

    const phase = getBossCombatPhase(
        Health.current[id],
        Health.max[id]
    )

    if (phase === state.combatPhase) return

    state.combatPhase = phase

    state.pattern = resolveBossPattern(
        state.basePattern,
        phase,
        weapon.category
    )
}

// ============================================================
// AIMING
// ============================================================

function updateAim(id, playerId, weapon, dt) {
    const phase = state.phase

    if (phase === "entrance") return

    const p = state.pattern
    const projectile = weapon.category === "bullet"
    const attacking = phase === "attack"

    const lead = projectile
        ? Math.min(p.lead ?? 0, 0.6) *
          (p.predictionStrength ?? 1)
        : 0

    state.aim = aimAtPlayer(id, playerId, lead)

    const turn = attacking
        ? projectile
            ? (p.attackTurn ?? p.turn) * 0.45
            : p.attackTurn ?? 2.5
        : p.turn * (TURN_MULTIPLIERS[phase] ?? 1)

    Rotation[id] = rotateToward(
        Rotation[id],
        state.aim,
        turn * dt
    )

    if (attacking && !projectile) {
        state.lockedAngle = Rotation[id]
    }
}

// ============================================================
// STATE TRANSITIONS
// ============================================================

function enterPhase(phase, id) {
    state.phase = phase
    state.timer = 0

    if (phase === "attack") {
        state.lockedAngle = Rotation[id]
        state.shots = 0
        state.shotTimer = 0
    }

    if (phase === "recover") {
        state.cycles++

        if (Math.random() < REVERSE_CHANCE[state.combatPhase]) {
            state.orbitDirection *= -1
        }

        clearBossWeapons()
        BossAI.beamActive[id] = 0
    }
}

function canAdvance(id, weapon, distance) {
    const p = state.pattern
    const phase = state.phase
    const timer = state.timer

    if (phase === "entrance") {
        return timer >= 1.2 &&
            BossAI.decisionCooldown[id] <= 0
    }

    if (phase === "approach") {
        const reach = weapon.category === "bullet"
            ? (weapon.speed ?? 10) * (weapon.lifetime ?? 1)
            : weapon.range ?? p.range

        return timer >= 0.25 &&
            distance <= Math.min(p.range + 2, reach + 0.5)
    }

    if (phase === "attack") {
        const burstComplete =
            weapon.category !== "bullet" ||
            state.shots >= p.shots

        return timer >= p.attack && burstComplete
    }

    return timer >= p[phase]
}

// ============================================================
// MAIN CONTROLLER
// ============================================================

export function updateBossController() {
    clearBossWeapons()

    state.warning = false

    const game = useGameStore.getState()

    if (
        game.screen !== SCREEN.PLAY ||
        game.paused ||
        startState.encounterPhase !== "active"
    ) return

    const id = bossAIQuery().find(
        eid => BOSSES[BossType.typeIndex[eid]]?.isShip !== false
    )

    const playerId = playerQuery()[0]

    if (id === undefined || playerId === undefined) {
        resetBossAI()
        return
    }

    BossAI.beamActive[id] = 0

    const type = BossType.typeIndex[id]
    const weaponId = BossAI.weapon[id]

    const boss = BOSSES[type]
    const weapon = getWeapon(weaponId)

    if (
        !weapon ||
        Health.current[id] <= 0 ||
        Health.current[playerId] <= 0
    ) return

    if (
        state.eid !== id ||
        state.type !== type ||
        state.weaponId !== weaponId
    ) {
        initializeBoss(id, type, weaponId, boss, weapon)
    }

    updateCombatPhase(id, weapon)

    const dt = Math.min(Math.max(world.time.delta, 0), 0.05)

    state.frozen = StatusEffect.frozen[id] > 0

    if (
        state.frozen ||
        !Number.isFinite(dt) ||
        dt <= 0
    ) return

    BossAI.decisionCooldown[id] = Math.max(
        0,
        BossAI.decisionCooldown[id] - dt
    )

    if (!nextPhase[state.phase]) {
        enterPhase("approach", id)
    }

    state.timer += dt

    movementContext.id = id
    movementContext.playerId = playerId
    movementContext.pattern = state.pattern
    movementContext.dt = dt
    movementContext.strategy = state.movementStrategy

    const distance = steerBoss(movementContext)

    updateAim(id, playerId, weapon, dt)

    if (state.phase === "attack") {
        BossAI.beamActive[id] = 1

        context.id = id
        context.playerId = playerId
        context.weapon = weapon
        context.dt = dt

        executeBossAttack(context)

        // Damage may end the encounter or destroy the player.
        if (
            state.eid !== id ||
            startState.encounterPhase !== "active" ||
            Health.current[playerId] <= 0 ||
            useGameStore.getState().screen !== SCREEN.PLAY
        ) {
            clearBossWeapons()
            BossAI.beamActive[id] = 0
            return
        }
    }

    if (canAdvance(id, weapon, distance)) {
        enterPhase(nextPhase[state.phase], id)
    }

    updateBossTelegraph(state, id, weapon)

    BossAI.targetRotation[id] = state.aim
    BossAI.state[id] = AI_STATE[state.phase] ?? 2
}