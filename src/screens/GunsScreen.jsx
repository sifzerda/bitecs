// src/screens/GunsScreen.jsx

import { useState } from "react"
import { useGameStore, SCREEN } from "../../store/gameStore.js"
import { startState } from "../state/startState.js"
import { WEAPONS, getPlayerWeapon, EMPTY_UPGRADES, MAX_UPGRADE_LEVEL, getUpgradeCost } from "../ecs/weapons/config/weapons.js"
import { getGunTypeByWeaponId } from "../ecs/weapons/config/gunConfigs.js"
import FlightLayout2 from "../components/FlightLayout2.jsx"
import { ScreenActions, useScreenKeys } from "../components/ScreenActions.jsx"

const SPECIAL_LABELS = {
    raygun: "Projectile velocity",
    shotgun: "Tighter spread",
    machinegun: "Projectile velocity",
    cryocannon: "Freeze duration",
    grenadegun: "Explosion radius",
    acidsprayer: "Corrosion damage",
    missilegun: "Homing turn rate",
    flamethrower: "Burn damage",
    lasergun: "Additional damage",
    plasmagun: "Additional damage",
}

function UpgradeRow({
    label,
    description,
    level,
    points,
    onUpgrade,
}) {
    const maxed = level >= MAX_UPGRADE_LEVEL
    const cost = getUpgradeCost(level)

    return (
        <div className="space-y-2 rounded border border-cyan-400/20 bg-black/20 p-3">

            <div className="flex items-center justify-between">
                <span className="text-cyan-200">
                    {label}
                </span>

                <span className="text-xs text-white/50">
                    {level}/{MAX_UPGRADE_LEVEL}
                </span>
            </div>

            <p className="text-xs text-white/50">
                {description}
            </p>

            <div className="flex gap-1">
                {Array.from({
                    length: MAX_UPGRADE_LEVEL,
                }, (_, i) => (
                    <div
                        key={i}
                        className={`h-1.5 flex-1 rounded ${
                            i < level
                                ? "bg-cyan-400"
                                : "bg-white/10"
                        }`}
                    />
                ))}
            </div>

            <button
                type="button"
                disabled={maxed || points < cost}
                onClick={onUpgrade}
                className="w-full rounded border border-cyan-400/30 py-2 text-xs text-cyan-200 transition hover:bg-cyan-400/10 disabled:cursor-not-allowed disabled:opacity-30"
            >
                {maxed
                    ? "MAXIMUM LEVEL"
                    : `UPGRADE — ${cost} PT`}
            </button>

        </div>
    )
}

