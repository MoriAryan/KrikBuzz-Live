import {
    CYCLES_TO_KEEP,
    DEMO_MATCH_ID,
    INNINGS_STATUS,
    MATCH_STATUS,
} from "../constants.js";
import { Match } from "../models/match.model.js";
import { Innings } from "../models/innings.model.js";
import { Delivery } from "../models/delivery.model.js";
import { formatOvers, calcRunRate } from "./scoring.service.js";
import { formatBall } from "../utils/ballFormatter.js";
import {
    getFixtureForCycle,
    getNextFixtureForCycle,
} from "../data/fixtures.js";

const ARCHIVED_MATCHES_TO_KEEP = 4;

// Lightweight per-match promise queue so auto-loop and admin /simulate never race each other
const matchQueues = new Map();
// Track innings with an active free-hit delivery pending (set after a NO_BALL, cleared on next legal ball)
const freeHitInnings = new Set();
let demoTimer = null;
let demoTickInFlight = false;

// Extension hooks — Phases 3 (WS), 4 (predictions), 6 (AI commentary), 8 (summary) register here
const hooks = {
    onBall: [],
    onOverEnd: [],
    onInningsEnd: [],
    onCycleReset: [],
};

export function registerSimulatorHooks(newHooks = {}) {
    for (const key of Object.keys(hooks)) {
        if (typeof newHooks[key] === "function") {
            hooks[key].push(newHooks[key]);
        }
    }
}

async function emitHook(name, payload) {
    for (const fn of hooks[name]) {
        try {
            await fn(payload);
        } catch (err) {
            console.error(`Simulator hook "${name}" error:`, err.message);
        }
    }
}

function getTeamBySide(match, battingTeamName) {
    if (match.teams.teamA.name === battingTeamName) {
        return {
            batting: match.teams.teamA,
            bowling: match.teams.teamB,
        };
    }
    return {
        batting: match.teams.teamB,
        bowling: match.teams.teamA,
    };
}

// Weighted random delivery outcome designed to feel like real T20 cricket
function rollDeliveryOutcome({ isFreeHit = false } = {}) {
    const r = Math.random();

    if (r < 0.28) return { batterRuns: 0, extraType: "NONE", extraRuns: 0, isLegal: true, isWicket: false };
    if (r < 0.57) return { batterRuns: 1, extraType: "NONE", extraRuns: 0, isLegal: true, isWicket: false };
    if (r < 0.69) return { batterRuns: 2, extraType: "NONE", extraRuns: 0, isLegal: true, isWicket: false };
    if (r < 0.72) return { batterRuns: 3, extraType: "NONE", extraRuns: 0, isLegal: true, isWicket: false };
    if (r < 0.83) return { batterRuns: 4, extraType: "NONE", extraRuns: 0, isLegal: true, isWicket: false };
    if (r < 0.89) return { batterRuns: 6, extraType: "NONE", extraRuns: 0, isLegal: true, isWicket: false };
    if (r < 0.93) return { batterRuns: 0, extraType: "WIDE", extraRuns: 1, isLegal: false, isWicket: false };
    if (r < 0.95) {
        const offBat = Math.random() < 0.4 ? 4 : Math.random() < 0.5 ? 1 : 0;
        return { batterRuns: offBat, extraType: "NO_BALL", extraRuns: 1, isLegal: false, isWicket: false };
    }
    if (r < 0.965) return { batterRuns: 0, extraType: "LEG_BYE", extraRuns: 1, isLegal: true, isWicket: false };
    if (r < 0.972) return { batterRuns: 0, extraType: "BYE", extraRuns: 1, isLegal: true, isWicket: false };

    // Free Hit rule: only a RUN_OUT can dismiss the batter
    if (isFreeHit) {
        return { batterRuns: 0, extraType: "NONE", extraRuns: 0, isLegal: true, isWicket: true, dismissalType: "RUN_OUT" };
    }

    const dismissals = ["CAUGHT", "BOWLED", "LBW", "RUN_OUT", "STUMPED"];
    const dismissalType = dismissals[Math.floor(Math.random() * dismissals.length)];
    return {
        batterRuns: 0,
        extraType: "NONE",
        extraRuns: 0,
        isLegal: true,
        isWicket: true,
        dismissalType,
    };
}

