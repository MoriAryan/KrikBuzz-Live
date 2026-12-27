import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../db/index.js";
import {
    DEMO_MATCH_ID,
    INNINGS_STATUS,
    MATCH_STATUS,
    USER_ROLES,
} from "../constants.js";
import { User } from "../models/user.model.js";
import { Match } from "../models/match.model.js";
import { Innings } from "../models/innings.model.js";

const INDIA_XI = [
    "R. Sharma",
    "Y. Jaiswal",
    "V. Kohli",
    "S. Yadav",
    "H. Pandya",
    "R. Pant",
    "R. Jadeja",
    "A. Patel",
    "J. Bumrah",
    "M. Shami",
    "A. Singh",
];

const AUSTRALIA_XI = [
    "T. Head",
    "M. Marsh",
    "S. Smith",
    "G. Maxwell",
    "M. Stoinis",
    "J. Inglis",
    "T. David",
    "P. Cummins",
    "M. Starc",
    "A. Zampa",
    "J. Hazlewood",
];

async function upsertUser({ name, email, password, role }) {
    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });

    if (existing) {
        console.log(`User exists (${role}): ${normalizedEmail}`);
        return existing;
    }

    const user = await User.create({
        name,
        email: normalizedEmail,
        password,
        role,
    });
    console.log(`Created user (${role}): ${normalizedEmail}`);
    return user;
}

async function seedDemoMatch() {
    let demoMatch = await Match.findById(DEMO_MATCH_ID);

    if (!demoMatch) {
        demoMatch = await Match.create({
            _id: DEMO_MATCH_ID,
            title: "India vs Australia",
            seriesName: "KrikBuzz Champions Trophy",
            format: "T20",
            oversPerInnings: 20,
            status: MATCH_STATUS.LIVE,
            teams: {
                teamA: {
                    name: "India",
                    shortName: "IND",
                    playingXI: INDIA_XI,
                },
                teamB: {
                    name: "Australia",
                    shortName: "AUS",
                    playingXI: AUSTRALIA_XI,
                },
            },
            cycle: 1,
            lastSeq: 0,
            currentInningsNumber: 1,
            toss: { winner: "India", decision: "BAT" },
            startedAt: new Date(),
            simulation: {
                enabled: true,
                intervalMs: 3000,
                loopForever: true,
                lastGeneratedAt: null,
            },
        });
        console.log("Created live match: demo (IND vs AUS)");
    } else {
        console.log("Live match exists: demo");
    }

    let firstInnings = await Innings.findOne({
        match: DEMO_MATCH_ID,
        cycle: demoMatch.cycle,
        inningsNumber: 1,
    });

    if (!firstInnings) {
        firstInnings = await Innings.create({
            match: DEMO_MATCH_ID,
            cycle: demoMatch.cycle,
            inningsNumber: 1,
            battingTeam: "India",
            bowlingTeam: "Australia",
            status: INNINGS_STATUS.IN_PROGRESS,
            runs: 0,
            wickets: 0,
            legalBalls: 0,
            target: null,
            striker: INDIA_XI[0],
            nonStriker: INDIA_XI[1],
            currentBowler: AUSTRALIA_XI[8],
        });
        console.log("Created cycle 1 innings 1 for demo");
    }

    if (!demoMatch.currentInnings) {
        demoMatch.currentInnings = firstInnings._id;
        await demoMatch.save();
    }
}

async function seedStaticFixtures() {
    // Upcoming fixture for homepage realism
    const upcomingId = "eng-vs-nz";
    const existsUpcoming = await Match.findById(upcomingId);
    if (!existsUpcoming) {
        await Match.create({
            _id: upcomingId,
            title: "England vs New Zealand",
            seriesName: "Winter T20 Series",
            format: "T20",
            oversPerInnings: 20,
            status: MATCH_STATUS.UPCOMING,
            teams: {
                teamA: {
                    name: "England",
                    shortName: "ENG",
                    playingXI: [],
                },
                teamB: {
                    name: "New Zealand",
                    shortName: "NZ",
                    playingXI: [],
                },
            },
            scheduledAt: new Date(Date.now() + 6 * 60 * 60 * 1000),
            simulation: { enabled: false, loopForever: false },
        });
        console.log("Created upcoming match: eng-vs-nz");
    }

    // Completed match for homepage realism
    const completedId = "sa-vs-pak";
    let completedMatch = await Match.findById(completedId);
    if (!completedMatch) {
        completedMatch = await Match.create({
            _id: completedId,
            title: "South Africa vs Pakistan",
            seriesName: "KrikBuzz Champions Trophy",
            format: "T20",
            oversPerInnings: 20,
            status: MATCH_STATUS.COMPLETED,
            teams: {
                teamA: {
                    name: "South Africa",
                    shortName: "SA",
                    playingXI: [],
                },
                teamB: {
                    name: "Pakistan",
                    shortName: "PAK",
                    playingXI: [],
                },
            },
            cycle: 1,
            currentInningsNumber: 2,
            startedAt: new Date(Date.now() - 5 * 60 * 60 * 1000),
            completedAt: new Date(Date.now() - 1 * 60 * 60 * 1000),
            toss: { winner: "South Africa", decision: "BAT" },
            winner: "South Africa",
            resultDescription: "South Africa won by 14 runs",
            simulation: { enabled: false, loopForever: false },
        });

        await Innings.create([
            {
                match: completedId,
                cycle: 1,
                inningsNumber: 1,
                battingTeam: "South Africa",
                bowlingTeam: "Pakistan",
                status: INNINGS_STATUS.COMPLETED,
                runs: 184,
                wickets: 6,
                legalBalls: 120,
            },
            {
                match: completedId,
                cycle: 1,
                inningsNumber: 2,
                battingTeam: "Pakistan",
                bowlingTeam: "South Africa",
                status: INNINGS_STATUS.COMPLETED,
                runs: 170,
                wickets: 8,
                legalBalls: 120,
                target: 185,
            },
        ]);
        console.log("Created completed match: sa-vs-pak");
    }
}

async function runSeed() {
    await connectDB();

    await upsertUser({
        name: "KrikBuzz Admin",
        email: process.env.SEED_ADMIN_EMAIL || "admin@krikbuzz.live",
        password: process.env.SEED_ADMIN_PASSWORD || "Admin@12345",
        role: USER_ROLES.ADMIN,
    });

    await upsertUser({
        name: "Demo Fan",
        email: process.env.SEED_FAN_EMAIL || "fan@krikbuzz.live",
        password: process.env.SEED_FAN_PASSWORD || "Fan@12345",
        role: USER_ROLES.FAN,
    });

    await seedDemoMatch();
    await seedStaticFixtures();

    console.log("\nSeed completed successfully.");
    await mongoose.disconnect();
}

runSeed().catch(async (error) => {
    console.error("Seed failed:", error);
    await mongoose.disconnect();
    process.exit(1);
});