export function GunsScreen({ onBack }) {
    const unlocked = useGameStore(s => s.unlockedWeapons)
    const pending = useGameStore(s => s.pendingUnlockWeapon)
    const points = useGameStore(s => s.upgradePoints)
    const allUpgrades = useGameStore(s => s.weaponUpgrades)
    const upgradeWeapon = useGameStore(s => s.upgradeWeapon)

    const [selected, setSelected] = useState(() => pending ?? startState.currentWeapon)

    const gun = getGunTypeByWeaponId(selected)
    const weapon = getPlayerWeapon(selected)
    const available = unlocked.includes(selected)
    const upgrades = allUpgrades[selected] ?? EMPTY_UPGRADES
    const projectile = weapon.category === "bullet"

    function back() {
        if (onBack) {
            onBack()
        } else {
            useGameStore
                .getState()
                .setScreen(SCREEN.MENU)
        }
    }

    function equip() {
        if (!available) return

        startState.currentWeapon = selected
        back()
    }

    useScreenKeys({
        escape: back,
        backspace: back,
        enter: equip,
    })

    const upgradeOptions = [
        {
            key: "power",
            label: "POWER",
            description: "Direct damage +15% per level",
        },
        {
            key: "performance",
            label: "PERFORMANCE",
            description: projectile
                ? "Firing frequency +12% per level"
                : "Range +10% per level",
        },
        {
            key: "specialization",
            label: "SPECIALIZATION",
            description: SPECIAL_LABELS[weapon.name],
        },
    ]

    return (
        <FlightLayout2
            title="GUNS"
            footer="ARMOURY"
            size="2xl"
            centered={false}
            scrollable
        >
            <div className="mx-auto max-w-5xl font-mono text-white/80">

                <div className="mb-6 flex items-center justify-between border-b border-white/10 pb-4">

                    <span className="text-xs text-white/50">
                        WEAPON UPGRADES
                    </span>

                    <span className="text-yellow-300">
                        {points} UPGRADE POINTS
                    </span>

                </div>

                <div className="grid gap-8 md:grid-cols-2">

                    <div className="grid auto-rows-min grid-cols-3 gap-2">

                        {WEAPONS.map(w => {
                            const g = getGunTypeByWeaponId(w.id)
                            const open = unlocked.includes(w.id)
                            const levels = allUpgrades[w.id] ?? EMPTY_UPGRADES
                            const total = levels.power + levels.performance + levels.specialization

                            return (
                                <button
                                    key={w.id}
                                    type="button"
                                    onClick={() =>
                                        setSelected(w.id)
                                    }
                                    aria-pressed={
                                        selected === w.id
                                    }
                                    className={`border p-3 text-xs ${
                                        selected === w.id
                                            ? "border-cyan-200 bg-cyan-500/10"
                                            : "border-white/20"
                                    }`}
                                >

                                    <img
                                        src={g.svg}
                                        alt=""
                                        className={`h-12 w-full object-contain ${
                                            open
                                                ? ""
                                                : "brightness-0"
                                        }`}
                                    />

                                    <span>{g.name}</span>

                                    <span className="mt-1 block text-yellow-200">
                                        {!open
                                            ? "LOCKED"
                                            : pending === w.id
                                                ? "NEW"
                                                : total > 0
                                                    ? `MK ${total + 1}`
                                                    : ""}
                                    </span>

                                </button>
                            )
                        })}

                    </div>

                    <section className="space-y-4">

                        <img
                            src={gun.svg}
                            alt={gun.name}
                            className={`h-32 w-full object-contain ${
                                available
                                    ? ""
                                    : "brightness-0"
                            }`}
                        />

                        <h2 className="text-xl text-cyan-300">
                            {gun.name}
                        </h2>

                        <p className="text-sm leading-relaxed">
                            {gun.description}
                        </p>

                        {available ? (
                            <>
                                <div className="grid grid-cols-2 gap-3 rounded border border-white/10 p-3">

                                    <div>
                                        <p className="text-xs text-white/40">
                                            {projectile
                                                ? "DAMAGE"
                                                : "DAMAGE / SEC"}
                                        </p>

                                        <p className="text-lg">
                                            {weapon.directDamage.toFixed(1)}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs text-white/40">
                                            {projectile
                                                ? "FIRE INTERVAL"
                                                : "RANGE"}
                                        </p>

                                        <p className="text-lg">
                                            {projectile
                                                ? `${weapon.fireRate.toFixed(2)}s`
                                                : weapon.range.toFixed(1)}
                                        </p>
                                    </div>

                                </div>

                                {upgradeOptions.map(option => (
                                    <UpgradeRow
                                        key={option.key}
                                        label={option.label}
                                        description={option.description}
                                        level={upgrades[option.key]}
                                        points={points}
                                        onUpgrade={() =>
                                            upgradeWeapon(
                                                selected,
                                                option.key
                                            )
                                        }
                                    />
                                ))}
                            </>
                        ) : (
                            <p className="border border-yellow-400/20 p-3 text-xs text-yellow-200">
                                Defeat its boss to unlock this weapon.
                            </p>
                        )}

                        <ScreenActions items={[
                            {
                                label: "Equip",
                                action: equip,
                                disabled: !available,
                            },
                            {
                                label: "Back",
                                action: back,
                            },
                        ]} />

                    </section>

                </div>

            </div>
        </FlightLayout2>
    )
}