function buildFallbackLine(ball) {
    if (ball.wicket?.isWicket) {
        return `WICKET! ${ball.batter} departs (${ball.wicket.dismissalType.toLowerCase().replace("_", " ")}).`;
    }
    if (ball.extras?.type === "WIDE") {
        return `Wide ball from ${ball.bowler}, extra run added.`;
    }
    if (ball.extras?.type === "NO_BALL") {
        return `No-ball! Free hit alert after ${ball.totalRuns} run${ball.totalRuns === 1 ? "" : "s"}.`;
    }
    if (ball.extras?.type === "LEG_BYE") return `Leg bye taken off ${ball.bowler}.`;
    if (ball.extras?.type === "BYE") return `Quick bye stolen by the batters.`;
    if (ball.batterRuns === 6) return `SIX! ${ball.batter} clears the ropes cleanly off ${ball.bowler}!`;
    if (ball.batterRuns === 4) return `FOUR! Crisp shot from ${ball.batter} to the boundary.`;
    if (ball.batterRuns === 0) return `Dot ball — disciplined line from ${ball.bowler}.`;
    return `${ball.batter} picks up ${ball.batterRuns} run${ball.batterRuns === 1 ? "" : "s"} off ${ball.bowler}.`;
}

function pickNextBowler(bowlingXI, overIndex, previousBowler) {
    // Rotate through the last 5 players (bowlers/all-rounders)
    const pool = bowlingXI.length >= 5 ? bowlingXI.slice(-5) : bowlingXI;
    if (!pool.length) return "Bowler";
    const candidate = pool[overIndex % pool.length];
    if (candidate === previousBowler && pool.length > 1) {
        return pool[(overIndex + 1) % pool.length];
    }
    return candidate;
}

async function pruneOldCycles(matchId, currentCycle) {
    const minCycleToKeep = currentCycle - (CYCLES_TO_KEEP - 1);
    if (minCycleToKeep <= 1) return;

    const [delRes, innRes] = await Promise.all([
        Delivery.deleteMany({ match: matchId, cycle: { $lt: minCycleToKeep } }),
        Innings.deleteMany({ match: matchId, cycle: { $lt: minCycleToKeep } }),
    ]);

    if (delRes.deletedCount > 0 || innRes.deletedCount > 0) {
        console.log(
            `Pruned ${delRes.deletedCount} deliveries and ${innRes.deletedCount} innings older than cycle ${minCycleToKeep} for match "${matchId}"`
        );
    }
}

// Idempotent innings creator: safe across crashes/restarts between Innings insert and Match pointer update
async function findOrCreateInnings({
    matchId,
    cycle,
    inningsNumber,
    battingTeam,
    bowlingTeam,
    target = null,
}) {
    const filter = { match: matchId, cycle, inningsNumber };
    const existing = await Innings.findOne(filter);
    if (existing) return existing;

    try {
        return await Innings.findOneAndUpdate(
            filter,
            {
                $setOnInsert: {
                    match: matchId,
                    cycle,
                    inningsNumber,
                    battingTeam: battingTeam.name,
                    bowlingTeam: bowlingTeam.name,
                    status: INNINGS_STATUS.IN_PROGRESS,
                    runs: 0,
                    wickets: 0,
                    legalBalls: 0,
                    target,
                    striker: battingTeam.playingXI[0] || "Batter 1",
                    nonStriker: battingTeam.playingXI[1] || "Batter 2",
                    currentBowler: pickNextBowler(bowlingTeam.playingXI, 0, ""),
                },
            },
            { upsert: true, returnDocument: "after" }
        );
    } catch (err) {
        if (err?.code === 11000) {
            return Innings.findOne(filter);
        }
        throw err;
    }
}

export async function reconcileMatchCursor(matchId = DEMO_MATCH_ID) {
    const match = await Match.findById(matchId).select("lastSeq").lean();
    if (!match) return;
    const latest = await Delivery.findOne({ match: matchId })
        .sort({ seq: -1 })
        .select("seq")
        .lean();
    if (latest && latest.seq > (match.lastSeq || 0)) {
        await Match.findByIdAndUpdate(matchId, {
            $set: { lastSeq: latest.seq },
        });
        console.warn(
            `Reconciled "${matchId}" lastSeq ${match.lastSeq} -> ${latest.seq}`
        );
    }
}

