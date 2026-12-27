import { BrandLogo } from "./BrandLogo.jsx";

const LINKS = [
    { label: "Portfolio", href: "https://moriaryan.vercel.app" },
    { label: "Resume", href: "https://moriaryan.vercel.app/resume" },
    { label: "GitHub", href: "https://github.com/MoriAryan" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/mori-aryan" },
    { label: "Email", href: "mailto:moriaryan2024@gmail.com" },
];

export function MakerFooter({ onReplayIntro = null }) {
    return (
        <footer className="kb-ticket-rule mt-6 pt-5 pb-3 text-xs text-kb-muted">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                {/* Brand + optional replay */}
                <div className="flex flex-wrap items-center gap-3">
                    <BrandLogo size="sm" />
                    {onReplayIntro && (
                        <button
                            type="button"
                            onClick={onReplayIntro}
                            className="font-mono text-[10px] uppercase tracking-wider text-kb-muted underline decoration-kb-border-strong underline-offset-4 transition hover:text-kb-ink"
                        >
                            Replay intro
                        </button>
                    )}
                </div>

                {/* Aryan's personal signature with his real "A" insignia */}
                <a
                    href="https://moriaryan.vercel.app"
                    target="_blank"
                    rel="noreferrer"
                    className="group inline-flex items-center gap-2 text-xs text-kb-ink-soft transition hover:text-kb-ink"
                >
                    <img
                        src="/aryan-a.png"
                        alt="Mori Aryan insignia"
                        width={22}
                        height={22}
                        className="h-5.5 w-5.5 shrink-0 object-contain transition duration-300 group-hover:scale-110 group-hover:rotate-[-4deg]"
                    />
                    <span>
                        Made with love &amp; lots of caffeine by{" "}
                        <strong className="font-display text-sm font-extrabold tracking-tight text-kb-ink group-hover:text-kb-cherry">
                            Mori Aryan
                        </strong>
                    </span>
                </a>
            </div>

            <nav
                aria-label="Creator links"
                className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]"
            >
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                    {LINKS.map((link) => (
                        <a
                            key={link.label}
                            href={link.href}
                            target={link.href.startsWith("http") ? "_blank" : undefined}
                            rel={link.href.startsWith("http") ? "noreferrer" : undefined}
                            className="font-mono text-[10.5px] font-medium uppercase tracking-wider text-kb-muted transition hover:text-kb-turf"
                        >
                            {link.label}
                        </a>
                    ))}
                </div>
                <span className="font-mono text-[10px] text-kb-muted/80">
                    Day &amp; Night modes · Live T20 demo
                </span>
            </nav>
        </footer>
    );
}
