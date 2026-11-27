// src/state/highscores.js

const KEYS = {
    campaign: "asteroids.highscores.v1",
    survival: "asteroids.survival.highscores.v1",
}

const MAX_RECORDS = 10

function getKey(mode) {
    return KEYS[mode] ?? KEYS.campaign
}

export function getHighscores(mode = "campaign") {
    try {
        const rows = JSON.parse(
            localStorage.getItem(getKey(mode))
        )

        if (!Array.isArray(rows)) return []

        return rows
            .filter(row =>
                row &&
                Number.isFinite(row.score) &&
                Number.isInteger(row.level) &&
                typeof row.id === "string" &&
                (
                    mode !== "survival" ||
                    (
                        Number.isInteger(row.round) &&
                        row.round > 0
                    )
                )
            )
            .sort((a, b) =>
                b.score - a.score ||
                (b.round ?? 0) - (a.round ?? 0)
            )
            .slice(0, MAX_RECORDS)

    } catch {
        return []
    }
}

export function recordHighscore({
    id,
    score,
    level,
    mode = "campaign",
    round = null,
    outcome = "destroyed",
}) {
    if (
        !Number.isFinite(score) ||
        score <= 0
    ) {
        return true
    }

    if (
        typeof id !== "string" ||
        !Number.isInteger(level) ||
        (
            mode === "survival" &&
            (!Number.isInteger(round) || round < 1)
        )
    ) {
        return false
    }

    const rows = getHighscores(mode)

    if (rows.some(row => row.id === id)) {
        return true
    }

    rows.push({
        id,
        score: Math.trunc(score),
        level,
        mode,
        round,
        outcome,
        date: new Date().toISOString(),
    })

    rows.sort((a, b) =>
        b.score - a.score ||
        (b.round ?? 0) - (a.round ?? 0)
    )

    try {
        localStorage.setItem(
            getKey(mode),
            JSON.stringify(
                rows.slice(0, MAX_RECORDS)
            )
        )

        return true

    } catch {
        return false
    }
}