async function ensureActiveInnings(match) {
    let innings = match.currentInnings
        ? await Innings.findById(match.currentInnings)
        : null;

    if (!innings) {
        const battingTeam =
            match.currentInningsNumber === 1
                ? match.teams.teamA
                : match.teams.teamB;
        const bowlingTeam =
            match.currentInningsNumber === 1
                ? match.teams.teamB
                : match.teams.teamA;

        innings = await findOrCreateInnings({
            matchId: match._id,
            cycle: match.cycle,
            inningsNumber: match.currentInningsNumber,
            battingTeam,
            bowlingTeam,
        });

        match.currentInnings = innings._id;
        await match.save();
    }

    return innings;
}

async function runSingleBall(matchId) {
    // 1. Load match & current innings
    const match = await Match.findById(matchId);
    if (!match) {
        throw new Error(`Match "${matchId}" not found`);
    }

    let innings = await ensureActiveInnings(match);

    // If innings is somehow already completed, start the next innings/cycle cleanly
    if (innings.status === INNINGS_STATUS.COMPLETED) {
        await advanceAfterInningsEnd(match, innings);
        return runSingleBall(matchId);
    }

    const { batting, bowling } = getTeamBySide(match, innings.battingTeam);
    const battingXI = batting.playingXI.length
        ? batting.playingXI
        : Array.from({ length: 11 }, (_, i) => `${batting.shortName} Batter ${i + 1}`);
    const bowlingXI = bowling.playingXI.length
        ? bowling.playingXI
        : Array.from({ length: 11 }, (_, i) => `${bowling.shortName} Bowler ${i + 1}`);

    const striker = innings.striker || battingXI[0];
    const nonStriker = innings.nonStriker || battingXI[1];
    const bowler = innings.currentBowler || pickNextBowler(bowlingXI, 0, "");

    // 2. Roll outcome (respecting Free Hit after a no-ball) & compute coordinates BEFORE updating innings
    const innKey = String(innings._id);
    const isFreeHit = freeHitInnings.has(innKey);
    const outcome = rollDeliveryOutcome({ isFreeHit });
    if (outcome.extraType === "NO_BALL") {
        freeHitInnings.add(innKey);
    } else if (outcome.isLegal) {
        freeHitInnings.delete(innKey);
    }
    const totalRuns = outcome.batterRuns + outcome.extraRuns;
    const legalBallsBefore = innings.legalBalls;
    const overNumber = Math.floor(legalBallsBefore / 6) + 1;
    // Illegal deliveries stay attached to the upcoming legal ball slot (1..6)
    const ballInOver = (legalBallsBefore % 6) + 1;

    const newRuns = innings.runs + totalRuns;
    const newWickets = innings.wickets + (outcome.isWicket ? 1 : 0);
    const newLegalBalls = innings.legalBalls + (outcome.isLegal ? 1 : 0);

    const scoreSnapshot = {
        runs: newRuns,
        wickets: newWickets,
        overs: formatOvers(newLegalBalls),
        legalBalls: newLegalBalls,
        runRate: calcRunRate(newRuns, newLegalBalls),
    };

    // 3. Atomically increment match.lastSeq (NEVER resets across looping cycles)
    const updatedMatch = await Match.findByIdAndUpdate(
        match._id,
        {
            $inc: { lastSeq: 1 },
            $set: {
                status: MATCH_STATUS.LIVE,
                "simulation.lastGeneratedAt": new Date(),
            },
        },
        { returnDocument: "after" }
    );
    const seq = updatedMatch.lastSeq;

    // 4. Create persistent Delivery record
    const deliveryData = {
        match: match._id,
        innings: innings._id,
        cycle: match.cycle,
        inningsNumber: innings.inningsNumber,
        seq,
        overNumber,
        ballInOver,
        batter: striker,
        nonStriker,
        bowler,
        batterRuns: outcome.batterRuns,
        extras: {
            type: outcome.extraType,
            runs: outcome.extraRuns,
        },
        totalRuns,
        isLegalDelivery: outcome.isLegal,
        wicket: outcome.isWicket
            ? {
                  isWicket: true,
                  dismissalType: outcome.dismissalType,
                  playerOut: striker,
                  fielder:
                      outcome.dismissalType === "CAUGHT" ||
                      outcome.dismissalType === "RUN_OUT"
                          ? bowlingXI[Math.floor(Math.random() * bowlingXI.length)]
                          : null,
              }
            : { isWicket: false, dismissalType: null, playerOut: null, fielder: null },
        scoreSnapshot,
        commentary: "",
        commentaryStatus: "FALLBACK",
    };
    deliveryData.commentary = buildFallbackLine(deliveryData);

    const delivery = await Delivery.create(deliveryData);

    // 5. Compute next batter/bowler state & update Innings atomically with $inc
    let nextStriker = striker;
    let nextNonStriker = nonStriker;
    let nextBowler = bowler;

    if (outcome.isWicket && newWickets < 10) {
        const nextBatterIndex = newWickets + 1;
        nextStriker =
            battingXI[nextBatterIndex] || `${batting.shortName} Batter ${nextBatterIndex + 1}`;
    } else if (outcome.batterRuns % 2 === 1) {
        // Rotate strike on odd runs off the bat
        [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];
    } else if (
        (outcome.extraType === "BYE" || outcome.extraType === "LEG_BYE") &&
        outcome.extraRuns % 2 === 1
    ) {
        [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];
    }

    const overCompleted = outcome.isLegal && newLegalBalls % 6 === 0;
    if (overCompleted) {
        // Swap strike at end of over and bring on next bowler
        [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];
        nextBowler = pickNextBowler(
            bowlingXI,
            Math.floor(newLegalBalls / 6),
            bowler
        );
    }

    const incFields = {
        runs: totalRuns,
        wickets: outcome.isWicket ? 1 : 0,
        legalBalls: outcome.isLegal ? 1 : 0,
    };
    if (outcome.extraType === "WIDE") incFields["extras.wides"] = outcome.extraRuns;
    if (outcome.extraType === "NO_BALL") incFields["extras.noBalls"] = outcome.extraRuns;
    if (outcome.extraType === "BYE") incFields["extras.byes"] = outcome.extraRuns;
    if (outcome.extraType === "LEG_BYE") incFields["extras.legByes"] = outcome.extraRuns;

    const maxLegalBalls = match.oversPerInnings * 6;
    const targetReached =
        innings.inningsNumber === 2 && innings.target && newRuns >= innings.target;
    const inningsEnded =
        newWickets >= 10 || newLegalBalls >= maxLegalBalls || Boolean(targetReached);

    const updatedInnings = await Innings.findByIdAndUpdate(
        innings._id,
        {
            $inc: incFields,
            $set: {
                striker: nextStriker,
                nonStriker: nextNonStriker,
                currentBowler: nextBowler,
                status: inningsEnded
                    ? INNINGS_STATUS.COMPLETED
                    : INNINGS_STATUS.IN_PROGRESS,
            },
        },
        { returnDocument: "after" }
    );

    const formattedBall = formatBall(delivery);

    // 6. Emit hooks (WS broadcast happens immediately before async AI commentary)
    await emitHook("onBall", {
        matchId: match._id,
        match: updatedMatch,
        ball: formattedBall,
        delivery,
        innings: updatedInnings,
    });

    if (overCompleted || inningsEnded) {
        await emitHook("onOverEnd", {
            matchId: match._id,
            cycle: match.cycle,
            innings: updatedInnings,
            overNumber,
            inningsEnded,
        });
    }

    if (inningsEnded) {
        freeHitInnings.delete(innKey);
        await emitHook("onInningsEnd", {
            match: updatedMatch,
            innings: updatedInnings,
        });
        await advanceAfterInningsEnd(updatedMatch, updatedInnings);
    }

    return { ball: formattedBall, innings: updatedInnings };
}

