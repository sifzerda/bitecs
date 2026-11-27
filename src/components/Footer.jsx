// src/components/Footer.jsx

export function Footer() {
    return (
        <footer className="relative z-50 w-full bg-[#0a0a14] border-t border-green-400/30 font-mono">
            <div className="max-w-5xl mx-auto px-6 py-1 flex items-center justify-between">

                <span className="text-xs tracking-widest uppercase text-white">
                    sifzerda © 2026
                </span>

                <a
                    href="https://github.com/sifzerda"
                    title="GitHub"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-white hover:text-green-400 transition-colors uppercase tracking-widest text-xs"
                >
                    GitHub
                </a>

            </div>
        </footer>
    )
}