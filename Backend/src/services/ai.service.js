import { Match } from "../models/match.model.js";
import { Innings } from "../models/innings.model.js";
import { Delivery } from "../models/delivery.model.js";
import {
    calcRequiredRunRate,
    calcRunRate,
    computePlayerStats,
    formatBallBadge,
    formatOvers,
} from "./scoring.service.js";

// Shared AI service used by Chat Moderation (P5), Ball Commentary & Ask the Match (P6), and Innings Summary (P8)
// Uses native fetch against Gemini REST API — zero heavy SDK dependencies, with timeout + quota cooldown + fallbacks.

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_TIMEOUT_MS = 4500;
const QUOTA_COOLDOWN_MS = 60 * 1000;
const UNAVAILABLE_COOLDOWN_MS = 15 * 1000;
const MODEL_ERROR_COOLDOWN_MS = 5 * 60 * 1000;
const COMMENTARY_CACHE_LIMIT = 150;

let quotaCooldownUntil = 0;
let lastWarnKey = "";
const commentaryCache = new Map();

function warnOnce(key, message) {
    if (lastWarnKey === key) return;
    lastWarnKey = key;
    console.warn(message);
}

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
            warnOnce(
                "429",
                `Gemini quota hit (429) — falling back locally for ${QUOTA_COOLDOWN_MS / 1000}s`
            );
            return null;
        }

        if (res.status === 503) {
            quotaCooldownUntil = Date.now() + UNAVAILABLE_COOLDOWN_MS;
            warnOnce(
                "503",
                `Gemini temporarily unavailable (503) — falling back for ${UNAVAILABLE_COOLDOWN_MS / 1000}s`
            );
            return null;
        }

        if (res.status === 404 || res.status === 401 || res.status === 403) {
            quotaCooldownUntil = Date.now() + MODEL_ERROR_COOLDOWN_MS;
            warnOnce(
                `${res.status}:${model}`,
                `Gemini API error (${res.status}) for model "${model}" — check GEMINI_API_KEY/GEMINI_MODEL. Using fallback for ${MODEL_ERROR_COOLDOWN_MS / 1000}s.`
            );
            return null;
        }

        if (!res.ok) {
            warnOnce(
                `http:${res.status}`,
                `Gemini API error (${res.status}) — using fallback`
            );
            return null;
        }

        // Reset warning latch on success so future errors surface once cleanly
        lastWarnKey = "";
        const data = await res.json();
        const text =
            data?.candidates?.[0]?.content?.parts
                ?.filter((p) => !p.thought)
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

// ---------- Ball Commentary (Non-Blocking + Cached + Grounded) ----------

function buildGroundedBallLine(ball) {
    const score = ball.score
        ? `${ball.score.runs}/${ball.score.wickets} (${ball.score.overs})`
        : "";
    const overLabel = `${Math.max(0, (ball.over || 1) - 1)}.${ball.ballInOver || 1}`;

    if (ball.isWicket) {
        const dismissal = (ball.wicketType || "out").toLowerCase().replace("_", " ");
        return `${overLabel} WICKET! ${ball.playerOut || ball.batter} is out (${dismissal}) off ${ball.bowler}. Score: ${score}.`;
    }
    if (ball.extraType === "WIDE") {
        return `${overLabel} Wide from ${ball.bowler} — ${ball.extraRuns || 1} extra added. Score: ${score}.`;
    }
    if (ball.extraType === "NO_BALL") {
        return `${overLabel} No-ball by ${ball.bowler} (${ball.totalRuns} total). Score: ${score}.`;
    }
    if (ball.extraType === "LEG_BYE") {
        return `${overLabel} ${ball.extraRuns || 1} leg bye taken off ${ball.bowler}. Score: ${score}.`;
    }
    if (ball.extraType === "BYE") {
        return `${overLabel} ${ball.extraRuns || 1} bye taken off ${ball.bowler}. Score: ${score}.`;
    }
    if (ball.batterRuns === 6) {
        return `${overLabel} SIX! ${ball.batter} hits ${ball.bowler} for six! Score: ${score}.`;
    }
    if (ball.batterRuns === 4) {
        return `${overLabel} FOUR! ${ball.batter} finds the boundary off ${ball.bowler}. Score: ${score}.`;
    }
    if (ball.batterRuns === 0) {
        return `${overLabel} Dot ball — no run off ${ball.bowler} to ${ball.batter}. Score: ${score}.`;
    }
    return `${overLabel} ${ball.batter} takes ${ball.batterRuns} run${ball.batterRuns === 1 ? "" : "s"} off ${ball.bowler}. Score: ${score}.`;
}