async function archiveCompletedCycle(match, completedInnings2) {
    const archiveId = `archive-c${match.cycle}`;
    const alreadyArchived = await Match.exists({ _id: archiveId });

    const firstInnings = await Innings.findOne({
        match: match._id,
        cycle: match.cycle,
        inningsNumber: 1,
    }).lean();

    let winner = null;
    let resultDescription = "Match tied";
    if (firstInnings) {
        if (completedInnings2.runs > firstInnings.runs) {
            winner = completedInnings2.battingTeam;
            resultDescription = `${winner} won by ${10 - completedInnings2.wickets} wicket${10 - completedInnings2.wickets === 1 ? "" : "s"}`;
        } else if (firstInnings.runs > completedInnings2.runs) {
            winner = firstInnings.battingTeam;
            resultDescription = `${winner} won by ${firstInnings.runs - completedInnings2.runs} run${firstInnings.runs - completedInnings2.runs === 1 ? "" : "s"}`;
        }
    }

    if (alreadyArchived) {
        return { archiveId, title: match.title, winner, resultDescription };
    }

    await Match.create({
        _id: archiveId,
        title: match.title,
        seriesName: match.seriesName,
        format: match.format,
        oversPerInnings: match.oversPerInnings,
        status: MATCH_STATUS.COMPLETED,
        teams: match.teams,
        cycle: match.cycle,
        lastSeq: match.lastSeq,
        currentInningsNumber: 2,
        startedAt: match.startedAt || new Date(),
        completedAt: new Date(),
        toss: match.toss?.winner
            ? match.toss
            : { winner: match.teams?.teamA?.name || null, decision: "BAT" },
        winner,
        resultDescription,
        simulation: { enabled: false, loopForever: false },
    });

    // Store lightweight completed Innings snapshots (no duplicated balls — keeps Atlas M0 well below 512 MB)
    const archivedInnings = [];
    if (firstInnings) {
        archivedInnings.push({
            match: archiveId,
            cycle: match.cycle,
            inningsNumber: 1,
            battingTeam: firstInnings.battingTeam,
            bowlingTeam: firstInnings.bowlingTeam,
            status: INNINGS_STATUS.COMPLETED,
            runs: firstInnings.runs,
            wickets: firstInnings.wickets,
            legalBalls: firstInnings.legalBalls,
            target: null,
            extras: firstInnings.extras,
            summary: firstInnings.summary,
        });
    }
    archivedInnings.push({
        match: archiveId,
        cycle: match.cycle,
        inningsNumber: 2,
        battingTeam: completedInnings2.battingTeam,
        bowlingTeam: completedInnings2.bowlingTeam,
        status: INNINGS_STATUS.COMPLETED,
        runs: completedInnings2.runs,
        wickets: completedInnings2.wickets,
        legalBalls: completedInnings2.legalBalls,
        target: completedInnings2.target,
        extras: completedInnings2.extras,
        summary: completedInnings2.summary,
    });
    await Innings.insertMany(archivedInnings, { ordered: false }).catch(() => {});

    // Retain only the newest ARCHIVED_MATCHES_TO_KEEP archived matches
    const oldArchives = await Match.find({
        _id: { $regex: /^archive-c\d+$/ },
    })
        .sort({ completedAt: -1 })
        .skip(ARCHIVED_MATCHES_TO_KEEP)
        .select("_id")
        .lean();

    if (oldArchives.length > 0) {
        const oldIds = oldArchives.map((m) => m._id);
        await Promise.all([
            Match.deleteMany({ _id: { $in: oldIds } }),
            Innings.deleteMany({ match: { $in: oldIds } }),
        ]);
    }

    return { archiveId, title: match.title, winner, resultDescription };
}

