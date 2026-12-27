import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/apiError.js";
import { formatBall, formatInningsSummary } from "../utils/ballFormatter.js";
import { computePlayerStats, formatBallBadge } from "../services/scoring.service.js";
import { generateNextBall } from "../services/simulator.service.js";
import { Match } from "../models/match.model.js";
import { Innings } from "../models/innings.model.js";
import { Delivery } from "../models/delivery.model.js";

function serializeMatch(match, inningsList = []) {
    const formattedInnings = inningsList.map((inn) =>
        formatInningsSummary(inn, match.oversPerInnings)
    );
    const currentInnings =
        formattedInnings.find(
            (inn) => inn.inningsNumber === match.currentInningsNumber
        ) ||
        formattedInnings[formattedInnings.length - 1] ||
        null;

    return {
        _id: match._id,
        id: match._id,
        title: match.title,
        seriesName: match.seriesName,
        format: match.format,
        oversPerInnings: match.oversPerInnings,
        status: match.status,
        teams: match.teams,
        cycle: match.cycle,
        lastSeq: match.lastSeq,
        currentInningsNumber: match.currentInningsNumber,
        currentInnings,
        innings: formattedInnings,
        scheduledAt: match.scheduledAt,
        startedAt: match.startedAt,
        completedAt: match.completedAt,
        toss: match.toss?.winner ? match.toss : null,
        winner: match.winner,
        resultDescription: match.resultDescription,
    };
}

const getMatches = asyncHandler(async (_req, res) => {
    // 1. fetch all matches (LIVE first, then UPCOMING, then COMPLETED)
    const matches = await Match.find({}).sort({ createdAt: 1 }).lean();

    // 2. fetch ONLY current-cycle innings for all matches in a single indexed query
    const cycleFilters = matches.map((m) => ({
        match: m._id,
        cycle: m.cycle,
    }));
    const inningsDocs = cycleFilters.length
        ? await Innings.find({ $or: cycleFilters })
              .sort({ inningsNumber: 1 })
              .lean()
        : [];

    const result = matches.map((match) => {
        const matchInnings = inningsDocs.filter(
            (inn) => inn.match === match._id
        );
        return serializeMatch(match, matchInnings);
    });

    const order = { LIVE: 0, UPCOMING: 1, COMPLETED: 2, ABANDONED: 3 };
    result.sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9));

    return res.status(200).json({ matches: result });
});

const getMatchById = asyncHandler(async (req, res) => {
    const matchId = String(req.params.id || "").trim();
    if (!matchId || matchId.length > 64) {
        throw new ApiError(400, "Invalid match ID");
    }

    // 1. load match
    const match = await Match.findById(matchId).lean();
    if (!match) {
        throw new ApiError(404, `Match "${matchId}" not found`);
    }

    // 2. Load current-cycle innings and deliveries (retry once if read landed mid-write)
    async function loadCoherentState() {
        const innDocs = await Innings.find({
            match: match._id,
            cycle: match.cycle,
        })
            .sort({ inningsNumber: 1 })
            .lean();

        const currentInn =
            innDocs.find(
                (inn) => inn.inningsNumber === match.currentInningsNumber
            ) || innDocs[innDocs.length - 1];

        const deliveries = currentInn
            ? await Delivery.find({
                  match: match._id,
                  innings: currentInn._id,
              })
                  .sort({ seq: 1 })
                  .lean()
            : [];

        return { innDocs, currentInn, deliveries };
    }

    let { innDocs: inningsDocs, currentInn: currentInningsDoc, deliveries: inningsDeliveries } =
        await loadCoherentState();

    const latestDelivery = inningsDeliveries[inningsDeliveries.length - 1];
    if (
        currentInningsDoc &&
        latestDelivery &&
        latestDelivery.scoreSnapshot?.legalBalls !== currentInningsDoc.legalBalls
    ) {
        await new Promise((r) => setTimeout(r, 80));
        ({
            innDocs: inningsDocs,
            currentInn: currentInningsDoc,
            deliveries: inningsDeliveries,
        } = await loadCoherentState());
    }

    // 3. compute player stats & current over chips from persisted deliveries
    const playerStats = computePlayerStats(inningsDeliveries);
    const recentDeliveries = inningsDeliveries.slice(-30).reverse();

    let currentOverNumber = 1;
    let currentOverBadges = [];
    if (inningsDeliveries.length > 0) {
        currentOverNumber =
            inningsDeliveries[inningsDeliveries.length - 1].overNumber;
        currentOverBadges = inningsDeliveries
            .filter((d) => d.overNumber === currentOverNumber)
            .map((d) => ({
                seq: d.seq,
                label: formatBallBadge(d),
                isWicket: Boolean(d.wicket?.isWicket),
                batterRuns: d.batterRuns,
                extraType: d.extras?.type || "NONE",
            }));
    }

    const serialized = serializeMatch(match, inningsDocs);

    return res.status(200).json({
        match: serialized,
        currentInnings: serialized.currentInnings,
        innings: serialized.innings,
        playerStats,
        currentOver: {
            overNumber: currentOverNumber,
            balls: currentOverBadges,
        },
        recentBalls: recentDeliveries.map(formatBall),
    });
});

const getMatchBalls = asyncHandler(async (req, res) => {
    const matchId = String(req.params.id || "").trim();
    if (!matchId || matchId.length > 64) {
        throw new ApiError(400, "Invalid match ID");
    }
    const rawSince = req.query.since === undefined ? "0" : String(req.query.since).trim();
    if (!/^\d+$/.test(rawSince)) {
        throw new ApiError(400, "Query param 'since' must be a non-negative integer");
    }
    const since = Number(rawSince);
    if (!Number.isSafeInteger(since) || since < 0) {
        throw new ApiError(400, "Query param 'since' must be a non-negative safe integer");
    }

    const matchExists = await Match.exists({ _id: matchId });
    if (!matchExists) {
        throw new ApiError(404, `Match "${matchId}" not found`);
    }

    // Exact contract: every ball strictly after `since`, ascending by seq
    const deliveries = await Delivery.find({
        match: matchId,
        seq: { $gt: since },
    })
        .sort({ seq: 1 })
        .lean();

    return res.status(200).json({
        balls: deliveries.map(formatBall),
    });
});

const simulateBall = asyncHandler(async (req, res) => {
    const matchId = String(req.params.id || "").trim();
    if (!matchId || matchId.length > 64) {
        throw new ApiError(400, "Invalid match ID");
    }

    const match = await Match.findById(matchId)
        .select("simulation oversPerInnings")
        .lean();
    if (!match) {
        throw new ApiError(404, `Match "${matchId}" not found`);
    }

    // Prevent public demo admin from turning static upcoming/archived fixtures LIVE
    if (!match.simulation?.enabled) {
        throw new ApiError(
            403,
            `Simulation is disabled for match "${matchId}"`
        );
    }

    const { ball, innings } = await generateNextBall(matchId);

    return res.status(200).json({
        ball,
        score: ball.score,
        innings: formatInningsSummary(innings, match.oversPerInnings),
    });
});

export { getMatches, getMatchById, getMatchBalls, simulateBall };