function setCommentaryCache(key, value) {
    if (commentaryCache.size >= COMMENTARY_CACHE_LIMIT) {
        const oldestKey = commentaryCache.keys().next().value;
        commentaryCache.delete(oldestKey);
    }
    commentaryCache.set(key, value);
}

// Generates a single grounded line AFTER WS broadcast so live updates never stall.
// Saves free-tier quota by caching repeated matchups/outcomes and only invoking Gemini on notable balls.
export async function generateBallCommentary(ball) {
    const cacheKey = `${ball.bowler}|${ball.batter}|${ball.extraType}|${ball.isWicket}|${ball.wicketType}|${ball.batterRuns}`;
    const cached = commentaryCache.get(cacheKey);
    if (cached) {
        return { commentary: cached, status: "CACHED" };
    }

    const isNotable =
        Boolean(ball.isWicket) ||
        ball.batterRuns === 4 ||
        ball.batterRuns === 6 ||
        (ball.isLegalDelivery && ball.ballInOver === 6);

    if (!isNotable || !isGeminiConfigured()) {
        return {
            commentary: buildGroundedBallLine(ball),
            status: "FALLBACK",
        };
    }

    const factsOnly = JSON.stringify({
        over: ball.over,
        ballInOver: ball.ballInOver,
        batter: ball.batter,
        bowler: ball.bowler,
        batterRuns: ball.batterRuns,
        extraType: ball.extraType,
        extraRuns: ball.extraRuns,
        totalRuns: ball.totalRuns,
        isWicket: ball.isWicket,
        wicketType: ball.wicketType,
        scoreAfter: ball.score,
    });

    const line = await callGemini({
        systemPrompt: [
            "You are a concise cricket commentator.",
            "Write EXACTLY ONE energetic line (max 22 words) describing ONLY the ball data provided.",
            "Never invent shot types, speeds, stadium details, weather, or numbers not present in the JSON.",
        ].join(" "),
        userPrompt: `Ball data: ${factsOnly}`,
        maxOutputTokens: 50,
        temperature: 0.4,
        timeoutMs: 4000,
    });

    if (!line) {
        return {
            commentary: buildGroundedBallLine(ball),
            status: "FALLBACK",
        };
    }

    const cleanLine = line.replace(/\s+/g, " ").replace(/^["']|["']$/g, "").trim();
    setCommentaryCache(cacheKey, cleanLine);
    return { commentary: cleanLine, status: "GENERATED" };
}

// ---------- Ask the Match (DB-Grounded Facts + Anti-Hallucination) ----------

export async function buildMatchFacts(matchId) {
    const match = await Match.findById(matchId).lean();
    if (!match) return null;

    const inningsDocs = await Innings.find({
        match: match._id,
        cycle: match.cycle,
    })
        .sort({ inningsNumber: 1 })
        .lean();

    const currentInnings =
        inningsDocs.find((inn) => inn.inningsNumber === match.currentInningsNumber) ||
        inningsDocs[inningsDocs.length - 1] ||
        null;

    const firstInnings =
        inningsDocs.find((inn) => inn.inningsNumber === 1) || null;

    const deliveries = currentInnings
        ? await Delivery.find({
              match: match._id,
              innings: currentInnings._id,
          })
              .sort({ seq: 1 })
              .lean()
        : [];

    const { batting, bowling } = computePlayerStats(deliveries);

    const topScorer = [...batting].sort(
        (a, b) => b.runs - a.runs || a.balls - b.balls
    )[0] || null;

    const topWicketTaker = [...bowling].sort(
        (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded
    )[0] || null;

    // Last over summary (prefer most recently completed over; otherwise active over)
    let lastOver = null;
    if (deliveries.length > 0) {
        const latestOverNum = deliveries[deliveries.length - 1].overNumber;
        const targetOverNum =
            currentInnings &&
            currentInnings.legalBalls % 6 !== 0 &&
            latestOverNum > 1
                ? latestOverNum - 1
                : latestOverNum;
        const overBalls = deliveries.filter((d) => d.overNumber === targetOverNum);
        lastOver = {
            overNumber: targetOverNum,
            runs: overBalls.reduce((sum, d) => sum + (Number(d.totalRuns) || 0), 0),
            wickets: overBalls.filter((d) => d.wicket?.isWicket).length,
            balls: overBalls.map(formatBallBadge),
        };
    }

    const recentWickets = deliveries
        .filter((d) => d.wicket?.isWicket)
        .slice(-5)
        .map((d) => ({
            playerOut: d.wicket.playerOut || d.batter,
            dismissalType: d.wicket.dismissalType,
            bowler: d.bowler,
            over: `${Math.max(0, d.overNumber - 1)}.${d.ballInOver}`,
            score: `${d.scoreSnapshot.runs}/${d.scoreSnapshot.wickets}`,
        }));

    const extrasObj = currentInnings?.extras || {
        wides: 0,
        noBalls: 0,
        byes: 0,
        legByes: 0,
        penalty: 0,
    };
    const totalExtras =
        (extrasObj.wides || 0) +
        (extrasObj.noBalls || 0) +
        (extrasObj.byes || 0) +
        (extrasObj.legByes || 0) +
        (extrasObj.penalty || 0);

    const overs = currentInnings ? formatOvers(currentInnings.legalBalls) : "0.0";
    const runRate = currentInnings
        ? calcRunRate(currentInnings.runs, currentInnings.legalBalls)
        : 0;
    const requiredRunRate = currentInnings
        ? calcRequiredRunRate(
              currentInnings.target,
              currentInnings.runs,
              currentInnings.legalBalls,
              match.oversPerInnings
          )
        : null;

    const totalFours = batting.reduce((s, b) => s + b.fours, 0);
    const totalSixes = batting.reduce((s, b) => s + b.sixes, 0);

    return {
        match: {
            id: match._id,
            title: match.title,
            seriesName: match.seriesName,
            format: match.format,
            oversPerInnings: match.oversPerInnings,
            status: match.status,
            cycle: match.cycle,
            winner: match.winner || null,
            resultDescription: match.resultDescription || "",
        },
        currentInnings: currentInnings
            ? {
                  inningsNumber: currentInnings.inningsNumber,
                  battingTeam: currentInnings.battingTeam,
                  bowlingTeam: currentInnings.bowlingTeam,
                  runs: currentInnings.runs,
                  wickets: currentInnings.wickets,
                  legalBalls: currentInnings.legalBalls,
                  overs,
                  runRate,
                  target: currentInnings.target || null,
                  runsNeeded: currentInnings.target
                      ? Math.max(0, currentInnings.target - currentInnings.runs)
                      : null,
                  requiredRunRate,
                  striker: currentInnings.striker || null,
                  nonStriker: currentInnings.nonStriker || null,
                  currentBowler: currentInnings.currentBowler || null,
                  extras: { ...extrasObj, total: totalExtras },
              }
            : null,
        firstInnings:
            firstInnings && currentInnings?.inningsNumber === 2
                ? {
                      battingTeam: firstInnings.battingTeam,
                      runs: firstInnings.runs,
                      wickets: firstInnings.wickets,
                      overs: formatOvers(firstInnings.legalBalls),
                  }
                : null,
        topScorer,
        topWicketTaker,
        boundaries: { fours: totalFours, sixes: totalSixes },
        batting,
        bowling,
        lastOver,
        recentWickets,
    };
}

function buildRefusal(facts) {
    const title = facts?.match?.title || "this match";
    return `I can only answer questions using the stored match data for ${title} (score, overs, run rate, batters, bowlers, extras, last over, and wickets). The available data doesn't contain the answer to that question.`;
}

// Deterministic grounded answers for core match stats (used when Gemini is unconfigured or rate-limited)
export function answerFromFactsFallback(question, facts) {
    if (!facts) {
        return "Match data is not available right now.";
    }

    const q = String(question || "").toLowerCase().trim();
    const inn = facts.currentInnings;

    // Friendly greeting handling (stays honest & points users to live match questions)
    if (
        /^(hi|hey|hello|hola|namaste|yo|sup|hey what'?s up|what'?s up|hello what are you doing|how are you|who are you|help)\b[!.? ]*$/i.test(
            q
        )
    ) {
        return `Hey! I'm KrikBuzz Ask AI for ${facts.match.title}. I only answer from live match data — try asking "Who is the top scorer?", "Last over summary?", "Current run rate?", or "How many extras?".`;
    }

    // Guardrail: reject obviously off-topic / external / historical questions immediately
    const offTopicPatterns = [
        /\b(world cup|2011|2015|2019|2023|2024|ipl|weather|rain|temperature|eat|lunch|dinner|wife|age|height|salary|net worth|birthday|career|biography|president|prime minister|pitch report|stadium capacity)\b/i,
    ];
    if (offTopicPatterns.some((rx) => rx.test(q))) {
        return buildRefusal(facts);
    }

    if (!inn) {
        if (/(status|when|result|winner|score)/.test(q)) {
            return `${facts.match.title} is currently ${facts.match.status}. No innings data has been recorded yet.`;
        }
        return buildRefusal(facts);
    }

    if (/(top scorer|highest scorer|most runs|leading scorer|best batter|who scored the most)/.test(q)) {
        if (!facts.topScorer) {
            return `No batting runs have been recorded yet in this innings (${inn.battingTeam} ${inn.runs}/${inn.wickets}).`;
        }
        const ts = facts.topScorer;
        return `${ts.name} is the top scorer with ${ts.runs} run${ts.runs === 1 ? "" : "s"} off ${ts.balls} ball${ts.balls === 1 ? "" : "s"} (${ts.fours} four${ts.fours === 1 ? "" : "s"}, ${ts.sixes} six${ts.sixes === 1 ? "" : "es"}, SR ${ts.strikeRate}).`;
    }

    if (/(top wicket|most wickets|best bowler|leading wicket|highest wicket)/.test(q)) {
        if (!facts.topWicketTaker || facts.topWicketTaker.wickets === 0) {
            return `No bowler has taken a wicket yet in this innings (${inn.battingTeam} ${inn.runs}/${inn.wickets}).`;
        }
        const tw = facts.topWicketTaker;
        return `${tw.name} leads the wickets with ${tw.wickets}/${tw.runsConceded} in ${tw.overs} overs (economy ${tw.economy.toFixed(2)}).`;
    }

    if (/(last over|previous over|recent over)/.test(q)) {
        if (!facts.lastOver) {
            return `No overs have been bowled yet in this innings.`;
        }
        const lo = facts.lastOver;
        return `In Over ${lo.overNumber}, ${inn.battingTeam} scored ${lo.runs} run${lo.runs === 1 ? "" : "s"} and lost ${lo.wickets} wicket${lo.wickets === 1 ? "" : "s"} (${lo.balls.join(", ")}).`;
    }

    if (/(required run rate|\brrr\b|target|runs needed|how many.*need)/.test(q)) {
        if (!inn.target) {
            return `${inn.battingTeam} is batting first (Innings 1), so there is no target or required run rate yet.`;
        }
        return `The target is ${inn.target}. ${inn.battingTeam} needs ${inn.runsNeeded} more run${inn.runsNeeded === 1 ? "" : "s"} with a required run rate of ${inn.requiredRunRate !== null ? inn.requiredRunRate.toFixed(2) : "N/A"}.`;
    }

    if (/(run rate|\bcrr\b)/.test(q)) {
        return `${inn.battingTeam}'s current run rate is ${inn.runRate.toFixed(2)} (${inn.runs}/${inn.wickets} in ${inn.overs} overs).`;
    }

    if (/(extra|wide|no.?ball|leg.?bye|\bbye\b)/.test(q)) {
        const e = inn.extras;
        return `Total extras in this innings: ${e.total} (wides: ${e.wides || 0}, no-balls: ${e.noBalls || 0}, byes: ${e.byes || 0}, leg-byes: ${e.legByes || 0}).`;
    }

    if (/(boundar|four|\b4s\b|six|\b6s\b)/.test(q)) {
        return `In this innings, ${inn.battingTeam} has hit ${facts.boundaries.fours} four${facts.boundaries.fours === 1 ? "" : "s"} and ${facts.boundaries.sixes} six${facts.boundaries.sixes === 1 ? "" : "es"}.`;
    }

    if (/(recent wicket|who got out|dismissal|wickets fallen|how many wickets)/.test(q)) {
        if (facts.recentWickets.length === 0) {
            return `No wickets have fallen yet in this innings (${inn.battingTeam} ${inn.runs}/0 in ${inn.overs} overs).`;
        }
        const summary = facts.recentWickets
            .map((w) => `${w.playerOut} (${(w.dismissalType || "out").toLowerCase().replace("_", " ")} b ${w.bowler} at ${w.score}, ${w.over} ov)`)
            .join("; ");
        return `${inn.wickets} wicket${inn.wickets === 1 ? "" : "s"} have fallen. Recent: ${summary}.`;
    }

    if (/(who is batting|on strike|striker|current batter|crease)/.test(q)) {
        return `Currently at the crease: ${inn.striker || "N/A"} (on strike) and ${inn.nonStriker || "N/A"} (non-striker), facing ${inn.currentBowler || "N/A"}.`;
    }

    if (/(who is bowling|current bowler)/.test(q)) {
        return `${inn.currentBowler || "N/A"} is currently bowling for ${inn.bowlingTeam}.`;
    }

    if (/(score|overs?|status|result|winner|summary|how is .* doing)/.test(q)) {
        const resultBit = facts.match.resultDescription
            ? ` Result: ${facts.match.resultDescription}.`
            : "";
        return `${facts.match.title} (${facts.match.status}): ${inn.battingTeam} is ${inn.runs}/${inn.wickets} in ${inn.overs} overs (CRR ${inn.runRate.toFixed(2)}).${resultBit}`;
    }

    return buildRefusal(facts);
}

export async function answerMatchQuestion(question, facts) {
    if (!facts) {
        return "Match data is not available right now.";
    }

    if (!isGeminiConfigured()) {
        return answerFromFactsFallback(question, facts);
    }

    const systemPrompt = [
        "You are KrikBuzz 'Ask the Match', a strictly data-grounded cricket assistant.",
        "Answer the user's question in 1-2 short sentences using ONLY the JSON match facts provided.",
        "If the user just says hi/hello/what's up/help, reply warmly in 1 sentence and suggest 2-3 match questions they can ask.",
        "STRICT RULES:",
        "1. NEVER invent, guess, extrapolate, or use outside knowledge (no historical stats, career stats, weather, players' personal info, or predictions).",
        "2. Copy numbers verbatim from the JSON facts.",
        `3. If the JSON facts do NOT contain enough information to answer, reply with a polite refusal: "${buildRefusal(facts)}"`,
    ].join("\n");

    const answer = await callGemini({
        systemPrompt,
        userPrompt: `MATCH FACTS (JSON):\n${JSON.stringify(facts)}\n\nQUESTION: ${question}`,
        maxOutputTokens: 120,
        temperature: 0,
        timeoutMs: 5000,
    });

    if (!answer) {
        return answerFromFactsFallback(question, facts);
    }

    return answer;
}

// ---------- G2: AI Innings Summary (3 Highlights, Strictly Grounded) ----------

export function buildInningsSummaryFallback({
    battingTeam,
    bowlingTeam,
    runs,
    wickets,
    overs,
    runRate,
    topScorer,
    topWicketTaker,
    fours,
    sixes,
    target,
}) {
    const headline = `${battingTeam} posted ${runs}/${wickets} in ${overs} overs (RR ${runRate.toFixed(2)})${target ? ` chasing ${target}` : ""}.`;
    const h1 = topScorer
        ? `Top knock: ${topScorer.name} scored ${topScorer.runs} off ${topScorer.balls} balls (${topScorer.fours}x4, ${topScorer.sixes}x6).`
        : `${battingTeam} finished at ${runs}/${wickets} with no individual half-century recorded.`;
    const h2 =
        topWicketTaker && topWicketTaker.wickets > 0
            ? `Pick of the bowlers: ${topWicketTaker.name} claimed ${topWicketTaker.wickets}/${topWicketTaker.runsConceded} in ${topWicketTaker.overs} overs.`
            : `${bowlingTeam} bowled tidily through ${overs} overs (RR ${runRate.toFixed(2)}).`;
    const h3 = `Boundary count: ${fours} fours and ${sixes} sixes across the innings.`;

    return {
        text: headline,
        highlights: [h1, h2, h3],
        generatedAt: new Date(),
    };
}

export async function generateInningsSummary(match, inningsDoc) {
    const deliveries = await Delivery.find({
        match: match._id,
        innings: inningsDoc._id,
    })
        .sort({ seq: 1 })
        .lean();

    const { batting, bowling } = computePlayerStats(deliveries);
    const topScorer =
        [...batting].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0] ||
        null;
    const topWicketTaker =
        [...bowling].sort(
            (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded
        )[0] || null;
    const fours = batting.reduce((s, b) => s + b.fours, 0);
    const sixes = batting.reduce((s, b) => s + b.sixes, 0);
    const overs = formatOvers(inningsDoc.legalBalls);
    const runRate = calcRunRate(inningsDoc.runs, inningsDoc.legalBalls);

    const fallbackPayload = {
        battingTeam: inningsDoc.battingTeam,
        bowlingTeam: inningsDoc.bowlingTeam,
        runs: inningsDoc.runs,
        wickets: inningsDoc.wickets,
        overs,
        runRate,
        topScorer,
        topWicketTaker,
        fours,
        sixes,
        target: inningsDoc.target || null,
    };

    const fallback = buildInningsSummaryFallback(fallbackPayload);
    if (!isGeminiConfigured()) return fallback;

    const raw = await callGemini({
        systemPrompt: [
            "You summarize a completed cricket innings using ONLY the JSON facts provided.",
            "Never invent any stat, player, or event not in the JSON.",
            'Respond with STRICT JSON only: {"text": "1 short headline sentence", "highlights": ["bullet 1", "bullet 2", "bullet 3"]}.',
            "Exactly 3 short highlights (max 18 words each).",
        ].join(" "),
        userPrompt: JSON.stringify(fallbackPayload),
        maxOutputTokens: 180,
        temperature: 0.2,
        timeoutMs: 5000,
    });

    if (!raw) return fallback;

    try {
        const cleaned = raw.replace(/```json|```/gi, "").trim();
        const parsed = JSON.parse(cleaned);
        if (
            typeof parsed.text === "string" &&
            Array.isArray(parsed.highlights) &&
            parsed.highlights.length === 3 &&
            parsed.highlights.every((h) => typeof h === "string" && h.trim())
        ) {
            return {
                text: parsed.text.trim(),
                highlights: parsed.highlights.map((h) => h.trim()),
                generatedAt: new Date(),
            };
        }
    } catch {
        // Malformed LLM output -> safe deterministic summary
    }

    return fallback;
}
