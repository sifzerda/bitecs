// src/pages/ShipLab.jsx

import { useState } from "react"

const PIXELS_PER_UNIT = 65
const BASE_SCALE = 1 / 280

const SHIPS = [
    ["player", "Player", "00_player", 638, 640],
  
 
 
 
    ["lasergun", "Laser", "08_lasergunboss", 631, 896],
    ["plasmagun", "Plasma", "09_plasmagunboss", 664, 832],
]

const DEFAULT_SIZES = Object.fromEntries(
    SHIPS.map(([key]) => [key, 1])
)

function Slider({ label, value, onChange, min = 0.25, max = 2 }) {
    return (
        <label className="flex flex-col gap-2 text-sm">
            <div className="flex justify-between">
                <span>{label}</span>
                <span className="text-cyan-300">
                    {value.toFixed(2)}x
                </span>
            </div>

            <input
                type="range"
                min={min}
                max={max}
                step={0.01}
                value={value}
                onChange={e => onChange(Number(e.target.value))}
                className="w-full accent-cyan-400"
            />
        </label>
    )
}

function ShipCard({
    ship,
    size,
    globalScale,
    zoom,
    showGrid,
    showBounds,
    showOriginal,
    onChange,
}) {
    const [key, name, filename, width, height] = ship

    const scale = BASE_SCALE * globalScale * size

    const worldWidth = width * scale
    const worldHeight = height * scale

    const pixels = PIXELS_PER_UNIT * zoom

    const displayWidth = worldWidth * pixels
    const displayHeight = worldHeight * pixels

    const gridStyle = showGrid
        ? {
            backgroundImage: `
                linear-gradient(#ffffff0c 1px, transparent 1px),
                linear-gradient(90deg, #ffffff0c 1px, transparent 1px)
            `,
            backgroundSize: `${pixels}px ${pixels}px`,
            backgroundPosition: "center",
        }
        : {}

    return (
        <div className="min-w-0 border border-cyan-900 rounded-xl overflow-hidden bg-[#0b101b]">

            <header className="flex justify-between items-center px-4 py-3 border-b border-cyan-900">
                <h2 className="text-sm font-semibold text-cyan-300">
                    {name}
                </h2>

                <span className="text-xs text-gray-500">
                    {filename.slice(0, 2)}
                </span>
            </header>

            <div
                className="relative h-80 flex items-center justify-center overflow-hidden bg-[#050810]"
                style={gridStyle}
            >
                {/* Centre axes */}

                {showGrid && (
                    <>
                        <div className="absolute w-full h-px bg-cyan-400/20" />
                        <div className="absolute h-full w-px bg-cyan-400/20" />
                    </>
                )}

                {/* Original ship outline */}

                {showOriginal && (
                    <div
                        className="absolute border border-dashed border-yellow-400/70"
                        style={{
                            width: width * BASE_SCALE * pixels,
                            height: height * BASE_SCALE * pixels,
                        }}
                    />
                )}

                {/* Actual ship */}

                <div
                    className="relative shrink-0"
                    style={{
                        width: displayWidth,
                        height: displayHeight,
                    }}
                >
                    <img
                        src={`/ships_webP/${filename}.webp`}
                        alt={name}
                        draggable={false}
                        className="w-full h-full select-none"
                    />

                    {showBounds && (
                        <div className="absolute inset-0 border border-green-400/70 pointer-events-none" />
                    )}
                </div>

                <span className="absolute bottom-2 right-3 text-[10px] text-gray-500">
                    1 grid square = 1 world unit
                </span>
            </div>

            <div className="p-4 flex flex-col gap-4">

                <Slider
                    label="Ship size"
                    value={size}
                    onChange={value => onChange(key, value)}
                />

                <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-white/5 p-2 rounded">
                        <div className="text-gray-500">Width</div>
                        <div className="text-cyan-300">
                            {worldWidth.toFixed(3)}
                        </div>
                    </div>

                    <div className="bg-white/5 p-2 rounded">
                        <div className="text-gray-500">Height</div>
                        <div className="text-cyan-300">
                            {worldHeight.toFixed(3)}
                        </div>
                    </div>
                </div>

                <button
                    onClick={() => onChange(key, 1)}
                    className="border border-gray-700 rounded py-1 text-xs hover:bg-white/10 cursor-pointer"
                >
                    Reset ship
                </button>

            </div>
        </div>
    )
}

function Toggle({ label, checked, onChange }) {
    return (
        <label className="flex items-center gap-2 cursor-pointer text-xs">
            <input
                type="checkbox"
                checked={checked}
                onChange={e => onChange(e.target.checked)}
                className="accent-cyan-400"
            />
            {label}
        </label>
    )
}

