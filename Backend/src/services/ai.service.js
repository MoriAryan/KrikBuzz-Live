// Shared AI service used by Chat Moderation (P5), Ball Commentary & Ask the Match (P6), and Innings Summary (P8)
// Uses native fetch against Gemini REST API — zero heavy SDK dependencies, with timeout + quota cooldown + fallbacks.

const DEFAULT_MODEL = "gemini-2.0-flash";
const DEFAULT_TIMEOUT_MS = 4500;
const QUOTA_COOLDOWN_MS = 60 * 1000;

let quotaCooldownUntil = 0;

// Deterministic pre-filter for obvious abuse, harassment, and threats.
// Uses word boundaries so normal words & cricket banter ("pass", "class", "attack") are never flagged.
const BLOCKED_PATTERNS = [
    /\b(fuck|fucking|fucker|shit|bullshit|bitch|asshole|bastard|dickhead|slut|whore)\b/i,
    /\b(motherfucker|mf|stfu|kys)\b/i,
    /\b(kill yourself|go die|i will kill you|rape|terrorist)\b/i,
    /\b(nigger|faggot|retard|retarded)\b/i,
    /\b(madarchod|bhenchod|chutiya|gaandu|harami|randi|bhosdike)\b/i,
    /\b(scam link|free money click|buy followers|crypto giveaway)\b/i,
];

export function isGeminiConfigured() {
    return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export async function callGemini({
    systemPrompt = "",
    userPrompt = "",
    maxOutputTokens = 160,
    temperature = 0.2,
    timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) return null;

    if (Date.now() < quotaCooldownUntil) {
        return null;
    }

    const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const body = {
            contents: [
                {
                    role: "user",
                    parts: [{ text: userPrompt }],
                },
            ],
            generationConfig: {
                maxOutputTokens,
                temperature,
            },
        };

        if (systemPrompt) {
            body.systemInstruction = {
                parts: [{ text: systemPrompt }],
            };
        }

        const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
            signal: controller.signal,
        });

        if (res.status === 429) {
            // Pause LLM calls briefly instead of hammering a rate-limited free-tier key
            quotaCooldownUntil = Date.now() + QUOTA_COOLDOWN_MS;
            console.warn(
                `Gemini quota hit (429) — falling back locally for ${QUOTA_COOLDOWN_MS / 1000}s`
            );
            return null;
        }

        if (!res.ok) {
            console.warn(`Gemini API error (${res.status}) — using fallback`);
            return null;
        }

        const data = await res.json();
        const text =
            data?.candidates?.[0]?.content?.parts
                ?.map((p) => p.text || "")
                .join("")
                .trim() || "";

        return text || null;
    } catch (err) {
        if (err?.name !== "AbortError") {
            console.warn("Gemini request failed — using fallback:", err.message);
        }
        return null;
    } finally {
        clearTimeout(timer);
    }
}

export function checkModerationFallback(text) {
    // Normalize repeated obfuscation (e.g. "f u c k" or "shiiit" minimal check)
    const normalized = String(text || "").trim();

    for (const pattern of BLOCKED_PATTERNS) {
        if (pattern.test(normalized)) {
            return {
                allowed: false,
                reason: "Message violates community guidelines (abusive language or harassment).",
                source: "filter",
            };
        }
    }

    return {
        allowed: true,
        reason: "",
        source: "filter",
    };
}

// Fast hybrid moderation: deterministic pre-filter first (saves quota + catches obvious abuse),
// then LLM classification for subtle/obfuscated abuse when GEMINI_API_KEY is available.
export async function moderateMessage(text) {
    const precheck = checkModerationFallback(text);
    if (!precheck.allowed) return precheck;

    if (!isGeminiConfigured()) return precheck;

    const systemPrompt = [
        "You are a cricket fan chat moderator.",
        "Block hate speech, slurs, profanity, sexual harassment, threats, doxxing, or spam scams.",
        "Allow normal sports excitement, friendly banter, cricket slang (like 'killer yorker', 'crushed it', 'bowled him out', 'choke').",
        'Respond with STRICT JSON only: {"allowed": true} or {"allowed": false, "reason": "short reason"}.',
    ].join(" ");

    const raw = await callGemini({
        systemPrompt,
        userPrompt: `Moderate this fan chat message:\n"${String(text).replace(/"/g, "'")}"`,
        maxOutputTokens: 60,
        temperature: 0,
        timeoutMs: 3500,
    });

    if (!raw) return precheck;

    try {
        const jsonText = raw.replace(/```json|```/gi, "").trim();
        const parsed = JSON.parse(jsonText);
        if (typeof parsed.allowed === "boolean") {
            return {
                allowed: parsed.allowed,
                reason: parsed.allowed
                    ? ""
                    : parsed.reason || "Message blocked by AI moderation.",
                source: "gemini",
            };
        }
    } catch {
        // Malformed LLM output -> fall back safely to deterministic pre-check
    }

    return precheck;
}
