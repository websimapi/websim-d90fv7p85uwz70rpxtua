/**
 * Deterministic Chat Engine
 * Maintains the state of the conversation and honesty score.
 */

export const GAME_CONSTANTS = {
    STARTING_SCORE: 50,
    MAX_SCORE: 100,
    MIN_SCORE: 0,
    BLOCK_REWARD: 1
};

export class ChatEngine {
    constructor(seed) {
        this.seed = seed;
        this.reset();
    }

    reset() {
        this.blockHeight = 0;
        this.state = {
            score: GAME_CONSTANTS.STARTING_SCORE,
            transcript: [], // Array of { userMsg, reason, delta, timestamp }
            lastHash: null
        };
    }

    /**
     * Processes a verified interaction block
     * @param {Object} input - { userMsg, delta, reason }
     * @returns {Object} - The new state
     */
    processBlock(input) {
        this.blockHeight++;
        const s = this.state;
        const c = GAME_CONSTANTS;

        // Apply score delta
        s.score = Math.max(c.MIN_SCORE, Math.min(c.MAX_SCORE, s.score + input.delta));
        
        // Add to transcript
        s.transcript.push({
            id: this.blockHeight,
            userMsg: input.userMsg,
            delta: input.delta,
            reason: input.reason,
            timestamp: Date.now(),
            scoreSnapshot: s.score
        });

        return this.state;
    }

    getState() {
        return JSON.parse(JSON.stringify(this.state));
    }
}