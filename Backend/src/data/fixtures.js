// Shared fixture rotation queue reused by seed.js and simulator.service.js

export const TEAMS = {
    IND: {
        name: "India",
        shortName: "IND",
        playingXI: [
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
        ],
    },
    AUS: {
        name: "Australia",
        shortName: "AUS",
        playingXI: [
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
        ],
    },
    ENG: {
        name: "England",
        shortName: "ENG",
        playingXI: [
            "P. Salt",
            "J. Buttler",
            "W. Jacks",
            "H. Brook",
            "L. Livingstone",
            "S. Curran",
            "M. Ali",
            "C. Jordan",
            "J. Archer",
            "A. Rashid",
            "M. Wood",
        ],
    },
    NZ: {
        name: "New Zealand",
        shortName: "NZ",
        playingXI: [
            "D. Conway",
            "F. Allen",
            "K. Williamson",
            "D. Mitchell",
            "G. Phillips",
            "M. Chapman",
            "M. Santner",
            "T. Southee",
            "T. Boult",
            "L. Ferguson",
            "I. Sodhi",
        ],
    },
    SA: {
        name: "South Africa",
        shortName: "SA",
        playingXI: [
            "Q. de Kock",
            "R. Hendricks",
            "A. Markram",
            "H. Klaasen",
            "D. Miller",
            "T. Stubbs",
            "M. Jansen",
            "K. Maharaj",
            "K. Rabada",
            "A. Nortje",
            "T. Shamsi",
        ],
    },
    PAK: {
        name: "Pakistan",
        shortName: "PAK",
        playingXI: [
            "B. Azam",
            "M. Rizwan",
            "F. Zaman",
            "I. Ahmed",
            "S. Khan",
            "K. Shah",
            "I. Wasim",
            "S. Afridi",
            "N. Shah",
            "H. Rauf",
            "A. Afridi",
        ],
    },
};

export const MATCH_ROTATION = [
    {
        title: "India vs Australia",
        seriesName: "KrikBuzz Champions Trophy",
        teamA: TEAMS.IND,
        teamB: TEAMS.AUS,
    },
    {
        title: "England vs New Zealand",
        seriesName: "KrikBuzz Champions Trophy",
        teamA: TEAMS.ENG,
        teamB: TEAMS.NZ,
    },
    {
        title: "South Africa vs Pakistan",
        seriesName: "KrikBuzz Champions Trophy",
        teamA: TEAMS.SA,
        teamB: TEAMS.PAK,
    },
    {
        title: "India vs South Africa",
        seriesName: "KrikBuzz Champions Trophy",
        teamA: TEAMS.IND,
        teamB: TEAMS.SA,
    },
];

export function getFixtureForCycle(cycle = 1) {
    const idx = Math.max(0, (cycle - 1) % MATCH_ROTATION.length);
    return MATCH_ROTATION[idx];
}

export function getNextFixtureForCycle(cycle = 1) {
    return getFixtureForCycle(cycle + 1);
}
