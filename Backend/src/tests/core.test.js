import test from "node:test";
import assert from "node:assert/strict";
import {
    calculatePredictionPoints,
    calcRequiredRunRate,
    calcRunRate,
    computePlayerStats,
    formatBallBadge,
    formatOvers,
    getBucketForRuns,
} from "../services/scoring.service.js";
import {
    answerFromFactsFallback,
    buildInningsSummaryFallback,
    checkModerationFallback,
    generateBallCommentary,
} from "../services/ai.service.js";
import { createSlidingWindowLimiter } from "../middlewares/rateLimit.middleware.js";

test("cricket overs & run rate calculations", () => {
    assert.equal(formatOvers(0), "0.0");
    assert.equal(formatOvers(5), "0.5");
    assert.equal(formatOvers(6), "1.0");
    assert.equal(formatOvers(14), "2.2");
    assert.equal(calcRunRate(0, 0), 0);
    assert.equal(calcRunRate(30, 30), 6);
    assert.equal(calcRunRate(45, 27), 10);
    assert.equal(calcRequiredRunRate(100, 70, 90, 20), 6);
    assert.equal(calcRequiredRunRate(null, 50, 30, 20), null);
});

test("player stats exclude wides, leg-byes from bowler, and run-outs from wickets", () => {
    const deliveries = [
        {
            batter: "A",
            bowler: "X",
            batterRuns: 4,
            extras: { type: "NONE", runs: 0 },
            isLegalDelivery: true,
            wicket: { isWicket: false },
        },
        {
            batter: "A",
            bowler: "X",
            batterRuns: 0,
            extras: { type: "WIDE", runs: 1 },
            isLegalDelivery: false,
            wicket: { isWicket: false },
        },
        {
            batter: "A",
            bowler: "X",
            batterRuns: 0,
            extras: { type: "LEG_BYE", runs: 2 },
            isLegalDelivery: true,
            wicket: { isWicket: false },
        },
        {
            batter: "A",
            bowler: "X",
            batterRuns: 0,
            extras: { type: "NONE", runs: 0 },
            isLegalDelivery: true,
            wicket: { isWicket: true, dismissalType: "RUN_OUT", playerOut: "A" },
        },
    ];

    const stats = computePlayerStats(deliveries);
    assert.equal(stats.batting[0].runs, 4);
    assert.equal(stats.batting[0].balls, 3);
    assert.equal(stats.batting[0].fours, 1);
    assert.equal(stats.batting[0].isOut, true);
    assert.equal(stats.bowling[0].legalBalls, 3);
    assert.equal(stats.bowling[0].runsConceded, 5);
    assert.equal(stats.bowling[0].wickets, 0);
    assert.equal(formatBallBadge({ extras: { type: "WIDE", runs: 1 } }), "Wd");
    assert.equal(formatBallBadge({ wicket: { isWicket: true } }), "W");
});

test("prediction bucket boundaries & 10/3/0 scoring", () => {
    assert.equal(getBucketForRuns(0), "0-5");
    assert.equal(getBucketForRuns(5), "0-5");
    assert.equal(getBucketForRuns(6), "6-10");
    assert.equal(getBucketForRuns(10), "6-10");
    assert.equal(getBucketForRuns(11), "11+");
    assert.equal(getBucketForRuns(24), "11+");

    assert.equal(calculatePredictionPoints("0-5", "0-5"), 10);
    assert.equal(calculatePredictionPoints("11+", "11+"), 10);
    assert.equal(calculatePredictionPoints("6-10", "11+"), 3);
    assert.equal(calculatePredictionPoints("0-5", "6-10"), 3);
    assert.equal(calculatePredictionPoints("0-5", "11+"), 0);
    assert.equal(calculatePredictionPoints("11+", "0-5"), 0);
});

