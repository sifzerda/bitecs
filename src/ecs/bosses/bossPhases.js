// src/ecs/bosses/bossPhases.js

export const BOSS_COMBAT_PHASE = Object.freeze({
    ONE: 1,
    TWO: 2,
    THREE: 3,
})

const DEFAULT_THRESHOLDS = [0.7, 0.35]
const MIN_WARNING = 0.28
const MIN_RECOVERY = 0.55
const MIN_GAP = 1 / 60

const PHASE_MODIFIERS = [
    null,

    {
        speed: 1,
        warning: 1,
        attack: 1,
        recover: 1,
        shots: 0,
        gap: 1,
        sweep: 1,
    },

    {
        speed: 1.12,
        warning: 0.92,
        attack: 1.1,
        recover: 0.9,
        shots: 1,
        gap: 0.9,
        sweep: 1.25,
    },

    {
        speed: 1.25,
        warning: 0.85,
        attack: 1.2,
        recover: 0.8,
        shots: 2,
        gap: 0.8,
        sweep: 1.5,
    },
]

export function getBossCombatPhase(
    currentHealth,
    maxHealth,
    thresholds = DEFAULT_THRESHOLDS
) {
    if (!(maxHealth > 0)) return 1

    const ratio = currentHealth / maxHealth

    if (ratio <= thresholds[1]) return 3
    if (ratio <= thresholds[0]) return 2

    return 1
}

export function getPhaseModifiers(phase) {
    return PHASE_MODIFIERS[phase] ?? PHASE_MODIFIERS[1]
}

export function resolveBossPattern(
    base,
    phase,
    category = "bullet"
) {
    const m = getPhaseModifiers(phase)

    const projectile = category === "bullet"

    const shots = Math.max(
        1,
        Math.floor(base.shots + (projectile ? m.shots : 0))
    )

    const gap = Math.max(
        MIN_GAP,
        base.gap * m.gap
    )

    const burstDuration = projectile
        ? (shots - 1) * gap + MIN_GAP * 2
        : 0

    return {
        ...base,

        speed: base.speed * m.speed,

        warning: Math.max(
            MIN_WARNING,
            base.warning * m.warning
        ),

        attack: Math.max(
            base.attack * m.attack,
            burstDuration
        ),

        recover: Math.max(
            MIN_RECOVERY,
            base.recover * m.recover
        ),

        shots,
        gap,

        sweep: base.sweep * m.sweep,
    }
}