async function syncUpcomingFixture(currentCycle) {
    const nextFixture = getNextFixtureForCycle(currentCycle);
    await Match.findOneAndUpdate(
        { _id: "up-next" },
        {
            $set: {
                title: nextFixture.title,
                seriesName: nextFixture.seriesName,
                format: "T20",
                oversPerInnings: 20,
                status: MATCH_STATUS.UPCOMING,
                teams: {
                    teamA: nextFixture.teamA,
                    teamB: nextFixture.teamB,
                },
                scheduledAt: null,
                simulation: { enabled: false, loopForever: false },
            },
        },
        { upsert: true }
    );
}

async function advanceAfterInningsEnd(match, completedInnings) {
    if (completedInnings.inningsNumber === 1) {
        const secondBatting =
            completedInnings.battingTeam === match.teams.teamA.name
                ? match.teams.teamB
                : match.teams.teamA;
        const secondBowling =
            completedInnings.battingTeam === match.teams.teamA.name
                ? match.teams.teamA
                : match.teams.teamB;

        const target = completedInnings.runs + 1;
        const innings2 = await findOrCreateInnings({
            matchId: match._id,
            cycle: match.cycle,
            inningsNumber: 2,
            battingTeam: secondBatting,
            bowlingTeam: secondBowling,
            target,
        });

        await Match.findByIdAndUpdate(match._id, {
            $set: {
                currentInningsNumber: 2,
                currentInnings: innings2._id,
            },
        });
        return;
    }

    // End of innings 2: loop forever for demo match, otherwise mark match COMPLETED
    if (!match.simulation?.loopForever) {
        const firstInnings = await Innings.findOne({
            match: match._id,
            cycle: match.cycle,
            inningsNumber: 1,
        });
        let winner = null;
        let resultDescription = "Match tied";
        if (firstInnings) {
            if (completedInnings.runs > firstInnings.runs) {
                winner = completedInnings.battingTeam;
                resultDescription = `${winner} won by ${10 - completedInnings.wickets} wickets`;
            } else if (firstInnings.runs > completedInnings.runs) {
                winner = firstInnings.battingTeam;
                resultDescription = `${winner} won by ${firstInnings.runs - completedInnings.runs} runs`;
            }
        }
        await Match.findByIdAndUpdate(match._id, {
            $set: {
                status: MATCH_STATUS.COMPLETED,
                completedAt: new Date(),
                winner,
                resultDescription,
            },
        });
        return;
    }

    // 1. Archive the just-finished match into Recent Results so users can click & view it
    let previousMatch = null;
    try {
        previousMatch = await archiveCompletedCycle(match, completedInnings);
    } catch (err) {
        console.warn("Could not archive completed cycle:", err.message);
    }

    // 2. Rotate teams inside "demo" while keeping _id="demo" and Match.lastSeq strictly increasing
    const nextCycle = match.cycle + 1;
    const nextFixture = getFixtureForCycle(nextCycle);
    const nextTeams = {
        teamA: nextFixture.teamA,
        teamB: nextFixture.teamB,
    };
    const teamAWonToss = Math.random() < 0.55;
    const nextToss = {
        winner: teamAWonToss ? nextTeams.teamA.name : nextTeams.teamB.name,
        decision: teamAWonToss ? "BAT" : "BOWL",
    };

    const newInnings1 = await findOrCreateInnings({
        matchId: match._id,
        cycle: nextCycle,
        inningsNumber: 1,
        battingTeam: nextTeams.teamA,
        bowlingTeam: nextTeams.teamB,
    });

    const updatedMatch = await Match.findByIdAndUpdate(
        match._id,
        {
            $set: {
                title: nextFixture.title,
                seriesName: nextFixture.seriesName,
                teams: nextTeams,
                toss: nextToss,
                cycle: nextCycle,
                currentInningsNumber: 1,
                currentInnings: newInnings1._id,
                status: MATCH_STATUS.LIVE,
                startedAt: new Date(),
                winner: null,
                resultDescription: "",
            },
        },
        { returnDocument: "after" }
    );

    // 3. Update "Up Next" preview fixture to match the real rotation queue
    syncUpcomingFixture(nextCycle).catch(() => {});

    // 4. Keep Atlas M0 well below 512 MB by pruning older delivery cycles
    await pruneOldCycles(match._id, nextCycle);

    await emitHook("onCycleReset", {
        matchId: match._id,
        cycle: nextCycle,
        match: updatedMatch,
        innings: newInnings1,
        previousMatch,
    });
}