test("moderation pre-filter blocks obfuscated abuse while allowing cricket banter", () => {
    assert.equal(
        checkModerationFallback("What a killer yorker! Class bowling!").allowed,
        true
    );
    assert.equal(
        checkModerationFallback("Please pass the scoreboard").allowed,
        true
    );
    assert.equal(
        checkModerationFallback("you are a fucking idiot").allowed,
        false
    );
    assert.equal(
        checkModerationFallback("f u c k this umpire").allowed,
        false
    );
    assert.equal(
        checkModerationFallback("fuuuuuck").allowed,
        false
    );
    assert.equal(
        checkModerationFallback("what a b1tch").allowed,
        false
    );
    assert.equal(
        checkModerationFallback("chutiye umpiring").allowed,
        false
    );
    assert.equal(checkModerationFallback("go die loser").allowed, false);
});

test("Ask the Match fallback answers player, 1st innings, last over & refuses future", () => {
    const facts = {
        match: { id: "demo", title: "India vs Australia", status: "LIVE" },
        currentInnings: {
            inningsNumber: 2,
            battingTeam: "Australia",
            bowlingTeam: "India",
            runs: 78,
            wickets: 2,
            overs: "8.3",
            runRate: 9.18,
            target: 185,
            runsNeeded: 107,
            requiredRunRate: 9.3,
            extras: { wides: 2, noBalls: 1, byes: 0, legByes: 1, total: 4 },
        },
        firstInnings: {
            battingTeam: "India",
            runs: 184,
            wickets: 6,
            overs: "20.0",
        },
        topScorer: {
            name: "V. Kohli",
            runs: 42,
            balls: 25,
            fours: 5,
            sixes: 2,
            strikeRate: 168.0,
        },
        topWicketTaker: {
            name: "M. Starc",
            wickets: 2,
            runsConceded: 18,
            overs: "2.3",
            economy: 7.2,
        },
        batting: [
            {
                name: "V. Kohli",
                runs: 42,
                balls: 25,
                fours: 5,
                sixes: 2,
                strikeRate: 168.0,
                isOut: false,
            },
            {
                name: "R. Sharma",
                runs: 28,
                balls: 16,
                fours: 3,
                sixes: 1,
                strikeRate: 175.0,
                isOut: true,
                dismissal: "CAUGHT",
            },
        ],
        bowling: [
            {
                name: "M. Starc",
                wickets: 2,
                runsConceded: 18,
                overs: "2.3",
                economy: 7.2,
            },
        ],
        boundaries: { fours: 8, sixes: 3 },
        lastOver: {
            overNumber: 8,
            runs: 11,
            wickets: 0,
            balls: ["1", "4", "0", "2", "4", "0"],
        },
        recentWickets: [],
    };

    const top = answerFromFactsFallback("Who is the top scorer?", facts);
    assert.match(top, /V\. Kohli/);
    assert.match(top, /42/);

    const kohliRuns = answerFromFactsFallback(
        "How many runs has V. Kohli scored?",
        facts
    );
    assert.match(kohliRuns, /V\. Kohli.*42/);

    const sharmaSixes = answerFromFactsFallback(
        "How many sixes has Sharma hit?",
        facts
    );
    assert.match(sharmaSixes, /R\. Sharma.*1 six/);

    const starcFigures = answerFromFactsFallback(
        "What are Starc's bowling figures?",
        facts
    );
    assert.match(starcFigures, /M\. Starc.*2\/18/);

    const firstInn = answerFromFactsFallback("First innings score?", facts);
    assert.match(firstInn, /184\/6/);

    const lastOver = answerFromFactsFallback(
        "How many runs were scored in the last completed over?",
        facts
    );
    assert.match(lastOver, /Over 8.*11/);

    const greeting = answerFromFactsFallback("Hey what's up", facts);
    assert.match(greeting, /KrikBuzz Scorer/i);

    // Real speech-to-text noisy phrasing captured during user testing
    const sttMostMatch = answerFromFactsFallback(
        "Which player scored the most match in this match till now",
        facts
    );
    assert.match(sttMostMatch, /V\. Kohli/);

    const sttMaxPoint = answerFromFactsFallback(
        "Which batter scored the maximum point till now",
        facts
    );
    assert.match(sttMaxPoint, /V\. Kohli/);

    const hinglishChase = answerFromFactsFallback(
        "kitne run chahiye?",
        facts
    );
    assert.match(hinglishChase, /107/);

    const refusal = answerFromFactsFallback(
        "Who won the 2011 World Cup?",
        facts
    );
    assert.match(refusal, /only answer|doesn't contain/i);

    const futureRefusal = answerFromFactsFallback(
        "What will the final score be next week?",
        facts
    );
    assert.match(futureRefusal, /only answer|doesn't contain/i);
});

test("ball commentary always reflects the current ball's over and score", async () => {
    const ball1 = await generateBallCommentary(
        {
            over: 1,
            ballInOver: 2,
            batter: "V. Kohli",
            bowler: "M. Starc",
            batterRuns: 4,
            extraType: "NONE",
            extraRuns: 0,
            totalRuns: 4,
            isLegalDelivery: true,
            isWicket: false,
            wicketType: null,
            score: { runs: 8, wickets: 0, overs: "0.2" },
        },
        { viewerCount: 0 }
    );
    const ball2 = await generateBallCommentary(
        {
            over: 15,
            ballInOver: 4,
            batter: "V. Kohli",
            bowler: "M. Starc",
            batterRuns: 4,
            extraType: "NONE",
            extraRuns: 0,
            totalRuns: 4,
            isLegalDelivery: true,
            isWicket: false,
            wicketType: null,
            score: { runs: 142, wickets: 3, overs: "14.4" },
        },
        { viewerCount: 0 }
    );

    assert.match(ball1.commentary, /8\/0/);
    assert.match(ball2.commentary, /142\/3/);
    assert.doesNotMatch(ball2.commentary, /8\/0/);
});

test("sliding window rate limiter allows 5 and blocks 6th with 429", () => {
    const limiter = createSlidingWindowLimiter({
        maxRequests: 5,
        windowMs: 10_000,
    });

    const req = { user: { _id: "u1" }, ip: "127.0.0.1" };
    const headers = {};
    const res = {
        setHeader(k, v) {
            headers[k] = v;
        },
    };

    let lastErr = null;
    for (let i = 0; i < 6; i++) {
        lastErr = null;
        limiter(req, res, (err) => {
            lastErr = err || null;
        });
        if (i < 5) {
            assert.equal(lastErr, null, `request #${i + 1} should pass`);
        } else {
            assert.ok(lastErr, "6th request should be blocked");
            assert.equal(lastErr.statusCode, 429);
            assert.ok(headers["Retry-After"], "Retry-After header expected");
        }
    }
});

test("G2 innings summary fallback returns exactly 3 grounded highlights", () => {
    const summary = buildInningsSummaryFallback({
        battingTeam: "India",
        bowlingTeam: "Australia",
        runs: 182,
        wickets: 5,
        overs: "20.0",
        runRate: 9.1,
        topScorer: { name: "V. Kohli", runs: 68, balls: 42, fours: 6, sixes: 3 },
        topWicketTaker: { name: "M. Starc", wickets: 3, runsConceded: 29, overs: "4.0" },
        fours: 16,
        sixes: 7,
        target: null,
    });

    assert.match(summary.text, /182\/5/);
    assert.equal(summary.highlights.length, 3);
    assert.match(summary.highlights[0], /V\. Kohli/);
    assert.match(summary.highlights[1], /M\. Starc/);
    assert.match(summary.highlights[2], /16 fours/);
});

test("rate limiter skip function bypasses health checks", () => {
    const limiter = createSlidingWindowLimiter({
        maxRequests: 1,
        windowMs: 10_000,
        skip: (req) => req.path === "/health",
    });

    for (let i = 0; i < 5; i++) {
        let err = null;
        limiter({ path: "/health", ip: "127.0.0.1" }, { setHeader() {} }, (e) => {
            err = e || null;
        });
        assert.equal(err, null);
    }
});
