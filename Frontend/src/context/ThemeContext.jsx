import { createContext, useContext, useEffect, useState } from "react";

const STORAGE_KEY = "krikbuzz-theme";
const ThemeContext = createContext(null);

function resolveTheme(choice) {
    if (choice === "light" || choice === "dark") return choice;
    if (typeof window !== "undefined" && window.matchMedia) {
        return window.matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light";
    }
    return "light";
}

function applyTheme(resolved) {
    if (typeof document === "undefined") return;
    document.documentElement.setAttribute("data-theme", resolved);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
        meta.setAttribute("content", resolved === "light" ? "#F5EFE3" : "#101815");
    }
}

export function ThemeProvider({ children }) {
    const [theme, setThemeState] = useState(() => {
        try {
            return localStorage.getItem(STORAGE_KEY) || "light";
        } catch {
            return "light";
        }
    });

    const [resolvedTheme, setResolvedTheme] = useState(() => resolveTheme(theme));

    useEffect(() => {
        const next = resolveTheme(theme);
        setResolvedTheme(next);
        applyTheme(next);

        try {
            localStorage.setItem(STORAGE_KEY, theme);
        } catch {
            // Ignore storage errors in restricted browsing modes
        }

        if (theme !== "system" || !window.matchMedia) return;

        const media = window.matchMedia("(prefers-color-scheme: light)");
        const onChange = () => {
            const updated = media.matches ? "light" : "dark";
            setResolvedTheme(updated);
            applyTheme(updated);
        };
        media.addEventListener("change", onChange);
        return () => media.removeEventListener("change", onChange);
    }, [theme]);

    function setTheme(nextChoice) {
        if (["light", "dark", "system"].includes(nextChoice)) {
            setThemeState(nextChoice);
        }
    }

    function toggleTheme() {
        setThemeState(resolvedTheme === "dark" ? "light" : "dark");
    }

    return (
        <ThemeContext.Provider
            value={{ theme, resolvedTheme, setTheme, toggleTheme }}
        >
            {children}
        </ThemeContext.Provider>
    );
}

export function useTheme() {
    const ctx = useContext(ThemeContext);
    if (!ctx) {
        throw new Error("useTheme must be used inside a ThemeProvider");
    }
    return ctx;
}
