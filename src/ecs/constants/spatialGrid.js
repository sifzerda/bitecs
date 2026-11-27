// src/ecs/constants/spatialGrid.js

import {
    Position,
    Health,
    Asteroid,
} from "./components.js"

const CELL_SIZE = 4
const EPSILON = 1e-9
const STRIDE = Position.x.length

const grid = new Map()
const activeBuckets = []

const asteroids = []

const stamps = new Uint32Array(STRIDE)
const versions = new Uint32Array(STRIDE)

const pairs = new Set()

let queryStamp = 0

const cell = value => Math.floor(value / CELL_SIZE)

function key(x, y) {
    return (
        x >= -32768 && x < 32768 &&
        y >= -32768 && y < 32768
    )
        ? (x + 32768) * 65536 + y + 32768
        : `${x},${y}`
}

function validAsteroid(id) {
    return (
        Asteroid.active[id] === 1 &&
        Health.current[id] > 0 &&
        Asteroid.spawnVersion[id] === versions[id]
    )
}

function nextStamp() {
    queryStamp = (queryStamp + 1) >>> 0

    if (queryStamp === 0) {
        stamps.fill(0)
        queryStamp = 1
    }

    return queryStamp
}

function insertCell(x, y, id) {
    const k = key(x, y)

    let bucket = grid.get(k)

    if (!bucket) {
        bucket = []
        grid.set(k, bucket)
    }

    if (bucket.length === 0) {
        activeBuckets.push(bucket)
    }

    bucket.push(id)
}

function visitCells(x, y, radius, callback) {
    const minX = cell(x - radius)
    const maxX = cell(x + radius)
    const minY = cell(y - radius)
    const maxY = cell(y + radius)

    const stamp = nextStamp()

    for (let cy = minY; cy <= maxY; cy++) {
        for (let cx = minX; cx <= maxX; cx++) {
            const bucket = grid.get(key(cx, cy))

            if (!bucket) continue

            for (const id of bucket) {
                if (stamps[id] === stamp) continue

                stamps[id] = stamp

                if (!validAsteroid(id)) continue

                if (callback(id) === false) return
            }
        }
    }
}

// ============================================================
// GRID LIFECYCLE
// ============================================================

export function clearSpatialGrids() {
    for (const bucket of activeBuckets) {
        bucket.length = 0
    }

    activeBuckets.length = 0
    asteroids.length = 0
}

export function insertAsteroid(id) {
    if (
        Asteroid.active[id] !== 1 ||
        Health.current[id] <= 0
    ) {
        return
    }

    const x = Position.x[id]
    const y = Position.y[id]
    const radius = Asteroid.radius[id]

    if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        !Number.isFinite(radius) ||
        radius < 0
    ) {
        return
    }

    versions[id] = Asteroid.spawnVersion[id]

    asteroids.push(id)

    const minX = cell(x - radius)
    const maxX = cell(x + radius)
    const minY = cell(y - radius)
    const maxY = cell(y + radius)

    for (let cy = minY; cy <= maxY; cy++) {
        for (let cx = minX; cx <= maxX; cx++) {
            insertCell(cx, cy, id)
        }
    }
}

// ============================================================
// RADIUS QUERY
// ============================================================

export function forEachAsteroidNear(x, y, radius, callback) {
    if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        !Number.isFinite(radius) ||
        radius < 0
    ) {
        return
    }

    visitCells(x, y, radius, id => {
        const dx = Position.x[id] - x
        const dy = Position.y[id] - y
        const reach = radius + Asteroid.radius[id]

        if (dx * dx + dy * dy > reach * reach) return

        return callback(id)
    })
}

// ============================================================
// RAYCAST
// ============================================================

export function raycastAsteroids(x, y, directionX, directionY, range) {
    if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        !Number.isFinite(range) ||
        range < 0
    ) {
        return null
    }

    const length = Math.hypot(directionX, directionY)

    if (!Number.isFinite(length) || length <= EPSILON) {
        return null
    }

    const dx = directionX / length
    const dy = directionY / length

    let bestId = -1
    let bestT = range

    for (const id of asteroids) {
        if (!validAsteroid(id)) continue

        const ox = Position.x[id] - x
        const oy = Position.y[id] - y

        const radius = Asteroid.radius[id]
        const radiusSq = radius * radius
        const centerSq = ox * ox + oy * oy

        const projection = ox * dx + oy * dy

        if (
            projection < -radius ||
            projection > bestT + radius
        ) {
            continue
        }

        const perpendicularSq = Math.max(
            0,
            centerSq - projection * projection
        )

        if (perpendicularSq > radiusSq) continue

        const t = centerSq <= radiusSq
            ? 0
            : projection - Math.sqrt(radiusSq - perpendicularSq)

        if (t < 0 || t > bestT) continue

        bestId = id
        bestT = t

        if (t === 0) break
    }

    return bestId === -1
        ? null
        : {
            id: bestId,
            t: bestT,
            x: x + dx * bestT,
            y: y + dy * bestT,
        }
}

// ============================================================
// CONE QUERY
// ============================================================

export function forEachAsteroidInCone(
    x,
    y,
    directionX,
    directionY,
    angle,
    range,
    callback
) {
    if (!Number.isFinite(angle)) return

    const length = Math.hypot(directionX, directionY)

    if (!Number.isFinite(length) || length <= EPSILON) {
        return
    }

    const dx = directionX / length
    const dy = directionY / length

    const halfAngle = Math.min(
        Math.PI,
        Math.max(0, angle * 0.5)
    )

    forEachAsteroidNear(x, y, range, id => {
        const tx = Position.x[id] - x
        const ty = Position.y[id] - y

        const radius = Asteroid.radius[id]
        const distanceSq = tx * tx + ty * ty

        if (distanceSq <= radius * radius) {
            return callback(id)
        }

        const distance = Math.sqrt(distanceSq)

        const extra = Math.asin(
            Math.min(1, radius / distance)
        )

        const limit = Math.cos(
            Math.min(Math.PI, halfAngle + extra)
        )

        if ((tx * dx + ty * dy) / distance < limit) {
            return
        }

        return callback(id)
    })
}

// ============================================================
// COLLISION PAIRS
// ============================================================

export function forEachAsteroidPair(callback) {
    pairs.clear()

    for (const bucket of activeBuckets) {
        for (let i = 0; i < bucket.length; i++) {
            const a = bucket[i]

            if (!validAsteroid(a)) continue

            for (let j = i + 1; j < bucket.length; j++) {
                const b = bucket[j]

                if (a === b || !validAsteroid(b)) continue

                const pair = a < b
                    ? a * STRIDE + b
                    : b * STRIDE + a

                if (pairs.has(pair)) continue

                pairs.add(pair)

                callback(a, b)

                if (!validAsteroid(a)) break
            }
        }
    }
}