// Public serialized entry point (safe when auto-loop + admin /simulate fire together)
export function generateNextBall(matchId = DEMO_MATCH_ID) {
    const previous = matchQueues.get(matchId) || Promise.resolve();
    const task = previous
        .catch(() => {})
        .then(() => runSingleBall(matchId));

    matchQueues.set(matchId, task);
    return task;
}

export async function startDemoLoop() {
    if (demoTimer) return;

    const demoMatch = await Match.findById(DEMO_MATCH_ID);
    if (!demoMatch) {
        console.warn(
            'Demo match "demo" not found — run `npm run seed` to enable the live simulator.'
        );
        return;
    }

    const intervalMs = Math.min(
        3000,
        Math.max(1000, demoMatch.simulation?.intervalMs || 3000)
    );

    demoTimer = setInterval(() => {
        if (demoTickInFlight) return;
        demoTickInFlight = true;
        generateNextBall(DEMO_MATCH_ID)
            .catch((err) => {
                console.error("Demo simulator tick failed:", err.message);
            })
            .finally(() => {
                demoTickInFlight = false;
            });
    }, intervalMs);

    console.log(
        `Demo ball simulator started for "${DEMO_MATCH_ID}" (every ${intervalMs}ms)`
    );
}

export function stopDemoLoop() {
    if (demoTimer) {
        clearInterval(demoTimer);
        demoTimer = null;
    }
}
