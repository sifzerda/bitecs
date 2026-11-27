// src/screens/MenuScreen.jsx

import {
  useState,
  useEffect,
  useCallback,
  useMemo,
} from "react"
import FlightLayout2 from '../components/FlightLayout2.jsx';

export default function MenuScreen({
  onPlay,
  onSurvival,
  onLevelSelect,
  onGuns,
  onSettings,
  onHowToPlay,
  onHighscores,
}) {

  const [selected, setSelected] = useState(0);
  const items = useMemo(() => [
    ["NEW GAME", onPlay],
    ["ENDLESS SURVIVAL", onSurvival],
    ["LEVEL SELECT", onLevelSelect],
    ["GUNS", onGuns],
    ["SETTINGS", onSettings],
    ["HOW TO PLAY", onHowToPlay],
    ["HIGHSCORES", onHighscores],
  ], [onPlay, onSurvival, onLevelSelect, onGuns, onSettings, onHowToPlay, onHighscores])

  const activate = useCallback(index => { items[index]?.[1]?.() }, [items])

  useEffect(() => {
    function onKey(e) {
      const count = items.length

      if (
        e.key === "ArrowUp" || e.key === "ArrowLeft"
      ) {
        e.preventDefault()
        setSelected(s => (s - 1 + count) % count)
      }

      if (
        e.key === "ArrowDown" || e.key === "ArrowRight"
      ) {
        e.preventDefault()
        setSelected(s => (s + 1) % count)
      }

      if (e.key === "Enter") {
        e.preventDefault()
        activate(selected)
      }
    }

    window.addEventListener("keydown", onKey)

    return () => window.removeEventListener("keydown", onKey)

  }, [selected, activate, items.length])

  const btnClass = (active) => `
    cursor-pointer relative w-64 py-3 uppercase tracking-[0.45em] text-sm border transition-all duration-200
    ${active
      ? 'border-green-300 text-cyan-300 bg-cyan-500/10 shadow-[0_0_18px_rgba(0,255,255,0.35)]'
      : 'border-[#39ff14]/40 text-[#39ff14]/70 bg-black/40'
    }
  `;

  return (
    <FlightLayout2 title="ASTEROIDS" footer="SECTOR CLEAR">
      {/* ================= RADAR BACKGROUND ================= */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0 opacity-80">
        <div className="radar-sweep absolute w-105 h-105 rounded-full overflow-hidden opacity-80">
          <div className="absolute inset-0 bg-[conic-gradient(from_0deg,rgba(0,255,255,0.0),rgba(0,255,255,0.18),rgba(0,255,255,0.0))]" />
        </div>

        <div className="absolute w-105 h-105">
          <div className="blip blip1" />
          <div className="blip blip2" />
          <div className="blip blip3" />
          <div className="blip blip4" />
        </div>

        <div className="absolute w-105 h-105 rounded-full border border-green-500/40" />
        <div className="absolute w-75 h-75 rounded-full border border-green-500/40" />
        <div className="absolute w-45 h-45 rounded-full border border-green-500/40" />

        <div className="absolute w-105 h-px bg-cyan-400/5" />
        <div className="absolute w-px h-05 bg-cyan-400/5" />
      </div>

      {/* ================= MENU ================= */}
      <div className="relative z-10 mt-10 flex flex-col items-center gap-3 font-mono">
        {items.map(([label], i) => {
          const active = selected === i

          return (
            <button
              key={label}
              type="button"
              onClick={() => activate(i)}
              onMouseEnter={() => setSelected(i)}
              className={btnClass(active)}
            >
              {label}

              {active && (
                <span className="absolute -left-4 top-1/2 -translate-y-1/2 animate-pulse text-cyan-300">
                  ▶
                </span>
              )}
            </button>
          )
        })}
      </div>
    </FlightLayout2>
  );
}