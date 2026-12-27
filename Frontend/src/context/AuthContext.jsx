import { createContext, useContext, useEffect, useState } from "react";
import { apiFetch } from "../lib/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(() => localStorage.getItem("token"));
    const [loading, setLoading] = useState(true);

    // Restore session on refresh via Bearer token OR httpOnly cookie
    useEffect(() => {
        let active = true;

        apiFetch("/api/auth/me")
            .then((data) => {
                if (!active) return;
                setUser(data.user);
            })
            .catch((err) => {
                if (!active) return;
                // Only clear stored credentials on a confirmed 401 — never wipe session on offline/network errors
                if (err?.status === 401) {
                    localStorage.removeItem("token");
                    setToken(null);
                    setUser(null);
                }
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, []);

    function saveSession(data) {
        localStorage.setItem("token", data.token);
        setToken(data.token);
        setUser(data.user);
        return data.user;
    }

    async function signup({ name, email, password }) {
        const data = await apiFetch("/api/auth/signup", {
            method: "POST",
            body: JSON.stringify({ name, email, password }),
        });
        return saveSession(data);
    }

    async function login({ email, password }) {
        const data = await apiFetch("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({ email, password }),
        });
        return saveSession(data);
    }

    async function logout() {
        try {
            await apiFetch("/api/auth/logout", { method: "POST" });
        } catch {
            // Clear local session even if server cookie clear fails
        } finally {
            localStorage.removeItem("token");
            setToken(null);
            setUser(null);
        }
    }

    async function updateProfile({ name, avatar }) {
        const data = await apiFetch("/api/auth/me", {
            method: "PATCH",
            body: JSON.stringify({ name, avatar }),
        });
        setUser(data.user);
        return data.user;
    }

    return (
        <AuthContext.Provider
            value={{
                user,
                token,
                loading,
                isAuthenticated: Boolean(user),
                signup,
                login,
                logout,
                updateProfile,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error("useAuth must be used inside an AuthProvider");
    }
    return context;
}
