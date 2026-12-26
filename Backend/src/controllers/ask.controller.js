import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/apiError.js";
import {
    answerMatchQuestion,
    buildMatchFacts,
} from "../services/ai.service.js";

const MAX_QUESTION_LENGTH = 300;

const askMatch = asyncHandler(async (req, res) => {
    const matchId = req.params.id;

    // 1. Validate question
    const question =
        typeof req.body?.question === "string" ? req.body.question.trim() : "";
    if (!question) {
        throw new ApiError(400, "Question is required");
    }

    if (question.length > MAX_QUESTION_LENGTH) {
        throw new ApiError(
            400,
            `Question must be ${MAX_QUESTION_LENGTH} characters or fewer`
        );
    }

    // 2. Build authoritative facts directly from MongoDB (never let LLM count raw balls)
    const facts = await buildMatchFacts(matchId);
    if (!facts) {
        throw new ApiError(404, `Match "${matchId}" not found`);
    }

    // 3. Answer strictly from facts (with deterministic fallback) — exact contract { answer }
    const answer = await answerMatchQuestion(question, facts);

    return res.status(200).json({ answer });
});

export { askMatch };