export default function ShipLab() {
    const [sizes, setSizes] = useState({ ...DEFAULT_SIZES })

    const [globalScale, setGlobalScale] = useState(1)
    const [zoom, setZoom] = useState(1)

    const [showGrid, setShowGrid] = useState(true)
    const [showBounds, setShowBounds] = useState(false)
    const [showOriginal, setShowOriginal] = useState(false)

    const [columns, setColumns] = useState(5)
    const [copied, setCopied] = useState(false)

    function changeSize(key, value) {
        setSizes(previous => ({
            ...previous,
            [key]: value,
        }))
    }

    function reset() {
        setSizes({ ...DEFAULT_SIZES })
        setGlobalScale(1)
    }

    function normalizeShips(targetWidth = 2.5) {
        setSizes(Object.fromEntries(
            SHIPS.map(([key, , , width]) => [
                key,
                targetWidth / (width * BASE_SCALE * globalScale),
            ])
        ))
    }

    const configuration = [
        `const GLOBAL_SCALE = ${globalScale.toFixed(2)}`,
        `const SHIP_SCALE = GLOBAL_SCALE / 280`,
        "",
        "export const SHIP_SIZES = {",
        ...SHIPS.map(([key]) =>
            `    ${key}: ${sizes[key].toFixed(4)},`
        ),
        "}",
    ].join("\n")

    async function copyConfiguration() {
        try {
            await navigator.clipboard.writeText(configuration)

            setCopied(true)

            setTimeout(() => setCopied(false), 1500)
        } catch {
            setCopied(false)
        }
    }

    return (
        <main className="fixed inset-0 z-[100] overflow-y-auto overflow-x-hidden bg-[#050810] text-gray-200 font-mono p-5">

            <header className="mb-6 flex items-center justify-between gap-4">

                <div>
                    <h1 className="text-2xl text-cyan-300 font-bold">
                        Ship Size Lab
                    </h1>

                    <p className="text-xs text-gray-500 mt-1">
                        Temporary ship dimension editor
                    </p>
                </div>

                <a
                    href="/"
                    className="border border-cyan-700 px-4 py-2 rounded text-sm hover:bg-cyan-900/30"
                >
                    Back to game
                </a>

            </header>

            {/* Global controls */}

            <div className="sticky top-0 z-50 bg-[#0b101b] border border-cyan-900 rounded-xl p-4 mb-6">

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                    <Slider
                        label="Global ship scale"
                        value={globalScale}
                        onChange={setGlobalScale}
                    />

                    <Slider
                        label="Preview zoom"
                        value={zoom}
                        onChange={setZoom}
                        min={0.25}
                        max={2}
                    />

                    <label className="flex flex-col gap-2 text-sm">
                        Columns

                        <select
                            value={columns}
                            onChange={e => setColumns(Number(e.target.value))}
                            className="bg-[#050810] border border-gray-700 rounded p-2"
                        >
                            <option value={2}>2 columns</option>
                            <option value={3}>3 columns</option>
                            <option value={4}>4 columns</option>
                            <option value={5}>5 columns</option>
                        </select>
                    </label>

                </div>

                <div className="flex flex-wrap items-center gap-5 mt-5">

                    <Toggle
                        label="Reference grid"
                        checked={showGrid}
                        onChange={setShowGrid}
                    />

                    <Toggle
                        label="Ship bounds"
                        checked={showBounds}
                        onChange={setShowBounds}
                    />

                    <Toggle
                        label="Original dimensions"
                        checked={showOriginal}
                        onChange={setShowOriginal}
                    />

                </div>

                <div className="flex flex-wrap gap-3 mt-5">

                    <button
                        onClick={reset}
                        className="border border-gray-600 rounded px-4 py-2 text-xs hover:bg-white/10 cursor-pointer"
                    >
                        Reset all
                    </button>

                    <button
                        onClick={() => normalizeShips()}
                        className="border border-yellow-600 text-yellow-300 rounded px-4 py-2 text-xs hover:bg-yellow-900/30 cursor-pointer"
                    >
                        Equal ship widths
                    </button>

                    <button
                        onClick={copyConfiguration}
                        className="border border-green-500 text-green-400 rounded px-4 py-2 text-xs hover:bg-green-900/30 cursor-pointer"
                    >
                        {copied ? "Copied!" : "Copy configuration"}
                    </button>

                </div>

            </div>

            {/* Ship previews */}

            <div
                className="grid gap-4"
                style={{
                    gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                }}
            >
                {SHIPS.map(ship => (
                    <ShipCard
                        key={ship[0]}
                        ship={ship}
                        size={sizes[ship[0]]}
                        globalScale={globalScale}
                        zoom={zoom}
                        showGrid={showGrid}
                        showBounds={showBounds}
                        showOriginal={showOriginal}
                        onChange={changeSize}
                    />
                ))}
            </div>

            {/* Generated configuration */}

            <section className="mt-6 border border-cyan-900 rounded-xl bg-[#0b101b] p-5">

                <h2 className="text-cyan-300 mb-4">
                    Generated configuration
                </h2>

                <pre className="text-sm text-green-300 overflow-auto leading-relaxed">
                    {configuration}
                </pre>

            </section>

        </main>
    )
}