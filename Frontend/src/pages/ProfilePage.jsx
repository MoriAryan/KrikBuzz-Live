import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useTheme } from "../context/ThemeContext.jsx";
import { useBoot } from "../context/BootContext.jsx";
import { apiFetch } from "../lib/api.js";
import { AVATAR_OPTIONS, Avatar } from "../components/Avatar.jsx";

const THEME_MODES = [
    { id: "light", label: "Light", note: "Matchday paper" },
    { id: "dark", label: "Dark", note: "Floodlights" },
    { id: "system", label: "System", note: "Auto sync" },
];

export function ProfilePage() {
    const { user, loading: authLoading, updateProfile, logout } = useAuth();
    const { theme, setTheme } = useTheme();
    const { markAppReady } = useBoot();
    const navigate = useNavigate();

    const [name, setName] = useState("");
    const [avatar, setAvatar] = useState("turf-crease");
    const [saving, setSaving] = useState(false);
    const [saveMessage, setSaveMessage] = useState("");
    const [saveError, setSaveError] = useState("");

    const [stats, setStats] = useState({
        totalPoints: 0,
        rank: null,
        exact: 0,
        adjacent: 0,
        totalPicks: 0,
        recentPicks: [],
    });
    const [statsLoading, setStatsLoading] = useState(true);

    const [alertsEnabled, setAlertsEnabled] = useState(() => {
        try {
            return localStorage.getItem("krikbuzz:wicketAlerts") === "1";
        } catch {
            return false;
        }
    });

    useEffect(() => {
        if (user) {
            setName(user.name || "");
            setAvatar(user.avatar || "turf-crease");
        }
    }, [user]);

    useEffect(() => {
        markAppReady();
    }, [markAppReady]);

    useEffect(() => {
        if (!user) {
            setStatsLoading(false);
            return;
        }

        let active = true;
        Promise.allSettled([
            apiFetch("/api/matches/demo/predictions/me"),
            apiFetch("/api/matches/demo/leaderboard"),
        ])
            .then(([predRes, lbRes]) => {
                if (!active) return;

                const preds =
                    predRes.status === "fulfilled"
                        ? predRes.value.predictions || []
                        : [];
                const totalPoints =
                    predRes.status === "fulfilled"
                        ? predRes.value.totalPoints || 0
                        : 0;
                const board =
                    lbRes.status === "fulfilled"
                        ? lbRes.value.leaderboard || []
                        : [];
                const myRow = board.find(
                    (row) => String(row.userId) === String(user._id)
                );

                setStats({
                    totalPoints,
                    rank: myRow?.rank ?? null,
                    exact:
                        myRow?.correct ??
                        preds.filter((p) => p.status === "SETTLED" && p.points === 10).length,
                    adjacent:
                        myRow?.adjacent ??
                        preds.filter((p) => p.status === "SETTLED" && p.points === 3).length,
                    totalPicks: myRow?.total ?? preds.length,
                    recentPicks: preds.slice(0, 8),
                });
            })
            .finally(() => {
                if (active) setStatsLoading(false);
            });

        return () => {
            active = false;
        };
    }, [user]);

    async function handleSave(event) {
        event.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) {
            setSaveError("Display name cannot be empty.");
            return;
        }

        setSaving(true);
        setSaveError("");
        setSaveMessage("");

        try {
            await updateProfile({ name: trimmed, avatar });
            setSaveMessage("Profile saved.");
        } catch (err) {
            setSaveError(err.message || "Could not update profile.");
        } finally {
            setSaving(false);
        }
    }

    async function toggleWicketAlerts() {
        const next = !alertsEnabled;
        setAlertsEnabled(next);
        try {
            localStorage.setItem("krikbuzz:wicketAlerts", next ? "1" : "0");
        } catch {
            // ignore
        }

        if (
            next &&
            typeof Notification !== "undefined" &&
            Notification.permission === "default"
        ) {
            try {
                await Notification.requestPermission();
            } catch {
                // fallback toast works without browser permission
            }
        }
    }

    async function handleLogout() {
        await logout();
        navigate("/");
    }

    if (authLoading) {
        return (
            <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
                <div className="h-56 animate-pulse rounded-lg border border-kb-border bg-kb-surface" />
            </main>
        );
    }

    if (!user) {
        return (
            <main className="mx-auto max-w-md px-4 py-16 text-center">
                <section className="kb-card space-y-4 rounded-lg p-7">
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-kb-turf">
                        Member Profile
                    </p>
                    <h1 className="font-display text-3xl font-bold text-kb-ink">
                        Sign in to view your profile
                    </h1>
                    <p className="text-xs text-kb-muted">
                        Pick your avatar, edit your display name, and track your prediction history.
                    </p>
                    <Link
                        to="/login"
                        state={{ from: "/profile" }}
                        className="inline-block rounded-md bg-kb-turf px-5 py-2 text-xs font-bold text-kb-turf-ink transition hover:bg-kb-turf-strong"
                    >
                        Log in
                    </Link>
                </section>
            </main>
        );
    }

    return (
        <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-kb-border pb-4">
                <div className="flex items-center gap-4">
                    <Avatar avatarId={avatar} name={name || user.name} size={56} />
                    <div>
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-kb-turf">
                            Member · {user.role}
                        </p>
                        <h1 className="font-display text-3xl font-bold leading-none tracking-tight text-kb-ink sm:text-4xl">
                            {user.name}
                        </h1>
                        <p className="mt-1 font-mono text-xs text-kb-muted">
                            {user.email}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <Link
                        to="/"
                        className="rounded-md border border-kb-border bg-kb-surface px-3 py-1.5 text-xs font-semibold text-kb-ink-soft transition hover:border-kb-border-strong hover:text-kb-ink"
                    >
                        ← Match Centre
                    </Link>
                    <button
                        type="button"
                        onClick={handleLogout}
                        className="rounded-md border border-kb-cherry/40 bg-kb-cherry-soft px-3 py-1.5 text-xs font-semibold text-kb-cherry transition hover:bg-kb-cherry hover:text-white"
                    >
                        Log out
                    </button>
                </div>
            </div>

            {/* Prediction Stats Ledger */}
            <section
                aria-label="Prediction statistics"
                className="grid grid-cols-2 gap-3 sm:grid-cols-4"
            >
                {[
                    {
                        label: "Total Points",
                        value: statsLoading ? "—" : stats.totalPoints,
                        accent: true,
                    },
                    {
                        label: "Board Rank",
                        value: statsLoading
                            ? "—"
                            : stats.rank
                              ? `#${stats.rank}`
                              : "Unranked",
                    },
                    {
                        label: "Exact Picks",
                        value: statsLoading ? "—" : stats.exact,
                    },
                    {
                        label: "Close / Total",
                        value: statsLoading
                            ? "—"
                            : `${stats.adjacent} / ${stats.totalPicks}`,
                    },
                ].map((stat) => (
                    <div
                        key={stat.label}
                        className="kb-panel rounded-2xl p-4"
                    >
                        <p className="font-mono text-[10px] uppercase tracking-wider text-kb-muted">
                            {stat.label}
                        </p>
                        <p
                            className={`kb-tabular mt-1.5 font-display text-3xl font-extrabold leading-none ${
                                stat.accent ? "text-kb-turf" : "text-kb-ink"
                            }`}
                        >
                            {stat.value}
                        </p>
                    </div>
                ))}
            </section>

            <div className="grid gap-6 lg:grid-cols-5">
                {/* Identity & Avatar Editor */}
                <section className="kb-panel rounded-2xl p-5 lg:col-span-3">
                    <h2 className="font-display text-xl font-bold tracking-tight text-kb-ink">
                        Identity &amp; Avatar
                    </h2>
                    <p className="mt-0.5 text-xs text-kb-muted">
                        Your display name and emblem appear in Fan Chat and the leaderboard.
                    </p>

                    <form onSubmit={handleSave} className="mt-5 space-y-5">
                        <div>
                            <label
                                htmlFor="profile-name"
                                className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-kb-muted"
                            >
                                Display Name
                            </label>
                            <input
                                id="profile-name"
                                type="text"
                                maxLength={80}
                                required
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className="mt-1.5 w-full rounded-md border border-kb-border bg-kb-canvas px-3.5 py-2.5 text-sm text-kb-ink focus:border-kb-turf focus:outline-none"
                            />
                        </div>

                        <div>
                            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-kb-muted">
                                Emblem
                            </p>
                            <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                                {AVATAR_OPTIONS.map((opt) => {
                                    const selected = avatar === opt.id;
                                    return (
                                        <button
                                            key={opt.id}
                                            type="button"
                                            onClick={() => setAvatar(opt.id)}
                                            aria-pressed={selected}
                                            className={`flex items-center gap-2.5 rounded-md border p-2.5 text-left transition ${
                                                selected
                                                    ? "border-kb-turf bg-kb-turf-soft"
                                                    : "border-kb-border bg-kb-canvas/60 hover:border-kb-border-strong"
                                            }`}
                                        >
                                            <Avatar
                                                avatarId={opt.id}
                                                name={name || user.name}
                                                size={34}
                                            />
                                            <span className="text-xs font-semibold text-kb-ink">
                                                {opt.label}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {saveError && (
                            <p
                                role="alert"
                                className="rounded-md border border-kb-cherry/40 bg-kb-cherry-soft px-3 py-2 text-xs text-kb-cherry"
                            >
                                {saveError}
                            </p>
                        )}
                        {saveMessage && (
                            <p
                                role="status"
                                className="rounded-md border border-kb-turf/40 bg-kb-turf-soft px-3 py-2 text-xs text-kb-turf"
                            >
                                {saveMessage}
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={saving}
                            className="rounded-md bg-kb-turf px-5 py-2 text-xs font-bold text-kb-turf-ink transition hover:bg-kb-turf-strong disabled:opacity-50"
                        >
                            {saving ? "Saving..." : "Save changes"}
                        </button>
                    </form>
                </section>

                {/* Preferences */}
                <section className="kb-panel space-y-5 rounded-2xl p-5 lg:col-span-2">
                    <div>
                        <h2 className="font-display text-xl font-bold tracking-tight text-kb-ink">
                            Preferences
                        </h2>
                        <p className="mt-0.5 text-xs text-kb-muted">
                            Stored locally on this device.
                        </p>
                    </div>

                    <div className="space-y-2">
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-kb-muted">
                            Theme
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                            {THEME_MODES.map((mode) => {
                                const active = theme === mode.id;
                                return (
                                    <button
                                        key={mode.id}
                                        type="button"
                                        onClick={() => setTheme(mode.id)}
                                        aria-pressed={active}
                                        className={`rounded-md border px-2 py-2.5 text-center transition ${
                                            active
                                                ? "border-kb-turf bg-kb-turf-soft text-kb-ink"
                                                : "border-kb-border bg-kb-canvas/60 text-kb-muted hover:border-kb-border-strong hover:text-kb-ink"
                                        }`}
                                    >
                                        <span className="block text-xs font-bold">
                                            {mode.label}
                                        </span>
                                        <span className="mt-0.5 block font-mono text-[9.5px] opacity-80">
                                            {mode.note}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="border-t border-kb-border pt-4">
                        <div className="flex items-center justify-between gap-3">
                            <div>
                                <p className="text-xs font-semibold text-kb-ink">
                                    Wicket Alerts
                                </p>
                                <p className="mt-0.5 text-[11px] text-kb-muted">
                                    Toast &amp; browser ping when a wicket falls live.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={toggleWicketAlerts}
                                aria-pressed={alertsEnabled}
                                className={`shrink-0 rounded-md border px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider transition ${
                                    alertsEnabled
                                        ? "border-kb-cherry/50 bg-kb-cherry-soft text-kb-cherry"
                                        : "border-kb-border bg-kb-canvas text-kb-muted hover:border-kb-border-strong"
                                }`}
                            >
                                {alertsEnabled ? "ON" : "OFF"}
                            </button>
                        </div>
                    </div>
                </section>
            </div>

            {/* Recent Prediction History */}
            <section className="kb-panel rounded-2xl p-5">
                <div className="flex items-center justify-between border-b border-kb-border pb-3">
                    <h2 className="font-display text-xl font-bold tracking-tight text-kb-ink">
                        Recent Over Predictions
                    </h2>
                    <Link
                        to="/matches/demo"
                        className="font-mono text-[11px] font-semibold uppercase tracking-wider text-kb-turf hover:underline"
                    >
                        Predict Live →
                    </Link>
                </div>

                {stats.recentPicks.length === 0 ? (
                    <p className="py-6 text-center text-xs text-kb-muted">
                        No predictions yet. Head into the live match centre to lock your first over pick.
                    </p>
                ) : (
                    <div className="mt-3 overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-kb-border font-mono text-[10px] uppercase tracking-wider text-kb-muted">
                                <tr>
                                    <th className="py-2 pr-3">Cycle / Over</th>
                                    <th className="py-2 px-3">Pick</th>
                                    <th className="py-2 px-3">Actual</th>
                                    <th className="py-2 pl-3 text-right">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-kb-border">
                                {stats.recentPicks.map((pred) => {
                                    const settled = pred.status === "SETTLED";
                                    const isVoid = pred.status === "VOID";
                                    return (
                                        <tr key={pred._id}>
                                            <td className="kb-tabular py-2.5 pr-3 font-mono font-semibold text-kb-ink">
                                                C{pred.cycle} · Inn {pred.innings} · Ov {pred.over}
                                            </td>
                                            <td className="py-2.5 px-3 font-mono text-kb-ink-soft">
                                                {pred.bucket} runs
                                            </td>
                                            <td className="kb-tabular py-2.5 px-3 font-mono text-kb-muted">
                                                {settled
                                                    ? `${pred.actualRuns} (${pred.actualBucket})`
                                                    : "—"}
                                            </td>
                                            <td
                                                className={`kb-tabular py-2.5 pl-3 text-right font-mono font-bold ${
                                                    isVoid
                                                        ? "text-kb-muted"
                                                        : !settled
                                                          ? "text-kb-amber"
                                                          : pred.points === 10
                                                            ? "text-kb-turf"
                                                            : pred.points === 3
                                                              ? "text-kb-ink"
                                                              : "text-kb-muted"
                                                }`}
                                            >
                                                {isVoid
                                                    ? "VOID"
                                                    : settled
                                                      ? `+${pred.points} pts`
                                                      : "LOCKED"}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </main>
    );
}
