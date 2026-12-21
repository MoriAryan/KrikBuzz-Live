export const DB_NAME = "KrikBuzz";

export const DEMO_MATCH_ID = "demo";

export const USER_ROLES = {
    FAN: "fan",
    ADMIN: "admin",
};

export const MATCH_STATUS = {
    UPCOMING: "UPCOMING",
    LIVE: "LIVE",
    COMPLETED: "COMPLETED",
    ABANDONED: "ABANDONED",
};

export const INNINGS_STATUS = {
    NOT_STARTED: "NOT_STARTED",
    IN_PROGRESS: "IN_PROGRESS",
    COMPLETED: "COMPLETED",
};

export const PREDICTION_BUCKETS = ["0-5", "6-10", "11+"];

export const PREDICTION_POINTS = {
    EXACT: 10,
    ADJACENT: 3,
    MISS: 0,
};

export const CHAT_RATE_LIMIT = {
    MAX_MESSAGES: 5,
    WINDOW_MS: 10 * 1000,
};

export const CYCLES_TO_KEEP = 3;
